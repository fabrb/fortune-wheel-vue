import {
  CONTEXT_POSITION_CORRECTION,
  DEFAULT_LAYER_INSETS,
  DEFAULT_MARGINS,
  normalizeTextOrientation,
  resolveSliceBackgroundImage,
  type AnchorImage,
  type BorderImageContentMode,
  type CenterCirclePreferences,
  type CircularBorderImagePreferences,
  type ImagePreferences,
  type LinePreferences,
  type Margins,
  type SFWConfiguration,
  type Slice,
  type SliceDividerImagePreferences,
  type TextPreferences,
  type WheelImageSource,
  type WheelPreferences,
} from '../types'
import {
  circularSegmentHeight,
  radiusFromCircularSegmentHeight,
  sliceDegree as computeSliceDegree,
  startAngleOffset,
  toRad,
} from '../math'
import {
  applyTint,
  aspectFill,
  aspectFit,
  fontToCss,
  measureTextWidth,
  resolveColor,
  splitText,
} from '../utils/drawing'
import { resolveDrawable } from '../utils/imageCache'

function toMargins(value?: Margins): Margins {
  return { ...DEFAULT_MARGINS, ...value }
}

function contentMargins(preferences: WheelPreferences): Margins {
  const margins = toMargins(preferences.contentMargins)
  const stroke = preferences.circlePreferences.strokeWidth ?? 1
  return {
    top: margins.top + stroke / 2,
    left: margins.left + stroke,
    right: margins.right + stroke,
    bottom: margins.bottom + stroke / 2,
  }
}

function widthForYPosition(yPosition: number, degree: number, leftMargin: number, rightMargin: number): number {
  return circularSegmentHeight(-yPosition, degree) - leftMargin - rightMargin
}

function availableTextRects(
  yPosition: number,
  preferences: TextPreferences,
  topOffset: number,
  radius: number,
  degree: number,
  margins: Margins,
): DOMRect[] {
  const maxHeight = Math.abs(yPosition) - margins.bottom
  const fontSize = preferences.font.size
  const spacing = preferences.spacing ?? 3
  const numberOfLines = preferences.numberOfLines ?? 1
  const maxLines =
    numberOfLines === 0 ? Math.max(1, Math.ceil(maxHeight / (fontSize + spacing))) : numberOfLines

  const rects: DOMRect[] = []
  for (let line = 1; line <= maxLines; line += 1) {
    const heightOffset = fontSize * line
    const lineSpacing = line === 1 ? 0 : spacing * line
    const bottomYPosition = -(radius - (preferences.verticalOffset ?? 0) - topOffset - heightOffset - lineSpacing)
    const width = Math.min(
      preferences.maxWidth ?? Number.POSITIVE_INFINITY,
      widthForYPosition(bottomYPosition, degree, margins.left, margins.right),
    )
    rects.push(new DOMRect(0, 0, Math.max(0, width), fontSize))
  }
  return rects
}

function chordToArc(chord: number, radius: number): number {
  const ratio = Math.min(1, Math.max(-1, chord / (2 * radius)))
  return 2 * Math.asin(ratio)
}

