import { MANUAL_FIELD_PREFIX, type ManualFormField } from '@/api/fruit/labelTemplate'
import { resolveFieldLabel } from '../../labelDesigner/labelDesignerUtils'
import { drawCodeFitted, renderBarcodeCanvas, renderQrCodeCanvas } from '../../labelDesigner/codeGraphics'
import type { MonochromeBitmap, ThermalLabelInput } from './types'

const MM_PER_INCH = 25.4
const CSS_DPI = 96

function pxPerMm(dpi: number): number {
  return dpi / MM_PER_INCH
}

function fontSizeToPx(fontSize: number | undefined, dpi: number): number {
  return Math.max(6, (fontSize || 10) * dpi / CSS_DPI)
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 真实 CODE128 一维码（JsBarcode），按目标 dpi 等比缩放，避免拉伸导致不可扫 */
function drawBarcode(
  ctx: CanvasRenderingContext2D,
  boxX: number, boxY: number, boxW: number, boxH: number,
  text: string, dpi: number
) {
  const caption = String(text || '')
  const captionH = caption ? Math.min(boxH * 0.22, fontSizeToPx(8, dpi)) : 0
  const barH = Math.max(4, boxH - captionH - 2)
  const temp = document.createElement('canvas')
  const ok = renderBarcodeCanvas(temp, caption, { dpi, height: Math.round(barH), displayValue: false })
  if (ok) {
    drawCodeFitted(ctx, temp, boxX + 2, boxY + 1, Math.max(4, boxW - 4), Math.max(2, barH - 2))
  }
  if (caption) {
    ctx.fillStyle = '#000'
    ctx.font = `${fontSizeToPx(8, dpi)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(caption, boxX + boxW / 2, boxY + boxH, boxW - 4)
  }
}

/** 真实二维码（qrcode），按目标 dpi 等比缩放 */
async function drawQrCode(
  ctx: CanvasRenderingContext2D,
  boxX: number, boxY: number, boxW: number, boxH: number,
  text: string, dpi: number
) {
  const caption = String(text || '')
  const captionH = caption ? Math.min(boxH * 0.2, fontSizeToPx(8, dpi)) : 0
  const size = Math.max(8, Math.min(boxW, boxH - captionH - 2))
  const temp = document.createElement('canvas')
  const ok = await renderQrCodeCanvas(temp, caption, { width: Math.round(size * 2) })
  if (ok) {
    drawCodeFitted(ctx, temp, boxX + (boxW - size) / 2, boxY, size, size)
  }
  if (caption) {
    ctx.fillStyle = '#000'
    ctx.font = `${fontSizeToPx(8, dpi)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(caption, boxX + boxW / 2, boxY + boxH, boxW - 4)
  }
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string, x: number, y: number, maxWidth: number, boxHeight: number, lineHeight: number
) {
  const lines: string[] = []
  let current = ''
  for (const ch of text) {
    const candidate = current + ch
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current)
      current = ch
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  const visible = lines.slice(0, Math.max(1, Math.floor(boxHeight / lineHeight)))
  visible.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight)
  })
}

