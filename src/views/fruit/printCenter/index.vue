<!--
  FE-8.1 打印中心首页
  6 类单据打印入口卡片，点击跳转对应单据列表页（列表页含打印按钮）
  菜单入口由后端菜单 SQL 指向 fruit/printCenter/index
-->
<template>
  <ContentWrap>
    <div class="print-center-header">
      <h2 class="text-18px font-bold">打印中心</h2>
      <p class="text-13px text-#909399 mt-4px">选择单据类型进入管理列表，在列表中点击"打印"进行单据打印</p>
    </div>
    <el-row :gutter="16">
      <el-col
        v-for="item in printEntries"
        :key="item.type"
        :xs="24"
        :sm="12"
        :md="8"
        :lg="6"
      >
        <el-card
          shadow="hover"
          class="print-entry-card cursor-pointer"
          @click="goToList(item.path)"
        >
          <div class="flex items-center gap-12px">
            <el-icon :size="32" :color="item.color">
              <component :is="item.icon" />
            </el-icon>
            <div>
              <div class="text-15px font-bold">{{ item.title }}</div>
              <div class="text-12px text-#909399 mt-2px">{{ item.desc }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </ContentWrap>
</template>

<script lang="ts" setup>
import { useRouter } from 'vue-router'
import { PRINT_DOC_CONFIGS, type PrintDocType } from './printConfig'

defineOptions({ name: 'PrintCenter' })

const router = useRouter()

interface PrintEntry {
  type: PrintDocType
  title: string
  desc: string
  icon: string
  color: string
  path: string
}

const printEntries: PrintEntry[] = [
  {
    type: 'raw-receipt',
    title: PRINT_DOC_CONFIGS['raw-receipt'].title,
    desc: '原料验收单据打印',
    icon: 'ep:box',
    color: '#409eff',
    path: '/fruit/raw-receipt'
  },
  {
    type: 'production-record',
    title: PRINT_DOC_CONFIGS['production-record'].title,
    desc: '生产记录单据打印',
    icon: 'ep:semi-select',
    color: '#67c23a',
    path: '/fruit/production-record'
  },
  {
    type: 'production-labor-detail',
    title: PRINT_DOC_CONFIGS['production-labor-detail'].title,
    desc: '计件明细单据打印',
    icon: 'ep:coin',
    color: '#e6a23c',
    path: '/fruit/production-labor-detail'
  },
  {
    type: 'product-inbound',
    title: PRINT_DOC_CONFIGS['product-inbound'].title,
    desc: '成品入库单据打印',
    icon: 'ep:download',
    color: '#409eff',
    path: '/fruit/product-inbound'
  },
  {
    type: 'product-outbound',
    title: PRINT_DOC_CONFIGS['product-outbound'].title,
    desc: '成品出库单据打印',
    icon: 'ep:upload',
    color: '#f56c6c',
    path: '/fruit/product-outbound'
  },
  {
    type: 'delivery-order',
    title: PRINT_DOC_CONFIGS['delivery-order'].title,
    desc: '销售发货单据打印',
    icon: 'ep:van',
    color: '#909399',
    path: '/fruit/sales-delivery'
  }
]

/** 跳转到对应单据列表页 */
function goToList(path: string) {
  router.push(path)
}
</script>

<style scoped>
.print-center-header {
  margin-bottom: 20px;
}
.print-entry-card {
  margin-bottom: 16px;
  transition: transform 0.2s;
}
.print-entry-card:hover {
  transform: translateY(-2px);
}
</style>
