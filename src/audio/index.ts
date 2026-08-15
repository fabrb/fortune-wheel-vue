import type { AudioFile } from '../types'

const players = new Map<string, HTMLAudioElement>()

export function prepareSound(file: AudioFile | null | undefined, identifier: string) {
  if (!file?.url) {
    players.delete(identifier)
    return
  }
  const audio = new Audio(file.url)
  audio.preload = 'auto'
  players.set(identifier, audio)
}

export function playSound(identifier: string) {
  const template = players.get(identifier)
  if (!template) return
  const clone = template.cloneNode(true) as HTMLAudioElement
  clone.play().catch(() => undefined)
}

export function vibrateIfNeeded(enabled: boolean) {
  if (!enabled) return
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(12)
  }
}

export function bouncePin(element: HTMLElement | null, force: number, angle: number) {
  if (!element || force <= 0) return
  element.animate(
    [
      { transform: 'rotate(0deg)' },
      { transform: `rotate(${-angle}deg)` },
      { transform: 'rotate(0deg)' },
    ],
    {
      duration: 1000 / force,
      easing: 'ease-out',
    },
  )
}
