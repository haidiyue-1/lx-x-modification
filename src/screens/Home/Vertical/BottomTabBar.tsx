import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import { PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { closeToolPage, openToolPage, useToolPage } from '@/core/toolOverlay'
import { BOTTOM_NAV_HEIGHT } from '@/context/BottomNavHeightContext'
import { renderSidebarIcon } from '../sidebarIcon'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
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

const DISC_SIZE = 58
const DISC_COVER = 44
const SPIN_DURATION = 20000

/**
 * Vinyl-style play button lifted above the middle of the bottom bar. Tapping it
 * opens the full-screen player, replacing the old floating mini player.
 * Cover art spins while playing and follows the app theme colour.
 */
const DiscPlayerButton = memo(() => {
  const theme = useTheme()
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const spin = useSharedValue(0)

  useEffect(() => {
    if (isPlay) {
      spin.value = withRepeat(withTiming(1, { duration: SPIN_DURATION, easing: Easing.linear }), -1)
    } else {
      cancelAnimation(spin)
    }
  }, [isPlay, spin])

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }))

  const handlePress = useCallback(() => {
    const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
    if (!componentId || !musicInfo.musicInfo?.id) return
    navigations.pushPlayDetailScreen(componentId)
  }, [musicInfo.musicInfo?.id])

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="play"
      style={styles.discButton}
    >
      <View
        style={[
          styles.discRing,
          {
            backgroundColor: theme['c-page-base'],
            borderColor: theme['c-primary'],
            shadowColor: theme['c-primary'],
          },
        ]}
      >
        <Animated.View style={[styles.discSpin, spinStyle]}>
          <Image url={musicInfo.pic} style={styles.discCover} />
          <View style={styles.discGroove} />
        </Animated.View>
        <View style={[styles.discHole, { backgroundColor: theme['c-primary'] }]} />
      </View>
    </TouchableOpacity>
  )
})

/**
 * Bottom tab bar replacing the old side drawer. Four tabs arranged 2 + 2 around
 * the central vinyl play button: home / mine | disc | tools / setting.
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

  // PanResponder is created once, so keep the live tab order/actions in refs.
  const activeTabRef = useRef<TabKey>(activeTab)
  activeTabRef.current = activeTab
  const actionsRef = useRef<Partial<Record<TabKey, () => void>>>({})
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

  // Keep each tab's action reachable from the swipe handler.
  tabs.forEach((tab) => {
    actionsRef.current[tab.key] = tab.onPress
  })
  const tabOrder: TabKey[] = ['home', 'mine', 'tools', 'setting']
  const swipePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 40 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) < 40 || Math.abs(g.dx) <= Math.abs(g.dy) * 1.5) return
          const order = tabOrder.indexOf(activeTabRef.current)
          const next = order + (g.dx < 0 ? 1 : -1)
          if (next < 0 || next >= tabOrder.length) return
          actionsRef.current[tabOrder[next]]?.()
        },
      }),
    []
  )

  return (
    <View
      {...swipePan.panHandlers}
      style={[styles.bar, { backgroundColor: surface.surface, borderTopColor: surface.border }]}
    >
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
      <DiscPlayerButton />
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
  discButton: {
    position: 'absolute',
    left: '50%',
    bottom: 8,
    marginLeft: -(DISC_SIZE / 2),
    width: DISC_SIZE,
    height: DISC_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discRing: {
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: DISC_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  discSpin: {
    width: DISC_COVER,
    height: DISC_COVER,
    borderRadius: DISC_COVER / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  discCover: {
    width: DISC_COVER,
    height: DISC_COVER,
    borderRadius: DISC_COVER / 2,
  },
  discGroove: {
    position: 'absolute',
    left: 3,
    top: 3,
    right: 3,
    bottom: 3,
    borderRadius: (DISC_COVER - 6) / 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.10)',
  },
  discHole: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
})
