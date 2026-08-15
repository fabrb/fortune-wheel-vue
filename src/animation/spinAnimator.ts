import { SPIN_EASING } from '../types'
import { getCssRotationDegrees, toRad } from '../math'

export type CollisionHandler = (progress: number | null) => void

export class CollisionCalculator {
  private collisionDegrees: number[] = []
  private currentCollisionIndex = 0
  private rotationCount = 0
  private totalRotationDegree = 0
  private lastRotationDegree: number | null = null

  calculateCollisionDegrees(sliceDegree: number, rotationDegreeOffset: number, rotationDegree: number) {
    const sectorsCount = rotationDegree / sliceDegree
    this.collisionDegrees = []
    for (let index = 0; index < Math.floor(sectorsCount); index += 1) {
      this.collisionDegrees.push(rotationDegreeOffset + index * sliceDegree)
    }
  }

  calculateCollisionsIfNeeded(layerRotationZ: number | null, onCollision?: CollisionHandler) {
    if (this.collisionDegrees.length === 0 || layerRotationZ == null) return
    if (this.currentCollisionIndex >= this.collisionDegrees.length) return

    const rotationOffset = (layerRotationZ * 180) / Math.PI
    const currentRotationDegree = rotationOffset >= 0 ? rotationOffset : 360 + rotationOffset
    this.totalRotationDegree = this.rotationCount * 360 + currentRotationDegree
    const currentCollisionDegree = this.collisionDegrees[this.currentCollisionIndex] ?? 0

    if (currentCollisionDegree < this.totalRotationDegree) {
      let nextCollisionIndex = this.currentCollisionIndex + 1
      const nextCollisionDegrees = this.collisionDegrees.slice(this.currentCollisionIndex + 1)
      for (const nextCollisionDegree of nextCollisionDegrees) {
        if (nextCollisionDegree < this.totalRotationDegree) {
          nextCollisionIndex += 1
        } else {
          break
        }
      }
      this.currentCollisionIndex = nextCollisionIndex
      const progress = this.currentCollisionIndex / this.collisionDegrees.length
      onCollision?.(progress)
    }

    if ((this.lastRotationDegree ?? 0) > currentRotationDegree) {
      this.rotationCount += 1
    }
    this.lastRotationDegree = currentRotationDegree
  }

  reset() {
    this.collisionDegrees = []
    this.currentCollisionIndex = 0
    this.rotationCount = 0
    this.totalRotationDegree = 0
    this.lastRotationDegree = null
  }
}

export class ContinuousCollisionCalculator {
  lastCollisionTime = 0
  private collisionInterval: number | null = null
  private currentCollisionIndex = 0
  rotationDegreeOffset = 0

  calculateCollisionInterval(
    sliceDegree: number,
    rotationDegreeOffset: number,
    fullRotationDegree: number,
    speed: number,
    speedAcceleration = 1,
  ) {
    this.rotationDegreeOffset = rotationDegreeOffset
    this.collisionInterval = sliceDegree / (fullRotationDegree * speed * speedAcceleration)
  }

  calculateCollisionsIfNeeded(timestamp: number, onCollision?: CollisionHandler) {
    if (this.collisionInterval == null) return
    const interval =
      this.currentCollisionIndex === 0
        ? this.collisionInterval - this.rotationDegreeOffset / 360
        : this.collisionInterval
    if (this.lastCollisionTime + interval < timestamp) {
      this.lastCollisionTime = timestamp
      this.currentCollisionIndex += 1
      onCollision?.(null)
    }
  }

  reset() {
    this.collisionInterval = null
    this.currentCollisionIndex = 0
    this.lastCollisionTime = 0
  }
}

interface DetectorOptions {
  sliceDegree: number
  rotationDegree: number
  rotationDegreeOffset: number
  continuous?: boolean
  speed?: number
  onCollision?: CollisionHandler
}

export class CollisionDetector {
  private calculator = new CollisionCalculator()
  private continuous = new ContinuousCollisionCalculator()
  private rafId: number | null = null
  private startedAt = 0
  private isContinuous = false
  onCollision: CollisionHandler | null = null
  private getRotationZ: () => number | null = () => null

  attach(getRotationZ: () => number | null) {
    this.getRotationZ = getRotationZ
  }

  prepare(options: DetectorOptions) {
    this.stop()
    this.isContinuous = Boolean(options.continuous)
    this.onCollision = options.onCollision ?? null
    if (this.isContinuous) {
      this.continuous.reset()
      this.continuous.calculateCollisionInterval(
        options.sliceDegree,
        options.rotationDegreeOffset,
        options.rotationDegree,
        options.speed ?? 4,
      )
    } else {
      this.calculator.reset()
      this.calculator.calculateCollisionDegrees(
        options.sliceDegree,
        options.rotationDegreeOffset,
        options.rotationDegree,
      )
    }
  }

