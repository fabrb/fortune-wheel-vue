import {
  DEFAULT_LAYER_INSETS,
  DEFAULT_MARGINS,
  evenOddColors,
  systemFont,
  type SFWConfiguration,
  type ImagePreferences,
  type TextPreferences,
} from '../types'

const BLACK = 'rgb(51, 51, 51)'
const CYAN = 'cyan'

export const defaultConfiguration: SFWConfiguration = {
  wheelPreferences: {
    circlePreferences: {
      strokeWidth: 10,
      strokeColor: BLACK,
    },
    slicePreferences: {
      backgroundColorType: evenOddColors(BLACK, CYAN),
      strokeWidth: 5,
      strokeColor: 'red',
    },
    startPosition: 'bottom',
    layerInsets: { ...DEFAULT_LAYER_INSETS },
    contentMargins: { ...DEFAULT_MARGINS },
  },
  pinPreferences: {
    size: { width: 12, height: 24 },
    position: 'bottom',
    placement: 'outside',
    radialOffset: 8,
  },
  spinButtonPreferences: {
    size: { width: 80, height: 80 },
    cornerRadius: 40,
    textColor: '#ffffff',
    font: systemFont(20, 700),
    backgroundColor: BLACK,
  },
}

export const prizeImagePreferences: ImagePreferences = {
  preferredSize: { width: 25, height: 25 },
  verticalOffset: 27,
  flipUpsideDown: true,
}

export const amountTextPreferences: TextPreferences = {
  textColorType: evenOddColors('#ffffff', BLACK),
  font: systemFont(22, 700),
  verticalOffset: 10,
  isCurved: true,
  orientation: 'tangential',
}

export const descriptionTextPreferences: TextPreferences = {
  textColorType: evenOddColors('#ffffff', BLACK),
  font: systemFont(12, 700),
  verticalOffset: 10,
  maxWidth: 12,
  orientation: 'tangential',
  lineBreakMode: 'characterWrap',
  alignment: 'center',
  numberOfLines: 0,
  spacing: 5,
  flipUpsideDown: true,
  isCurved: true,
}
