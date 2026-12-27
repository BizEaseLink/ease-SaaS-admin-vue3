<template>
  <div class="mobile-profile">
    <div class="profile-head">
      <div class="profile-head__avatar"><Icon icon="mdi:account-circle-outline" :size="42" /></div>
      <div>
        <div class="profile-head__name">{{ userStore.getUser?.nickname || userStore.getUser?.username || '用户' }}</div>
        <div class="profile-head__role">{{ roleLabel }}</div>
      </div>
    </div>

    <div class="info-card">
      <div class="info-row"><span>账号</span><b>{{ userStore.getUser?.username || '-' }}</b></div>
      <div class="info-row"><span>所属部门</span><b>{{ userStore.getUser?.deptName || '湛江都赢' }}</b></div>
      <div class="info-row"><span>角色</span><b>{{ roleLabel }}</b></div>
      <div class="info-row"><span>系统</span><b>湛江都赢 · 水果加工企业内部管理系统</b></div>
    </div>

    <div class="tip-card">
      <Icon icon="mdi:information-outline" :size="16" />
      <span>手机与电脑使用同一账号与权限，可在电脑浏览器打开同一地址进入完整管理界面。</span>
    </div>

    <button type="button" class="logout-btn" @click="handleLogout">
      <Icon icon="mdi:logout" :size="18" /> 退出登录
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/modules/user'

defineOptions({ name: 'MobileProfile' })

const router = useRouter()
const userStore = useUserStore()

const roleLabel = computed(() => {
  const roles = userStore.getRoles || []
  if (roles.includes('super_admin')) return '超级管理员'
  if (roles.includes('fruit_boss')) return '老板'
  if (roles.includes('fruit_admin')) return '管理员'
  if (roles.includes('fruit_sales')) return '销售'
  if (roles.includes('fruit_warehouse')) return '仓管'
  if (roles.includes('fruit_production')) return '生产'
  return '用户'
})

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确认退出登录吗？', '提示', { type: 'warning' })
    await userStore.loginOut()
    await router.replace('/login')
  } catch {
    // 取消退出
  }
}
</script>

<style lang="scss" scoped>
.mobile-profile { display: flex; flex-direction: column; gap: 12px; }
.profile-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  color: #fff;
  background: linear-gradient(135deg, var(--el-color-primary) 0%, #f57c00 100%);
  border-radius: 14px;
  &__avatar { display: flex; align-items: center; justify-content: center; width: 52px; height: 52px; background: rgb(255 255 255 / 20%); border-radius: 50%; }
  &__name { font-size: 18px; font-weight: 600; }
  &__role { margin-top: 4px; font-size: 12px; opacity: 0.9; }
}
.info-card, .tip-card { padding: 12px 14px; background: #fff; border-radius: 12px; }
.info-row { display: flex; justify-content: space-between; padding: 10px 0; font-size: 13px; border-bottom: 1px solid #f2f4f7; &:last-child { border-bottom: none; } span { color: #909399; } b { color: #303133; font-weight: 500; } }
.tip-card { display: flex; align-items: flex-start; gap: 8px; font-size: 12px; color: #b45309; background: #fff7ed; border: 1px solid #fed7aa; }
.logout-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 12px; color: #f56c6c; font-size: 14px; background: #fff; border: none; border-radius: 12px; cursor: pointer; }
</style>
