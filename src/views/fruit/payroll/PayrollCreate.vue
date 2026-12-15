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
          <el-date-picker v-model="formData.periodEnd" type="date" value-format="YYYY-MM-DD" placeholder="选择结束日期" class="!w-180px" />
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
        <el-table v-else :data="detailList" border size="small" :show-overflow-tooltip="true" max-height="320">
          <el-table-column label="员工" align="center" width="100">
            <template #default="scope">{{ employeeName(scope.row.employeeId) }}</template>
          </el-table-column>
          <el-table-column label="品种" align="center" width="100">
            <template #default="scope">{{ fruitTypeName(scope.row.fruitTypeId) }}</template>
          </el-table-column>
          <el-table-column label="工序" align="center" width="100">
            <template #default="scope">{{ processTypeName(scope.row.processTypeId) }}</template>
          </el-table-column>
          <el-table-column label="生产日期" align="center" prop="productionDate" width="110" />
          <el-table-column label="数量(kg)" align="center" prop="quantity" width="100" />
          <el-table-column label="默认单价" align="center" prop="unitPrice" width="100" />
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
          计件总额：{{ totalAmount }}
        </div>
      </el-card>

      <!-- 扣款网格（vxe-table 可编辑，MONTHLY 整月 / SINGLE 按日，D24） -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span>扣款（MONTHLY 整月固定扣款 / SINGLE 按日单笔扣款）</span>
            <span class="text-gray-500">扣款合计：<span class="font-bold text-red-500">{{ deductionTotal }}</span></span>
          </div>
        </template>
        <vxe-table :data="deductionGrid" :edit-config="editConfig" border size="small" max-height="280" show-overflow>
          <vxe-column field="employeeName" title="员工" width="100" fixed />
          <vxe-column field="monthly" title="整月扣款(MONTHLY)" width="130" edit-render>
            <template #edit="{ row }"><vxe-input v-model="row.monthly" type="number" :min="0" :precision="2" /></template>
            <template #default="{ row }">{{ row.monthly || '-' }}</template>
          </vxe-column>
          <vxe-column v-for="d in dateColumns" :key="d" :field="d" :title="shortDate(d)" width="90" edit-render>
            <template #edit="{ row }"><vxe-input v-model="row[d]" type="number" :min="0" :precision="2" /></template>
            <template #default="{ row }">{{ row[d] || '-' }}</template>
          </vxe-column>
          <vxe-column field="subtotal" title="小计" width="100" />
        </vxe-table>
      </el-card>

      <!-- 补助网格（vxe-table 可编辑，MONTHLY 整月 / SINGLE 按日，D24） -->
      <el-card shadow="never" class="mb-15px">
        <template #header>
          <div class="flex items-center justify-between">
            <span>补助（MONTHLY 整月固定补助 / SINGLE 按日单笔补助）</span>
            <span class="text-gray-500">补助合计：<span class="font-bold text-green-500">{{ subsidyTotal }}</span></span>
          </div>
        </template>
        <vxe-table :data="subsidyGrid" :edit-config="editConfig" border size="small" max-height="280" show-overflow>
          <vxe-column field="employeeName" title="员工" width="100" fixed />
          <vxe-column field="monthly" title="整月补助(MONTHLY)" width="130" edit-render>
            <template #edit="{ row }"><vxe-input v-model="row.monthly" type="number" :min="0" :precision="2" /></template>
            <template #default="{ row }">{{ row.monthly || '-' }}</template>
          </vxe-column>
          <vxe-column v-for="d in dateColumns" :key="d" :field="d" :title="shortDate(d)" width="90" edit-render>
            <template #edit="{ row }"><vxe-input v-model="row[d]" type="number" :min="0" :precision="2" /></template>
            <template #default="{ row }">{{ row[d] || '-' }}</template>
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
import { PayrollApi } from '@/api/fruit/payroll'
import { EmployeeApi } from '@/api/fruit/employee'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProcessTypeApi } from '@/api/fruit/process-type'

/** 新建/编辑工资结算单（FE-4.2，preview + 明细 + vxe-table 扣款补助网格 D24） */
defineOptions({ name: 'FruitPayrollCreate' })

const message = useMessage()
const { t } = useI18n()
const router = useRouter()

const editConfig = { trigger: 'click', mode: 'cell', showIcon: false }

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
const processTypeName = (id?: number) => processTypeOptions.value.find((p) => p.id === id)?.name ?? ''
const previewLoading = ref(false)
const submitLoading = ref(false)
const hasPreview = ref(false)
const detailList = ref<any[]>([])

