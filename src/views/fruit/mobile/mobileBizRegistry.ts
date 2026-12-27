import { RawMaterialReceiptApi } from '@/api/fruit/raw-receipt'
import { ProductionBatchApi } from '@/api/fruit/production-batch'
import { ProductionRecordApi } from '@/api/fruit/production-record'
import { ProductInboundApi } from '@/api/fruit/product-inbound'
import { ProductOutboundApi } from '@/api/fruit/product-outbound'
import { InventoryCheckApi } from '@/api/fruit/inventory-check'
import { InventoryTransferApi } from '@/api/fruit/inventory-transfer'
import { InventoryApi } from '@/api/fruit/inventory'
import { SalesOrderApi } from '@/api/fruit/sales-order'
import { DeliveryOrderApi } from '@/api/fruit/delivery-order'
import { CustomerReceiptApi } from '@/api/fruit/customer-receipt'
import { CustomerApi } from '@/api/fruit/customer'
import { ProductionLaborDetailApi } from '@/api/fruit/production-record'

export interface MobileDetailField {
  label: string
  key: string
  amount?: boolean
}

export interface MobileBizConfig {
  key: string
  title: string
  icon: string
  group: 'production' | 'warehouse' | 'sales' | 'manage'
  roles?: string[]
  permission?: string
  list: (params: any) => Promise<any>
  get?: (id: number) => Promise<any>
  cardNo: string
  cardTitle?: string
  cardMeta: string[]
  cardAmount?: string
  amountPermission?: string
  statusField?: string
  detailFields: MobileDetailField[]
}