function centreText(
  ctx: CanvasRenderingContext2D,
  text: string,
  radius: number,
  theta: number,
  color: string,
  font: TextPreferences['font'],
  slantAngle: number,
) {
  ctx.save()
  ctx.scale(1, -1)
  ctx.translate(radius * Math.cos(theta), -(radius * Math.sin(theta)))
  ctx.rotate(-slantAngle)
  ctx.font = fontToCss(font)
  ctx.fillStyle = color
  ctx.textBaseline = 'top'
  const width = ctx.measureText(text).width
  const height = font.size
  ctx.translate(-width / 2, -height / 2)
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

function centreArcPerpendicular(
  ctx: CanvasRenderingContext2D,
  text: string,
  radius: number,
  theta: number,
  color: string,
  font: TextPreferences['font'],
  clockwise: boolean,
) {
  ctx.save()
  ctx.scale(1, -1)

  const characters = Array.from(text)
  const arcs = characters.map((char) => chordToArc(measureTextWidth(char, font), radius))
  const totalArc = arcs.reduce((sum, value) => sum + value, 0)
  const direction = clockwise ? -1 : 1
  const slantCorrection = clockwise ? -Math.PI / 2 : Math.PI / 2
  let thetaI = theta - direction * totalArc / 2

  characters.forEach((char, index) => {
    thetaI += direction * (arcs[index] ?? 0) / 2
    centreText(ctx, char, radius, thetaI, color, font, thetaI + slantCorrection)
    thetaI += direction * (arcs[index] ?? 0) / 2
  })

  ctx.restore()
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  preferences: TextPreferences,
  rotation: number,
  index: number,
  topOffset: number,
  radius: number,
  degree: number,
  margins: Margins,
): number {
  const fontSize = preferences.font.size
  const spacing = preferences.spacing ?? 3
  const yPosition = -(radius - (preferences.verticalOffset ?? 0) - topOffset - margins.top) + fontSize / 2
  const textRects = availableTextRects(yPosition, preferences, topOffset, radius, degree, margins)
  const lines = splitText(
    text,
    preferences.font,
    textRects.map((rect) => rect.width),
    preferences.lineBreakMode ?? 'clip',
  )
  const height = fontSize * lines.length + spacing * Math.max(0, lines.length - 1)
  const color = resolveColor(preferences.textColorType, index)
  const angleRotation = -toRad(rotation + CONTEXT_POSITION_CORRECTION)

  lines.forEach((line, lineIndex) => {
    const lineSpacing = lineIndex === 0 ? 0 : spacing * lineIndex
    const textRect = textRects[lineIndex]
    if (!textRect) return
    const yPos = yPosition + textRect.height * lineIndex + lineSpacing
    ctx.save()
    centreArcPerpendicular(
      ctx,
      line,
      -yPos,
      angleRotation,
      color,
      preferences.font,
      preferences.flipUpsideDown ?? true,
    )
    ctx.restore()
  })

  return height + (preferences.verticalOffset ?? 0)
}

function drawHorizontalText(
  ctx: CanvasRenderingContext2D,
  text: string,
  preferences: TextPreferences,
  rotation: number,
  index: number,
  topOffset: number,
  radius: number,
  degree: number,
  margins: Margins,
): number {
  const fontSize = preferences.font.size
  const spacing = preferences.spacing ?? 3
  const yPosition = -(radius - (preferences.verticalOffset ?? 0) - topOffset - margins.top)
  let textRects = availableTextRects(yPosition, preferences, topOffset, radius, degree, margins)
  if (!(preferences.flipUpsideDown ?? true)) {
    textRects = [...textRects].reverse()
  }
  let lines = splitText(
    text,
    preferences.font,
    textRects.map((rect) => rect.width),
    preferences.lineBreakMode ?? 'clip',
  )
  const height = fontSize * lines.length + spacing * Math.max(0, lines.length - 1)
  if (!(preferences.flipUpsideDown ?? true)) {
    lines = [...lines].reverse()
    textRects = [...textRects].reverse()
  }

  const color = resolveColor(preferences.textColorType, index)
  ctx.font = fontToCss(preferences.font)
  ctx.fillStyle = color
  ctx.textAlign = preferences.alignment ?? 'center'
  ctx.textBaseline = 'top'

  lines.forEach((line, lineIndex) => {
    const lineSpacing = lineIndex === 0 ? 0 : spacing * lineIndex
    const textRect = textRects[lineIndex]
    if (!textRect) return
    const xPos = -(textRect.width / 2) - (preferences.horizontalOffset ?? 0)
    const yPos = yPosition + textRect.height * lineIndex + lineSpacing
    ctx.save()
    ctx.rotate(toRad(rotation))
    ctx.translate(xPos, yPos)
    if (!(preferences.flipUpsideDown ?? true)) {
      ctx.rotate(Math.PI)
      ctx.translate(-textRect.width, -textRect.height)
    }
    ctx.fillText(line, textRect.width / 2, 0, textRect.width)
    ctx.restore()
  })

  return height + (preferences.verticalOffset ?? 0)
}

function drawVerticalText(
  ctx: CanvasRenderingContext2D,
  text: string,
  preferences: TextPreferences,
  rotation: number,
  index: number,
  topOffset: number,
  radius: number,
  degree: number,
  margins: Margins,
): number {
  const fontSize = preferences.font.size
  const spacing = preferences.spacing ?? 3
  const wordsCount = text.split(' ').filter(Boolean).length
  const maxWidth = circularSegmentHeight(radius - (preferences.verticalOffset ?? 0) - topOffset, degree)
  const maxLinesInSlice = Math.ceil(maxWidth / (fontSize + spacing))
  const availableTextRectsList: DOMRect[] = []

  for (let line = 1; line < maxLinesInSlice; line += 1) {
    const height = fontSize * line + spacing * (line - 1)
    const maxCircularSegmentHeight = height - margins.top - margins.bottom
    const bottomRadiusOffset = Math.max(margins.bottom, radiusFromCircularSegmentHeight(maxCircularSegmentHeight, degree))
    const availableWidthInSlice = radius - (preferences.verticalOffset ?? 0) - topOffset - bottomRadiusOffset
    const currentLineSpace = availableWidthInSlice * height

    const nextHeight = fontSize * (line + 1) + spacing * line
    const nextMaxCircularSegmentHeight = nextHeight + (line > 1 ? spacing : 0) - margins.top - margins.bottom
    const nextBottomRadiusOffset = Math.max(
      margins.bottom,
      radiusFromCircularSegmentHeight(nextMaxCircularSegmentHeight, degree),
    )
    const nextAvailableWidthInSlice = radius - (preferences.verticalOffset ?? 0) - topOffset - nextBottomRadiusOffset
    const nextLineSpace = nextAvailableWidthInSlice * nextHeight

    availableTextRectsList.push(new DOMRect(0, 0, availableWidthInSlice, height))
    if (currentLineSpace > nextLineSpace) break
  }

  let multilineString: string[] = []
  let textRects: DOMRect[] = []

  for (let i = 0; i < availableTextRectsList.length; i += 1) {
    const textRect = availableTextRectsList[i]
    if (!textRect) continue
    const line = i + 1
    textRects = Array.from({ length: line }, () => new DOMRect(0, 0, textRect.width, fontSize))
    multilineString = splitText(
      text,
      preferences.font,
      textRects.map((rect) => Math.min(preferences.maxWidth ?? Number.POSITIVE_INFINITY, rect.width)),
      preferences.lineBreakMode ?? 'clip',
    )
    const wordCount = Math.max(multilineString.join('').split(' ').filter(Boolean).length, line)
    if (wordsCount === wordCount) {
      break
    }
  }

  const lineCount = multilineString.length
  const contextWidth = fontSize * lineCount + spacing * Math.max(0, lineCount - 1)
  const contextHeight = textRects[0]?.width ?? 0
  const yPosition = -(radius - (preferences.verticalOffset ?? 0) - topOffset - margins.top)
  if (!(preferences.flipUpsideDown ?? true)) {
    multilineString = [...multilineString].reverse()
  }

  const color = resolveColor(preferences.textColorType, index)
  ctx.font = fontToCss(preferences.font)
  ctx.fillStyle = color
  ctx.textBaseline = 'top'

  multilineString.forEach((line, lineIndex) => {
    const lineSpacing = lineIndex === 0 ? 0 : spacing * lineIndex
    const textRect = textRects[lineIndex]
    if (!textRect) return
    const xPos = textRect.height * (lineIndex + 1) + lineSpacing - contextWidth / 2 - (preferences.horizontalOffset ?? 0)
    ctx.save()
    ctx.rotate(toRad(rotation))
    ctx.translate(xPos, yPosition)
    ctx.rotate(toRad(90))
    if (preferences.flipUpsideDown ?? true) {
      ctx.rotate(Math.PI)
      ctx.translate(-textRect.width, -textRect.height)
    }
    ctx.fillText(line, 0, 0, textRect.width)
    ctx.restore()
  })

  return contextHeight + (preferences.verticalOffset ?? 0)
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  preferences: TextPreferences,
  rotation: number,
  index: number,
  topOffset: number,
  radius: number,
  degree: number,
  margins: Margins,
): number {
  if (normalizeTextOrientation(preferences.orientation) === 'radial') {
    return drawVerticalText(ctx, text, preferences, rotation, index, topOffset, radius, degree, margins)
  }
  if (preferences.isCurved ?? true) {
    return drawCurvedText(ctx, text, preferences, rotation, index, topOffset, radius, degree, margins)
  }
  return drawHorizontalText(ctx, text, preferences, rotation, index, topOffset, radius, degree, margins)
}

function pushImageSource(sources: Set<string>, source: WheelImageSource | undefined) {
  if (typeof source === 'string' && source.length > 0) sources.add(source)
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  size: { width: number; height: number },
  contentMode: BorderImageContentMode = 'aspectFill',
) {
  const naturalWidth = 'naturalWidth' in image ? Number(image.naturalWidth) || size.width : size.width
  const naturalHeight = 'naturalHeight' in image ? Number(image.naturalHeight) || size.height : size.height
  if (contentMode === 'stretch') {
    ctx.drawImage(image, -size.width / 2, -size.height / 2, size.width, size.height)
    return
  }
  if (contentMode === 'aspectFit') {
    const fit = aspectFit(size, { width: naturalWidth, height: naturalHeight })
    ctx.drawImage(image, -size.width / 2 + fit.x, -size.height / 2 + fit.y, fit.width, fit.height)
    return
  }
  const fill = aspectFill({ width: naturalWidth, height: naturalHeight }, size)
  ctx.drawImage(image, -fill.width / 2, -fill.height / 2, fill.width, fill.height)
}

function drawSliceImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  preferences: ImagePreferences,
  rotation: number,
  topOffset: number,
  radius: number,
  margins: Margins,
) {
  const drawable = preferences.tintColor ? applyTint(image, preferences.tintColor) : image
  const flipAngle = preferences.flipUpsideDown ? 180 : 0
  ctx.save()
  ctx.rotate(toRad(flipAngle + rotation))
  const fit = aspectFit(preferences.preferredSize, {
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
  })
  const yPositionWithoutOffset = radius - (preferences.verticalOffset ?? 0) - topOffset - margins.top
  const flipYOffset = preferences.flipUpsideDown ? -radius + fit.height / 2 : 0
  const yPosition = yPositionWithoutOffset + flipYOffset
  const x = -(fit.width / 2) + (preferences.horizontalOffset ?? 0)
  if (preferences.backgroundColor) {
    ctx.fillStyle = preferences.backgroundColor
    ctx.fillRect(x, -yPosition, fit.width, fit.height)
  }
  ctx.drawImage(drawable, x, -yPosition, fit.width, fit.height)
  ctx.restore()
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  preferences: LinePreferences,
  start: number,
  end: number,
  rotation: number,
  index: number,
  topOffset: number,
  radius: number,
  margins: Margins,
) {
  ctx.save()
  ctx.rotate(toRad(rotation - CONTEXT_POSITION_CORRECTION))
  const yPosition = radius - (preferences.verticalOffset ?? 0) - topOffset - margins.top
  ctx.beginPath()
  ctx.arc(0, 0, Math.abs(yPosition), toRad(start), toRad(end), false)
  ctx.strokeStyle = resolveColor(preferences.colorType, index)
  ctx.lineWidth = preferences.height ?? 1
  ctx.stroke()
  ctx.restore()
}

function drawBackgroundImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  radius: number,
  degree: number,
  contentMode: WheelPreferences['slicePreferences']['backgroundImageContentMode'],
) {
  ctx.save()
  ctx.rotate(-toRad(CONTEXT_POSITION_CORRECTION))
  const size = aspectFill(
    { width: image.naturalWidth || image.width, height: image.naturalHeight || image.height },
    { width: radius, height: circularSegmentHeight(radius, degree) },
  )
  const x = -size.width / 2
  const y = -size.height
  if (contentMode === 'bottom') {
    ctx.drawImage(image, x, y)
  } else {
    ctx.drawImage(image, x, y, size.width, size.height)
  }
  ctx.restore()
}

function drawPath(
  ctx: CanvasRenderingContext2D,
  slice: Slice,
  preferences: WheelPreferences,
  start: number,
  end: number,
  rotation: number,
  index: number,
  radius: number,
  degree: number,
) {
  ctx.save()
  ctx.rotate(toRad(rotation + CONTEXT_POSITION_CORRECTION))

  let fillColor = slice.backgroundColor
  if (!fillColor) {
    fillColor = resolveColor(preferences.slicePreferences.backgroundColorType, index)
  }

  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, radius, toRad(start), toRad(end), false)
  ctx.closePath()

  if (!slice.gradientColor) {
    ctx.fillStyle = fillColor
    ctx.fill()
  }

  ctx.clip()

  if (slice.gradientColor) {
    const { colors, colorLocations, type, direction } = slice.gradientColor
    if (type === 'linear') {
      const isVertical = (direction ?? 'vertical') === 'vertical'
      const gradient = isVertical
        ? ctx.createLinearGradient(-radius, 0, radius, 0)
        : ctx.createLinearGradient(-radius, -radius, radius, radius)
      colors.forEach((color, colorIndex) => {
        gradient.addColorStop(colorLocations[colorIndex] ?? 0, color)
      })
      ctx.fillStyle = gradient
      ctx.fill()
    } else {
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
      colors.forEach((color, colorIndex) => {
        gradient.addColorStop(colorLocations[colorIndex] ?? 0, color)
      })
      ctx.fillStyle = gradient
      ctx.fill()
    }
  }

  const backgroundImage = resolveDrawable(resolveSliceBackgroundImage(slice, preferences.slicePreferences))
  if (backgroundImage) {
    drawBackgroundImage(
      ctx,
      backgroundImage,
      radius,
      degree,
      preferences.slicePreferences.backgroundImageContentMode,
    )
  }

  ctx.restore()
}

