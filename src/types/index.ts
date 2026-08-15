export type SFWColor = string

export interface SFWSize {
  width: number
  height: number
}

export interface SFWFont {
  family: string
  size: number
  weight?: string | number
}

export interface SFWEdgeInsets {
  top: number
  left: number
  right: number
  bottom: number
}

export type Position = 'top' | 'right' | 'bottom' | 'left'

export type PinPlacement = 'inside' | 'outside'

export type ContentMode = 'scaleAspectFill' | 'bottom'

export type BorderImageContentMode = 'stretch' | 'aspectFill' | 'aspectFit'

export type TextOrientation = 'horizontal' | 'vertical' | 'tangential' | 'radial'

export type LineBreakMode = 'clip' | 'truncateTail' | 'wordWrap' | 'characterWrap'

export type TextAlignment = 'left' | 'center' | 'right'

export type SliceCategory = 'prize' | 'noPrize'

export type WheelImageSource = string | HTMLImageElement

export type ColorType =
  | { type: 'evenOddColors'; evenColor: SFWColor; oddColor: SFWColor }
  | { type: 'customPatternColors'; colors?: SFWColor[] | null; defaultColor: SFWColor }

export type GradientType = 'linear' | 'radial'
export type GradientDirection = 'vertical' | 'horizontal'

export interface SFGradientColor {
  colors: SFWColor[]
  colorLocations: number[]
  type: GradientType
  direction?: GradientDirection
}

export interface Margins {
  top: number
  left: number
  right: number
  bottom: number
}

export interface AnchorImage {
  size: SFWSize
  imageName: string
  rotationDegreeOffset?: number
  verticalOffset?: number
  tintColor?: SFWColor
}

export interface CircularBorderImagePreferences {
  source: WheelImageSource
  thickness: number
  inset?: number
  rotationOffset?: number
  contentMode?: BorderImageContentMode
}

export interface CirclePreferences {
  strokeWidth?: number
  strokeColor?: SFWColor
  image?: CircularBorderImagePreferences
}

export interface SliceDividerImagePreferences {
  source: WheelImageSource
  width: number
  innerOffset?: number
  outerOffset?: number
  rotationOffset?: number
  tintColor?: SFWColor
}

export interface SlicePreferences {
  backgroundColorType: ColorType
  strokeWidth?: number
  strokeColor?: SFWColor
  backgroundImageContentMode?: ContentMode
  backgroundImagesByCategory?: Partial<Record<SliceCategory, WheelImageSource>>
  dividerImage?: SliceDividerImagePreferences
}

export interface CenterCirclePreferences {
  radius: number
  backgroundColor?: SFWColor
  image?: WheelImageSource
  contentMode?: BorderImageContentMode
  strokeWidth?: number
  strokeColor?: SFWColor
  rotationOffset?: number
}

export interface WheelPreferences {
  circlePreferences: CirclePreferences
  slicePreferences: SlicePreferences
  startPosition: Position
  layerInsets?: SFWEdgeInsets
  contentMargins?: Margins
  imageAnchor?: AnchorImage
  centerImageAnchor?: AnchorImage
  centerCirclePreferences?: CenterCirclePreferences
}

export interface PinImageViewPreferences {
  size: SFWSize
  position: Position
  placement?: PinPlacement
  radialOffset?: number
  tangentialOffset?: number
  /** @deprecated Prefer `tangentialOffset`. */
  horizontalOffset?: number
  /** @deprecated Prefer `radialOffset`. */
  verticalOffset?: number
  backgroundColor?: SFWColor
  tintColor?: SFWColor
}

export interface SpinButtonPreferences {
  size: SFWSize
  horizontalOffset?: number
  verticalOffset?: number
  cornerRadius?: number
  cornerWidth?: number
  cornerColor?: SFWColor
  backgroundColor?: SFWColor
  textColor?: SFWColor
  disabledTextColor?: SFWColor
  font?: SFWFont
}

export interface SFWConfiguration {
  wheelPreferences: WheelPreferences
  pinPreferences?: PinImageViewPreferences
  spinButtonPreferences?: SpinButtonPreferences
}

export interface TextPreferences {
  font: SFWFont
  textColorType: ColorType
  verticalOffset?: number
  horizontalOffset?: number
  flipUpsideDown?: boolean
  isCurved?: boolean
  orientation?: TextOrientation
  lineBreakMode?: LineBreakMode
  numberOfLines?: number
  spacing?: number
  alignment?: TextAlignment
  maxWidth?: number
}

export interface ImagePreferences {
  preferredSize: SFWSize
  verticalOffset?: number
  horizontalOffset?: number
  flipUpsideDown?: boolean
  backgroundColor?: SFWColor
  tintColor?: SFWColor
}

export interface LinePreferences {
  colorType: ColorType
  height?: number
  verticalOffset?: number
}

export type SliceContent =
  | { type: 'text'; text: string; preferences: TextPreferences }
  | { type: 'image'; src: WheelImageSource; preferences: ImagePreferences }
  | { type: 'line'; preferences: LinePreferences }

