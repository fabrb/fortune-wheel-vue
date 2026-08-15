<script setup lang="ts">
import { computed, ref } from 'vue'
import {
	FortuneWheel,
	amountTextPreferences,
	defaultConfiguration,
	textContent,
	type AudioFile,
	type CollisionEffect,
	type FortuneWheelExposed,
	type PinPlacement,
	type Position,
	type SFWConfiguration,
	type Slice,
	type TextOrientation,
} from 'fortune-wheel-vue'

const wheel = ref<FortuneWheelExposed | null>(null)
const clickUrl = createClickUrl()
const logs = ref<string[]>([])
const edgeOn = ref(true)
const bounceOn = ref(true)
const hapticOn = ref(true)
const soundOn = ref(true)
const tapOn = ref(false)
const useAssets = ref(true)
const spinning = ref(false)
const pinPosition = ref<Position>('bottom')
const pinPlacement = ref<PinPlacement>('outside')
const textOrientation = ref<TextOrientation>('tangential')
const forcedEnabled = ref(false)
const forcedIndex = ref(0)
const durationMs = ref(5000)

const prizes = [
	{ label: '100', category: 'prize' as const },
	{ label: 'XXX', category: 'noPrize' as const },
	{ label: '500', category: 'prize' as const },
	{ label: 'XXX', category: 'noPrize' as const },
	{ label: '1000', category: 'prize' as const },
	{ label: 'XXX', category: 'noPrize' as const },
	{ label: '50', category: 'prize' as const },
	{ label: 'XXX', category: 'noPrize' as const },
]

const configuration = computed<SFWConfiguration>(() => {
	const config = structuredClone(defaultConfiguration)
	config.wheelPreferences.startPosition = pinPosition.value
	config.pinPreferences = {
		...config.pinPreferences!,
		position: pinPosition.value,
		placement: pinPlacement.value,
		radialOffset: pinPlacement.value === 'outside' ? 8 : 24,
	}

	if (useAssets.value) {
		config.wheelPreferences.slicePreferences.backgroundImagesByCategory = {
			prize: '/slice-prize.svg',
			noPrize: '/slice-no-prize.svg',
		}
		config.wheelPreferences.slicePreferences.dividerImage = {
			source: '/divider.svg',
			width: 8,
			innerOffset: 40,
			outerOffset: 4,
		}
		config.wheelPreferences.circlePreferences.image = {
			source: '/border.svg',
			thickness: 18,
			contentMode: 'aspectFill',
		}
		config.wheelPreferences.circlePreferences.strokeWidth = 0
		config.wheelPreferences.centerCirclePreferences = {
			radius: 42,
			image: '/center.svg',
			strokeWidth: 2,
			strokeColor: '#111827',
		}
	}

	return config
})

const slices = computed<Slice[]>(() =>
	prizes.map((prize) => ({
		category: prize.category,
		contents: [
			textContent(prize.label, {
				...amountTextPreferences,
				orientation: textOrientation.value,
				isCurved: textOrientation.value === 'tangential' || textOrientation.value === 'horizontal',
				maxWidth: textOrientation.value === 'radial' || textOrientation.value === 'vertical' ? 120 : undefined,
				numberOfLines: textOrientation.value === 'radial' || textOrientation.value === 'vertical' ? 2 : 1,
			}),
		],
	})),
)

const collisionEffect = computed<CollisionEffect | null>(() =>
	bounceOn.value ? { force: 8, angle: 20 } : null,
)

const clickSound = computed<AudioFile | null>(() => (soundOn.value ? { url: clickUrl } : null))

const forcedResultIndex = computed(() => (forcedEnabled.value ? forcedIndex.value : null))

function log(message: string) {
	logs.value = [`${new Date().toLocaleTimeString()} ${message}`, ...logs.value].slice(0, 12)
}

function spin() {
	if (spinning.value) return
	spinning.value = true
	const index = forcedEnabled.value
		? forcedIndex.value
		: Math.floor(Math.random() * prizes.length)
	log(`girando para o índice ${index} (${prizes[index]?.label})`)
	wheel.value?.startRotationAnimation({
		finishIndex: index,
		fullRotationsCount: 13,
		animationDurationMs: durationMs.value,
	})
}

function spinContinuousThenStop() {
	if (spinning.value) return
	spinning.value = true
	const index = forcedEnabled.value
		? forcedIndex.value
		: Math.floor(Math.random() * prizes.length)
	log(`giro contínuo e parada no índice ${index}`)
	wheel.value?.startRotationAnimation({
		finishIndex: index,
		continuousRotationDurationMs: 2000,
		continuousRotationSpeed: 4,
		animationDurationMs: durationMs.value,
	})
}

function spinForever() {
	spinning.value = true
	log('giro contínuo')
	wheel.value?.startContinuousRotationAnimation(4)
}

function stop() {
	wheel.value?.stopRotation()
	spinning.value = false
	log('parado')
}

function onFinished(finished: boolean, index: number | null) {
	spinning.value = false
	if (finished) {
		const label = index != null ? prizes[index]?.label : '?'
		log(`parou em ${label} (índice ${index})`)
	}
}

