/** 来源单据状态转义（与各类业务表格页的 STATUS_OPTIONS / STATUS_TAG 保持一致） */
interface StatusMeta {
  label: string
  tag: string
}

const COMMON_STATUS: Record<string, StatusMeta> = {
  DRAFT: { label: '草稿', tag: '' },
  CONFIRMED: { label: '已确认', tag: 'success' },
  CANCELLED: { label: '已撤销', tag: 'info' }
}

const BIZ_STATUS: Record<string, Record<string, StatusMeta>> = {
  RAW_RECEIPT: COMMON_STATUS,
  PRODUCT_INBOUND: COMMON_STATUS,
  PRODUCT_OUTBOUND: COMMON_STATUS,
  PRODUCTION_RECORD: {
    DRAFT: { label: '草稿', tag: '' },
    CONFIRMED: { label: '已确认', tag: 'success' },
    CANCELLED: { label: '已作废', tag: 'info' }
  },
  SALES_DELIVERY: {
    DRAFT: { label: '草稿', tag: 'info' },
    CONFIRMED: { label: '已确认', tag: 'success' },
    CANCELLED: { label: '已取消', tag: 'danger' }
  },
  SALES_ORDER: {
    DRAFT: { label: '草稿', tag: 'info' },
    CONFIRMED: { label: '已确认', tag: 'success' },
    CANCELLED: { label: '已取消', tag: 'danger' }
  }
}

export function documentStatusMeta(bizType: string, status?: string): StatusMeta {
  return BIZ_STATUS[bizType]?.[status || ''] || { label: status || '-', tag: 'info' }
}
