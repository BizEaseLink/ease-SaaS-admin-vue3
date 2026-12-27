import { ref } from 'vue'
import * as LoginApi from '@/api/login'

export interface TenantOption {
  id: number
  name: string
}

/** 固定租户：1=湛江都赢，2=租户2；后端 simple-list 不可用时兜底 */
export const DEFAULT_TENANT_OPTIONS: TenantOption[] = [
  { id: 1, name: '湛江都赢' },
  { id: 2, name: '租户2' }
]

export const DEFAULT_TENANT_NAME = '湛江都赢'

/** 登录页租户下拉选项：从后端启用租户列表加载，保证与 system_tenant 一致 */
export function useTenantOptions() {
  const tenantOptions = ref<TenantOption[]>([...DEFAULT_TENANT_OPTIONS])

  const loadTenantOptions = async () => {
    try {
      const list = await LoginApi.getSimpleTenantList()
      if (Array.isArray(list) && list.length > 0) {
        tenantOptions.value = list
          .filter((item: any) => item && item.id && item.name)
          .map((item: any) => ({ id: item.id, name: item.name }))
      }
    } catch {
      tenantOptions.value = [...DEFAULT_TENANT_OPTIONS]
    }
  }

  const isValidTenant = (name?: string) =>
    Boolean(name && tenantOptions.value.some((item) => item.name === name))

  const normalizeTenantName = (name?: string) =>
    isValidTenant(name) ? name! : DEFAULT_TENANT_NAME

  return { tenantOptions, loadTenantOptions, isValidTenant, normalizeTenantName }
}
