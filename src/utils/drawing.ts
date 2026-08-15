import type { ColorType, SFWColor, SFWFont } from '../types'

export function resolveColor(colorType: ColorType, index: number): SFWColor {
  if (colorType.type === 'evenOddColors') {
    return index % 2 === 0 ? colorType.evenColor : colorType.oddColor
  }
  return colorType.colors?.[index] ?? colorType.defaultColor
}

export function fontToCss(font: SFWFont): string {
  const weight = font.weight ?? 400
  return `${weight} ${font.size}px ${font.family}`
}

const measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
const measureCtx = measureCanvas?.getContext('2d') ?? null

export function measureTextWidth(text: string, font: SFWFont): number {
  if (!measureCtx) return text.length * font.size * 0.5
  measureCtx.font = fontToCss(font)
  return measureCtx.measureText(text).width
}

export function cropText(text: string, width: number, font: SFWFont): string {
  let cropped = ''
  let currentWidth = 0
  for (const char of text) {
    const charWidth = measureTextWidth(char, font)
    if (currentWidth + charWidth >= width) break
    cropped += char
    currentWidth += charWidth
  }
  return cropped
}

export function replaceLastCharactersWithDots(text: string, count = 3): string {
  if (text.length < count) return '.'.repeat(Math.min(count, text.length))
  return `${text.slice(0, -count)}${'.'.repeat(count)}`
}

export function splitText(
  text: string,
  font: SFWFont,
  lineWidths: number[],
  lineBreak: 'clip' | 'truncateTail' | 'wordWrap' | 'characterWrap',
  splitCharacter = ' ',
): string[] {
  const linedStrings: string[] = []
  const splitCharacterWidth = measureTextWidth(splitCharacter, font)
  const words = text.length ? text.split(splitCharacter) : []
  let lastWordMinimumSize = Number.POSITIVE_INFINITY
  const lastWord = words[words.length - 1]
  if (lastWord) {
    lastWordMinimumSize = measureTextWidth(lastWord.slice(-4), font)
  }

  let latestAddedWord = 0

  for (let index = 0; index < lineWidths.length; index += 1) {
    let linedString = ''
    let availableWidthInLine = lineWidths[index] ?? 0

    // Matches the Swift range `latestAddedWord..<words.count`: words appended by
    // characterWrap below are only consumed by the next line.
    const wordCountForLine = words.length

    for (let wordIndex = latestAddedWord; wordIndex < wordCountForLine; wordIndex += 1) {
      if (latestAddedWord === words.length) break

      const isFirstWordInLine = linedString.length < 1
      const word = words[wordIndex] ?? ''
      const wordWidth = isFirstWordInLine
        ? measureTextWidth(word, font)
        : measureTextWidth(word, font) + splitCharacterWidth
      const isWordFit = availableWidthInLine > wordWidth

      if (isWordFit) {
        linedString = isFirstWordInLine ? linedString + word : `${linedString}${splitCharacter}${word}`
        availableWidthInLine -= wordWidth
        latestAddedWord = wordIndex + 1
        continue
      }

      if (lineBreak === 'wordWrap') continue

      if (lineBreak === 'characterWrap') {
        const cropWidth = isFirstWordInLine ? availableWidthInLine : availableWidthInLine - splitCharacterWidth
        const croppedWord = cropText(word, cropWidth, font)
        if (croppedWord.length === 0) {
          availableWidthInLine = 0
          continue
        }
        const wordSecondPart = word.slice(croppedWord.length)
        linedString = isFirstWordInLine ? linedString + croppedWord : `${linedString}${splitCharacter}${croppedWord}`
        if (wordSecondPart.length > 0) {
          words.splice(wordIndex + 1, 0, wordSecondPart)
        }
        availableWidthInLine = 0
        latestAddedWord = wordIndex + 1
      } else if (isFirstWordInLine) {
        let croppedWord = cropText(word, availableWidthInLine, font)
        if (lineBreak === 'truncateTail') {
          croppedWord = replaceLastCharactersWithDots(croppedWord)
        }
        linedString += croppedWord
        availableWidthInLine = 0
        latestAddedWord = wordIndex + 1
      } else {
        const isLatestLine = lineWidths.length - 1 === index
        if (!isLatestLine) continue
        if (availableWidthInLine < splitCharacterWidth + lastWordMinimumSize) continue
        let croppedWord = cropText(word, availableWidthInLine, font)
        if (croppedWord.length <= 3) continue
        if (lineBreak === 'truncateTail') {
          croppedWord = replaceLastCharactersWithDots(croppedWord)
        }
        linedString += `${splitCharacter}${croppedWord}`
        availableWidthInLine = 0
        latestAddedWord = wordIndex + 1
      }
    }

    if (linedString.length > 0) {
      linedStrings.push(linedString)
    }
  }

  return linedStrings
}

export function aspectFit(preferred: { width: number; height: number }, imageSize: { width: number; height: number }) {
  const hfactor = imageSize.width / preferred.width
  const vfactor = imageSize.height / preferred.height
  const factor = Math.max(hfactor, vfactor)
  const newWidth = imageSize.width / factor
  const newHeight = imageSize.height / factor
  let x = 0
  let y = 0
  if (newWidth > newHeight) {
    y = (preferred.height - newHeight) / 2
  }
  if (newHeight > newWidth) {
    x = (preferred.width - newWidth) / 2
  }
  return { x, y, width: newWidth, height: newHeight }
}

export function aspectFill(aspectRatio: { width: number; height: number }, minimumSize: { width: number; height: number }) {
  const size = { ...minimumSize }
  const mW = size.width / aspectRatio.width
  const mH = size.height / aspectRatio.height
  if (mH > mW) {
    size.width = (size.height / aspectRatio.height) * aspectRatio.width
  } else if (mW > mH) {
    size.height = (size.width / aspectRatio.width) * aspectRatio.height
  }
  return size
}

export function applyTint(image: HTMLImageElement, tintColor: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth || image.width
  canvas.height = image.naturalHeight || image.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.drawImage(image, 0, 0)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = tintColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}
