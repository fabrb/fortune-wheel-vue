const cache = new Map<string, HTMLImageElement>()
const pending = new Map<string, Promise<HTMLImageElement>>()

export function getCachedImage(src: string): HTMLImageElement | null {
  const image = cache.get(src)
  if (image?.complete && image.naturalWidth > 0) return image
  return null
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = getCachedImage(src)
  if (cached) return Promise.resolve(cached)

  const inflight = pending.get(src)
  if (inflight) return inflight

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      cache.set(src, image)
      pending.delete(src)
      resolve(image)
    }
    image.onerror = () => {
      pending.delete(src)
      reject(new Error(`Failed to load image: ${src}`))
    }
    image.src = src
  })

  pending.set(src, promise)
  return promise
}

export function collectImageSources(values: Array<string | HTMLImageElement | undefined | null>): string[] {
  return values.filter((value): value is string => typeof value === 'string' && value.length > 0)
}

export function resolveDrawable(
  source: string | HTMLImageElement | undefined,
): HTMLImageElement | null {
  if (!source) return null
  if (typeof source !== 'string') return source
  return getCachedImage(source)
}
