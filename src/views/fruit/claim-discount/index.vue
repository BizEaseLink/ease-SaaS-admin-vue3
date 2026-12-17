<template>
  <ContentWrap>
    <div class="claim-discount-tip">
      <div><strong>索赔管理</strong>：因产品质量、损坏等问题向客户赔偿，可选「单独赔偿」（付款给客户，不冲应收）或「冲减应收」（减少客户欠款）。</div>
      <div><strong>折让管理</strong>：商业让利/折扣，确认后直接冲减对应客户的应收金额，不涉及赔偿性质。</div>
    </div>
    <el-tabs v-model="activeTab" @tab-change="handleTabChange">
      <!-- 索赔 Tab -->
      <el-tab-pane label="索赔管理" name="claim">
        <el-form class="-mb-15px" :model="claimQueryParams" ref="claimQueryFormRef" :inline="true" label-width="80px">
          <el-form-item label="索赔单号" prop="claimNo" class="!w-240px">
            <el-input v-model="claimQueryParams.claimNo" placeholder="请输入索赔单号" clearable @keyup.enter="getClaimList" class="!w-240px" />
          </el-form-item>
          <el-form-item label="客户" prop="customerId" class="!w-240px">
            <el-select v-model="claimQueryParams.customerId" placeholder="请选择客户" clearable filterable class="!w-240px">
              <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态" prop="status" class="!w-240px">
            <el-select v-model="claimQueryParams.status" placeholder="请选择状态" clearable class="!w-240px">
              <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
          </el-form-item>
          <el-form-item class="!w-full">
            <el-button @click="getClaimList"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
            <el-button @click="resetClaimQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
            <el-button type="primary" plain @click="openClaimForm('create')" v-hasPermi="['fruit:claim:create']">
              <Icon icon="ep:plus" class="mr-5px" /> 新增
            </el-button>
          </el-form-item>
        </el-form>

        <el-table row-key="id" v-loading="claimLoading" :data="claimList" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="索赔单号" align="center" prop="claimNo" />
          <el-table-column label="客户" align="center">
            <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
          </el-table-column>
          <el-table-column label="索赔金额" align="center" prop="claimAmount" width="120px">
            <template #default="scope">
              <span v-if="scope.row.claimAmount">{{ formatAmount(scope.row.claimAmount) }}</span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="处理方式" align="center" prop="handleType" width="120px">
            <template #default="scope">{{ handleTypeLabel(scope.row.handleType) }}</template>
          </el-table-column>
          <el-table-column label="状态" align="center" prop="status" width="100px">
            <template #default="scope">
              <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" align="center" min-width="220px" fixed="right">
            <template #default="scope">
              <el-button link type="primary" @click="openClaimForm('detail', scope.row.id)" v-hasPermi="['fruit:claim:query']">查看</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="primary" @click="openClaimForm('update', scope.row.id)" v-hasPermi="['fruit:claim:update']">编辑</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="success" @click="handleClaimConfirm(scope.row)" v-hasPermi="['fruit:claim:confirm']">确认</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="danger" @click="handleClaimDelete(scope.row)" v-hasPermi="['fruit:claim:delete']">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <Pagination :total="claimTotal" v-model:page="claimQueryParams.pageNo" v-model:limit="claimQueryParams.pageSize" @pagination="getClaimList" />
      </el-tab-pane>

      <!-- 折让 Tab -->
      <el-tab-pane label="折让管理" name="discount">
        <el-form class="-mb-15px" :model="discountQueryParams" ref="discountQueryFormRef" :inline="true" label-width="80px">
          <el-form-item label="折让单号" prop="discountNo" class="!w-240px">
            <el-input v-model="discountQueryParams.discountNo" placeholder="请输入折让单号" clearable @keyup.enter="getDiscountList" class="!w-240px" />
          </el-form-item>
          <el-form-item label="客户" prop="customerId" class="!w-240px">
            <el-select v-model="discountQueryParams.customerId" placeholder="请选择客户" clearable filterable class="!w-240px">
              <el-option v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态" prop="status" class="!w-240px">
            <el-select v-model="discountQueryParams.status" placeholder="请选择状态" clearable class="!w-240px">
              <el-option v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
          </el-form-item>
          <el-form-item class="!w-full">
            <el-button @click="getDiscountList"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
            <el-button @click="resetDiscountQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
            <el-button type="primary" plain @click="openDiscountForm('create')" v-hasPermi="['fruit:sales-discount:create']">
              <Icon icon="ep:plus" class="mr-5px" /> 新增
            </el-button>
          </el-form-item>
        </el-form>

        <el-table row-key="id" v-loading="discountLoading" :data="discountList" :stripe="true" :show-overflow-tooltip="true">
          <el-table-column label="折让单号" align="center" prop="discountNo" />
          <el-table-column label="客户" align="center">
            <template #default="scope">{{ customerName(scope.row.customerId) }}</template>
          </el-table-column>
          <el-table-column label="折让金额" align="center" prop="discountAmount" width="120px">
            <template #default="scope">
              <span v-if="scope.row.discountAmount">{{ formatAmount(scope.row.discountAmount) }}</span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" align="center" prop="status" width="100px">
            <template #default="scope">
              <el-tag :type="STATUS_TAG[scope.row.status]">{{ statusLabel(scope.row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" align="center" min-width="220px" fixed="right">
            <template #default="scope">
              <el-button link type="primary" @click="openDiscountForm('detail', scope.row.id)" v-hasPermi="['fruit:sales-discount:query']">查看</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="primary" @click="openDiscountForm('update', scope.row.id)" v-hasPermi="['fruit:sales-discount:update']">编辑</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="success" @click="handleDiscountConfirm(scope.row)" v-hasPermi="['fruit:sales-discount:confirm']">确认</el-button>
              <el-button v-if="scope.row.status === 'DRAFT'" link type="danger" @click="handleDiscountDelete(scope.row)" v-hasPermi="['fruit:sales-discount:delete']">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <Pagination :total="discountTotal" v-model:page="discountQueryParams.pageNo" v-model:limit="discountQueryParams.pageSize" @pagination="getDiscountList" />
      </el-tab-pane>
    </el-tabs>
  </ContentWrap>

  <ClaimForm ref="claimFormRef" @success="getClaimList" />
  <DiscountForm ref="discountFormRef" @success="getDiscountList" />
</template>

<script setup lang="ts">
import { ClaimApi, Claim } from '@/api/fruit/claim'
import { SalesDiscountApi, SalesDiscount } from '@/api/fruit/sales-discount'
import { CustomerApi, Customer } from '@/api/fruit/customer'
import { formatAmount } from '@/utils/formatTime'
import ClaimForm from './ClaimForm.vue'
import DiscountForm from './DiscountForm.vue'

defineOptions({ name: 'ClaimDiscount' })

const message = useMessage()

const activeTab = ref('claim')

const STATUS_OPTIONS = [
  { label: '草稿', value: 'DRAFT' },
  { label: '已确认', value: 'CONFIRMED' },
  { label: '已取消', value: 'CANCELLED' }
]

const STATUS_TAG: Record<string, string> = {
  DRAFT: 'info',
  CONFIRMED: 'success',
  CANCELLED: 'danger'
}

const statusLabel = (status: string) => {
  return STATUS_OPTIONS.find(s => s.value === status)?.label || status
}

const handleTypeLabel = (type: string) => {
  const map: Record<string, string> = {
    SEPARATE_COMPENSATION: '单独赔偿',
    AR_REDUCTION: '冲减应收'
  }
  return map[type] || type || '-'
}

// 客户下拉选项
const customerOptions = ref<Customer[]>([])
const getCustomerOptions = async () => {
  customerOptions.value = await CustomerApi.getCustomerSimpleList()
}
const customerName = (customerId: number) => {
  return customerOptions.value.find(c => c.id === customerId)?.name || '-'
}

// 索赔列表
const claimLoading = ref(true)
const claimList = ref<Claim[]>([])
const claimTotal = ref(0)
const claimQueryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  claimNo: undefined,
  customerId: undefined,
  status: undefined
})

const getClaimList = async () => {
  claimLoading.value = true
  try {
    const data = await ClaimApi.getClaimPage(claimQueryParams)
    claimList.value = data.list
    claimTotal.value = data.total
  } finally {
    claimLoading.value = false
  }
}

const resetClaimQuery = () => {
  claimQueryFormRef.value?.resetFields()
  getClaimList()
}

const claimFormRef = ref()
const openClaimForm = (type: 'create' | 'update' | 'detail', id?: number) => {
  claimFormRef.value.open(type, id)
}

const handleClaimConfirm = async (row: Claim) => {
  try {
    await message.confirm('确认该索赔单？')
    await ClaimApi.confirmClaim(row.id!)
    message.success('确认成功')
    await getClaimList()
  } catch {}
}

const handleClaimDelete = async (row: Claim) => {
  try {
    await message.delConfirm()
    await ClaimApi.deleteClaim(row.id!)
    message.success('删除成功')
    await getClaimList()
  } catch {}
}

// 折让列表
const discountLoading = ref(true)
const discountList = ref<SalesDiscount[]>([])
const discountTotal = ref(0)
const discountQueryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  discountNo: undefined,
  customerId: undefined,
  status: undefined
})