  start() {
    this.stop()
    this.startedAt = performance.now()
    this.continuous.lastCollisionTime = 0
    const tick = (now: number) => {
      if (this.isContinuous) {
        this.continuous.calculateCollisionsIfNeeded((now - this.startedAt) / 1000, this.onCollision ?? undefined)
      } else {
        this.calculator.calculateCollisionsIfNeeded(this.getRotationZ(), this.onCollision ?? undefined)
      }
      this.rafId = requestAnimationFrame(tick)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  stop() {
    if (this.rafId != null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }
}

export class SpinAnimator {
  currentRotationPosition: number | null = null
  private animation: Animation | null = null
  private element: HTMLElement | null = null
  private continuousTimeout: number | null = null
  readonly edgeDetector = new CollisionDetector()

  attach(element: HTMLElement) {
    this.element = element
    const getRotationZ = () => {
      if (!this.element) return null
      return toRad(getCssRotationDegrees(this.element))
    }
    this.edgeDetector.attach(getRotationZ)
  }

  addRotationAnimation(options: {
    fullRotationsCount: number
    /** Duration in milliseconds. */
    animationDurationMs: number
    rotationOffset?: number
    onFinished?: (finished: boolean) => void
    onEdgeCollision?: CollisionHandler
    sliceDegree?: number
    edgeOffset?: number
    detectEdge?: boolean
  }) {
    if (!this.element) return
    const rotationOffset = options.rotationOffset ?? 0
    this.currentRotationPosition = rotationOffset
    const rotation = options.fullRotationsCount * 360 + rotationOffset
    this.prepareEdgeDetector({
      sliceDegree: options.sliceDegree ?? 0,
      rotationDegree: rotation,
      detectEdge: options.detectEdge,
      edgeOffset: options.edgeOffset,
      onEdgeCollision: options.onEdgeCollision,
    })

    this.animation = this.element.animate(
      [{ transform: 'rotate(0deg)' }, { transform: `rotate(${rotation}deg)` }],
      {
        duration: options.animationDurationMs,
        easing: SPIN_EASING,
        fill: 'forwards',
      },
    )

    this.startEdgeDetector(options.detectEdge)
    this.animation.finished
      .then(() => {
        this.stopEdgeDetector()
        options.onFinished?.(true)
      })
      .catch(() => {
        this.stopEdgeDetector()
        options.onFinished?.(false)
      })
  }

  addIndefiniteRotationAnimation(options: {
    speed?: number
    onEdgeCollision?: CollisionHandler
    sliceDegree?: number
    edgeOffset?: number
    detectEdge?: boolean
  }) {
    if (!this.element) return
    const speed = options.speed ?? 1
    this.prepareEdgeDetector({
      sliceDegree: options.sliceDegree ?? 0,
      rotationDegree: 360,
      detectEdge: options.detectEdge,
      edgeOffset: options.edgeOffset,
      onEdgeCollision: options.onEdgeCollision,
      continuous: true,
      speed,
    })
    this.animation = this.element.animate(
      [{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * speed}deg)` }],
      {
        duration: 1000,
        iterations: Infinity,
        easing: 'linear',
      },
    )
    this.startEdgeDetector(options.detectEdge)
  }

  stop() {
    if (this.continuousTimeout != null) {
      window.clearTimeout(this.continuousTimeout)
      this.continuousTimeout = null
    }
    this.animation?.cancel()
    this.animation = null
    this.stopEdgeDetector()
  }

  /** Schedule a callback after `durationMs` milliseconds. */
  schedule(callback: () => void, durationMs: number) {
    if (this.continuousTimeout != null) {
      window.clearTimeout(this.continuousTimeout)
    }
    this.continuousTimeout = window.setTimeout(callback, durationMs)
  }

  resetRotationPosition() {
    this.currentRotationPosition = null
  }

  private prepareEdgeDetector(options: {
    sliceDegree: number
    rotationDegree: number
    detectEdge?: boolean
    edgeOffset?: number
    onEdgeCollision?: CollisionHandler
    continuous?: boolean
    speed?: number
  }) {
    if (!options.detectEdge) return
    this.edgeDetector.prepare({
      sliceDegree: options.sliceDegree,
      rotationDegree: options.rotationDegree,
      rotationDegreeOffset: options.edgeOffset ?? options.sliceDegree / 2,
      continuous: options.continuous,
      speed: options.speed,
      onCollision: options.onEdgeCollision,
    })
  }

  private startEdgeDetector(detectEdge?: boolean) {
    if (detectEdge) this.edgeDetector.start()
  }

  private stopEdgeDetector() {
    this.edgeDetector.stop()
  }
}