// 明细合计（金额 = 数量 × 实际单价，INV-1 十进制，禁浮点直接展示）
// 以"分"为整数累加再转元，避免浮点误差（reviewer L3）
const calcDetailCents = (row: any) => {
  const qty = Number(row.quantity || 0)
  const price = Number(row.overrideUnitPrice ?? row.unitPrice ?? 0)
  return Math.round(qty * price * 100)
}
const calcDetailAmount = (row: any) => (calcDetailCents(row) / 100).toFixed(2)
const totalAmount = computed(() =>
  (detailList.value.reduce((sum, row) => sum + calcDetailCents(row), 0) / 100).toFixed(2)
)

// 日期列：取预览明细中 distinct 生产日期（扣款/补助按日 SINGLE 粒度）
const dateColumns = computed(() => {
  const set = new Set<string>()
  detailList.value.forEach((r) => {
    if (r.productionDate) set.add(r.productionDate)
  })
  return Array.from(set).sort()
})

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

// vxe 扣款/补助网格：每行 { employeeName, monthly, [date]: amount, subtotal }
const buildGrid = () => {
  return employeeRows.value.map((e) => {
    const row: any = { employeeName: e.name, monthly: 0, subtotal: '0' }
    dateColumns.value.forEach((d) => (row[d] = 0))
    return row
  })
}
const deductionGrid = ref<any[]>([])
const subsidyGrid = ref<any[]>([])

// 网格金额以"分"为整数累加，避免浮点误差（reviewer L3）
const calcGridCents = (grid: any[]) =>
  grid.reduce(
    (sum, row) =>
      sum +
      Math.round(Number(row.monthly || 0) * 100) +
      dateColumns.value.reduce((s, d) => s + Math.round(Number(row[d] || 0) * 100), 0),
    0
  )
const deductionTotal = computed(() => (calcGridCents(deductionGrid.value) / 100).toFixed(2))
const subsidyTotal = computed(() => (calcGridCents(subsidyGrid.value) / 100).toFixed(2))
const netAmount = computed(() =>
  ((Number(totalAmount.value) * 100 - Number(deductionTotal.value) * 100 + Number(subsidyTotal.value) * 100) / 100).toFixed(2)
)

// 网格行小计（响应式更新）
const refreshSubtotal = (grid: any[]) => {
  grid.forEach((row) => {
    const s =
      (Math.round(Number(row.monthly || 0) * 100) +
        dateColumns.value.reduce((acc, d) => acc + Math.round(Number(row[d] || 0) * 100), 0)) /
      100
    row.subtotal = s.toFixed(2)
  })
}

const shortDate = (d: string) => d.slice(5)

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
    detailList.value = data ?? []
    if (detailList.value.length === 0) {
      message.info('该区间无未结算计件明细。计件明细在生产记录确认（confirm）时生成，请先在生产端确认相关生产记录；如需结算其他区间，请调整起止日期后重试。')
    }
    deductionGrid.value = buildGrid()
    subsidyGrid.value = buildGrid()
    refreshSubtotal(deductionGrid.value)
    refreshSubtotal(subsidyGrid.value)
    hasPreview.value = true
  } finally {
    previewLoading.value = false
  }
}

// 收集扣款/补助行（D20：MONTHLY 按月固定 / SINGLE 单笔临时）
const collectDeductions = (grid: any[], type: string) => {
  const rows: any[] = []
  grid.forEach((row) => {
    if (Number(row.monthly || 0) > 0) {
      rows.push({ type, scopeType: 'MONTHLY', targetDate: null, amount: String(Number(row.monthly).toFixed(2)), reason: '' })
    }
    dateColumns.value.forEach((d) => {
      if (Number(row[d] || 0) > 0) {
        rows.push({ type, scopeType: 'SINGLE', targetDate: d, amount: String(Number(row[d]).toFixed(2)), reason: '' })
      }
    })
  })
  return rows
}

const buildPayrollPayload = () => ({
  periodStart: formData.periodStart,
  periodEnd: formData.periodEnd,
  details: detailList.value.map((r) => ({
    productionLaborDetailId: r.productionLaborDetailId,
    overrideUnitPrice: r.overrideUnitPrice != null ? String(r.overrideUnitPrice) : undefined,
  })),
  deductions: collectDeductions(deductionGrid.value, 'DEDUCTION'),
  subsidies: collectDeductions(subsidyGrid.value, 'SUBSIDY'),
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

const goBack = () => {
  router.push({ path: '/fruit/payroll' })
}

onMounted(() => {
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