const getDiscountList = async () => {
  discountLoading.value = true
  try {
    const data = await SalesDiscountApi.getSalesDiscountPage(discountQueryParams)
    discountList.value = data.list
    discountTotal.value = data.total
  } finally {
    discountLoading.value = false
  }
}

const resetDiscountQuery = () => {
  discountQueryFormRef.value?.resetFields()
  getDiscountList()
}

const discountFormRef = ref()
const openDiscountForm = (type: 'create' | 'update' | 'detail', id?: number) => {
  discountFormRef.value.open(type, id)
}

const handleDiscountConfirm = async (row: SalesDiscount) => {
  try {
    await message.confirm('确认该折让单？确认后将调减应收。')
    await SalesDiscountApi.confirmSalesDiscount(row.id!)
    message.success('确认成功')
    await getDiscountList()
  } catch {}
}

const handleDiscountDelete = async (row: SalesDiscount) => {
  try {
    await message.delConfirm()
    await SalesDiscountApi.deleteSalesDiscount(row.id!)
    message.success('删除成功')
    await getDiscountList()
  } catch {}
}

const handleTabChange = (name: string) => {
  if (name === 'claim') getClaimList()
  if (name === 'discount') getDiscountList()
}

onMounted(() => {
  getCustomerOptions()
  getClaimList()
  getDiscountList()
})
</script>

<style scoped>
.claim-discount-tip {
  margin-bottom: 12px;
  padding: 10px 14px;
  background-color: #f5f7fa;
  border-left: 4px solid #409eff;
  font-size: 13px;
  color: #606266;
  line-height: 1.7;
}
.claim-discount-tip strong {
  color: #303133;
}
</style>
