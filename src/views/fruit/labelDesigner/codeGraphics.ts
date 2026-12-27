import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'

/** 标签条码/二维码真实图形生成：设计器、打印预览、热敏位图共用同一套编码参数 */

export interface BarcodeRenderOptions {
  /** 目标 dpi，用于换算条宽；默认 203 */
  dpi?: number
  /** 条码主体高度（像素，不含下方文字） */
  height?: number
  /** 是否在条码下方显示可读文字 */
  displayValue?: boolean
  /** 可读文字字号（像素） */
  fontSize?: number
}

export interface QrCodeRenderOptions {
  /** 二维码边长（像素） */
  width?: number
  /** 纠错等级 */
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'
}

/**
 * 将文本编码为真实 CODE128 一维码并绘制到 canvas（会重设 canvas 尺寸）。
 * 内容为空或 JsBarcode 判定无效时返回 false，不残留上一次的图形。
 */
export function renderBarcodeCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  options: BarcodeRenderOptions = {}
): boolean {
  const value = String(text ?? '').trim()
  if (!value) {
    canvas.width = 0
    canvas.height = 0
    return false
  }
  const dpi = options.dpi || 203
  try {
    JsBarcode(canvas, value, {
      format: 'CODE128',
      lineColor: '#000000',
      background: '#ffffff',
      width: Math.max(0.6, dpi / 300),
      height: Math.max(8, Math.round(options.height || 40)),
      displayValue: options.displayValue ?? false,
      fontSize: options.fontSize || 10,
      margin: 0
    })
    return true
  } catch {
    canvas.width = 0
    canvas.height = 0
    return false
  }
}

/**
 * 将文本编码为真实二维码并绘制到 canvas（会重设 canvas 尺寸）。
 * 内容为空时返回 false。
 */
export async function renderQrCodeCanvas(
  canvas: HTMLCanvasElement,
  text: string,
  options: QrCodeRenderOptions = {}
): Promise<boolean> {
  const value = String(text ?? '').trim()
  if (!value) {
    canvas.width = 0
    canvas.height = 0
    return false
  }
  try {
    await QRCode.toCanvas(canvas, value, {
      width: Math.max(16, Math.round(options.width || 96)),
      margin: 0,
      errorCorrectionLevel: options.errorCorrectionLevel || 'M',
      color: { dark: '#000000', light: '#ffffff' }
    })
    return true
  } catch {
    canvas.width = 0
    canvas.height = 0
    return false
  }
}

/** 把源 canvas 等比缩放居中绘制到目标区域，避免条码/二维码被拉伸导致扫不出来 */
export function drawCodeFitted(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  x: number,
  y: number,
  maxW: number,
  maxH: number
) {
  if (!source.width || !source.height || maxW <= 0 || maxH <= 0) return
  const scale = Math.min(maxW / source.width, maxH / source.height)
  const w = source.width * scale
  const h = source.height * scale
  ctx.drawImage(source, x + (maxW - w) / 2, y + (maxH - h) / 2, w, h)
}
