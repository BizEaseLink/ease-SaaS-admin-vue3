import type { LabelTemplateJson } from '@/api/fruit/labelTemplate'

/** 打印通道：普通浏览器打印 / 蓝牙热敏打印 */
export type PrintChannel = 'BROWSER' | 'BLUETOOTH'
/** 热敏分辨率：默认(按设备，通常 203dpi) / 203dpi / 300dpi */
export type ThermalDpi = 'DEFAULT' | '203' | '300'
/** 热敏指令集：默认(按设备推断) / TSPL / CPCL / ESC / ZPL / PPLB */
export type ThermalCommand = 'DEFAULT' | 'TSPL' | 'CPCL' | 'ESC' | 'ZPL' | 'PPLB'

export interface ThermalPrintSettings {
  channel: PrintChannel
  dpi: ThermalDpi
  command: ThermalCommand
  deviceName?: string
}

export interface ThermalPrintDevice {
  id: string
  name: string
  serviceUuid: string
  /** Web Bluetooth GATT 写特征；原生桥模式为 undefined */
  writeCharacteristic?: any
  gatt?: any
  transport: 'WEB_BLUETOOTH' | 'NATIVE_BRIDGE'
}

export interface ThermalLabelInput {
  title: string
  template: LabelTemplateJson
  data: Record<string, any>
  copies: number
}

/** 1bit 黑白位图：行优先、MSB 在前，1 表示黑点 */
export interface MonochromeBitmap {
  widthPx: number
  heightPx: number
  widthBytes: number
  data: Uint8Array
  dpi: number
}

export interface ThermalPrintResult {
  command: Exclude<ThermalCommand, 'DEFAULT'>
  dpi: number
  deviceName: string
  labels: number
  copies: number
}

export const DPI_OPTIONS: { label: string; value: ThermalDpi }[] = [
  { label: '默认（按设备，通常 203dpi）', value: 'DEFAULT' },
  { label: '203dpi（8 dot/mm）', value: '203' },
  { label: '300dpi（11.81 dot/mm）', value: '300' }
]

export const COMMAND_OPTIONS: { label: string; value: ThermalCommand; paper: string }[] = [
  { label: '默认（按设备自动推断）', value: 'DEFAULT', paper: '自动' },
  { label: 'TSPL（标签纸）', value: 'TSPL', paper: '标签纸' },
  { label: 'CPCL（标签纸）', value: 'CPCL', paper: '标签纸' },
  { label: 'ESC（小票纸）', value: 'ESC', paper: '小票纸' },
  { label: 'ZPL（标签纸）', value: 'ZPL', paper: '标签纸' },
  { label: 'PPLB（不常用）', value: 'PPLB', paper: '标签纸' }
]

/** 常见热敏打印机 GATT 服务 UUID */
export const BLE_SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb', // 国产便携标签机通用（18F0 / 2AF1，TSPL / CPCL）
  '0000ff00-0000-1000-8000-00805f9b34fb', // ESC/POS 小票机常见（FF00 / FF02）
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC 蓝牙串口模块
  '0000ffe0-0000-1000-8000-00805f9b34fb' // 常见 BLE UART（FFE1）
]

export const LAST_DEVICE_STORAGE_KEY = 'fruit_thermal_printer_device_id'

export function resolveDpi(dpi: ThermalDpi): number {
  return dpi === '300' ? 300 : 203
}

export function inferCommandFromService(serviceUuid?: string): Exclude<ThermalCommand, 'DEFAULT'> {
  const uuid = (serviceUuid || '').toLowerCase()
  if (uuid.includes('ff00') || uuid.includes('ffe0')) return 'ESC'
  return 'TSPL'
}

export function resolveCommand(
  command: ThermalCommand,
  serviceUuid?: string
): Exclude<ThermalCommand, 'DEFAULT'> {
  return command === 'DEFAULT' ? inferCommandFromService(serviceUuid) : command
}
