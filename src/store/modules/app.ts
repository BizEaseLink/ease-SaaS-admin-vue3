import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import { ElementPlusSize } from '@/types/elementPlus'
import { LayoutType } from '@/types/layout'
import { ThemeTypes } from '@/types/theme'
import { humpToUnderline, setCssVar } from '@/utils'
import { colorIsDark, getCssColorVariable, hexToRGB, lighten, mix } from '@/utils/color'
import { isHeaderNavLayout } from '@/utils/layout'
import { useCssVar } from '@vueuse/core'
import { defineStore } from 'pinia'
import { store } from '../index'

const { wsCache } = useCache()

/**
 * 主题分为主色、菜单、头部三部分：用户显式设置过的部分（customThemeParts）按已保存颜色以内联变量渲染；
 * 未设置的部分不写内联，由 var.css 按明暗提供默认值
 */
export type ThemePart = 'primary' | 'menu' | 'header'

const THEME_PARTS: ThemePart[] = ['primary', 'menu', 'header']

/**
 * 固定布局与主题配置（湛江都赢）：写死不读缓存、不允许设置面板覆盖。
 * 需调整时修改此处并重新构建。
 */
const FIXED_THEME: ThemeTypes = {
  elColorPrimary: '#ff9800',
  leftMenuBorderColor: '#eee',
  leftMenuBgColor: '#fff',
  leftMenuBgLightColor: '#fff',
  leftMenuBgActiveColor: 'RGBA(255,152,0,0.1)',
  leftMenuCollapseBgActiveColor: 'RGBA(255,152,0,0.1)',
  leftMenuTextColor: '#333',
  leftMenuTextActiveColor: 'var(--el-color-primary)',
  logoTitleTextColor: '#172033',
  logoBorderColor: '#eee',
  topHeaderBgColor: '#fff',
  topHeaderTextColor: 'inherit',
  topHeaderHoverColor: '#f6f6f6',
  topToolBorderColor: '#eee'
}
const FIXED_CONFIG = {
  breadcrumb: true,
  breadcrumbIcon: true,
  hamburger: true,
  screenfull: false,
  size: true,
  locale: false,
  message: false,
  im: false,
  search: false,
  tagsView: true,
  tagsViewImmerse: true,
  tagsViewIcon: true,
  logo: false,
  uniqueOpened: false,
  fixedHeader: true,
  footer: true,
  greyMode: false,
  layout: 'sidebar-nav' as LayoutType,
  isDark: false,
  currentSize: 'large' as ElementPlusSize
}

const THEME_PART_KEYS: Record<ThemePart, string[]> = {
  primary: ['elColorPrimary'],
  menu: [
    'leftMenuBorderColor',
    'leftMenuBgColor',
    'leftMenuBgLightColor',
    'leftMenuBgActiveColor',
    'leftMenuCollapseBgActiveColor',
    'leftMenuTextColor',
    'leftMenuTextActiveColor',
    'logoTitleTextColor',
    'logoBorderColor'
  ],
  header: ['topHeaderBgColor', 'topHeaderTextColor', 'topHeaderHoverColor', 'topToolBorderColor']
}

const getThemePart = (key: string): ThemePart | undefined =>
  THEME_PARTS.find((part) => THEME_PART_KEYS[part].includes(key))

const PRIMARY_LEVEL_VARS = [
  '--el-color-primary-light-3',
  '--el-color-primary-light-5',
  '--el-color-primary-light-7',
  '--el-color-primary-light-8',
  '--el-color-primary-light-9',
  '--el-color-primary-dark-2'
]

const removeCssVar = (prop: string) => {
  document.documentElement.style.removeProperty(prop)
}

/**
 * 已自定义的主题部分：无 THEME 缓存为全新默认（忽略残留标记）；
 * 有 THEME 缓存时只认合法标记，标记缺失或异常一律视为全部自定义，不按颜色推断用户意图
 */
const resolveCustomThemeParts = (): ThemePart[] => {
  if (!wsCache.get(CACHE_KEY.THEME)) {
    return []
  }
  const parts = wsCache.get(CACHE_KEY.THEME_CUSTOM_PARTS)
  if (Array.isArray(parts) && parts.every((part) => THEME_PARTS.includes(part))) {
    return THEME_PARTS.filter((part) => parts.includes(part))
  }
  return [...THEME_PARTS]
}

