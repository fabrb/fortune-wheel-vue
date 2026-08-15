import {
  CONTEXT_POSITION_CORRECTION,
  POSITION_START_ANGLE_OFFSET,
  type Position,
} from '../types'

export function toRad(degree: number): number {
  return (degree * Math.PI) / 180
}

export function toDeg(radian: number): number {
  return (radian * 180) / Math.PI
}

export function sliceDegree(count: number): number {
  if (count <= 0) return 0
  return 360 / count
}

export function computeRadian(finishIndex: number, degree: number): number {
  return finishIndex * degree
}

export function indexFromAngle(angle: number, degree: number, count: number): number {
  if (degree <= 0 || count <= 0) return 0
  let adjusted = angle + degree / 2
  if (adjusted > 360) adjusted -= 360
  const index = Math.floor(adjusted / degree)
  return Math.min(index, count - 1)
}

export function segmentHeight(radius: number, degree: number): number {
  return radius * (1 - Math.cos(toRad(degree / 2)))
}

export function circularSegmentHeight(radius: number, degree: number): number {
  return 2 * radius * Math.sin(toRad(degree / 2))
}

export function radiusFromCircularSegmentHeight(height: number, degree: number): number {
  return height / (2 * Math.sin(toRad(degree / 2)))
}

export function startAngleOffset(position: Position): number {
  return POSITION_START_ANGLE_OFFSET[position]
}

export function rotationForIndex(index: number, count: number): number {
  const degree = sliceDegree(count)
  const clamped = Math.min(Math.max(index, 0), Math.max(count - 1, 0))
  return 360 - computeRadian(clamped, degree)
}

export function tapAngle(
  point: { x: number; y: number },
  center: { x: number; y: number },
  startPositionOffsetAngle: number,
  rotationOffsetAngle: number,
): number {
  const originX = center.x - point.x
  const originY = center.y - point.y
  const bearingRadians = Math.atan2(originY, originX)
  let bearingDegrees = toDeg(bearingRadians) - 90 - startPositionOffsetAngle + rotationOffsetAngle
  while (bearingDegrees < 0) {
    bearingDegrees += 360
  }
  return bearingDegrees
}

export function normalizeDegrees(degree: number): number {
  let value = degree % 360
  if (value < 0) value += 360
  return value
}

export function contextCorrection(): number {
  return CONTEXT_POSITION_CORRECTION
}

export function getCssRotationDegrees(element: HTMLElement): number {
  const style = getComputedStyle(element)
  const transform = style.transform
  if (!transform || transform === 'none') return 0
  const matrix = new DOMMatrixReadOnly(transform)
  return normalizeDegrees(toDeg(Math.atan2(matrix.m12, matrix.m11)))
}
