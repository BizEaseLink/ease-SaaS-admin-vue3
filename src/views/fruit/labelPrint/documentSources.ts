import { RawMaterialReceiptApi } from '@/api/fruit/raw-receipt'
import { ProductionRecordApi } from '@/api/fruit/production-record'
import { ProductInboundApi } from '@/api/fruit/product-inbound'
import { ProductOutboundApi } from '@/api/fruit/product-outbound'
import { DeliveryOrderApi } from '@/api/fruit/delivery-order'
import { SalesOrderApi } from '@/api/fruit/sales-order'

/** 可勾选打印的业务单据来源 */
export interface DocumentSource {
  bizType: string
  label: string
  noProp: string
  noLabel: string
  dateProp: string
  dateLabel: string
  fetchPage: (params: Record<string, any>) => Promise<any>
}

export interface DocumentRow {
  id: number
  status?: string
  [key: string]: any
}

/** 单据类型与对应分页接口、展示字段 */
export const DOCUMENT_SOURCES: DocumentSource[] = [
  {
    bizType: 'RAW_RECEIPT',
    label: '原料验收单',
    noProp: 'receiptNo',
    noLabel: '验收单号',
    dateProp: 'receiptDate',
    dateLabel: '验收日期',
    fetchPage: (params) => RawMaterialReceiptApi.getRawMaterialReceiptPage(params)
  },
  {
    bizType: 'PRODUCTION_RECORD',
    label: '生产记录',
    noProp: 'recordNo',
    noLabel: '记录号',
    dateProp: 'productionDate',
    dateLabel: '生产日期',
    fetchPage: (params) => ProductionRecordApi.getProductionRecordPage(params as any)
  },
  {
    bizType: 'PRODUCT_INBOUND',
    label: '成品入库单',
    noProp: 'inboundNo',
    noLabel: '入库单号',
    dateProp: 'inboundTime',
    dateLabel: '入库时间',
    fetchPage: (params) => ProductInboundApi.getProductInboundPage(params)
  },
  {
    bizType: 'PRODUCT_OUTBOUND',
    label: '成品出库单',
    noProp: 'outboundNo',
    noLabel: '出库单号',
    dateProp: 'outboundTime',
    dateLabel: '出库时间',
    fetchPage: (params) => ProductOutboundApi.getProductOutboundPage(params)
  },
  {
    bizType: 'SALES_DELIVERY',
    label: '发货单',
    noProp: 'deliveryNo',
    noLabel: '发货单号',
    dateProp: 'deliveryTime',
    dateLabel: '发货时间',
    fetchPage: (params) => DeliveryOrderApi.getDeliveryOrderPage(params)
  },
  {
    bizType: 'SALES_ORDER',
    label: '销售订单',
    noProp: 'orderNo',
    noLabel: '订单号',
    dateProp: 'orderTime',
    dateLabel: '下单时间',
    fetchPage: (params) => SalesOrderApi.getSalesOrderPage(params)
  }
]

export const DEFAULT_DOCUMENT_BIZ_TYPE = DOCUMENT_SOURCES[0].bizType

export function getDocumentSource(bizType: string): DocumentSource {
  return DOCUMENT_SOURCES.find((s) => s.bizType === bizType) || DOCUMENT_SOURCES[0]
}
