import type { MonochromeBitmap, ThermalCommand } from './types'

const encoder = new TextEncoder()

function ascii(text: string): Uint8Array {
  return encoder.encode(text)
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function toHex(bytes: Uint8Array): string {
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).toUpperCase().padStart(2, '0')
  }
  return hex
}

/** TSPL（标签纸）：SIZE / GAP / CLS / BITMAP / PRINT */
function encodeTspl(bitmap: MonochromeBitmap, widthMm: number, heightMm: number, dpi: number): Uint8Array {
  const header = [
    `SIZE ${widthMm.toFixed(1)} mm,${heightMm.toFixed(1)} mm\r\n`,
    'GAP 2 mm,0 mm\r\n',
    'DIRECTION 1\r\n',
    dpi === 300 ? 'DENSITY 12\r\n' : dpi === 203 ? 'DENSITY 8\r\n' : '',
    'CLS\r\n',
    `BITMAP 0,0,${bitmap.widthBytes},${bitmap.heightPx},0,` // BITMAP 头以逗号结尾，直接跟位图二进制
  ].join('')
  return concat(ascii(header), bitmap.data, ascii('\r\nPRINT 1,1\r\n'))
}

/** CPCL（标签纸）：! 指令头 / PAGE-WIDTH / BITMAP / PRINT */
function encodeCpcl(bitmap: MonochromeBitmap, heightMm: number, dpi: number): Uint8Array {
  const header = [
    `! 0 200 200 ${bitmap.heightPx} 1\r\n`,
    dpi === 300 ? 'DPI 300\r\n' : '',
    `PAGE-WIDTH ${bitmap.widthPx}\r\n`,
    `BITMAP 0 0 ${bitmap.widthBytes} ${bitmap.heightPx} 0\r\n`
  ].join('')
  void heightMm
  return concat(ascii(header), bitmap.data, ascii('\r\nPRINT\r\n'))
}

/** ESC/POS（小票纸，连续纸）：ESC @ + GS v 0 位图 + 走纸 + 切纸 */
function encodeEsc(bitmap: MonochromeBitmap): Uint8Array {
  const xL = bitmap.widthBytes & 0xff
  const xH = (bitmap.widthBytes >> 8) & 0xff
  const yL = bitmap.heightPx & 0xff
  const yH = (bitmap.heightPx >> 8) & 0xff
  return concat(
    ascii('\x1b@'), // ESC @ 初始化
    ascii('\x1ba\x00'), // 左对齐
    new Uint8Array([0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH]), // GS v 0 位图
    bitmap.data,
    ascii('\x1bd\x03'), // ESC d 3 走纸
    ascii('\x1dVB\x00') // GS V B 0 切纸（不支持切纸的机型会忽略）
  )
}

/** ZPL（标签纸）：^XA / ^FO / ^GFA 十六进制位图 / ^XZ */
function encodeZpl(bitmap: MonochromeBitmap): Uint8Array {
  const total = bitmap.data.length
  const header = `^XA\r\n^FO0,0^GFA,${total},${total},${bitmap.widthBytes},`
  return concat(ascii(header), ascii(toHex(bitmap.data)), ascii('^XZ\r\n'))
}

/** PPLB（不常用，需机型验证）：!0 头 / GG 位图 / PRINT */
function encodePplb(bitmap: MonochromeBitmap): Uint8Array {
  const header = `!0 200 200 ${bitmap.heightPx} 1\r\nGG 0,0,${bitmap.widthBytes},${bitmap.heightPx},0,`
  return concat(ascii(header), bitmap.data, ascii('\r\nPRINT\r\n'))
}

/** 将 1bit 位图编码为指定热敏指令（单份） */
export function encodeThermalCommand(
  command: Exclude<ThermalCommand, 'DEFAULT'>,
  bitmap: MonochromeBitmap,
  widthMm: number,
  heightMm: number,
  dpi: number
): Uint8Array {
  switch (command) {
    case 'CPCL':
      return encodeCpcl(bitmap, heightMm, dpi)
    case 'ESC':
      return encodeEsc(bitmap)
    case 'ZPL':
      return encodeZpl(bitmap)
    case 'PPLB':
      return encodePplb(bitmap)
    case 'TSPL':
    default:
      return encodeTspl(bitmap, widthMm, heightMm, dpi)
  }
}