// 按菜单背景色推导菜单主题（原 setMenuTheme 规则，由 Setting 移入）
const getMenuThemeByColor = (color: string): Recordable => {
  const primaryColor = useCssVar('--el-color-primary', document.documentElement)
  const isDarkColor = colorIsDark(color)
  return {
    // 左侧菜单边框颜色
    leftMenuBorderColor: isDarkColor ? 'inherit' : '#eee',
    // 左侧菜单背景颜色
    leftMenuBgColor: color,
    // 左侧菜单浅色背景颜色
    leftMenuBgLightColor: isDarkColor ? lighten(color!, 6) : color,
    // 左侧菜单选中背景颜色
    leftMenuBgActiveColor: isDarkColor
      ? 'var(--el-color-primary)'
      : hexToRGB(primaryColor.value || '#409eff', 0.1),
    // 左侧菜单收起选中背景颜色
    leftMenuCollapseBgActiveColor: isDarkColor
      ? 'var(--el-color-primary)'
      : hexToRGB(primaryColor.value || '#409eff', 0.1),
    // 左侧菜单字体颜色
    leftMenuTextColor: isDarkColor ? '#bfcbd9' : '#333',
    // 左侧菜单选中字体颜色
    leftMenuTextActiveColor: isDarkColor ? '#fff' : 'var(--el-color-primary)',
    // logo字体颜色
    // 浅色菜单取上游浅色 Logo 标题色，避免继承暗色模式正文浅色字后在白底上不可读
    logoTitleTextColor: isDarkColor ? '#fff' : '#172033',
    // logo边框颜色
    logoBorderColor: isDarkColor ? color : '#eee'
  }
}

// 按头部背景色推导头部主题（原 setHeaderTheme 规则）
const getHeaderThemeByColor = (color: string): Recordable => {
  const isDarkColor = colorIsDark(color)
  return {
    topHeaderBgColor: color,
    topHeaderTextColor: isDarkColor ? '#fff' : 'inherit',
    topHeaderHoverColor: isDarkColor ? lighten(color!, 6) : '#f6f6f6',
    topToolBorderColor: isDarkColor ? color : '#eee'
  }
}

interface AppState {
  breadcrumb: boolean
  breadcrumbIcon: boolean
  collapse: boolean
  uniqueOpened: boolean
  hamburger: boolean
  screenfull: boolean
  search: boolean
  size: boolean
  locale: boolean
  message: boolean
  im: boolean
  tagsView: boolean
  tagsViewImmerse: boolean
  tagsViewIcon: boolean
  logo: boolean
  fixedHeader: boolean
  greyMode: boolean
  pageLoading: boolean
  layout: LayoutType
  title: string
  isDark: boolean
  currentSize: ElementPlusSize
  sizeMap: ElementPlusSize[]
  mobile: boolean
  footer: boolean
  theme: ThemeTypes
  customThemeParts: ThemePart[]
  fixedMenu: boolean
}

