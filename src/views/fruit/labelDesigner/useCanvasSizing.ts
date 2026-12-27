import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  LABEL_HEIGHT_MM,
  LABEL_SIZE_PRESETS,
  LABEL_WIDTH_MM,
  MAX_LABEL_HEIGHT_MM,
  MAX_LABEL_WIDTH_MM
} from '@/api/fruit/labelTemplate'
import { PX_PER_MM, clampElement, type LabelTemplateJson } from './labelDesignerUtils'

/** 画布尺寸预设与自适应缩放：中间画布不滚动，按可用空间自动适配 */
export function useCanvasSizing(templateJson: LabelTemplateJson, canvasContainerRef: Ref<HTMLElement | null>) {
  const zoom = ref(1)
  const userZoom = ref(1)
  const fitZoom = ref(1)
  const sizePreset = ref(`${LABEL_WIDTH_MM}x${LABEL_HEIGHT_MM}`)
  const customWidth = ref(LABEL_WIDTH_MM)
  const customHeight = ref(LABEL_HEIGHT_MM)
  const printPageStyle = computed(
    () => `@media print { @page { size: ${templateJson.width}mm ${templateJson.height}mm; margin: 0; } }`
  )

  watch([fitZoom, userZoom], ([fit, user]) => {
    zoom.value = fit * user
  }, { immediate: true })

  // 打印 @page 纸张尺寸跟随当前画布尺寸（动态注入 head，避免使用模板内 style 标签）
  watch(printPageStyle, (css) => {
    let styleEl = document.getElementById('fruit-label-page-style') as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = 'fruit-label-page-style'
      document.head.appendChild(styleEl)
    }
    styleEl.textContent = css
  }, { immediate: true })

  function updateFitZoom() {
    const box = canvasContainerRef.value
    if (!box) return
    // 与 .canvas-scroll 的 8px padding 对齐，只预留 16px 边距，尽量让画布铺满可用空间
    const availableW = Math.max(120, box.clientWidth - 16)
    const availableH = Math.max(120, box.clientHeight - 16)
    fitZoom.value = Math.min(
      availableW / (templateJson.width * PX_PER_MM),
      availableH / (templateJson.height * PX_PER_MM),
      1.25
    )
  }

  function onSizePresetChange(value: string) {
    if (value === 'custom') {
      customWidth.value = templateJson.width
      customHeight.value = templateJson.height
      return
    }
    const [w, h] = value.split('x').map(Number)
    applyCanvasSize(w, h)
  }

  function applyCanvasSize(width = customWidth.value, height = customHeight.value) {
    if (!width || !height || width < 20 || height < 20 || width > MAX_LABEL_WIDTH_MM || height > MAX_LABEL_HEIGHT_MM) {
      ElMessage.warning(`画布尺寸须在 20~${MAX_LABEL_WIDTH_MM}mm 范围内`)
      return
    }
    templateJson.width = width
    templateJson.height = height
    templateJson.elements = templateJson.elements.map((e) => clampElement(e, width, height))
    customWidth.value = width
    customHeight.value = height
    sizePreset.value = LABEL_SIZE_PRESETS.some((p) => p.width === width && p.height === height)
      ? `${width}x${height}` : 'custom'
    updateFitZoom()
  }

  function syncSizePreset() {
    const matched = LABEL_SIZE_PRESETS.some((p) => p.width === templateJson.width && p.height === templateJson.height)
    sizePreset.value = matched ? `${templateJson.width}x${templateJson.height}` : 'custom'
    customWidth.value = templateJson.width
    customHeight.value = templateJson.height
    updateFitZoom()
  }

  let observer: ResizeObserver | null = null
  onMounted(() => {
    updateFitZoom()
    if (canvasContainerRef.value && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updateFitZoom())
      observer.observe(canvasContainerRef.value)
    }
  })
  onBeforeUnmount(() => observer?.disconnect())

  return {
    zoom, fitZoom, userZoom, sizePreset, customWidth, customHeight, printPageStyle,
    onSizePresetChange, applyCanvasSize, syncSizePreset, updateFitZoom
  }
}
