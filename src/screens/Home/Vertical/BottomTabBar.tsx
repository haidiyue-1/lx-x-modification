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
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { closeToolPage, useToolPage } from '@/core/toolOverlay'
import { BOTTOM_NAV_HEIGHT } from '@/context/BottomNavHeightContext'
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
// The vinyl button sits in a dedicated slot between the two tab groups, so it
// never overlaps a tab label.
const DISC_SLOT = 76
const TAB_ICON_SIZE = 20

/**
 * One fixed raw size for every tab icon. The sidebar helper applies per-glyph
 * optical scaling, which made the four tools entries visibly different sizes;
 * the bottom bar deliberately uses a single size so the row reads evenly.
 */
const TabIcon = ({ icon, color }: { icon: string; color: string }) =>
  icon.startsWith('svg:') ? (
    <SvgIcon name={icon.slice(4)} rawSize={TAB_ICON_SIZE} color={color} />
  ) : (
    <Icon name={icon} rawSize={TAB_ICON_SIZE} color={color} />
  )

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
    // usePlayerMusicInfo() returns the MusicInfo object itself: `id` lives on it
    // directly. The old `musicInfo.musicInfo?.id` never matched, so the button
    // silently returned and never opened the player.
    if (!componentId || !musicInfo.id) return
    navigations.pushPlayDetailScreen(componentId)
  }, [musicInfo.id])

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

  const activeTab: TabKey = navId === 'nav_setting'
    ? 'setting'
    : navId === 'nav_tools' ||
        (toolPage != null && toolPage !== 'setting')
      ? 'tools'
      : MINE_NAVS.includes(navId)
        ? 'mine'
        : 'home'

  const goPager = useCallback(
    (target: 'nav_love' | 'nav_my_playlist' | 'nav_tools' | 'nav_setting') => {
      closeToolPage()
      const handled = (global as any).__homeNavIntent?.(target) === true
      if (!handled) setNavActiveId(target as any)
    },
    []
  )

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
      onPress: () => goPager('nav_tools'),
    },
    {
      key: 'setting',
      icon: 'setting',
      label: t('nav_setting'),
      onPress: () => goPager('nav_setting'),
    },
  ]

  // PanResponder is created once, so keep the live tab state/actions in refs.
  const activeTabRef = useRef<TabKey>(activeTab)
  activeTabRef.current = activeTab
  const actionsRef = useRef<Partial<Record<TabKey, () => void>>>({})
  tabs.forEach((tab) => {
    actionsRef.current[tab.key] = tab.onPress
  })
  const tabOrder: TabKey[] = ['home', 'mine', 'tools', 'setting']

  // Capture the horizontal swipe before the child TouchableOpacity consumes the
  // gesture, otherwise a tab swipe never reaches this responder.
  const swipePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          Math.abs(g.dx) > 30 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) < 30 || Math.abs(g.dx) <= Math.abs(g.dy) * 1.5) return
          const order = tabOrder.indexOf(activeTabRef.current)
          const next = order + (g.dx < 0 ? 1 : -1)
          if (next < 0 || next >= tabOrder.length) return
          actionsRef.current[tabOrder[next]]?.()
        },
      }),
    []
  )

  const renderTab = (tab: (typeof tabs)[number]) => {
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
          <TabIcon icon={tab.icon} color={active ? accent : theme['c-font-label']} />
          {active ? (
            <View style={[styles.activeDot, { backgroundColor: accent }]} />
          ) : null}
        </View>
        <Text
          size={10}
          color={active ? accent : theme['c-font-label']}
          style={active ? styles.labelActive : null}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    )
  }

  return (
    <View
      {...swipePan.panHandlers}
      style={[styles.bar, { backgroundColor: surface.surface, borderTopColor: surface.border }]}
    >
      <View style={styles.group}>
        {renderTab(tabs[0])}
        {renderTab(tabs[1])}
      </View>
      <View style={styles.discSlot} />
      <View style={styles.group}>
        {renderTab(tabs[2])}
        {renderTab(tabs[3])}
      </View>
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
  group: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  discSlot: {
    width: DISC_SLOT,
  },
  tab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 44,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    bottom: -1,
    width: 4,
    height: 4,
    borderRadius: 2,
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