export interface Slice {
  contents: SliceContent[]
  category?: SliceCategory
  backgroundColor?: SFWColor
  backgroundImage?: WheelImageSource
  gradientColor?: SFGradientColor
}

export interface CollisionEffect {
  force?: number
  angle?: number
}

export interface AudioFile {
  url: string
}

export interface StartRotationAnimationOptions {
  finishIndex?: number
  rotationOffset?: number
  fullRotationsCount?: number
  /** Duration in milliseconds. Takes precedence over `animationDuration`. */
  animationDurationMs?: number
  /** @deprecated Use `animationDurationMs`. Value is in seconds. */
  animationDuration?: number
  /** Continuous spin duration in milliseconds before decelerating. */
  continuousRotationDurationMs?: number
  /** @deprecated Use `continuousRotationDurationMs`. Value is in seconds. */
  continuousRotationTime?: number
  continuousRotationSpeed?: number
}

export interface RotateOptions {
  toIndex?: number
  rotationOffset?: number
  /** Duration in milliseconds. Takes precedence over `animationDuration`. */
  animationDurationMs?: number
  /** @deprecated Use `animationDurationMs`. Value is in seconds. */
  animationDuration?: number
}

export interface FortuneWheelExposed {
  startRotationAnimation: (options?: StartRotationAnimationOptions) => void
  startContinuousRotationAnimation: (speed?: number) => void
  rotate: (options: RotateOptions) => void
  stopRotation: () => void
}

export const POSITION_START_ANGLE_OFFSET: Record<Position, number> = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
}

export const DEFAULT_LAYER_INSETS: SFWEdgeInsets = {
  top: -50,
  left: -50,
  bottom: -50,
  right: -50,
}

export const DEFAULT_MARGINS: Margins = {
  top: 3,
  left: 2,
  right: 2,
  bottom: 3,
}

export const SPIN_EASING = 'cubic-bezier(0.0256, 0.874, 0.675, 1)'
export const DEFAULT_FULL_ROTATIONS = 13
/** Default spin duration in milliseconds. */
export const DEFAULT_ANIMATION_DURATION_MS = 5000
/** @deprecated Use `DEFAULT_ANIMATION_DURATION_MS`. Value is in seconds. */
export const DEFAULT_ANIMATION_DURATION = 5
export const DEFAULT_CONTINUOUS_SPEED = 4
export const CONTEXT_POSITION_CORRECTION = -90

export function createMargins(top = 3, left = 2, right = 2, bottom = 3): Margins {
  return { top, left, right, bottom }
}

export function textContent(text: string, preferences: TextPreferences): SliceContent {
  return { type: 'text', text, preferences }
}

export function imageContent(src: WheelImageSource, preferences: ImagePreferences): SliceContent {
  return { type: 'image', src, preferences }
}

export function lineContent(preferences: LinePreferences): SliceContent {
  return { type: 'line', preferences }
}

export function evenOddColors(evenColor: SFWColor, oddColor: SFWColor): ColorType {
  return { type: 'evenOddColors', evenColor, oddColor }
}

export function customPatternColors(colors: SFWColor[] | null | undefined, defaultColor: SFWColor): ColorType {
  return { type: 'customPatternColors', colors, defaultColor }
}

export function systemFont(size: number, weight: string | number = 400): SFWFont {
  return { family: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif', size, weight }
}

export function normalizeTextOrientation(
  orientation: TextOrientation | undefined,
): 'tangential' | 'radial' {
  if (orientation === 'vertical' || orientation === 'radial') return 'radial'
  return 'tangential'
}

export function resolveAnimationDurationMs(options: {
  animationDurationMs?: number
  animationDuration?: number
  fallbackMs?: number
}): number {
  if (options.animationDurationMs != null) return options.animationDurationMs
  if (options.animationDuration != null) return options.animationDuration * 1000
  return options.fallbackMs ?? DEFAULT_ANIMATION_DURATION_MS
}

export function resolveContinuousDurationMs(options: {
  continuousRotationDurationMs?: number
  continuousRotationTime?: number
}): number | null {
  if (options.continuousRotationDurationMs != null) return options.continuousRotationDurationMs
  if (options.continuousRotationTime != null) return options.continuousRotationTime * 1000
  return null
}

export function resolveFinishIndex(options: {
  forcedResultIndex?: number | null
  finishIndex?: number
  sliceCount: number
}): number | null {
  const { sliceCount } = options
  if (sliceCount <= 0) return null

  const clamp = (index: number) => Math.min(Math.max(Math.floor(index), 0), sliceCount - 1)

  if (options.forcedResultIndex != null && Number.isFinite(options.forcedResultIndex)) {
    return clamp(options.forcedResultIndex)
  }
  if (options.finishIndex != null && Number.isFinite(options.finishIndex)) {
    return clamp(options.finishIndex)
  }
  return null
}

export function resolveSliceBackgroundImage(
  slice: Slice,
  preferences: SlicePreferences,
): WheelImageSource | undefined {
  if (slice.backgroundImage != null) return slice.backgroundImage
  if (slice.category == null) return undefined
  return preferences.backgroundImagesByCategory?.[slice.category]
}
