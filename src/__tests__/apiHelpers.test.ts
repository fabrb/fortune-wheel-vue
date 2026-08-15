import { describe, expect, it } from 'vitest'
import {
  normalizeTextOrientation,
  resolveAnimationDurationMs,
  resolveContinuousDurationMs,
  resolveFinishIndex,
  resolveSliceBackgroundImage,
  type Slice,
  type SlicePreferences,
} from '../types'

describe('normalizeTextOrientation', () => {
  it('maps horizontal aliases to tangential', () => {
    expect(normalizeTextOrientation(undefined)).toBe('tangential')
    expect(normalizeTextOrientation('horizontal')).toBe('tangential')
    expect(normalizeTextOrientation('tangential')).toBe('tangential')
  })

  it('maps vertical aliases to radial', () => {
    expect(normalizeTextOrientation('vertical')).toBe('radial')
    expect(normalizeTextOrientation('radial')).toBe('radial')
  })
})

describe('resolveAnimationDurationMs', () => {
  it('prefers milliseconds over seconds', () => {
    expect(
      resolveAnimationDurationMs({
        animationDurationMs: 2500,
        animationDuration: 9,
      }),
    ).toBe(2500)
  })

  it('converts legacy seconds', () => {
    expect(resolveAnimationDurationMs({ animationDuration: 5 })).toBe(5000)
  })

  it('uses fallback when nothing is provided', () => {
    expect(resolveAnimationDurationMs({ fallbackMs: 1234 })).toBe(1234)
  })
})

describe('resolveContinuousDurationMs', () => {
  it('prefers milliseconds', () => {
    expect(
      resolveContinuousDurationMs({
        continuousRotationDurationMs: 1500,
        continuousRotationTime: 9,
      }),
    ).toBe(1500)
  })

  it('converts legacy seconds', () => {
    expect(resolveContinuousDurationMs({ continuousRotationTime: 2 })).toBe(2000)
  })

  it('returns null when absent', () => {
    expect(resolveContinuousDurationMs({})).toBeNull()
  })
})

describe('resolveFinishIndex', () => {
  it('prefers forcedResultIndex over finishIndex', () => {
    expect(
      resolveFinishIndex({
        forcedResultIndex: 2,
        finishIndex: 5,
        sliceCount: 8,
      }),
    ).toBe(2)
  })

  it('clamps out of range indices', () => {
    expect(resolveFinishIndex({ forcedResultIndex: 99, sliceCount: 8 })).toBe(7)
    expect(resolveFinishIndex({ finishIndex: -3, sliceCount: 8 })).toBe(0)
  })

  it('returns null without targets', () => {
    expect(resolveFinishIndex({ sliceCount: 8 })).toBeNull()
  })
})

describe('resolveSliceBackgroundImage', () => {
  const preferences: SlicePreferences = {
    backgroundColorType: {
      type: 'evenOddColors',
      evenColor: '#000',
      oddColor: '#fff',
    },
    backgroundImagesByCategory: {
      prize: '/prize.svg',
      noPrize: '/no-prize.svg',
    },
  }

  it('prefers per-slice backgroundImage', () => {
    const slice: Slice = {
      contents: [],
      category: 'prize',
      backgroundImage: '/override.svg',
    }
    expect(resolveSliceBackgroundImage(slice, preferences)).toBe('/override.svg')
  })

  it('falls back to category image', () => {
    const slice: Slice = {
      contents: [],
      category: 'noPrize',
    }
    expect(resolveSliceBackgroundImage(slice, preferences)).toBe('/no-prize.svg')
  })

  it('returns undefined without category or override', () => {
    const slice: Slice = { contents: [] }
    expect(resolveSliceBackgroundImage(slice, preferences)).toBeUndefined()
  })
})
