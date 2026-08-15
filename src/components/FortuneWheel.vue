<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  AudioFile,
  CollisionEffect,
  PinPlacement,
  Position,
  RotateOptions,
  SFWConfiguration,
  Slice,
  StartRotationAnimationOptions,
} from '../types'
import {
  DEFAULT_CONTINUOUS_SPEED,
  DEFAULT_ANIMATION_DURATION_MS,
  DEFAULT_FULL_ROTATIONS,
  DEFAULT_LAYER_INSETS,
  resolveAnimationDurationMs,
  resolveContinuousDurationMs,
  resolveFinishIndex,
} from '../types'
import { collectWheelImageSources, drawWheel, getWheelMetrics } from '../drawing/wheelRenderer'
import { loadImage } from '../utils/imageCache'
import { SpinAnimator } from '../animation/spinAnimator'
import { bouncePin, playSound, prepareSound, vibrateIfNeeded } from '../audio'
import {
  indexFromAngle,
  rotationForIndex,
  sliceDegree as computeSliceDegree,
  startAngleOffset,
  tapAngle,
} from '../math'

const props = withDefaults(
  defineProps<{
    slices: Slice[]
    configuration: SFWConfiguration
    size?: number
    pinImage?: string
    spinImage?: string
    spinBackgroundImage?: string
    spinTitle?: string
    isPinHidden?: boolean
    isSpinHidden?: boolean
    isSpinEnabled?: boolean
    wheelTapGestureOn?: boolean
    edgeCollisionDetectionOn?: boolean
    edgeCollisionSound?: AudioFile | null
    impactFeedbackOn?: boolean
    pinImageViewCollisionEffect?: CollisionEffect | null
    /** When set, the next spin lands on this index (does not auto-start). */
    forcedResultIndex?: number | null
  }>(),
  {
    size: 320,
    isPinHidden: false,
    isSpinHidden: false,
    isSpinEnabled: true,
    wheelTapGestureOn: false,
    edgeCollisionDetectionOn: false,
    impactFeedbackOn: false,
    forcedResultIndex: null,
  },
)

const emit = defineEmits<{
  spinButtonTap: []
  edgeCollision: [progress: number | null]
  wheelTap: [index: number]
  finished: [finished: boolean, index: number | null]
}>()

const rootRef = ref<HTMLElement | null>(null)
const wheelRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const pinRef = ref<HTMLElement | null>(null)
const animator = new SpinAnimator()
let drawing = false
let pendingDraw = false
let lastFinishIndex: number | null = null

const pinPreferences = computed(() => props.configuration.pinPreferences)
const spinPreferences = computed(() => props.configuration.spinButtonPreferences)
const sliceDegree = computed(() => computeSliceDegree(props.slices.length))
const metrics = computed(() => getWheelMetrics(props.size, props.configuration))

const wheelStyle = computed(() => {
  const insets = props.configuration.wheelPreferences.layerInsets ?? DEFAULT_LAYER_INSETS
  return {
    width: `${metrics.value.canvasWidth}px`,
    height: `${metrics.value.canvasHeight}px`,
    marginLeft: `${insets.left}px`,
    marginTop: `${insets.top}px`,
  }
})

function pinRotation(position: Position, placement: PinPlacement): string {
  // Asset tip points up by default. Outside pins tip toward the wheel center;
  // inside pins tip toward the outer rim.
  if (placement === 'outside') {
    switch (position) {
      case 'top':
        return 'rotate(180deg)'
      case 'bottom':
        return 'rotate(0deg)'
      case 'left':
        return 'rotate(90deg)'
      case 'right':
        return 'rotate(-90deg)'
    }
  }
  switch (position) {
    case 'top':
      return 'rotate(0deg)'
    case 'bottom':
      return 'rotate(180deg)'
    case 'left':
      return 'rotate(-90deg)'
    case 'right':
      return 'rotate(90deg)'
  }
}

