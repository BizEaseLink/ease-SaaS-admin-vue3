<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { renderBarcodeCanvas, renderQrCodeCanvas } from './codeGraphics'

/** 标签条码/二维码真实图形：设计器与打印预览共用，内容为真实可扫码图形 */
const props = defineProps<{
  type: 'BARCODE' | 'QRCODE'
  value?: string
  caption?: string
  fontSize?: number
  showCaption?: boolean
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const hasCode = ref(false)
let drawSeq = 0

async function redraw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const seq = ++drawSeq
  const text = String(props.value ?? '').trim()
  if (!text) {
    hasCode.value = false
    canvas.width = 0
    canvas.height = 0
    return
  }
  if (props.type === 'BARCODE') {
    hasCode.value = renderBarcodeCanvas(canvas, text, { height: 56, displayValue: false })
  } else {
    const ok = await renderQrCodeCanvas(canvas, text, { width: 120 })
    if (seq !== drawSeq) return
    hasCode.value = ok
  }
}

watch(() => [props.type, props.value], redraw, { flush: 'post' })
onMounted(redraw)
</script>

<template>
  <div class="code-graphic">
    <div class="code-graphic-body">
      <canvas v-show="hasCode" ref="canvasRef" class="code-canvas"></canvas>
    </div>
    <div v-show="!hasCode" class="code-placeholder">
      {{ type === 'BARCODE' ? '条码' : '二维码' }}
    </div>
    <span v-if="showCaption !== false && caption" class="barcode-text" :style="{ fontSize: `${fontSize || 8}px` }">{{ caption }}</span>
  </div>
</template>

<style scoped>
.code-graphic {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.code-graphic-body {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.code-canvas {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  image-rendering: pixelated;
}
.code-placeholder {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-placeholder);
  font-size: 10px;
}
.barcode-text {
  flex: none;
  max-width: 100%;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #000;
}
</style>