function drawDividers(
  ctx: CanvasRenderingContext2D,
  center: { x: number; y: number },
  sliceCount: number,
  radius: number,
  startPositionOffsetDegree: number,
  preferences: WheelPreferences,
) {
  if (sliceCount <= 0) return
  const degree = computeSliceDegree(sliceCount)
  const dividerImage = preferences.slicePreferences.dividerImage
  const strokeWidth = preferences.slicePreferences.strokeWidth ?? 1
  const strokeColor = preferences.slicePreferences.strokeColor ?? '#000000'

  ctx.save()
  ctx.translate(center.x, center.y)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.clip()

  for (let index = 0; index < sliceCount; index += 1) {
    const boundaryRotation = startPositionOffsetDegree + (index - 0.5) * degree
    if (dividerImage) {
      drawDividerImage(ctx, dividerImage, radius, boundaryRotation)
    } else if (strokeWidth > 0) {
      ctx.save()
      ctx.rotate(toRad(boundaryRotation + CONTEXT_POSITION_CORRECTION))
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(radius, 0)
      ctx.strokeStyle = strokeColor
      ctx.lineWidth = strokeWidth
      ctx.stroke()
      ctx.restore()
    }
  }
  ctx.restore()
}

function drawDividerImage(
  ctx: CanvasRenderingContext2D,
  preferences: SliceDividerImagePreferences,
  radius: number,
  boundaryRotation: number,
) {
  const image = resolveDrawable(preferences.source)
  if (!image) return
  const drawable = preferences.tintColor ? applyTint(image, preferences.tintColor) : image
  const inner = preferences.innerOffset ?? 0
  const outer = preferences.outerOffset ?? 0
  const height = Math.max(0, radius - outer - inner)
  if (height <= 0) return

  ctx.save()
  ctx.rotate(toRad(boundaryRotation + (preferences.rotationOffset ?? 0)))
  ctx.drawImage(drawable, -preferences.width / 2, -(radius - outer), preferences.width, height)
  ctx.restore()
}

