<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form class="-mb-15px" :model="queryParams" ref="queryFormRef" :inline="true" label-width="68px">
      <el-form-item label="盘点单号" prop="checkNo" class="!w-240px">
        <el-input v-model="queryParams.checkNo" placeholder="请输入盘点单号" clearable class="!w-240px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="盘点仓库" prop="warehouseId" class="!w-240px">
        <el-select v-model="queryParams.warehouseId" placeholder="请选择盘点仓库" clearable filterable class="!w-240px">
          <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="盘点时间" prop="checkTime" class="!w-240px">
        <el-date-picker
          v-model="queryParams.checkTime"
          value-format="YYYY-MM-DD"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select v-model="queryParams.status" placeholder="请选择状态" clearable class="!w-240px">
          <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button type="primary" plain @click="openForm('create')" v-hasPermi="['fruit:inventory-check:create']">
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <ContentWrap>
    <el-table row-key="id" v-loading="loading" :data="list" :stripe="true" :show-overflow-tooltip="true">
      <el-table-column label="盘点单号" align="center" prop="checkNo" />
      <el-table-column label="盘点仓库" align="center">
        <template #default="scope">{{ warehouseName(scope.row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="盘点时间" align="center" prop="checkTime" :formatter="dateFormatter" width="170px" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" min-width="240px">
        <template #default="scope">
          <el-button link type="primary" @click="openForm('detail', scope.row.id)" v-hasPermi="['fruit:inventory-check:query']">查看</el-button>
          <el-button
            link
            type="danger"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleDelete(scope.row)"
            v-hasPermi="['fruit:inventory-check:delete']"
          >
            删除
          </el-button>
          <el-button
            link
            type="primary"
            v-if="scope.row.status === 'DRAFT'"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:inventory-check:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="success"
            v-if="scope.row.status === 'DRAFT'"
            @click="handleConfirm(scope.row)"
            v-hasPermi="['fruit:inventory-check:confirm']"
          >
            确认
          </el-button>
          <el-button
            link
            type="warning"
            v-if="scope.row.status === 'CONFIRMED'"
            @click="handleCancel(scope.row)"
            v-hasPermi="['fruit:inventory-check:cancel']"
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

  <InventoryCheckForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import { WarehouseApi } from '@/api/fruit/warehouse'
import { InventoryCheckApi, type InventoryCheck } from '@/api/fruit/inventory-check'
import InventoryCheckForm from './InventoryCheckForm.vue'
import { dateFormatter } from '@/utils/formatTime'

/** 库存盘点管理（FE-5.4，后端 BE-5.5） */
defineOptions({ name: 'InventoryCheck' })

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
const list = ref<InventoryCheck[]>([])
const total = ref(0)
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  checkNo: '',
  warehouseId: undefined,
  status: undefined,
  checkTime: [] as string[],
  checkTimeStart: undefined,
  checkTimeEnd: undefined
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
    // 将 daterange 数组拆为 checkTimeStart/checkTimeEnd（后端 PageReqVO 用两个独立 LocalDateTime 字段）
    // 后端已配 @DateTimeFormat，补全时间部分以对齐 LocalDateTime
    const params = {
      ...queryParams,
      checkTimeStart: queryParams.checkTime?.[0]
        ? queryParams.checkTime[0] + ' 00:00:00'
        : undefined,
      checkTimeEnd: queryParams.checkTime?.[1]
        ? queryParams.checkTime[1] + ' 23:59:59'
        : undefined
    }
    delete (params as any).checkTime
    const data = await InventoryCheckApi.getInventoryCheckPage(params)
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

const handleConfirm = async (row: InventoryCheck) => {
  try {
    await message.confirm(`确认盘点单 ${row.checkNo}？确认后将快照系统账面并按差异 ADJUST 调整库存（INV-9）。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await InventoryCheckApi.confirmInventoryCheck(row.id!)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleCancel = async (row: InventoryCheck) => {
  // 收集撤销确认原因（后端 cancelReason 可选，收集后一并提交）
  let cancelReason: string | undefined
  let userConfirmed = false
  try {
    const { value } = await ElMessageBox.prompt(
      `撤销确认盘点单 ${row.checkNo}？将按差异反向冲回 ADJUST 流水。`,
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
    await InventoryCheckApi.cancelInventoryCheck(row.id!, cancelReason)
    message.success(t('common.opSuccess'))
    await getList()
  } catch (e) {
    message.error(`撤销确认失败：${(e as any).message ?? '请稍后重试'}`)
  }
}

const handleDelete = async (row: InventoryCheck) => {
  try {
    await message.confirm(`确认删除盘点单 ${row.checkNo}？仅草稿可删除。`)
  } catch {
    // 用户取消，不报错
    return
  }
  try {
    await InventoryCheckApi.deleteInventoryCheck(row.id!)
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
