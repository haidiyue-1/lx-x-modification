import { memo, useCallback } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { closeToolPage, openToolPage, useToolPage } from '@/core/toolOverlay'
import { BOTTOM_NAV_HEIGHT } from '@/context/BottomNavHeightContext'
import { renderSidebarIcon } from '../sidebarIcon'
import { createStyle } from '@/utils/tools'

type TabKey = 'home' | 'mine' | 'tools' | 'setting'

const MINE_NAVS = [
  'nav_my_playlist',
  'nav_tx_playlist',
  'nav_kg_playlist',
  'nav_local_music',
  'nav_onedrive',
  'nav_webdav',
]

/**
 * Bottom tab bar replacing the old side drawer. Four top-level sections:
 * home / mine / tools / setting. Home and mine drive the existing in-page
 * pager (`__homeNavIntent`); tools and setting open a tool overlay page.
 */
export default memo(() => {
  const theme = useTheme()
  const surface = useSurface()
  const t = useI18n()
  const navId = useNavActiveId()
  const toolPage = useToolPage()

  const activeTab: TabKey =
    toolPage === 'setting'
      ? 'setting'
      : toolPage != null
        ? 'tools'
        : MINE_NAVS.includes(navId)
          ? 'mine'
          : 'home'

  const goPager = useCallback((target: 'nav_love' | 'nav_my_playlist') => {
    closeToolPage()
    const handled = (global as any).__homeNavIntent?.(target) === true
    if (!handled) setNavActiveId(target as any)
  }, [])

  const accent = theme['c-primary-font']

  const tabs: { key: TabKey; icon: string; label: string; onPress: () => void }[] = [
    {
      key: 'home',
      icon: 'home',
      label: t('bottom_nav_home'),
      onPress: () => goPager('nav_love'),
    },
    {
      key: 'mine',
      icon: 'love',
      label: t('bottom_nav_mine'),
      onPress: () => goPager('nav_my_playlist'),
    },
    {
      key: 'tools',
      icon: 'svg:web-visualizer',
      label: t('nav_group_tools'),
      onPress: () => openToolPage('tools'),
    },
    {
      key: 'setting',
      icon: 'setting',
      label: t('nav_setting'),
      onPress: () => openToolPage('setting'),
    },
  ]

  return (
    <View style={[styles.bar, { backgroundColor: surface.surface, borderTopColor: surface.border }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeTab
        return (
          <TouchableOpacity
            key={tab.key}
            activeOpacity={0.7}
            onPress={tab.onPress}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            style={styles.tab}
          >
            <View style={styles.iconBox}>
              {renderSidebarIcon(tab.icon, 20, active ? accent : theme['c-font'])}
            </View>
            <Text
              size={11}
              color={active ? accent : theme['c-font']}
              style={active ? styles.labelActive : null}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = createStyle({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BOTTOM_NAV_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 1300,
  },
  tab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 44,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelActive: {
    fontWeight: '600',
  },
})
