<template>
  <div class="mobile-layout">
    <header class="mobile-header">
      <div class="mobile-header__left">
        <button
          v-if="showBack"
          class="mobile-header__back"
          type="button"
          aria-label="返回"
          @click="goBack"
        >
          <Icon icon="mdi:arrow-left" :size="20" />
        </button>
        <div>
          <div class="mobile-header__brand">湛江都赢</div>
          <div class="mobile-header__title">{{ pageTitle }}</div>
        </div>
      </div>
      <div class="mobile-header__right">
        <span class="mobile-header__role">{{ roleLabel }}</span>
      </div>
    </header>

    <main class="mobile-body">
      <RouterView />
    </main>

    <nav class="mobile-tabs" aria-label="底部导航">
      <button
        v-for="tab in tabs"
        :key="tab.path"
        type="button"
        class="mobile-tab"
        :class="{ 'is-active': isActive(tab) }"
        @click="goTab(tab)"
      >
        <Icon :icon="tab.icon" :size="22" />
        <span>{{ tab.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/store/modules/user'

defineOptions({ name: 'MobileLayout' })

const route = useRoute()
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

const tabs = [
  { label: '首页', icon: 'mdi:home-outline', path: '/fruit/mobile-home' },
  { label: '业务', icon: 'mdi:apps', path: '/fruit/mobile-biz' },
  { label: '看板', icon: 'mdi:chart-box-outline', path: '/fruit/dashboard' },
  { label: '我的', icon: 'mdi:account-circle-outline', path: '/fruit/mobile-profile' }
]

const tabPaths = tabs.map((t) => t.path)
const showBack = computed(() => !tabPaths.includes(route.path))
const pageTitle = computed(() => (route.meta?.title as string) || '湛江都赢')

const isActive = (tab: { path: string }) =>
  route.path === tab.path || (tab.path === '/fruit/mobile-biz' && route.path.startsWith('/fruit/mobile-biz'))

const goTab = (tab: { path: string }) => {
  if (route.path !== tab.path) router.push(tab.path)
}
const goBack = () => router.back()
</script>

<style lang="scss" scoped>
.mobile-layout {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #f6f7f9;
}

.mobile-header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 14px;
  color: #fff;
  background: linear-gradient(135deg, var(--el-color-primary) 0%, #f57c00 100%);
  box-shadow: 0 2px 10px rgb(245 124 0 / 22%);

  &__left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__back {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    color: #fff;
    background: rgb(255 255 255 / 18%);
    border: none;
    border-radius: 50%;
    cursor: pointer;
  }

  &__brand {
    font-size: 11px;
    opacity: 0.82;
    line-height: 14px;
  }

  &__title {
    font-size: 16px;
    font-weight: 600;
    line-height: 20px;
  }

  &__role {
    padding: 3px 10px;
    font-size: 12px;
    background: rgb(255 255 255 / 22%);
    border-radius: 999px;
  }
}

.mobile-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px 12px 76px;
  -webkit-overflow-scrolling: touch;
}

.mobile-tabs {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  height: 60px;
  padding-bottom: env(safe-area-inset-bottom);
  background: #fff;
  border-top: 1px solid #eee;
  box-shadow: 0 -2px 10px rgb(0 0 0 / 4%);
}

.mobile-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: #8a94a6;
  font-size: 11px;
  background: transparent;
  border: none;
  cursor: pointer;

  &.is-active {
    color: var(--el-color-primary);
    font-weight: 600;
  }
}
</style>