const pinStyle = computed(() => {
  const pin = pinPreferences.value
  if (!pin) return {}

  const placement: PinPlacement = pin.placement ?? 'outside'
  const radial =
    pin.radialOffset ??
    pin.verticalOffset ??
    (placement === 'outside' ? 0 : Math.max(0, props.size / 2 - (pin.size.height ?? 0) - 8))
  const tangential = pin.tangentialOffset ?? pin.horizontalOffset ?? 0
  const width = pin.size.width
  const height = pin.size.height

  const style: Record<string, string> = {
    width: `${width}px`,
    height: `${height}px`,
    backgroundColor: pin.backgroundColor ?? 'transparent',
    transform: pinRotation(pin.position, placement),
    transformOrigin: 'center center',
  }

  if (pin.tintColor) {
    style.filter = `drop-shadow(0 0 0 ${pin.tintColor})`
  }

  // Anchor tip on the circumference, then offset radially by placement.
  switch (pin.position) {
    case 'top': {
      style.left = `calc(50% + ${tangential}px)`
      style.marginLeft = `${-width / 2}px`
      if (placement === 'outside') {
        style.top = `${-height - radial}px`
      } else {
        style.top = `${radial}px`
      }
      break
    }
    case 'bottom': {
      style.left = `calc(50% + ${tangential}px)`
      style.marginLeft = `${-width / 2}px`
      if (placement === 'outside') {
        style.top = `${props.size + radial}px`
      } else {
        style.top = `${props.size - height - radial}px`
      }
      break
    }
    case 'left': {
      style.top = `calc(50% + ${tangential}px)`
      style.marginTop = `${-height / 2}px`
      if (placement === 'outside') {
        style.left = `${-height - radial}px`
      } else {
        style.left = `${radial}px`
      }
      break
    }
    case 'right': {
      style.top = `calc(50% + ${tangential}px)`
      style.marginTop = `${-height / 2}px`
      if (placement === 'outside') {
        style.left = `${props.size + radial}px`
      } else {
        style.left = `${props.size - height - radial}px`
      }
      break
    }
  }

  return style
})

const spinStyle = computed(() => {
  const spin = spinPreferences.value
  if (!spin) return {}
  const font = spin.font
  return {
    width: `${spin.size.width}px`,
    height: `${spin.size.height}px`,
    marginLeft: `${spin.horizontalOffset ?? 0}px`,
    marginTop: `${spin.verticalOffset ?? 0}px`,
    borderRadius: `${spin.cornerRadius ?? 0}px`,
    borderWidth: `${spin.cornerWidth ?? 0}px`,
    borderStyle: (spin.cornerWidth ?? 0) > 0 ? 'solid' : 'none',
    borderColor: spin.cornerColor ?? 'transparent',
    backgroundColor: spin.backgroundColor ?? 'transparent',
    color: props.isSpinEnabled ? (spin.textColor ?? '#000000') : (spin.disabledTextColor ?? '#000000'),
    fontFamily: font?.family,
    fontSize: font ? `${font.size}px` : undefined,
    fontWeight: font?.weight != null ? String(font.weight) : undefined,
    backgroundImage: props.spinBackgroundImage ? `url(${props.spinBackgroundImage})` : undefined,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  }
})

function collisionOptions() {
  return {
    sliceDegree: sliceDegree.value,
    detectEdge: props.edgeCollisionDetectionOn,
    edgeOffset: sliceDegree.value / 2 + (props.configuration.wheelPreferences.imageAnchor?.rotationDegreeOffset ?? 0),
    onEdgeCollision: (progress: number | null) => impactIfNeeded(progress),
  }
}

function impactIfNeeded(progress: number | null) {
  const effect = props.pinImageViewCollisionEffect
  if (effect) {
    bouncePin(pinRef.value, effect.force ?? 10, effect.angle ?? 30)
  }
  playSound('edgeCollision')
  vibrateIfNeeded(props.impactFeedbackOn)
  emit('edgeCollision', progress)
}