function drawCenterCircle(
  ctx: CanvasRenderingContext2D,
  center: { x: number; y: number },
  preferences: CenterCirclePreferences,
) {
  const image = resolveDrawable(preferences.image)
  ctx.save()
  ctx.translate(center.x, center.y)
  if (preferences.rotationOffset) {
    ctx.rotate(toRad(preferences.rotationOffset))
  }
  ctx.beginPath()
  ctx.arc(0, 0, preferences.radius, 0, Math.PI * 2)
  ctx.closePath()
  if (preferences.backgroundColor) {
    ctx.fillStyle = preferences.backgroundColor
    ctx.fill()
  }
  ctx.clip()
  if (image) {
    drawFittedImage(
      ctx,
      image,
      { width: preferences.radius * 2, height: preferences.radius * 2 },
      preferences.contentMode ?? 'aspectFill',
    )
  }
  ctx.restore()

  if ((preferences.strokeWidth ?? 0) > 0) {
    ctx.save()
    ctx.translate(center.x, center.y)
    ctx.beginPath()
    ctx.arc(0, 0, preferences.radius, 0, Math.PI * 2)
    ctx.strokeStyle = preferences.strokeColor ?? '#000000'
    ctx.lineWidth = preferences.strokeWidth ?? 1
    ctx.stroke()
    ctx.restore()
  }
}