/** 将标签模板与最终数据渲染成指定 dpi 的 1bit 黑白位图 */
export async function rasterizeLabel(
  input: ThermalLabelInput,
  dpi: number,
  paperWidthMm?: number
): Promise<MonochromeBitmap> {
  const { template, data } = input
  const baseWidthMm = template.width || 80
  const baseHeightMm = template.height || 90
  // ESC 小票纸按纸宽等比缩放，避免标签纸内容被裁切
  const scale = paperWidthMm && paperWidthMm > 0 ? paperWidthMm / baseWidthMm : 1
  const widthMm = baseWidthMm * scale
  const heightMm = baseHeightMm * scale
  const ppm = pxPerMm(dpi)
  const widthPx = Math.max(8, Math.round(widthMm * ppm))
  const heightPx = Math.max(8, Math.round(heightMm * ppm))

  const canvas = document.createElement('canvas')
  canvas.width = widthPx
  canvas.height = heightPx
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('无法创建标签画布，浏览器不支持 Canvas 2D')

  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, widthPx, heightPx)
  ctx.fillStyle = '#000'
  ctx.strokeStyle = '#000'

  const manualFields = (template.manualFields || []) as ManualFormField[]
  for (const el of template.elements || []) {
    const x = (el.x || 0) * ppm * scale
    const y = (el.y || 0) * ppm * scale
    const w = (el.w || 0) * ppm * scale
    const h = (el.h || 0) * ppm * scale
    const fontSize = fontSizeToPx((el.fontSize || 10) * scale, dpi)
    const labelFontSize = fontSizeToPx((el.labelFontSize ?? el.fontSize ?? 10) * scale, dpi)

    if (el.type === 'TEXT' || el.type === 'FORM') {
      const key = el.field || el.id
      const value = el.field
        ? String(data[el.field] ?? '')
        : String(data[el.id] ?? el.text ?? '')
      ctx.font = `${fontSize}px sans-serif`
      ctx.textBaseline = 'middle'
      ctx.textAlign = el.align === 'center' ? 'center' : el.align === 'right' ? 'right' : 'left'
      const textX = el.align === 'center' ? x + w / 2 : el.align === 'right' ? x + w : x
      let contentLeft = x

      if (el.type === 'FORM') {
        const label = resolveFieldLabel(el.field, manualFields, '') + '：'
        ctx.font = `${labelFontSize}px sans-serif`
        ctx.textAlign = 'left'
        ctx.fillText(label, x, y + h / 2, w)
        contentLeft = x + Math.min(w, ctx.measureText(label).width)
        ctx.font = `${fontSize}px sans-serif`
        ctx.textAlign = 'left'
      }
      drawWrappedText(
        ctx,
        value,
        el.type === 'FORM' ? contentLeft : textX,
        y + h / 2,
        Math.max(4, x + w - contentLeft),
        h,
        fontSize * 1.15
      )
    } else if (el.type === 'IMAGE' && el.src) {
      const img = await loadImage(el.src)
      if (img) ctx.drawImage(img, x, y, w, h)
    } else if (el.type === 'BARCODE') {
      drawBarcode(ctx, x, y, w, h, String(el.value || (el.field ? data[el.field] : '') || (el.id ? data[el.id] : '') || ''), dpi)
    } else if (el.type === 'QRCODE') {
      await drawQrCode(ctx, x, y, w, h, String(el.value || (el.field ? data[el.field] : '') || (el.id ? data[el.id] : '') || ''), dpi)
    } else if (el.type === 'LINE') {
      ctx.lineWidth = Math.max(1, (el.strokeWidth || 0.4) * ppm * scale)
      ctx.beginPath()
      ctx.moveTo(x, y + h / 2)
      ctx.lineTo(x + w, y + h / 2)
      ctx.stroke()
    } else if (el.type === 'RECT' || el.type === 'ELLIPSE') {
      ctx.lineWidth = Math.max(1, (el.strokeWidth || 0.4) * ppm * scale)
      const strokeHalf = ctx.lineWidth / 2
      if (el.type === 'RECT') {
        ctx.strokeRect(x + strokeHalf, y + strokeHalf, Math.max(1, w - ctx.lineWidth), Math.max(1, h - ctx.lineWidth))
      } else {
        ctx.beginPath()
        ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, (w - ctx.lineWidth) / 2),
          Math.max(1, (h - ctx.lineWidth) / 2), 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }

  return packMonochrome(ctx.getImageData(0, 0, widthPx, heightPx), dpi)
}

/** 灰度阈值二值化并按行打包（MSB 在前） */
function packMonochrome(imageData: ImageData, dpi: number): MonochromeBitmap {
  const { width, height, data } = imageData
  const widthBytes = Math.ceil(width / 8)
  const packed = new Uint8Array(widthBytes * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
      if (gray < 160) {
        packed[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
  }
  return { widthPx: width, heightPx: height, widthBytes, data: packed, dpi }
}
