import { writeThermalBytes } from './bluetoothPrinter'
import { encodeThermalCommand } from './commandEncoder'
import { rasterizeLabel } from './labelRasterizer'
import {
  resolveCommand,
  resolveDpi,
  type ThermalLabelInput,
  type ThermalPrintDevice,
  type ThermalPrintResult,
  type ThermalPrintSettings
} from './types'

export * from './types'
export * from './bluetoothPrinter'
export { rasterizeLabel } from './labelRasterizer'
export { encodeThermalCommand } from './commandEncoder'

function repeatBytes(bytes: Uint8Array, times: number): Uint8Array {
  const out = new Uint8Array(bytes.length * times)
  for (let i = 0; i < times; i++) out.set(bytes, i * bytes.length)
  return out
}

/** 按所选分辨率与指令，把每张标签栅格化并发送到蓝牙热敏打印机 */
export async function printThermalLabels(
  labels: ThermalLabelInput[],
  device: ThermalPrintDevice,
  settings: ThermalPrintSettings
): Promise<ThermalPrintResult> {
  if (!labels.length) throw new Error('没有可打印的标签')
  const dpi = resolveDpi(settings.dpi)
  const command = resolveCommand(settings.command, device.serviceUuid)
  // ESC 走 58mm 连续小票纸，按纸宽等比缩放标签内容
  const paperWidthMm = command === 'ESC' ? 58 : undefined
  let totalCopies = 0

  for (const label of labels) {
    const baseWidthMm = label.template.width || 80
    const baseHeightMm = label.template.height || 90
    const scale = paperWidthMm ? paperWidthMm / baseWidthMm : 1
    const bitmap = await rasterizeLabel(label, dpi, paperWidthMm)
    const single = encodeThermalCommand(
      command,
      bitmap,
      baseWidthMm * scale,
      baseHeightMm * scale,
      dpi
    )
    const copies = Math.max(1, label.copies || 1)
    await writeThermalBytes(device, repeatBytes(single, copies))
    totalCopies += copies
  }
  return { command, dpi, deviceName: device.name, labels: labels.length, copies: totalCopies }
}