function createClickUrl(): string {
	const sampleRate = 44100
	const duration = 0.04
	const length = Math.floor(sampleRate * duration)
	const buffer = new ArrayBuffer(44 + length * 2)
	const view = new DataView(buffer)
	const writeString = (offset: number, value: string) => {
		for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i))
	}
	writeString(0, 'RIFF')
	view.setUint32(4, 36 + length * 2, true)
	writeString(8, 'WAVE')
	writeString(12, 'fmt ')
	view.setUint32(16, 16, true)
	view.setUint16(20, 1, true)
	view.setUint16(22, 1, true)
	view.setUint32(24, sampleRate, true)
	view.setUint32(28, sampleRate * 2, true)
	view.setUint16(32, 2, true)
	view.setUint16(34, 16, true)
	writeString(36, 'data')
	view.setUint32(40, length * 2, true)
	for (let i = 0; i < length; i += 1) {
		const t = i / sampleRate
		const sample = Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 70)
		view.setInt16(44 + i * 2, sample * 0x7fff, true)
	}
	return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
}
</script>

<template>
	<div class="page">
		<h1>Fortune Wheel Vue</h1>
		<p class="subtitle">Playground com personalização visual e resultado forçado</p>

		<div class="stage">
			<FortuneWheel ref="wheel" :slices="slices" :configuration="configuration" :size="360" pin-image="/pin.svg"
				spin-title="SPIN" :forced-result-index="forcedResultIndex" :edge-collision-detection-on="edgeOn"
				:edge-collision-sound="clickSound" :impact-feedback-on="hapticOn"
				:pin-image-view-collision-effect="collisionEffect" :wheel-tap-gesture-on="tapOn" @spin-button-tap="spin"
				@edge-collision="(progress) => log(`edge ${progress ?? 'tick'}`)"
				@wheel-tap="(index) => log(`tap fatia ${index}`)" @finished="onFinished" />
		</div>

		<div class="controls">
			<button type="button" @click="spin">Girar até um índice</button>
			<button type="button" @click="spinContinuousThenStop">Contínuo + parar</button>
			<button type="button" @click="spinForever">Girar sem parar</button>
			<button type="button" @click="stop">Parar</button>
		</div>

		<div class="grid">
			<label>
				Posição do pino
				<select v-model="pinPosition">
					<option value="top">top</option>
					<option value="right">right</option>
					<option value="bottom">bottom</option>
					<option value="left">left</option>
				</select>
			</label>
			<label>
				Placement do pino
				<select v-model="pinPlacement">
					<option value="outside">outside</option>
					<option value="inside">inside</option>
				</select>
			</label>
			<label>
				Orientação do texto
				<select v-model="textOrientation">
					<option value="tangential">tangential</option>
					<option value="radial">radial (perpendicular)</option>
				</select>
			</label>
			<label>
				Duração (ms)
				<input v-model.number="durationMs" type="number" min="500" step="100" />
			</label>
			<label>
				Índice forçado
				<input v-model.number="forcedIndex" type="number" min="0" :max="prizes.length - 1" />
			</label>
		</div>

		<div class="toggles">
			<label><input v-model="edgeOn" type="checkbox" /> Colisão de borda</label>
			<label><input v-model="bounceOn" type="checkbox" /> Bounce do pino</label>
			<label><input v-model="soundOn" type="checkbox" /> Som</label>
			<label><input v-model="hapticOn" type="checkbox" /> Vibração</label>
			<label><input v-model="tapOn" type="checkbox" /> Tap na roda</label>
			<label><input v-model="useAssets" type="checkbox" /> Assets SVG</label>
			<label><input v-model="forcedEnabled" type="checkbox" /> Forçar resultado</label>
		</div>

		<pre class="log">{{ logs.join('\n') || 'eventos aparecerão aqui' }}</pre>
	</div>
</template>

<style>
:root {
	font-family: system-ui, sans-serif;
	color: #111;
	background: #f4f4f5;
}

body {
	margin: 0;
}

.page {
	max-width: 760px;
	margin: 0 auto;
	padding: 24px 16px 48px;
}

h1 {
	margin: 0 0 4px;
}

.subtitle {
	margin: 0 0 24px;
	color: #555;
}

.stage {
	display: flex;
	justify-content: center;
	padding: 48px 0 16px;
}

.controls,
.toggles,
.grid {
	display: flex;
	flex-wrap: wrap;
	gap: 8px 16px;
	margin: 12px 0;
}

.grid label {
	display: flex;
	flex-direction: column;
	gap: 4px;
	font-size: 13px;
}

.grid select,
.grid input {
	min-width: 140px;
	padding: 6px 8px;
	border: 1px solid #d4d4d8;
	border-radius: 6px;
}

button {
	border: 0;
	background: #111;
	color: #fff;
	border-radius: 8px;
	padding: 8px 12px;
	cursor: pointer;
}

.log {
	background: #111;
	color: #d4d4d8;
	padding: 12px;
	border-radius: 8px;
	min-height: 140px;
	overflow: auto;
}
</style>
