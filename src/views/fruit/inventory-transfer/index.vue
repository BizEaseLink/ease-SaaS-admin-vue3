<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="调拨单号" prop="transferNo" class="!w-240px">
        <el-input v-model="queryParams.transferNo" placeholder="请输入调拨单号" clearable class="!w-240px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="调出仓库" prop="fromWarehouseId" class="!w-240px">
        <el-select v-model="queryParams.fromWarehouseId" placeholder="请选择调出仓库" clearable filterable class="!w-240px">
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="调入仓库" prop="toWarehouseId" class="!w-240px">
        <el-select v-model="queryParams.toWarehouseId" placeholder="请选择调入仓库" clearable filterable class="!w-240px">
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:inventory-transfer:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="调拨单号" align="center" prop="transferNo" />
      <el-table-column label="调出仓库" align="center">
        <template #default="scope">{{ warehouseName(scope.row.fromWarehouseId) }}</template>
      </el-table-column>
      <el-table-column label="调入仓库" align="center">
        <template #default="scope">{{ warehouseName(scope.row.toWarehouseId) }}</template>
      </el-table-column>
      <el-table-column label="调拨时间" align="center" prop="createTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="240px">
        <template #default="scope">
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:inventory-transfer:query']">查看</el-button>
          <el-button
            link
            type="danger"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleDelete(scope.row)"
            v-hasPermi="['fruit:inventory-transfer:delete']"
          >
            删除
          </el-button>
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 'DRAFT'"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:inventory-transfer:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:inventory-transfer:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:inventory-transfer:cancel']"
          >
            撤销确认
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <InventoryTransferForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { InventoryTransferApi, type InventoryTransfer } from '@/api/fruit/inventory-transfer'
import InventoryTransferForm from './InventoryTransferForm.vue'
import { dateFormatter } from '@/utils/formatTime'

/** 库存调拨管理（FE-5.3，后端 BE-5.4） */
defineOptions({ name: 'InventoryTransfer' })

const message = useMessage()
const { t } = useI18n()

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'CONFIRMED', label: '已确认' },
  { value: 'CANCELLED', label: '已撤销' }
]
const STATUS_TAG: Record<string, string> = { DRAFT: '', CONFIRMED: 'success', CANCELLED: 'info' }
const statusLabel = (status?: string) => STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status ?? ''

const loading = ref(true)
const list = ref<InventoryTransfer[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  transferNo: '',
  fromWarehouseId: undefined,
  toWarehouseId: undefined,
  status: undefined
})
const queryFormRef = ref()

// 列表名称映射（下拉选项）
const warehouseOptions = ref<any[]>([])
const warehouseName = (id?: number) => warehouseOptions.value.find((w) => w.id === id)?.name ?? ''

const loadOptions = async () => {
  if (warehouseOptions.value.length) return
  const warehouses = await WarehouseApi.getWarehouseSimpleList('PRODUCT')
  warehouseOptions.value = warehouses ?? []
}

const getList = async () => {
  loading.value = true
  try {
    // 后端 PageReqVO 无时间范围字段，直接传 transferNo/fromWarehouseId/toWarehouseId/status
    const data = await InventoryTransferApi.getInventoryTransferPage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

const formRef = ref()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

const handleConfirm = async (row: InventoryTransfer) => {
  try {
    await message.confirm(`确认调拨单 ${row.transferNo}？确认后将同事务完成调出扣减与调入增加（INV-7）。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await InventoryTransferApi.confirmInventoryTransfer(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleCancel = async (row: InventoryTransfer) => {
  // 收集撤销确认原因（后端 cancelReason 可选，收集后一并提交）
  let cancelReason: string | undefined
  let userConfirmed = false
  try {
    const { value } = await ElMessageBox.prompt(
      `撤销确认调拨单 ${row.transferNo}？将冲回调拨流水（ADJUST 调出回补、调入冲减）。`,
      '撤销确认',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputPlaceholder: '撤销确认原因（选填）'
      }
    )
    cancelReason = value
    userConfirmed = true
  } catch {
    // 用户取消，不报错
    return
  }
  if (!userConfirmed) return
  try {
    await InventoryTransferApi.cancelInventoryTransfer(row.id!, cancelReason)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`撤销确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleDelete = async (row: InventoryTransfer) => {
  try {
    await message.confirm(`确认删除调拨单 ${row.transferNo}？仅草稿可删除。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await InventoryTransferApi.deleteInventoryTransfer(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`删除失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

onMounted(() => {
  loadOptions()
  getList()
})
</script>