async function renderWheel() {
  const canvas = canvasRef.value
  if (!canvas) return
  if (drawing) {
    pendingDraw = true
    return
  }
  drawing = true
  try {
    const sources = collectWheelImageSources(props.slices, props.configuration)
    await Promise.all(sources.map((src) => loadImage(src).catch(() => null)))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    const { canvasWidth, canvasHeight } = metrics.value
    canvas.width = canvasWidth * dpr
    canvas.height = canvasHeight * dpr
    canvas.style.width = `${canvasWidth}px`
    canvas.style.height = `${canvasHeight}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawWheel(ctx, props.size, props.slices, props.configuration)
  } finally {
    drawing = false
    if (pendingDraw) {
      pendingDraw = false
      void renderWheel()
    }
  }
}

function resolveTargetIndex(options: StartRotationAnimationOptions | RotateOptions): number | null {
  return resolveFinishIndex({
    forcedResultIndex: props.forcedResultIndex,
    finishIndex: 'finishIndex' in options ? options.finishIndex : 'toIndex' in options ? options.toIndex : undefined,
    sliceCount: props.slices.length,
  })
}

function startRotationAnimation(options: StartRotationAnimationOptions = {}) {
  const finishIndex = resolveTargetIndex(options)
  const continuousMs = resolveContinuousDurationMs(options)
  const speed = options.continuousRotationSpeed ?? DEFAULT_CONTINUOUS_SPEED
  const fullRotationsCount = options.fullRotationsCount ?? DEFAULT_FULL_ROTATIONS
  const animationDurationMs = resolveAnimationDurationMs({
    animationDurationMs: options.animationDurationMs,
    animationDuration: options.animationDuration,
    fallbackMs: DEFAULT_ANIMATION_DURATION_MS,
  })
  const extraOffset = options.rotationOffset ?? 0

  const runDeceleration = (index: number | null) => {
    lastFinishIndex = index
    const rotationOffset =
      index != null ? rotationForIndex(index, props.slices.length) + extraOffset : extraOffset
    animator.stop()
    animator.addRotationAnimation({
      fullRotationsCount,
      animationDurationMs,
      rotationOffset,
      onFinished: (finished) => emit('finished', finished, lastFinishIndex),
      ...collisionOptions(),
    })
  }

  if (continuousMs != null && finishIndex != null) {
    lastFinishIndex = finishIndex
    startContinuousRotationAnimation(speed)
    animator.schedule(() => {
      runDeceleration(finishIndex)
    }, continuousMs)
    return
  }

  if (finishIndex != null || options.rotationOffset != null) {
    runDeceleration(finishIndex)
  }
}

function startContinuousRotationAnimation(speed = DEFAULT_CONTINUOUS_SPEED) {
  animator.stop()
  lastFinishIndex = null
  animator.addIndefiniteRotationAnimation({
    speed,
    ...collisionOptions(),
  })
}

function rotate(options: RotateOptions) {
  animator.stop()
  const index = resolveTargetIndex(options)
  const rotationOffset =
    index != null ? rotationForIndex(index, props.slices.length) : (options.rotationOffset ?? 0)
  if (animator.currentRotationPosition === rotationOffset) return
  lastFinishIndex = index
  animator.addRotationAnimation({
    fullRotationsCount: 0,
    animationDurationMs: resolveAnimationDurationMs({
      animationDurationMs: options.animationDurationMs,
      animationDuration: options.animationDuration,
      fallbackMs: 0.01,
    }),
    rotationOffset,
  })
}

function stopRotation() {
  animator.stop()
}

function onWheelClick(event: MouseEvent) {
  if (!props.wheelTapGestureOn || !wheelRef.value) return
  const rect = wheelRef.value.getBoundingClientRect()
  const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  const angle = tapAngle(
    { x: event.clientX, y: event.clientY },
    center,
    startAngleOffset(props.configuration.wheelPreferences.startPosition),
    animator.currentRotationPosition ?? 0,
  )
  emit('wheelTap', indexFromAngle(angle, sliceDegree.value, props.slices.length))
}

watch(
  () => [props.slices, props.configuration, props.size],
  () => {
    animator.resetRotationPosition()
    void renderWheel()
  },
  { deep: true },
)

watch(
  () => props.edgeCollisionSound,
  (file) => prepareSound(file ?? null, 'edgeCollision'),
  { immediate: true },
)

onMounted(async () => {
  await nextTick()
  if (wheelRef.value) animator.attach(wheelRef.value)
  await renderWheel()
})

onBeforeUnmount(() => {
  animator.stop()
})

defineExpose({
  startRotationAnimation,
  startContinuousRotationAnimation,
  rotate,
  stopRotation,
})
</script>

<template>
  <div
    ref="rootRef"
    class="sfw"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <div
      ref="wheelRef"
      class="sfw__wheel"
      :style="wheelStyle"
      @click="onWheelClick"
    >
      <canvas ref="canvasRef" class="sfw__canvas" />
    </div>

    <div
      v-if="!isPinHidden && pinPreferences"
      class="sfw__pin"
      :style="pinStyle"
    >
      <div ref="pinRef" class="sfw__pin-inner">
        <img v-if="pinImage" class="sfw__pin-image" :src="pinImage" alt="" />
        <span v-else class="sfw__pin-default" />
      </div>
    </div>

    <button
      v-if="!isSpinHidden && spinPreferences"
      class="sfw__spin"
      type="button"
      :style="spinStyle"
      :disabled="!isSpinEnabled"
      @click="emit('spinButtonTap')"
    >
      <img v-if="spinImage" class="sfw__spin-image" :src="spinImage" alt="" />
      <span v-else>{{ spinTitle }}</span>
    </button>
  </div>
</template>

<style scoped>
.sfw {
  position: relative;
  display: inline-block;
  overflow: visible;
  user-select: none;
}

.sfw__wheel {
  position: absolute;
  left: 0;
  top: 0;
  will-change: transform;
}

.sfw__canvas {
  display: block;
}

.sfw__pin {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sfw__pin-inner {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sfw__pin-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.sfw__pin-default {
  width: 0;
  height: 0;
  border-left: 6px solid transparent;
  border-right: 6px solid transparent;
  border-bottom: 24px solid #e53935;
}

.sfw__spin {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  overflow: hidden;
}

.sfw__spin:disabled {
  cursor: default;
  opacity: 0.6;
}

.sfw__spin-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
