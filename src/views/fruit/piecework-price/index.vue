<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form
      class="-mb-15px"
      :model="queryParams"
      ref="queryFormRef"
      :inline="true"
      label-width="68px"
    >
      <el-form-item label="水果品种" prop="fruitTypeId" class="!w-240px">
        <el-select
          v-model="queryParams.fruitTypeId"
          placeholder="请选择水果品种"
          filterable
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="item in fruitTypeOptions"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="工序" prop="processTypeId" class="!w-240px">
        <el-select
          v-model="queryParams.processTypeId"
          placeholder="请选择工序"
          filterable
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="item in processTypeOptions"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="默认单价（元/kg）" prop="unitPrice" class="!w-240px">
        <el-input
          v-model="queryParams.unitPrice"
          placeholder="请输入默认单价（元/kg）"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="状态" prop="status" class="!w-240px">
        <el-select
          v-model="queryParams.status"
          placeholder="请选择状态"
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="dict in getIntDictOptions(DICT_TYPE.COMMON_STATUS)"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="创建时间" prop="createTime" class="!w-240px">
        <el-date-picker
          v-model="queryParams.createTime"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item class="!w-full">
        <el-button @click="handleQuery"><Icon icon="ep:search" class="mr-5px" /> 搜索</el-button>
        <el-button @click="resetQuery"><Icon icon="ep:refresh" class="mr-5px" /> 重置</el-button>
        <el-button
          type="primary"
          plain
          @click="openForm('create')"
          v-hasPermi="['fruit:piecework-price:create']"
        >
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
        <el-button
          type="success"
          plain
          @click="handleExport"
          :loading="exportLoading"
          v-hasPermi="['fruit:piecework-price:export']"
        >
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
        <el-button
            type="danger"
            plain
            :disabled="isEmpty(checkedIds)"
            @click="handleDeleteBatch"
            v-hasPermi="['fruit:piecework-price:delete']"
        >
          <Icon icon="ep:delete" class="mr-5px" /> 批量删除
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表 -->
  <ContentWrap>
    <el-table
        row-key="id"
        v-loading="loading"
        :data="list"
        :stripe="true"
        :show-overflow-tooltip="true"
        @selection-change="handleRowCheckboxChange"
    >
    <el-table-column type="selection" width="55" />
      <el-table-column label="编号" align="center" prop="id" />
      <el-table-column label="水果品种" align="center" prop="fruitTypeId">
        <template #default="scope">{{ nameOf(fruitTypeMap, scope.row.fruitTypeId) }}</template>
      </el-table-column>
      <el-table-column label="工序" align="center" prop="processTypeId">
        <template #default="scope">{{ nameOf(processTypeMap, scope.row.processTypeId) }}</template>
      </el-table-column>
      <el-table-column label="默认单价（元/kg）" align="center" prop="unitPrice" />
      <el-table-column label="状态" align="center" prop="status">
        <template #default="scope">
          <dict-tag :type="DICT_TYPE.COMMON_STATUS" :value="scope.row.status" />
        </template>
      </el-table-column>
      <el-table-column label="备注" align="center" prop="remark" />
      <el-table-column
        label="创建时间"
        align="center"
        prop="createTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <el-table-column label="操作" align="center" min-width="120px">
        <template #default="scope">
          <el-button
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
            v-hasPermi="['fruit:piecework-price:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
            v-hasPermi="['fruit:piecework-price:delete']"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <!-- 分页 -->
    <Pagination
      :total="total"
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 表单弹窗：添加/修改 -->
  <PieceworkPriceForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { getIntDictOptions, DICT_TYPE } from '@/utils/dict'
import { isEmpty } from '@/utils/is'
import { dateFormatter } from '@/utils/formatTime'
import download from '@/utils/download'
import { PieceworkPriceApi, PieceworkPrice } from '@/api/fruit/piecework-price'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProcessTypeApi } from '@/api/fruit/process-type'
import PieceworkPriceForm from './PieceworkPriceForm.vue'

/** 计件默认单价 列表 */
defineOptions({ name: 'PieceworkPrice' })

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<PieceworkPrice[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const fruitTypeOptions = ref<any[]>([]) // 水果品种下拉选项
const processTypeOptions = ref<any[]>([]) // 工序下拉选项
const fruitTypeMap = ref<Map<number, string>>(new Map()) // 品种 id→名称映射（列表渲染）
const processTypeMap = ref<Map<number, string>>(new Map()) // 工序 id→名称映射（列表渲染）
// 名称映射兜底：选项加载前或 id 未命中时显示原值
const nameOf = (map: Map<number, string>, id: number) => map.get(id) ?? String(id ?? '')

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  fruitTypeId: undefined,
  processTypeId: undefined,
  unitPrice: undefined,
  status: undefined,
  createTime: []
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
const getList = async () => {
  loading.value = true
  try {
    const data = await PieceworkPriceApi.getPieceworkPricePage(queryParams)
    list.value = data.list
    total.value = data.total
  } finally {
    loading.value = false
  }
}

/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.pageNo = 1
  getList()
}

/** 重置按钮操作 */
const resetQuery = () => {
  queryFormRef.value.resetFields()
  handleQuery()
}

/** 添加/修改操作 */
const formRef = ref()
const openForm = (type: string, id?: number) => {
  formRef.value.open(type, id)
}

/** 删除按钮操作 */
const handleDelete = async (id: number) => {
  try {
    // 删除的二次确认
    await message.delConfirm()
    // 发起删除
    await PieceworkPriceApi.deletePieceworkPrice(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  } catch {}
}

/** 批量删除计件默认单价 */
const handleDeleteBatch = async () => {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await PieceworkPriceApi.deletePieceworkPriceList(checkedIds.value);
    checkedIds.value = [];
    message.success(t('common.delSuccess'))
    await getList();
  } catch {}
}

const checkedIds = ref<number[]>([])
const handleRowCheckboxChange = (records: PieceworkPrice[]) => {
  checkedIds.value = records.map((item) => item.id!);
}

/** 导出按钮操作 */
const handleExport = async () => {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出
    exportLoading.value = true
    const data = await PieceworkPriceApi.exportPieceworkPrice(queryParams)
    download.excel(data, '计件默认单价.xls')
  } catch {
  } finally {
    exportLoading.value = false
  }
}

/** 初始化 **/
onMounted(() => {
  getList()
  // 加载下拉选项与名称映射（仅显示开启项）
  TypeApi.getTypeSimpleList()
    .then((list) => {
      fruitTypeOptions.value = list
      fruitTypeMap.value = new Map(list.map((item) => [item.id, item.name]))
    })
    .catch(() => {})
  ProcessTypeApi.getProcessTypeSimpleList()
    .then((list) => {
      processTypeOptions.value = list
      processTypeMap.value = new Map(list.map((item) => [item.id, item.name]))
    })
    .catch(() => {})
})
</script>
