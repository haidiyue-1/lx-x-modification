import { updateSetting } from '@/core/common'
import settingState from '@/store/setting/state'
import type { MyPageSource } from './platformUserData'

/**
 * 我的页面（MyPage）里可拖动排序的区域。
 * 平台账号的列表以前只能拖本地歌单，因为只有本地歌单有 userIndex；
 * 这里改为把拖动结果按 id 存进设置，渲染时再按存储顺序排一遍，
 * 所以本地 / QQ / 网易云 / 酷狗都能记住自己的顺序。
 */

export type OrderTab = 'created' | 'collected' | 'albums' | 'artists'

export const orderKey = (source: MyPageSource, tab: OrderTab) => `${source}:${tab}`

const readMap = (
  key: 'my_page.playlistOrder' | 'my_page.tabOrder' | 'my_page.selectedTab'
): Record<string, any> => {
  const value = settingState.setting[key]
  return value && typeof value === 'object' ? (value as Record<string, any>) : {}
}

export const getStoredOrder = (source: MyPageSource, tab: OrderTab): string[] => {
  const ids = readMap('my_page.playlistOrder')[orderKey(source, tab)]
  return Array.isArray(ids) ? ids : []
}

export const getStoredTabOrder = (source: MyPageSource): string[] => {
  const tabs = readMap('my_page.tabOrder')[source]
  return Array.isArray(tabs) ? tabs : []
}

/**
 * 按已存储的 id 顺序重排，未在存储里的条目保持原有相对顺序追加到末尾，
 * 同时丢弃已经不存在的 id（歌单被删、取消收藏等）。
 */
export const applyStoredOrder = <T>(
  items: T[],
  storedIds: string[],
  getId: (item: T) => string
): T[] => {
  if (!storedIds.length || items.length < 2) return items
  const byId = new Map<string, T>()
  for (const item of items) byId.set(getId(item), item)
  const result: T[] = []
  const used = new Set<string>()
  for (const id of storedIds) {
    const item = byId.get(id)
    if (!item || used.has(id)) continue
    used.add(id)
    result.push(item)
  }
  for (const item of items) {
    const id = getId(item)
    if (used.has(id)) continue
    used.add(id)
    result.push(item)
  }
  return result
}

/** 保存某个 tab 下的最新顺序（按当前渲染出来的完整 id 列表） */
export const saveOrder = (source: MyPageSource, tab: OrderTab, orderedIds: string[]) => {
  const all = { ...readMap('my_page.playlistOrder') }
  const key = orderKey(source, tab)
  const prev = all[key]
  if (Array.isArray(prev) && prev.length === orderedIds.length) {
    if (prev.every((id, index) => id === orderedIds[index])) return
  }
  all[key] = orderedIds
  updateSetting({ 'my_page.playlistOrder': all })
}

/** 保存顶部 Tab 顺序 */
export const saveTabOrder = (source: MyPageSource, tabs: string[]) => {
  const all = { ...readMap('my_page.tabOrder') }
  const prev = all[source]
  if (Array.isArray(prev) && prev.length === tabs.length) {
    if (prev.every((id, index) => id === tabs[index])) return
  }
  all[source] = tabs
  updateSetting({ 'my_page.tabOrder': all })
}

/**
 * 记住上次选中的 Tab。
 * 酷狗这类账号「自建歌单」常常是空的，用户实际一直待在「收藏歌单」，
 * 但以前每次重进 App 都会复位到「自建歌单」，得手动再点一次。
 */
export const getStoredSelectedTab = (source: MyPageSource): string | null => {
  const value = readMap('my_page.selectedTab')[source]
  return typeof value === 'string' && value ? value : null
}

export const saveSelectedTab = (source: MyPageSource, tab: string) => {
  const all = { ...readMap('my_page.selectedTab') }
  if (all[source] === tab) return
  all[source] = tab
  updateSetting({ 'my_page.selectedTab': all })
}

/** 把一个元素从 from 移到 to（返回新数组，不修改入参） */
export const moveItem = <T>(items: T[], from: number, to: number): T[] => {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = items.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
