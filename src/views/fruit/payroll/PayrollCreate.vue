<template>
  <ContentWrap>
    <el-page-header @back="goBack" title="新建工资结算单" class="mb-15px" />

    <!-- 结算区间与员工范围 -->
    <el-card shadow="never" class="mb-15px">
      <template #header>结算区间与员工范围</template>
      <el-form :model="formData" label-width="90px" inline>
        <el-form-item label="结算开始" prop="periodStart">
          <el-date-picker v-model="formData.periodStart" type="date" value-format="YYYY-MM-DD" placeholder="选择开始日期" class="!w-180px" />
        </el-form-item>
        <el-form-item label="结算结束" prop="periodEnd">
          <el-date-picker v-model="formData.periodEnd" type="date" value-format="YYYY-MM-DD" placeholder="选择结束日期" class="!w-180px" :disabled-date="disabledEndDate" />
        </el-form-item>
        <el-form-item label="员工范围">
          <el-select v-model="formData.employeeIds" multiple filterable clearable placeholder="不选=全部员工" class="!w-320px">
            <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="previewLoading" @click="handlePreview">
            <Icon icon="ep:search" class="mr-5px" /> 预览计件明细
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <template v-if="hasPreview">
      <!-- 计件明细表（默认单价带出，可逐条改实际单价，金额自动算） -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span>计件明细（{{ detailList.length }} 条，金额自动按实际单价计算）</span>
          </div>
        </template>
        <!-- 空结果引导：计件明细在生产记录 confirm 时生成，告知下一步与区间调整 -->
        <el-alert
          v-if="detailList.length === 0"
          type="info"
          :closable="false"
          show-icon
          class="mb-15px"
          title="该区间无未结算计件明细"
        >
          <template #default>
            <span>
              计件明细在生产记录确认（confirm）时生成，请先在生产端确认相关生产记录；如需结算其他区间，请调整起止日期后重试。
            </span>
          </template>
        </el-alert>
        <el-table
          v-else
          :data="employeeGroups"
          row-key="employeeId"
          border
          size="small"
          :show-overflow-tooltip="true"
          max-height="480"
        >
          <el-table-column label="员工" align="center" min-width="120" fixed>
            <template #default="scope">{{ scope.row.employeeName }}</template>
          </el-table-column>
          <el-table-column label="计件小计（元）" align="center" width="120">
            <template #default="scope">{{ scope.row.amount }}</template>
          </el-table-column>
          <el-table-column
            v-for="col in productColumns"
            :key="col.fruitTypeId"
            :label="col.fruitTypeName"
            align="center"
          >
            <el-table-column label="品类" align="center" min-width="100">
              <template #default="scope">
                {{ findProd(scope.row, col.fruitTypeId)?.fruitTypeName || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="总量" align="center" width="90">
              <template #default="scope">
                {{ findProd(scope.row, col.fruitTypeId)?.quantity || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="总金额" align="center" width="100">
              <template #default="scope">
                {{ findProd(scope.row, col.fruitTypeId)?.amount || '-' }}
              </template>
            </el-table-column>
          </el-table-column>
          <el-table-column label="详情" align="center" width="70" fixed="right">
            <template #default="scope">
              <el-button type="primary" link size="small" @click="openDetailDialog(scope.row)">
                <Icon icon="ep:document" class="mr-3px" /> 详情
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="text-right mt-10px text-lg font-bold">
          计件总额：{{ totalAmount }}
        </div>
      </el-card>

      <!-- 计件明细详情弹窗：某员工所有产品的每日每条明细，支持品类/时间/工序筛选，可改数量与单价 -->
      <Dialog v-model="detailDialogVisible" :title="detailDialogTitle" width="920px">
        <div class="flex items-center gap-10px mb-10px flex-wrap">
          <el-select v-model="detailFilter.fruitTypeIds" multiple filterable clearable placeholder="品类" class="!w-180px">
            <el-option v-for="f in fruitTypeOptions" :key="f.id" :label="f.name" :value="f.id" />
          </el-select>
          <el-date-picker
            v-model="detailFilter.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            class="!w-260px"
          />
          <el-select v-model="detailFilter.processTypeIds" multiple filterable clearable placeholder="工序" class="!w-180px">
            <el-option v-for="p in processTypeOptions" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </div>
        <el-table :data="filteredDetailRows" border size="small" max-height="340" show-overflow-tooltip>
          <el-table-column label="生产日期" align="center" prop="productionDate" width="110" />
          <el-table-column label="工序" align="center" prop="processTypeName" width="100" />
          <el-table-column label="产品" align="center" prop="fruitTypeName" width="100" />
          <el-table-column label="数量(kg)" align="center" width="130">
            <template #default="scope">
              <el-input-number v-model="scope.row.overrideQuantity" :controls="false" :precision="3" :min="0" size="small" class="!w-110px" />
            </template>
          </el-table-column>
          <el-table-column label="默认单价" align="center" prop="unitPrice" width="90" />
          <el-table-column label="实际单价" align="center" width="130">
            <template #default="scope">
              <el-input-number v-model="scope.row.overrideUnitPrice" :controls="false" :precision="4" :min="0" size="small" class="!w-110px" />
            </template>
          </el-table-column>
          <el-table-column label="金额(元)" align="center" width="110">
            <template #default="scope">{{ calcDetailAmount(scope.row) }}</template>
          </el-table-column>
        </el-table>
        <div class="text-right mt-10px text-lg font-bold">
          筛选合计：{{ detailDialogTotal }} <span class="text-gray-500 text-base">（全量：{{ detailDialogAllTotal }}）</span>
        </div>
      </Dialog>

      <!-- 扣款：每项一列，可按员工个性化修改 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span>扣款（每项一列，默认全员，可按员工个性化修改）</span>
            <span class="text-gray-500">扣款合计：<span class="font-bold text-red-500">{{ deductionTotal }}</span></span>
          </div>
        </template>
        <div class="flex items-center gap-10px mb-10px">
          <el-input v-model="dedInput.name" placeholder="扣款项名称（如午餐扣款）" maxlength="20" show-word-limit class="!w-200px" />
          <el-input-number v-model="dedInput.amount" :controls="false" :min="0" :precision="2" placeholder="金额" class="!w-120px" />
          <el-select v-model="dedInput.employeeId" placeholder="不选=全部员工" clearable class="!w-160px">
            <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
          </el-select>
          <el-button type="primary" size="small" @click="addDeductionItem">新增扣款项</el-button>
        </div>
        <div v-if="deductionItems.length" class="flex items-center gap-10px mb-10px flex-wrap">
          <span class="text-gray-500 text-sm">已添加：</span>
          <el-tag v-for="it in deductionItems" :key="it.name" closable @close="removeDeductionItem(it.name)">{{ it.name }}</el-tag>
        </div>
        <vxe-table :data="deductionGrid" border size="small" max-height="280" show-overflow align="center" :tooltip-config="{ mode: 'title,ellipsis' }">
          <vxe-column field="employeeName" title="员工" width="100" fixed />
          <vxe-column v-for="it in deductionItems" :key="it.name" :field="it.name" :title="it.name" width="130">
            <template #default="{ row }"><el-input-number v-model="row[it.name]" :controls="false" :min="0" :precision="2" size="small" class="!w-90px" /></template>
          </vxe-column>
          <vxe-column field="subtotal" title="小计" width="100" />
        </vxe-table>
      </el-card>

      <!-- 补助：每项一列，可按员工个性化修改 -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span>补助（每项一列，默认全员，可按员工个性化修改）</span>
            <span class="text-gray-500">补助合计：<span class="font-bold text-green-500">{{ subsidyTotal }}</span></span>
          </div>
        </template>
        <div class="flex items-center gap-10px mb-10px">
          <el-input v-model="subInput.name" placeholder="补助项名称（如交通补助）" maxlength="20" show-word-limit class="!w-200px" />
          <el-input-number v-model="subInput.amount" :controls="false" :min="0" :precision="2" placeholder="金额" class="!w-120px" />
          <el-select v-model="subInput.employeeId" placeholder="不选=全部员工" clearable class="!w-160px">
            <el-option v-for="e in employeeOptions" :key="e.id" :label="e.name" :value="e.id" />
          </el-select>
          <el-button type="primary" size="small" @click="addSubsidyItem">新增补助项</el-button>
        </div>
        <div v-if="subsidyItems.length" class="flex items-center gap-10px mb-10px flex-wrap">
          <span class="text-gray-500 text-sm">已添加：</span>
          <el-tag v-for="it in subsidyItems" :key="it.name" closable @close="removeSubsidyItem(it.name)">{{ it.name }}</el-tag>
        </div>
        <vxe-table :data="subsidyGrid" border size="small" max-height="280" show-overflow align="center" :tooltip-config="{ mode: 'title,ellipsis' }">
          <vxe-column field="employeeName" title="员工" width="100" fixed />
          <vxe-column v-for="it in subsidyItems" :key="it.name" :field="it.name" :title="it.name" width="130">
            <template #default="{ row }"><el-input-number v-model="row[it.name]" :controls="false" :min="0" :precision="2" size="small" class="!w-90px" /></template>
          </vxe-column>
          <vxe-column field="subtotal" title="小计" width="100" />
        </vxe-table>
      </el-card>

      <!-- 汇总与提交 -->
      <el-card shadow="never">
        <template #header>结算汇总</template>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="计件总额">{{ totalAmount }}</el-descriptions-item>
          <el-descriptions-item label="扣款合计">{{ deductionTotal }}</el-descriptions-item>
          <el-descriptions-item label="补助合计">{{ subsidyTotal }}</el-descriptions-item>
          <el-descriptions-item label="实发金额"><span class="font-bold text-lg">{{ netAmount }}</span></el-descriptions-item>
        </el-descriptions>
        <div class="mt-15px flex gap-10px">
          <el-button @click="handleRedo">重做</el-button>
          <el-button :loading="submitLoading" @click="handleSaveDraft">存为草稿</el-button>
          <el-button type="primary" :loading="submitLoading" @click="handleSubmitConfirm">确认并结算</el-button>
        </div>
      </el-card>
    </template>
  </ContentWrap>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Dialog } from '@/components/Dialog'
import { PayrollApi } from '@/api/fruit/payroll'
import { EmployeeApi } from '@/api/fruit/employee'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProcessTypeApi } from '@/api/fruit/process-type'

/** 新建/编辑工资结算单（FE-4.2，preview + 明细 + vxe-table 扣款补助网格 D24） */
defineOptions({ name: 'FruitPayrollCreate' })

const message = useMessage()
const { t } = useI18n()
const router = useRouter()

const formData = reactive({
  periodStart: '',
  periodEnd: '',
  employeeIds: [] as number[],
})

const employeeOptions = ref<any[]>([])
const fruitTypeOptions = ref<any[]>([])
const processTypeOptions = ref<any[]>([])
// 名称映射（后端 RespVO 只返回编号，前端用下拉 options 做 id→name 映射，HIGH-2）
const employeeName = (id?: number) => employeeOptions.value.find((e) => e.id === id)?.name ?? ''
const fruitTypeName = (id?: number) => fruitTypeOptions.value.find((f) => f.id === id)?.name ?? ''
const previewLoading = ref(false)
const submitLoading = ref(false)
const hasPreview = ref(false)
const detailList = ref<any[]>([])

// 明细合计（金额 = 数量 × 实际单价，INV-1 十进制，禁浮点直接展示）
// 以"分"为整数累加再转元，避免浮点误差（reviewer L3）
const calcDetailCents = (row: any) => {
  const qty = Number(row.overrideQuantity ?? row.quantity ?? 0)
  const price = Number(row.overrideUnitPrice ?? row.unitPrice ?? 0)
  return Math.round(qty * price * 100)
}
const calcDetailAmount = (row: any) => (calcDetailCents(row) / 100).toFixed(2)
const totalAmount = computed(() =>
  (detailList.value.reduce((sum, row) => sum + calcDetailCents(row), 0) / 100).toFixed(2)
)

// 计件明细层级：员工分组 → 员工块内按水果品种二级分组
const employeeGroups = computed(() => {
  const empMap = new Map<number, any>()
  detailList.value.forEach((r) => {
    let emp = empMap.get(r.employeeId)
    if (!emp) {
      emp = { employeeId: r.employeeId, employeeName: employeeName(r.employeeId), amount: '0.00', products: [] }
      empMap.set(r.employeeId, emp)
    }
    let prod = emp.products.find((p: any) => p.fruitTypeId === r.fruitTypeId)
    if (!prod) {
      prod = { fruitTypeId: r.fruitTypeId, fruitTypeName: fruitTypeName(r.fruitTypeId), quantity: 0, amount: '0.00', rows: [] }
      emp.products.push(prod)
    }
    prod.rows.push(r)
  })
  const result = Array.from(empMap.values())
  result.forEach((emp: any) => {
    emp.products.forEach((prod: any) => {
      const cents = prod.rows.reduce((s: number, row: any) => s + calcDetailCents(row), 0)
      prod.quantity = prod.rows
        .reduce((s: number, row: any) => s + Number(row.overrideQuantity ?? row.quantity ?? 0), 0)
        .toFixed(3)
      prod.amount = (cents / 100).toFixed(2)
      emp.amount = (
        emp.products.reduce((s: number, p: any) => s + Math.round(Number(p.amount) * 100), 0) / 100
      ).toFixed(2)
    })
  })
  return result
})

// 产品列组（二层表头顶层列）：从 detailList 提取 distinct fruitTypeId，按出现顺序
const productColumns = computed(() => {
  const map = new Map<number, { fruitTypeId: number; fruitTypeName: string }>()
  detailList.value.forEach((r) => {
    if (!map.has(r.fruitTypeId)) {
      map.set(r.fruitTypeId, { fruitTypeId: r.fruitTypeId, fruitTypeName: fruitTypeName(r.fruitTypeId) })
    }
  })
  return Array.from(map.values())
})

// 取某员工行下指定产品的聚合行（无则 undefined）
const findProd = (empRow: any, fruitTypeId: number) => empRow.products.find((p: any) => p.fruitTypeId === fruitTypeId)

// 扣款/补助项列表（每项 = 网格一列）
const deductionItems = ref<{ name: string }[]>([])
const subsidyItems = ref<{ name: string }[]>([])

// 新增项输入
const dedInput = reactive({ name: '', amount: 0 as number | undefined, employeeId: null as number | null })
const subInput = reactive({ name: '', amount: 0 as number | undefined, employeeId: null as number | null })

// 员工行（distinct employee）
const employeeRows = computed(() => {
  const map = new Map<number, { id: number; name: string }>()
  detailList.value.forEach((r) => {
    if (r.employeeId && !map.has(r.employeeId)) {
      map.set(r.employeeId, { id: r.employeeId, name: employeeName(r.employeeId) || String(r.employeeId) })
    }
  })
  return Array.from(map.values())
})

// vxe 扣款/补助网格：每行 { employeeId, employeeName, [项名]: 金额, subtotal }
const buildGrid = (items: { name: string }[]) => {
  return employeeRows.value.map((e) => {
    const row: any = { employeeId: e.id, employeeName: e.name, subtotal: '0' }
    items.forEach((it) => (row[it.name] = 0))
    return row
  })
}
const deductionGrid = ref<any[]>([])
const subsidyGrid = ref<any[]>([])

// 网格金额以"分"为整数累加，避免浮点误差（reviewer L3）
const calcGridCents = (grid: any[], items: { name: string }[]) =>
  grid.reduce(
    (sum, row) => sum + items.reduce((s, it) => s + Math.round(Number(row[it.name] || 0) * 100), 0),
    0
  )
const deductionTotal = computed(() => (calcGridCents(deductionGrid.value, deductionItems.value) / 100).toFixed(2))
const subsidyTotal = computed(() => (calcGridCents(subsidyGrid.value, subsidyItems.value) / 100).toFixed(2))
const netAmount = computed(() =>
  ((Number(totalAmount.value) * 100 - Number(deductionTotal.value) * 100 + Number(subsidyTotal.value) * 100) / 100).toFixed(2)
)

// 网格行小计（响应式更新）
const refreshSubtotal = (grid: any[], items: { name: string }[]) => {
  grid.forEach((row) => {
    const s =
      items.reduce((acc, it) => acc + Math.round(Number(row[it.name] || 0) * 100), 0) /
      100
    row.subtotal = s.toFixed(2)
  })
}

// 新增扣款项：不选员工=全部员工同一金额；选员工=仅该员工，其他为 0
const addDeductionItem = () => {
  const name = dedInput.name?.trim()
  if (!name) {
    message.warning('请输入扣款项名称')
    return
  }
  if (name.length > 20) {
    message.warning('扣款项名称不能超过 20 个字符')
    return
  }
  if (deductionItems.value.some((i) => i.name === name)) {
    message.warning('该扣款项已存在')
    return
  }
  deductionItems.value.push({ name })
  const amount = Number(dedInput.amount || 0)
  const empId = dedInput.employeeId
  deductionGrid.value = deductionGrid.value.map((row) => {
    const newRow = { ...row }
    // 不选员工=全部员工同一金额；选员工=仅该员工，其他为 0
    newRow[name] = !empId || row.employeeId === empId ? amount : 0
    return newRow
  })
  refreshSubtotal(deductionGrid.value, deductionItems.value)
  dedInput.name = ''
  dedInput.amount = 0
  dedInput.employeeId = null
}

// 新增补助项：同上
const addSubsidyItem = () => {
  const name = subInput.name?.trim()
  if (!name) {
    message.warning('请输入补助项名称')
    return
  }
  if (name.length > 20) {
    message.warning('补助项名称不能超过 20 个字符')
    return
  }
  if (subsidyItems.value.some((i) => i.name === name)) {
    message.warning('该补助项已存在')
    return
  }
  subsidyItems.value.push({ name })
  const amount = Number(subInput.amount || 0)
  const empId = subInput.employeeId
  subsidyGrid.value = subsidyGrid.value.map((row) => {
    const newRow = { ...row }
    // 不选员工=全部员工同一金额；选员工=仅该员工，其他为 0
    newRow[name] = !empId || row.employeeId === empId ? amount : 0
    return newRow
  })
  refreshSubtotal(subsidyGrid.value, subsidyItems.value)
  subInput.name = ''
  subInput.amount = 0
  subInput.employeeId = null
}

// 删除扣款项：移除项并从网格各行删除该列数据
const removeDeductionItem = (name: string) => {
  deductionItems.value = deductionItems.value.filter((i) => i.name !== name)
  deductionGrid.value = deductionGrid.value.map((row) => {
    const newRow = { ...row }
    delete newRow[name]
    return newRow
  })
  refreshSubtotal(deductionGrid.value, deductionItems.value)
}

// 删除补助项：同上
const removeSubsidyItem = (name: string) => {
  subsidyItems.value = subsidyItems.value.filter((i) => i.name !== name)
  subsidyGrid.value = subsidyGrid.value.map((row) => {
    const newRow = { ...row }
    delete newRow[name]
    return newRow
  })
  refreshSubtotal(subsidyGrid.value, subsidyItems.value)
}

// productionDate 后端因 write-dates-as-timestamps 返回数组 [2026,12,14]，统一转 yyyy-MM-dd 字符串
const formatDate = (val: any): string => {
  if (Array.isArray(val)) {
    if (val.length === 3) {
      return `${val[0]}-${String(val[1]).padStart(2, '0')}-${String(val[2]).padStart(2, '0')}`
    }
    // 非标准数组长度，告警尽早暴露后端序列化异常，避免静默丢行
    console.warn('[PayrollCreate] productionDate 数组格式异常:', val)
    return ''
  }
  return typeof val === 'string' ? val.substring(0, 10) : ''
}

const handlePreview = async () => {
  if (!formData.periodStart || !formData.periodEnd) {
    message.warning('请选择结算开始与结束日期')
    return
  }
  if (formData.periodStart > formData.periodEnd) {
    message.warning('结算开始日期不能晚于结束日期')
    return
  }
  previewLoading.value = true
  try {
    const data = await PayrollApi.previewPayroll({
      periodStart: formData.periodStart,
      periodEnd: formData.periodEnd,
      employeeIds: formData.employeeIds.length > 0 ? formData.employeeIds : undefined,
    })
    detailList.value = (data ?? []).map((r: any) => ({
      ...r,
      productionDate: formatDate(r.productionDate),
      overrideQuantity: r.overrideQuantity ?? r.quantity,
    }))
    if (detailList.value.length === 0) {
      message.info('该区间无未结算计件明细。计件明细在生产记录确认（confirm）时生成，请先在生产端确认相关生产记录；如需结算其他区间，请调整起止日期后重试。')
    }
    deductionGrid.value = buildGrid(deductionItems.value)
    subsidyGrid.value = buildGrid(subsidyItems.value)
    refreshSubtotal(deductionGrid.value, deductionItems.value)
    refreshSubtotal(subsidyGrid.value, subsidyItems.value)
    hasPreview.value = true
  } finally {
    previewLoading.value = false
  }
}

// 收集扣款/补助：按员工按项逐行提交
const collectDeductions = (grid: any[], items: { name: string }[], type: string) => {
  const rows: any[] = []
  grid.forEach((row) => {
    items.forEach((it) => {
      const amt = Number(row[it.name] || 0)
      if (amt > 0) {
        rows.push({ type, employeeId: row.employeeId, itemName: it.name, amount: String(amt.toFixed(2)), reason: '' })
      }
    })
  })
  return rows
}

// 计件明细详情弹窗：某员工所有产品的每日每条明细，支持筛选，可改数量与单价
const detailDialogVisible = ref(false)
const detailDialogTitle = ref('')
const detailDialogRows = ref<any[]>([])
// 筛选条件：品类（多选）/ 时间区间 / 工序（多选）
const detailFilter = reactive({
  fruitTypeIds: [] as number[],
  dateRange: [] as string[] | null,
  processTypeIds: [] as number[],
})
// 筛选后的显示行（纯前端过滤，不改原始行）
const filteredDetailRows = computed(() =>
  detailDialogRows.value.filter((row) => {
    if (detailFilter.fruitTypeIds.length > 0 && !detailFilter.fruitTypeIds.includes(row.fruitTypeId)) return false
    if (detailFilter.processTypeIds.length > 0 && !detailFilter.processTypeIds.includes(row.processTypeId)) return false
    // dateRange 清空后 el-date-picker 会置为 null，需防空；只取前 10 位 yyyy-MM-dd 兼容完整时间戳
    const range = detailFilter.dateRange
    if (range && range.length === 2) {
      const d = String(row.productionDate ?? '').substring(0, 10)
      if (!d || d < range[0] || d > range[1]) return false
    }
    return true
  })
)
const detailDialogTotal = computed(() =>
  (filteredDetailRows.value.reduce((sum, row) => sum + calcDetailCents(row), 0) / 100).toFixed(2)
)
// 全量小计（不受筛选影响，对齐提交口径，避免改被筛掉的行时弹窗总账不反映）
const detailDialogAllTotal = computed(() =>
  (detailDialogRows.value.reduce((sum, row) => sum + calcDetailCents(row), 0) / 100).toFixed(2)
)
const openDetailDialog = (emp: any) => {
  detailDialogTitle.value = `计件明细详情 - ${emp.employeeName}`
  detailDialogRows.value = detailList.value.filter((r) => r.employeeId === emp.employeeId)
  detailFilter.fruitTypeIds = []
  detailFilter.dateRange = []
  detailFilter.processTypeIds = []
  detailDialogVisible.value = true
}

const buildPayrollPayload = () => ({
  periodStart: formData.periodStart,
  periodEnd: formData.periodEnd,
  details: detailList.value.map((r) => ({
    productionLaborDetailId: r.productionLaborDetailId,
    overrideUnitPrice: r.overrideUnitPrice != null ? String(r.overrideUnitPrice) : undefined,
    overrideQuantity: r.overrideQuantity != null ? String(r.overrideQuantity) : undefined,
  })),
  deductions: collectDeductions(deductionGrid.value, deductionItems.value, 'DEDUCTION'),
  subsidies: collectDeductions(subsidyGrid.value, subsidyItems.value, 'SUBSIDY'),
})

const handleSaveDraft = async () => {
  submitLoading.value = true
  try {
    await PayrollApi.createPayroll(buildPayrollPayload())
    message.success(t('common.opSuccess'))
    goBack()
  } finally {
    submitLoading.value = false
  }
}

const handleSubmitConfirm = async () => {
  try {
    await message.confirm('确认提交并结算？确认后将锁定计件明细并标记为已结算。')
  } catch {
    return
  }
  submitLoading.value = true
  try {
    // createPayroll 经 index.ts 包装器解包后直接返回结算单 Long id（非完整 CommonResult）
    const id = (await PayrollApi.createPayroll(buildPayrollPayload())) as unknown as number
    if (!id) {
      message.error('创建结算单失败，未返回结算单编号')
      return
    }
    await PayrollApi.confirmPayroll(id)
    message.success(t('common.opSuccess'))
    goBack()
  } finally {
    submitLoading.value = false
  }
}

// 重做：确认后清空当前页所有操作状态，恢复初始（纯前端，不动已存草稿）
const handleRedo = async () => {
  try {
    await message.confirm('确认重做？将清空当前页已填写的结算区间、计件明细、扣款与补助，恢复初始状态。')
  } catch {
    return
  }
  setDefaultPeriod()
  formData.employeeIds = []
  detailList.value = []
  hasPreview.value = false
  deductionItems.value = []
  subsidyItems.value = []
  deductionGrid.value = []
  subsidyGrid.value = []
  detailDialogVisible.value = false
  detailDialogRows.value = []
  detailFilter.fruitTypeIds = []
  detailFilter.dateRange = []
  detailFilter.processTypeIds = []
  message.success('已恢复初始状态')
}

const goBack = () => {
  router.push({ path: '/fruit/payroll' })
}

// 结算结束日期禁用：不能选两个月以后的日期
const disabledEndDate = (date: Date): boolean => {
  const limit = new Date()
  limit.setMonth(limit.getMonth() + 2)
  return date.getTime() > limit.getTime()
}

// 默认结算区间：本月 1 号 ~ 本月最后一天
const setDefaultPeriod = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  formData.periodStart = fmt(start)
  formData.periodEnd = fmt(end)
}

onMounted(() => {
  setDefaultPeriod()
  EmployeeApi.getEmployeeSimpleList().then((data) => {
    employeeOptions.value = data ?? []
  })
  TypeApi.getTypeSimpleList().then((data) => {
    fruitTypeOptions.value = data ?? []
  })
  ProcessTypeApi.getProcessTypeSimpleList().then((data) => {
    processTypeOptions.value = data ?? []
  })
})
</script>

<style scoped>
/* vxe-table 明暗配色由其内置 CSS 变量系统驱动（:root 明色 / [data-vxe-ui-theme=dark] 暗色），
   通过 setIsDark 同步设置 data-vxe-ui-theme 属性即可整表联动，无需在此覆盖变量 */
</style>
