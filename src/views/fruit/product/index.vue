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
      <el-form-item label="产品编码" prop="code" class="!w-240px">
        <el-input
          v-model="queryParams.code"
          placeholder="请输入产品编码"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="产品名称" prop="name" class="!w-240px">
        <el-input
          v-model="queryParams.name"
          placeholder="请输入产品名称"
          clearable
          @keyup.enter="handleQuery"
          class="!w-240px"
        />
      </el-form-item>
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
      <el-form-item label="属性值组合" prop="attrValueIds" class="!w-240px">
        <el-select
          v-model="attrValueIdsFilter"
          multiple
          collapse-tags
          collapse-tags-tooltip
          placeholder="请选择属性值组合"
          filterable
          class="!w-240px"
        >
          <el-option-group
            v-for="group in attrValueGroups"
            :key="group.attributeId"
            :label="group.attributeName"
          >
            <el-option
              v-for="item in group.items"
              :key="item.id"
              :label="item.value"
              :value="item.id"
            />
          </el-option-group>
        </el-select>
      </el-form-item>
      <el-form-item label="计量单位" prop="unit" class="!w-240px">
        <el-select
          v-model="queryParams.unit"
          placeholder="请选择计量单位"
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="dict in getDictOptions('FRUIT_UNIT')"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="产品分类" prop="category" class="!w-240px">
        <el-select
          v-model="queryParams.category"
          placeholder="请选择产品分类"
          clearable
          class="!w-240px"
        >
          <el-option
            v-for="dict in getDictOptions('FRUIT_PRODUCT_CATEGORY')"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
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
          v-hasPermi="['fruit:product:create']"
        >
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
        <el-button
          type="success"
          plain
          @click="handleExport"
          :loading="exportLoading"
          v-hasPermi="['fruit:product:export']"
        >
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
        <ExcelTableActions mode="import" type="PRODUCT" @success="getList" />
        <el-button
            type="danger"
            plain
            :disabled="isEmpty(checkedIds)"
            @click="handleDeleteBatch"
            v-hasPermi="['fruit:product:delete']"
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
      <el-table-column label="产品编码" align="center" prop="code" />
      <el-table-column label="产品名称" align="center" prop="name" />
      <el-table-column label="水果品种" align="center" prop="fruitTypeId">
        <template #default="scope">{{ nameOf(fruitTypeMap, scope.row.fruitTypeId) }}</template>
      </el-table-column>
      <el-table-column label="属性值组合" align="center" prop="attrValueIds">
        <template #default="scope">
          {{ attrValueLabel(scope.row.attrValueIds) }}
        </template>
      </el-table-column>
      <el-table-column label="计量单位" align="center">
        <template #default="scope">
          <dict-tag :type="'FRUIT_UNIT'" :value="scope.row.unit" />
        </template>
      </el-table-column>
      <el-table-column label="产品分类" align="center" prop="category">
        <template #default="scope">
          <dict-tag :type="'FRUIT_PRODUCT_CATEGORY'" :value="scope.row.category" />
        </template>
      </el-table-column>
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
            v-hasPermi="['fruit:product:update']"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
            v-hasPermi="['fruit:product:delete']"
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
  <ProductForm ref="formRef" @success="getList" />
</template>

<script setup lang="ts">
import { getIntDictOptions, getDictOptions, DICT_TYPE } from '@/utils/dict'
import { isEmpty } from '@/utils/is'
import { dateFormatter } from '@/utils/formatTime'
import download from '@/utils/download'
import ExcelTableActions from '../excel/components/ExcelTableActions.vue'
import { ProductApi, Product } from '@/api/fruit/product'
import { TypeApi } from '@/api/fruit/fruit-type'
import { ProductAttributeApi } from '@/api/fruit/product-attribute'
import ProductForm from './ProductForm.vue'

/** 产品 SKU 列表 */
defineOptions({ name: 'Product' })

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<Product[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const fruitTypeOptions = ref<any[]>([]) // 水果品种下拉选项
const fruitTypeMap = ref<Map<number, string>>(new Map()) // 品种 id→名称映射（列表渲染）
const nameOf = (map: Map<number, string>, id: number) => map.get(id) ?? String(id ?? '')
const attrValueGroups = ref<{ attributeId: number; attributeName: string; items: any[] }[]>([]) // 属性值分组选项
const attrValueIdsFilter = ref<number[]>([]) // 搜索区选中的属性值 id 列表
const attrValueMap = ref<Map<number, string>>(new Map()) // 属性值 id→展示标签（列表渲染）
const attrValueLabel = (commaStr: string) =>
  String(commaStr || '')
    .split(',')
    .filter((s) => s.trim() !== '')
    .map((s) => attrValueMap.value.get(Number(s)) ?? s)
    .join('、')

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  code: undefined,
  name: undefined,
  fruitTypeId: undefined,
  unit: undefined,
  category: undefined,
  status: undefined,
  createTime: []
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
const getList = async () => {
  loading.value = true
  try {
    const params = {
      ...queryParams,
      // 多选筛选：id 数组拼回逗号字符串（与后端契约一致）
      attrValueIds: attrValueIdsFilter.value.length
        ? attrValueIdsFilter.value.join(',')
        : undefined
    }
    const data = await ProductApi.getProductPage(params)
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
  attrValueIdsFilter.value = []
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
    await ProductApi.deleteProduct(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  } catch {}
}

/** 批量删除产品 SKU */
const handleDeleteBatch = async () => {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await ProductApi.deleteProductList(checkedIds.value);
    checkedIds.value = [];
    message.success(t('common.delSuccess'))
    await getList();
  } catch {}
}

const checkedIds = ref<number[]>([])
const handleRowCheckboxChange = (records: Product[]) => {
  checkedIds.value = records.map((item) => item.id!);
}

/** 导出按钮操作 */
const handleExport = async () => {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出（导出沿用当前筛选条件）
    exportLoading.value = true
    const data = await ProductApi.exportProduct({
      ...queryParams,
      attrValueIds: attrValueIdsFilter.value.length
        ? attrValueIdsFilter.value.join(',')
        : undefined
    })
    download.excel(data, '产品 SKU.xlsx')
  } catch {
  } finally {
    exportLoading.value = false
  }
}

/** 初始化 **/
onMounted(() => {
  getList()
  // 加载水果品种下拉选项与名称映射（仅显示开启项）
  TypeApi.getTypeSimpleList()
    .then((list) => {
      fruitTypeOptions.value = list
      fruitTypeMap.value = new Map(list.map((item) => [item.id, item.name]))
    })
    .catch(() => {})
  // 加载属性值分组选项与 id→展示标签映射
  ProductAttributeApi.getProductAttributeValueSimpleList()
    .then((values) => {
      const groups = new Map<number, { attributeId: number; attributeName: string; items: any[] }>()
      for (const v of values) {
        const key = v.attributeId
        if (!groups.has(key)) {
          groups.set(key, { attributeId: key, attributeName: v.attributeName || '', items: [] })
        }
        groups.get(key)!.items.push(v)
        attrValueMap.value.set(v.id, `${v.attributeName || ''}-${v.value || ''}`)
      }
      attrValueGroups.value = [...groups.values()]
    })
    .catch(() => {})
})
</script>
