<!--
  FE-8.2 一级页面：标签模板列表（表格内联编辑基础信息）
  点「设计」进入二级页面「标签设计器」，设计器顶部仍可直接切换模板。
-->
<template>
  <div class="label-template-list-page">
    <el-card shadow="never" class="mb-12px">
      <template #header>
        <div class="header-row">
          <span>标签模板列表 <span class="text-12px text-[var(--el-text-color-secondary)]">（表格内直接编辑基础信息，点「设计」进入画布）</span></span>
          <span>
            <el-button size="small" @click="loadList">
              <Icon icon="mdi:refresh" /> 刷新
            </el-button>
            <el-button type="primary" size="small" :loading="submitting" @click="createNew">
              <Icon icon="mdi:plus" /> 新建模板
            </el-button>
          </span>
        </div>
      </template>
      <el-form :model="query" inline size="small">
        <el-form-item label="模板名称">
          <el-input v-model="query.templateName" clearable placeholder="输入名称" style="width: 180px" @keyup.enter="onSearch" />
        </el-form-item>
        <el-form-item label="模板编码">
          <el-input v-model="query.templateCode" clearable placeholder="输入编码" style="width: 160px" @keyup.enter="onSearch" />
        </el-form-item>
        <el-form-item label="单据类型">
          <el-select v-model="query.bizType" clearable placeholder="全部" style="width: 160px">
            <el-option v-for="t in LABEL_BIZ_TYPES" :key="t.bizType" :label="t.label" :value="t.bizType" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 110px">
            <el-option label="启用" value="ENABLED" />
            <el-option label="停用" value="DISABLED" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="onSearch">
            <Icon icon="mdi:magnify" /> 查询
          </el-button>
          <el-button @click="onReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <el-table :data="list" v-loading="loading" size="small" border>
        <el-table-column label="模板名称" min-width="180">
          <template #default="{ row }">
            <el-input v-model="row.templateName" size="small" @change="saveMeta(row)" />
          </template>
        </el-table-column>
        <el-table-column label="模板编码" width="150">
          <template #default="{ row }">
            <el-input v-model="row.templateCode" size="small" placeholder="留空按规则生成" @change="saveMeta(row)" />
          </template>
        </el-table-column>
        <el-table-column label="单据类型" width="160">
          <template #default="{ row }">
            <el-select v-model="row.bizType" size="small" clearable placeholder="通用" @change="saveMeta(row)">
              <el-option v-for="t in LABEL_BIZ_TYPES" :key="t.bizType" :label="t.label" :value="t.bizType" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="画布尺寸" width="110">
          <template #default="{ row }">{{ row.sizeWidth }}×{{ row.sizeHeight }} mm</template>
        </el-table-column>
        <el-table-column label="打印机" width="120">
          <template #default="{ row }">
            <el-select v-model="row.printerType" size="small" @change="saveMeta(row)">
              <el-option label="热敏" value="THERMAL" />
              <el-option label="热转印" value="TRANSFER" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="105">
          <template #default="{ row }">
            <el-select v-model="row.status" size="small" @change="saveMeta(row)">
              <el-option label="启用" value="ENABLED" />
              <el-option label="停用" value="DISABLED" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="当前版本" width="90" align="center">
          <template #default="{ row }">v{{ row.currentVersion }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="160">
          <template #default="{ row }">
            <el-input v-model="row.remark" size="small" placeholder="选填" @change="saveMeta(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDesigner(row)">
              <Icon icon="mdi:form-textbox" /> 设计
            </el-button>
            <el-button link type="primary" size="small" @click="copyRow(row)">
              <Icon icon="mdi:content-copy" /> 复制
            </el-button>
            <el-button link type="danger" size="small" @click="deleteRow(row)">
              <Icon icon="mdi:trash-can-outline" /> 删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="flex justify-end mt-12px">
        <el-pagination
          v-model:current-page="query.pageNo"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @size-change="loadList"
          @current-change="loadList"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  LabelTemplateApi,
  type LabelTemplateResp
} from '@/api/fruit/labelTemplate'
import { createBlankTemplate } from '../labelDesigner/labelDesignerUtils'
import { LABEL_BIZ_TYPES } from '../labelDesigner/labelBizFields'

defineOptions({ name: 'FruitLabelTemplateList' })

const router = useRouter()
const loading = ref(false)
const submitting = ref(false)
const list = ref<LabelTemplateResp[]>([])
const total = ref(0)
const query = reactive({
  pageNo: 1,
  pageSize: 20,
  templateName: '',
  templateCode: '',
  bizType: '',
  status: ''
})

async function loadList() {
  loading.value = true
  try {
    const res = await LabelTemplateApi.getPage({ ...query })
    list.value = res?.list || []
    total.value = res?.total || 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.pageNo = 1
  void loadList()
}

function onReset() {
  query.templateName = ''
  query.templateCode = ''
  query.bizType = ''
  query.status = ''
  query.pageNo = 1
  void loadList()
}

async function saveMeta(row: LabelTemplateResp) {
  if (!row.templateName?.trim()) {
    ElMessage.warning('模板名称不能为空')
    void loadList()
    return
  }
  try {
    await LabelTemplateApi.updateMeta({
      id: row.id,
      templateName: row.templateName.trim(),
      templateCode: row.templateCode,
      bizType: row.bizType,
      printerType: row.printerType,
      status: row.status,
      remark: row.remark
    })
    ElMessage.success('已保存')
    await loadList()
  } catch (e: any) {
    ElMessage.error(e?.msg || '保存失败，请检查单据类型与当前模板字段是否匹配')
    await loadList()
  }
}

function openDesigner(row: LabelTemplateResp) {
  void router.push({ name: 'FruitLabelDesigner', params: { templateId: String(row.id) } })
}

async function createNew() {
  submitting.value = true
  try {
    const id = await LabelTemplateApi.createTemplate({
      templateName: '新建标签模板',
      templateCode: '',
      bizType: LABEL_BIZ_TYPES[0].bizType,
      templateJson: JSON.stringify(createBlankTemplate())
    })
    ElMessage.success('已创建模板，进入设计器')
    openDesigner({ id } as LabelTemplateResp)
  } catch (e: any) {
    ElMessage.error(e?.msg || '创建失败')
  } finally {
    submitting.value = false
  }
}

async function copyRow(row: LabelTemplateResp) {
  const name = await ElMessageBox.prompt('请输入新模板名称', '复制标签模板', {
    inputValue: `${row.templateName} - 副本`
  }).then((r) => r.value).catch(() => null)
  if (!name) return
  const code = await ElMessageBox.prompt('请输入新模板编码（留空按编码规则自动生成）', '复制标签模板', {
    inputValue: ''
  }).then((r) => r.value).catch(() => null)
  if (code === null) return
  await LabelTemplateApi.copyTemplate({ sourceId: row.id, templateName: name, templateCode: code })
  ElMessage.success('复制成功')
  await loadList()
}

async function deleteRow(row: LabelTemplateResp) {
  await ElMessageBox.confirm(`确认删除标签模板「${row.templateName}」？`, '提示', { type: 'warning' })
  await LabelTemplateApi.deleteTemplate(row.id)
  ElMessage.success('删除成功')
  await loadList()
}

onMounted(() => {
  void loadList()
})
</script>

<style scoped>
.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
</style>