function drawOuterBorder(
  ctx: CanvasRenderingContext2D,
  center: { x: number; y: number },
  radius: number,
  preferences: CircularBorderImagePreferences | undefined,
  strokeWidth: number,
  strokeColor: string,
) {
  if (preferences) {
    const image = resolveDrawable(preferences.source)
    if (image) {
      const inset = preferences.inset ?? 0
      const outerRadius = radius - inset
      const innerRadius = Math.max(0, outerRadius - preferences.thickness)
      ctx.save()
      ctx.translate(center.x, center.y)
      if (preferences.rotationOffset) {
        ctx.rotate(toRad(preferences.rotationOffset))
      }
      ctx.beginPath()
      ctx.arc(0, 0, outerRadius, 0, Math.PI * 2)
      ctx.arc(0, 0, innerRadius, 0, Math.PI * 2, true)
      ctx.clip('evenodd')
      drawFittedImage(
        ctx,
        image,
        { width: outerRadius * 2, height: outerRadius * 2 },
        preferences.contentMode ?? 'aspectFill',
      )
      ctx.restore()
    }
  }

  if (strokeWidth > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(center.x, center.y, radius, radius, 0, 0, Math.PI * 2)
    ctx.strokeStyle = strokeColor
    ctx.lineWidth = strokeWidth
    ctx.stroke()
    ctx.restore()
  }
}

function drawSliceContents(
  ctx: CanvasRenderingContext2D,
  slice: Slice,
  index: number,
  rotation: number,
  start: number,
  end: number,
  radius: number,
  degree: number,
  margins: Margins,
) {
  let topOffset = 0
  slice.contents.forEach((content) => {
    if (content.type === 'text') {
      topOffset += drawText(
        ctx,
        content.text,
        content.preferences,
        rotation,
        index,
        topOffset,
        radius,
        degree,
        margins,
      )
      return
    }
    if (content.type === 'image') {
      const image = resolveDrawable(content.src)
      if (image) {
        drawSliceImage(ctx, image, content.preferences, rotation, topOffset, radius, margins)
      }
      topOffset += content.preferences.preferredSize.height + (content.preferences.verticalOffset ?? 0)
      return
    }
    drawLine(ctx, content.preferences, start, end, rotation, index, topOffset, radius, margins)
    topOffset += content.preferences.height ?? 1
  })
}

function drawAnchorImage(
  ctx: CanvasRenderingContext2D,
  imageAnchor: AnchorImage,
  isCentered: boolean,
  rotation: number,
  radius: number,
  degree: number,
  center: { x: number; y: number },
) {
  const image = resolveDrawable(imageAnchor.imageName)
  if (!image) return
  const drawable = imageAnchor.tintColor ? applyTint(image, imageAnchor.tintColor) : image
  ctx.save()
  ctx.translate(center.x, center.y)
  const centeredOffset = isCentered ? degree / 2 : 0
  const correction = -degree / 2 + (imageAnchor.rotationDegreeOffset ?? 0) + centeredOffset
  ctx.rotate(toRad(rotation + correction))
  const yPosition = radius - (imageAnchor.verticalOffset ?? 0)
  ctx.drawImage(
    drawable,
    -imageAnchor.size.width / 2,
    -yPosition,
    imageAnchor.size.width,
    imageAnchor.size.height,
  )
  ctx.restore()
}