/** 移动端业务入口注册表：按角色权限过滤，复用后端分页与详情接口 */
export const MOBILE_BIZ_LIST: MobileBizConfig[] = [
  {
    key: 'raw-receipt',
    title: '原料验收单',
    icon: 'mdi:clipboard-check-outline',
    group: 'production',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_production', 'fruit_warehouse'],
    permission: 'fruit:raw-receipt:query',
    list: RawMaterialReceiptApi.getRawMaterialReceiptPage,
    get: RawMaterialReceiptApi.getRawMaterialReceipt,
    cardNo: 'receiptNo',
    cardMeta: ['receiptDate', 'totalAcceptedWeight', 'supplierName'],
    cardAmount: 'totalAmount',
    amountPermission: 'fruit:raw-receipt:query-amount',
    statusField: 'status',
    detailFields: [
      { label: '验收单号', key: 'receiptNo' },
      { label: '验收日期', key: 'receiptDate' },
      { label: '供应商', key: 'supplierName' },
      { label: '生产批次', key: 'batchNo' },
      { label: '入库仓库', key: 'warehouseName' },
      { label: '到货总重(kg)', key: 'totalSupplierWeight' },
      { label: '扣减总重(kg)', key: 'totalDeductionWeight' },
      { label: '净重(kg)', key: 'totalAcceptedWeight' },
      { label: '结算金额(元)', key: 'totalAmount', amount: true },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'production-batch',
    title: '生产批次',
    icon: 'mdi:layers-triple-outline',
    group: 'production',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_production', 'fruit_warehouse'],
    permission: 'fruit:production-batch:query',
    list: ProductionBatchApi.getProductionBatchPage,
    get: ProductionBatchApi.getProductionBatch,
    cardNo: 'batchNo',
    cardMeta: ['startDate', 'lastProductionDate', 'status'],
    statusField: 'status',
    detailFields: [
      { label: '批次编号', key: 'batchNo' },
      { label: '最近生产日期', key: 'lastProductionDate' },
      { label: '生产日期', key: 'startDate' },
      { label: '状态', key: 'status' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'production-record',
    title: '生产记录',
    icon: 'mdi:format-list-checks',
    group: 'production',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_production'],
    permission: 'fruit:production-record:query',
    list: ProductionRecordApi.getProductionRecordPage,
    get: ProductionRecordApi.getProductionRecord,
    cardNo: 'recordNo',
    cardMeta: ['productionDate', 'batchNo', 'inputWeight'],
    statusField: 'status',
    detailFields: [
      { label: '记录号', key: 'recordNo' },
      { label: '生产日期', key: 'productionDate' },
      { label: '生产批次', key: 'productionBatchNo' },
      { label: '水果品种', key: 'fruitTypeName' },
      { label: '员工', key: 'employeeName' },
      { label: '投入重量(kg)', key: 'inputWeight' },
      { label: '计件数量', key: 'pieceworkQuantity' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'production-labor-detail',
    title: '计件明细',
    icon: 'mdi:currency-cny',
    group: 'production',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_production'],
    permission: 'fruit:production-labor-detail:query',
    list: ProductionLaborDetailApi.getProductionLaborDetailPage,
    get: ProductionLaborDetailApi.getProductionLaborDetail,
    cardNo: 'productionRecordNo',
    cardMeta: ['employeeName', 'processTypeName', 'quantity'],
    cardAmount: 'unitPrice',
    amountPermission: 'fruit:production-labor-detail:query-amount',
    detailFields: [
      { label: '生产记录号', key: 'productionRecordNo' },
      { label: '员工', key: 'employeeName' },
      { label: '工序', key: 'processTypeName' },
      { label: '计件数量', key: 'quantity' },
      { label: '单价(元)', key: 'unitPrice', amount: true },
      { label: '结算状态', key: 'settlementStatus' }
    ]
  },
  {
    key: 'product-inbound',
    title: '成品入库单',
    icon: 'mdi:package-down',
    group: 'warehouse',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_production', 'fruit_warehouse'],
    permission: 'fruit:product-inbound:query',
    list: ProductInboundApi.getProductInboundPage,
    get: ProductInboundApi.getProductInbound,
    cardNo: 'inboundNo',
    cardMeta: ['inboundTime', 'warehouseName'],
    statusField: 'status',
    detailFields: [
      { label: '入库单号', key: 'inboundNo' },
      { label: '入库时间', key: 'inboundTime' },
      { label: '入库仓库', key: 'warehouseName' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'product-outbound',
    title: '成品出库单',
    icon: 'mdi:package-up',
    group: 'warehouse',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_warehouse', 'fruit_sales'],
    permission: 'fruit:product-outbound:query',
    list: ProductOutboundApi.getProductOutboundPage,
    get: ProductOutboundApi.getProductOutbound,
    cardNo: 'outboundNo',
    cardMeta: ['outboundTime', 'warehouseName'],
    statusField: 'status',
    detailFields: [
      { label: '出库单号', key: 'outboundNo' },
      { label: '出库时间', key: 'outboundTime' },
      { label: '出库仓库', key: 'warehouseName' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'inventory-check',
    title: '库存盘点单',
    icon: 'mdi:clipboard-list-outline',
    group: 'warehouse',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_warehouse'],
    permission: 'fruit:inventory-check:query',
    list: InventoryCheckApi.getInventoryCheckPage,
    get: InventoryCheckApi.getInventoryCheck,
    cardNo: 'checkNo',
    cardMeta: ['checkTime'],
    statusField: 'status',
    detailFields: [
      { label: '盘点单号', key: 'checkNo' },
      { label: '盘点时间', key: 'checkTime' },
      { label: '状态', key: 'status' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'inventory-transfer',
    title: '库存调拨单',
    icon: 'mdi:swap-horizontal-bold',
    group: 'warehouse',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_warehouse'],
    permission: 'fruit:inventory-transfer:query',
    list: InventoryTransferApi.getInventoryTransferPage,
    get: InventoryTransferApi.getInventoryTransfer,
    cardNo: 'transferNo',
    cardMeta: ['transferTime', 'status'],
    statusField: 'status',
    detailFields: [
      { label: '调拨单号', key: 'transferNo' },
      { label: '调拨时间', key: 'transferTime' },
      { label: '状态', key: 'status' },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'inventory',
    title: '库存余额',
    icon: 'mdi:warehouse',
    group: 'warehouse',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_warehouse', 'fruit_production'],
    permission: 'fruit:inventory:query',
    list: InventoryApi.getInventoryBalancePage,
    cardNo: 'productName',
    cardMeta: ['warehouseName', 'locationName', 'quantity'],
    detailFields: [
      { label: '产品名称', key: 'productName' },
      { label: '仓库', key: 'warehouseName' },
      { label: '库位', key: 'locationName' },
      { label: '生产批次', key: 'batchNo' },
      { label: '库存数量', key: 'quantity' }
    ]
  },
  {
    key: 'sales-order',
    title: '销售订单',
    icon: 'mdi:cart-outline',
    group: 'sales',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_sales'],
    permission: 'fruit:sales-order:query',
    list: SalesOrderApi.getSalesOrderPage,
    get: SalesOrderApi.getSalesOrder,
    cardNo: 'orderNo',
    cardMeta: ['orderTime', 'status'],
    cardAmount: 'orderAmount',
    statusField: 'status',
    detailFields: [
      { label: '订单号', key: 'orderNo' },
      { label: '订单时间', key: 'orderTime' },
      { label: '订单金额(元)', key: 'orderAmount', amount: true },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'sales-delivery',
    title: '发货单',
    icon: 'mdi:truck-delivery-outline',
    group: 'sales',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_sales', 'fruit_warehouse'],
    permission: 'fruit:sales-delivery:query',
    list: DeliveryOrderApi.getDeliveryOrderPage,
    get: DeliveryOrderApi.getDeliveryOrder,
    cardNo: 'deliveryNo',
    cardMeta: ['deliveryTime', 'customerName', 'warehouseName'],
    cardAmount: 'totalAmount',
    amountPermission: 'fruit:sales-delivery:query-amount',
    statusField: 'status',
    detailFields: [
      { label: '发货单号', key: 'deliveryNo' },
      { label: '发货时间', key: 'deliveryTime' },
      { label: '关联订单', key: 'orderNo' },
      { label: '客户', key: 'customerName' },
      { label: '发货仓库', key: 'warehouseName' },
      { label: '金额(元)', key: 'totalAmount', amount: true },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'customer-receipt',
    title: '收款核销',
    icon: 'mdi:credit-card-check-outline',
    group: 'sales',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_sales'],
    permission: 'fruit:customer-receipt:query',
    list: CustomerReceiptApi.getCustomerReceiptPage,
    get: CustomerReceiptApi.getCustomerReceipt,
    cardNo: 'receiptNo',
    cardMeta: ['receiptTime', 'allocatedAmount'],
    cardAmount: 'receiptAmount',
    statusField: 'status',
    detailFields: [
      { label: '收款单号', key: 'receiptNo' },
      { label: '收款时间', key: 'receiptTime' },
      { label: '收款金额(元)', key: 'receiptAmount', amount: true },
      { label: '已核销(元)', key: 'allocatedAmount', amount: true },
      { label: '备注', key: 'remark' }
    ]
  },
  {
    key: 'customer',
    title: '客户管理',
    icon: 'mdi:account-group-outline',
    group: 'sales',
    roles: ['super_admin', 'fruit_admin', 'fruit_boss', 'fruit_sales'],
    permission: 'fruit:customer:query',
    list: CustomerApi.getCustomerPage,
    get: CustomerApi.getCustomer,
    cardNo: 'name',
    cardTitle: 'name',
    cardMeta: ['contactName', 'contactMobile', 'address'],
    detailFields: [
      { label: '客户名称', key: 'name' },
      { label: '联系人', key: 'contactName' },
      { label: '联系电话', key: 'contactMobile' },
      { label: '地址', key: 'address' },
      { label: '备注', key: 'remark' }
    ]
  }
]

export const findMobileBiz = (key?: string) => MOBILE_BIZ_LIST.find((item) => item.key === key)

export const visibleMobileBiz = (roles: string[], hasPerm: (perm?: string) => boolean) =>
  MOBILE_BIZ_LIST.filter(
    (item) =>
      (!item.roles || item.roles.some((r) => roles.includes(r))) &&
      hasPerm(item.permission)
  )