export const useAppStore = defineStore('app', {
  state: (): AppState => {
    return {
      sizeMap: ['default', 'large', 'small'],
      mobile: false, // 是否是移动端
      title: import.meta.env.VITE_APP_TITLE, // 标题
      pageLoading: false, // 路由跳转loading
      // 折叠菜单：刷新后恢复桌面端上次的折叠状态，只认布尔 true
      collapse: wsCache.get(CACHE_KEY.COLLAPSE) === true,
      fixedMenu: wsCache.get(CACHE_KEY.FIXED_MENU) || false, // 是否固定菜单
      ...FIXED_CONFIG,
      // 固定主题：全部部分按内联变量渲染，忽略旧缓存
      customThemeParts: [...THEME_PARTS],
      theme: { ...FIXED_THEME }
    }
  },
  getters: {
    getBreadcrumb(): boolean {
      return this.breadcrumb
    },
    getBreadcrumbIcon(): boolean {
      return this.breadcrumbIcon
    },
    getCollapse(): boolean {
      return this.collapse
    },
    getUniqueOpened(): boolean {
      return this.uniqueOpened
    },
    getHamburger(): boolean {
      return this.hamburger
    },
    getScreenfull(): boolean {
      return this.screenfull
    },
    getSize(): boolean {
      return this.size
    },
    getLocale(): boolean {
      return this.locale
    },
    getMessage(): boolean {
      return this.message
    },
    getIm(): boolean {
      return this.im
    },
    getTagsView(): boolean {
      return this.tagsView
    },
    getTagsViewImmerse(): boolean {
      return this.tagsViewImmerse
    },
    getTagsViewIcon(): boolean {
      return this.tagsViewIcon
    },
    getLogo(): boolean {
      return this.logo
    },
    getFixedHeader(): boolean {
      return this.fixedHeader
    },
    getGreyMode(): boolean {
      return this.greyMode
    },
    getFixedMenu(): boolean {
      return this.fixedMenu
    },
    getPageLoading(): boolean {
      return this.pageLoading
    },
    getLayout(): LayoutType {
      return this.layout
    },
    getTitle(): string {
      return this.title
    },
    getIsDark(): boolean {
      return this.isDark
    },
    getCurrentSize(): ElementPlusSize {
      return this.currentSize
    },
    getSizeMap(): ElementPlusSize[] {
      return this.sizeMap
    },
    getMobile(): boolean {
      return this.mobile
    },
    getTheme(): ThemeTypes {
      return this.theme
    },
    getCustomThemeParts(): ThemePart[] {
      return this.customThemeParts
    },
    getFooter(): boolean {
      return this.footer
    }
  },
  actions: {
    setPrimaryLight() {
      if (this.customThemeParts.includes('primary') && this.theme.elColorPrimary) {
        const elColorPrimary = this.theme.elColorPrimary
        // 与 Element Plus 一致：light-* 明色混白、暗色混暗色背景 #141414；dark-2 明色混黑、暗色混白
        const lightBase = this.isDark ? '#141414' : '#ffffff'
        const darkBase = this.isDark ? '#ffffff' : '#000000'
        const lightList = [3, 5, 7, 8, 9]
        lightList.forEach((v) => {
          setCssVar(`--el-color-primary-light-${v}`, mix(lightBase, elColorPrimary, v / 10))
        })
        setCssVar(`--el-color-primary-dark-2`, mix(darkBase, elColorPrimary, 0.2))
      } else {
        // 未自定义主色：主色及色阶由 var.css 按明暗提供
        removeCssVar('--el-color-primary')
        PRIMARY_LEVEL_VARS.forEach(removeCssVar)
      }
      this.setAllColorRgbVars()
    },

    // 处理element自带的主题色和辅助色的-rgb切换主题变化，如：--el-color-primary-rgb
    setAllColorRgbVars() {
      // 需要处理的颜色类型列表
      const colorTypes = ['primary', 'success', 'warning', 'danger', 'error', 'info']

      colorTypes.forEach((type) => {
        // 获取当前颜色值
        const colorValue = getCssColorVariable(`--el-color-${type}`)
        if (colorValue) {
          // 转换为rgba并提取RGB部分
          const rgbaString = hexToRGB(colorValue, 1)
          const rgbValues = rgbaString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i)
          if (rgbValues) {
            const [, r, g, b] = rgbValues
            // 设置对应的RGB变量
            setCssVar(`--el-color-${type}-rgb`, `${r}, ${g}, ${b}`)
          }
        }
      })
    },
    setBreadcrumb(_breadcrumb: boolean) { /* 固定配置，忽略修改 */ },
    setBreadcrumbIcon(_breadcrumbIcon: boolean) { /* 固定配置 */ },
    setCollapse(collapse: boolean) {
      this.collapse = collapse
      // 移动端的自动收起、抽屉开合不写入缓存，避免回到桌面端刷新后沿用移动端状态
      if (!this.mobile) {
        wsCache.set(CACHE_KEY.COLLAPSE, collapse)
      }
    },
    setUniqueOpened(_uniqueOpened: boolean) { /* 固定配置 */ },
    setHamburger(_hamburger: boolean) { /* 固定配置 */ },
    setScreenfull(_screenfull: boolean) { /* 固定配置 */ },
    setSize(_size: boolean) { /* 固定配置 */ },
    setLocale(_locale: boolean) { /* 固定配置 */ },
    setMessage(_message: boolean) { /* 固定配置 */ },
    setIm(_im: boolean) { /* 固定配置 */ },
    setTagsView(_tagsView: boolean) { /* 固定配置 */ },
    setTagsViewImmerse(_tagsViewImmerse: boolean) { /* 固定配置 */ },
    setTagsViewIcon(_tagsViewIcon: boolean) { /* 固定配置 */ },
    setLogo(_logo: boolean) { /* 固定配置 */ },
    setFixedHeader(_fixedHeader: boolean) { /* 固定配置 */ },
    setGreyMode(_greyMode: boolean) { /* 固定配置 */ },
    setFixedMenu(fixedMenu: boolean) {
      wsCache.set(CACHE_KEY.FIXED_MENU, fixedMenu)
      this.fixedMenu = fixedMenu
    },
    setPageLoading(pageLoading: boolean) {
      this.pageLoading = pageLoading
    },
    setLayout(_layout: LayoutType) { /* 固定为 sidebar-nav */ },
    restoreLayout() { /* 固定为 sidebar-nav */ },
    setTitle(title: string) {
      this.title = title
    },
    setIsDark(_isDark: boolean) {
      // 固定浅色模式，忽略缓存与系统偏好
      this.isDark = false
      document.documentElement.classList.add('light')
      document.documentElement.classList.remove('dark')
      this.setPrimaryLight()
    },
    setCurrentSize(_currentSize: ElementPlusSize) { /* 固定为 large */ },
    setMobile(mobile: boolean) {
      this.mobile = mobile
    },
    // 显式设置主题（设置抽屉选色或外部直接调用）：合并并持久化，传入键所属部分记为已自定义，随后渲染
    setTheme(_theme: ThemeTypes) {
      // 固定主题，恢复为默认配置并重渲染
      this.theme = { ...FIXED_THEME }
      this.customThemeParts = [...THEME_PARTS]
      this.setCssVarTheme()
    },
    // 按已保存主题渲染 CSS 变量；加载、切换布局、明暗切换等自动路径只走这里，不写缓存、不改主题对象。
    // 已自定义部分写内联变量，未自定义部分移除内联由 var.css 提供；顶部导航布局下菜单显示跟随头部色
    setCssVarTheme() {
      const isCustom = (part: ThemePart) => this.customThemeParts.includes(part)
      // 先渲染主色，菜单推导选中色时读取的是当前生效主色
      if (isCustom('primary') && this.theme.elColorPrimary) {
        setCssVar('--el-color-primary', this.theme.elColorPrimary)
      }
      this.setPrimaryLight()
      const headerColor = isCustom('header') ? this.theme.topHeaderBgColor : undefined
      let menuTheme: Recordable | undefined
      if (isHeaderNavLayout(this.layout)) {
        menuTheme = headerColor ? getMenuThemeByColor(headerColor) : undefined
      } else {
        menuTheme = isCustom('menu') ? this.theme : undefined
      }
      for (const key in this.theme) {
        const part = getThemePart(key)
        const prop = `--${humpToUnderline(key)}`
        if (part === 'menu') {
          menuTheme ? setCssVar(prop, menuTheme[key]) : removeCssVar(prop)
        } else if (!part || isCustom(part)) {
          setCssVar(prop, this.theme[key])
        } else {
          removeCssVar(prop)
        }
      }
      // 已自定义头部色时暗色工具栏保持原 --el-bg-color 底色；默认主题跟随头部色（var.css）
      if (isCustom('header')) {
        setCssVar('--top-tool-dark-bg-color', 'var(--el-bg-color)')
      } else {
        removeCssVar('--top-tool-dark-bg-color')
      }
    },
    // 按头部背景色设置头部主题（显式选色，由 Setting 移入）；
    // 顶部导航布局下菜单显示跟随头部色由 setCssVarTheme 渲染，不改写已保存的菜单色
    setHeaderTheme(color: string) {
      this.setTheme(getHeaderThemeByColor(color))
    },
    // 按菜单背景色设置菜单主题（显式选色，由 Setting 移入）
    setMenuTheme(color: string) {
      this.setTheme(getMenuThemeByColor(color))
    },
    setFooter(_footer: boolean) { /* 固定配置 */ }
  },
  persist: false
})

export const useAppStoreWithOut = () => {
  return useAppStore(store)
}