export function getWheelMetrics(size: number, configuration: SFWConfiguration) {
  const insets = configuration.wheelPreferences.layerInsets ?? DEFAULT_LAYER_INSETS
  const canvasWidth = size + Math.abs(insets.left) + Math.abs(insets.right)
  const canvasHeight = size + Math.abs(insets.top) + Math.abs(insets.bottom)
  const mainOrigin = { x: Math.abs(insets.left), y: Math.abs(insets.top) }
  const radius = size / 2
  const center = {
    x: mainOrigin.x + radius,
    y: mainOrigin.y + radius,
  }
  return { insets, canvasWidth, canvasHeight, mainOrigin, radius, center }
}

export function drawWheel(
  ctx: CanvasRenderingContext2D,
  size: number,
  slices: Slice[],
  configuration: SFWConfiguration,
) {
  const preferences = configuration.wheelPreferences
  const { radius, center, canvasWidth, canvasHeight } = getWheelMetrics(size, configuration)
  const degree = computeSliceDegree(slices.length)
  const margins = contentMargins(preferences)
  const startPositionOffsetDegree = startAngleOffset(preferences.startPosition)
  const offsetDegree = degree / 2
  let rotation = -degree + startPositionOffsetDegree
  const start = -offsetDegree
  const end = degree - offsetDegree

  ctx.clearRect(0, 0, canvasWidth, canvasHeight)
  ctx.save()

  slices.forEach((slice, index) => {
    rotation += degree
    ctx.save()
    ctx.translate(center.x, center.y)
    drawPath(ctx, slice, preferences, start, end, rotation, index, radius, degree)
    drawSliceContents(ctx, slice, index, rotation, start, end, radius, degree, margins)
    ctx.restore()
  })

  drawDividers(ctx, center, slices.length, radius, startPositionOffsetDegree, preferences)

  if (preferences.centerCirclePreferences) {
    drawCenterCircle(ctx, center, preferences.centerCirclePreferences)
  }

  drawOuterBorder(
    ctx,
    center,
    radius,
    preferences.circlePreferences.image,
    preferences.circlePreferences.strokeWidth ?? 1,
    preferences.circlePreferences.strokeColor ?? '#000000',
  )

  if (preferences.imageAnchor) {
    let anchorRotation = -degree + startPositionOffsetDegree
    slices.forEach(() => {
      anchorRotation += degree
      drawAnchorImage(ctx, preferences.imageAnchor!, false, anchorRotation, radius, degree, center)
    })
  }

  if (preferences.centerImageAnchor) {
    let anchorRotation = -degree + startPositionOffsetDegree
    slices.forEach(() => {
      anchorRotation += degree
      drawAnchorImage(ctx, preferences.centerImageAnchor!, true, anchorRotation, radius, degree, center)
    })
  }

  ctx.restore()
}

export function collectWheelImageSources(slices: Slice[], configuration: SFWConfiguration): string[] {
  const sources = new Set<string>()
  const preferences = configuration.wheelPreferences

  slices.forEach((slice) => {
    pushImageSource(sources, resolveSliceBackgroundImage(slice, preferences.slicePreferences))
    slice.contents.forEach((content) => {
      if (content.type === 'image') pushImageSource(sources, content.src)
    })
  })

  const byCategory = preferences.slicePreferences.backgroundImagesByCategory
  if (byCategory) {
    pushImageSource(sources, byCategory.prize)
    pushImageSource(sources, byCategory.noPrize)
  }
  pushImageSource(sources, preferences.slicePreferences.dividerImage?.source)
  pushImageSource(sources, preferences.circlePreferences.image?.source)
  pushImageSource(sources, preferences.centerCirclePreferences?.image)
  pushImageSource(sources, preferences.imageAnchor?.imageName)
  pushImageSource(sources, preferences.centerImageAnchor?.imageName)

  return [...sources]
}

/** @deprecated Use `collectWheelImageSources`. */
export const collectSliceImageSources = collectWheelImageSources
