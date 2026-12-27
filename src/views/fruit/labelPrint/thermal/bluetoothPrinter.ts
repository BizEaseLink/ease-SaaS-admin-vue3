import { BLE_SERVICE_UUIDS, LAST_DEVICE_STORAGE_KEY, type ThermalPrintDevice } from './types'

/** 手机端原生桥预留：App / 小程序注入 window.ThermalPrinterBridge 即可复用整套指令链路 */
export interface NativeThermalBridge {
  discover: () => Promise<{ id: string; name: string }[]>
  connect: (id: string) => Promise<void>
  write: (bytes: number[]) => Promise<void>
  disconnect?: () => Promise<void>
}

declare global {
  interface Window {
    ThermalPrinterBridge?: NativeThermalBridge
  }
}

function nativeBridge(): NativeThermalBridge | undefined {
  return typeof window !== 'undefined' ? window.ThermalPrinterBridge : undefined
}

/** 当前环境是否支持蓝牙热敏打印（PC Chrome/Edge Web Bluetooth 或手机原生桥） */
export function isThermalBluetoothSupported(): boolean {
  return !!nativeBridge() || (typeof navigator !== 'undefined' && 'bluetooth' in navigator)
}

/** 当前是否走原生桥（手机端） */
export function isNativeBridgeMode(): boolean {
  return !!nativeBridge()
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 在 GATT 服务中找到可写特征（优先 writeWithoutResponse） */
async function findWritableCharacteristic(gatt: any): Promise<{ serviceUuid: string; characteristic: any }> {
  const services: any[] = await gatt.getPrimaryServices()
  const candidates = services.filter((s) => BLE_SERVICE_UUIDS.includes(s.uuid))
  const ordered = candidates.length ? candidates : services
  for (const service of ordered) {
    const characteristics: any[] = await service.getCharacteristics()
    const writable = characteristics.find((c) => c.properties?.writeWithoutResponse)
      || characteristics.find((c) => c.properties?.write)
    if (writable) {
      return { serviceUuid: service.uuid, characteristic: writable }
    }
  }
  throw new Error('未找到可写入的蓝牙打印特征，请确认打印机已开机并支持热敏指令')
}

async function connectWebDevice(device: any): Promise<ThermalPrintDevice> {
  const gatt = device.gatt || await device.connectGATT()
  if (!gatt.connected) {
    await gatt.connect()
  }
  const { serviceUuid, characteristic } = await findWritableCharacteristic(gatt)
  try {
    localStorage.setItem(LAST_DEVICE_STORAGE_KEY, device.id)
  } catch {
    // 隐私模式下忽略缓存失败
  }
  return {
    id: device.id,
    name: device.name || '未命名蓝牙打印机',
    serviceUuid,
    writeCharacteristic: characteristic,
    gatt,
    transport: 'WEB_BLUETOOTH'
  }
}

/**
 * 搜索附近蓝牙打印机并连接一台（必须由用户点击触发）。
 * PC/Android 浏览器通过系统蓝牙选择器选设备；手机端通过原生桥扫描列表。
 */
export async function discoverAndSelectPrinter(): Promise<ThermalPrintDevice> {
  const bridge = nativeBridge()
  if (bridge) {
    const found = await bridge.discover()
    if (!found?.length) {
      throw new Error('附近未发现蓝牙打印机，请确认打印机已开机并处于可发现状态')
    }
    const picked = found[0]
    await bridge.connect(picked.id)
    return {
      id: picked.id,
      name: picked.name || '蓝牙打印机',
      serviceUuid: '',
      transport: 'NATIVE_BRIDGE'
    }
  }
  const bluetooth = (navigator as any).bluetooth
  if (!bluetooth) {
    throw new Error('当前浏览器不支持蓝牙打印，请使用 Chrome / Edge（HTTPS 或 localhost），或手机端原生 App')
  }
  const device = await bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_SERVICE_UUIDS
  })
  return connectWebDevice(device)
}

/** 恢复上次已授权的蓝牙打印机，失败返回 null（需用户重新点搜索） */
export async function restoreLastPrinter(): Promise<ThermalPrintDevice | null> {
  if (nativeBridge()) return null
  const bluetooth = (navigator as any).bluetooth
  if (!bluetooth?.getDevices) return null
  let lastId: string | null = null
  try {
    lastId = localStorage.getItem(LAST_DEVICE_STORAGE_KEY)
  } catch {
    return null
  }
  if (!lastId) return null
  const devices: any[] = await bluetooth.getDevices()
  const matched = devices.find((d) => d.id === lastId)
  if (!matched) return null
  try {
    return await connectWebDevice(matched)
  } catch {
    return null
  }
}

/** 按 MTU 分片写入指令，避免 BLE 丢包 */
export async function writeThermalBytes(device: ThermalPrintDevice, bytes: Uint8Array): Promise<void> {
  if (!bytes.length) return
  if (device.transport === 'NATIVE_BRIDGE') {
    const bridge = nativeBridge()
    if (!bridge) throw new Error('原生打印桥不可用')
    await bridge.write(Array.from(bytes))
    return
  }
  const characteristic = device.writeCharacteristic
  if (!characteristic || !device.gatt?.connected) {
    throw new Error('蓝牙打印机已断开，请重新搜索并连接')
  }
  let chunkSize = 20
  try {
    if (device.gatt.requestMtu) {
      const mtu = await device.gatt.requestMtu(247)
      if (mtu > 23) chunkSize = Math.min(mtu - 3, 200)
    }
  } catch {
    // 设备不支持 MTU 协商，保持默认 20 字节分片
  }
  const useWithoutResponse = !!characteristic.properties?.writeWithoutResponse
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.slice(offset, offset + chunkSize)
    if (useWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk)
    } else {
      await characteristic.writeValue(chunk)
    }
    await sleep(chunkSize > 20 ? 8 : 12)
  }
  await sleep(120)
}

export async function disconnectPrinter(device: ThermalPrintDevice): Promise<void> {
  if (device.transport === 'NATIVE_BRIDGE') {
    await nativeBridge()?.disconnect?.()
    return
  }
  device.gatt?.disconnect?.()
}
