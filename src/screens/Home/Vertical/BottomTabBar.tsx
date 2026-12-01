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
import { useTheme, useSurface } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useIsPlay, usePlayerMusicInfo, useProgress } from '@/store/player/hook'
import { useI18n } from '@/lang'
import Svg, { Circle, Line, Path } from 'react-native-svg'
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

const DISC_SIZE = 56
const DISC_COVER = 44
const DISC_RING_STROKE = 2.2
const DISC_RING_RADIUS = (DISC_SIZE - DISC_RING_STROKE) / 2
const DISC_RING_CIRCUMFERENCE = 2 * Math.PI * DISC_RING_RADIUS
const SPIN_DURATION = 20000
// The vinyl button sits in a dedicated slot between the two tab groups, so it
// never overlaps a tab label.
const DISC_SLOT = 76
const TAB_ICON_SIZE = 20

/**
 * Unified 24x24 1.75px-stroke tab icons so all four tabs share identical optical
 * weight and editorial precision.
 */
const TabIcon = ({ tabKey, color, bg }: { tabKey: TabKey; color: string; bg: string }) => {
  switch (tabKey) {
    case 'home':
      return (
        <Svg width={TAB_ICON_SIZE} height={TAB_ICON_SIZE} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3.75 10.5L12 3.75L20.25 10.5V19.25C20.25 19.8 19.8 20.25 19.25 20.25H14.75V14.5H9.25V20.25H4.75C4.2 20.25 3.75 19.8 3.75 19.25V10.5Z"
            stroke={color}
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )
    case 'mine':
      return (
        <Svg width={TAB_ICON_SIZE} height={TAB_ICON_SIZE} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20C12 20 4.25 14.8 4.25 9.35C4.25 6.75 6.32 4.75 8.85 4.75C10.28 4.75 11.52 5.45 12 6.52C12.48 5.45 13.72 4.75 15.15 4.75C17.68 4.75 19.75 6.75 19.75 9.35C19.75 14.8 12 20 12 20Z"
            stroke={color}
            strokeWidth={1.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )
    case 'tools':
      return (
        <Svg width={TAB_ICON_SIZE} height={TAB_ICON_SIZE} viewBox="0 0 24 24" fill="none">
          <Line
            x1="4.5"
            y1="8.5"
            x2="19.5"
            y2="8.5"
            stroke={color}
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <Line
            x1="4.5"
            y1="15.5"
            x2="19.5"
            y2="15.5"
            stroke={color}
            strokeWidth={1.65}
            strokeLinecap="round"
          />
          <Circle cx="9" cy="8.5" r="2.25" fill={bg} stroke={color} strokeWidth={1.65} />
          <Circle cx="15" cy="15.5" r="2.25" fill={bg} stroke={color} strokeWidth={1.65} />
        </Svg>
      )
    case 'setting':
      return (
        <Svg width={TAB_ICON_SIZE} height={TAB_ICON_SIZE} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth={1.65} />
          <Path
            d="M12 3.75L14.2 5.1H16.8L18.1 7.35L20.4 8.65V11.25L21.5 12L20.4 12.75V15.35L18.1 16.65L16.8 18.9H14.2L12 20.25L9.8 18.9H7.2L5.9 16.65L3.6 15.35V12.75L2.5 12L3.6 11.25V8.65L5.9 7.35L7.2 5.1H9.8L12 3.75Z"
            stroke={color}
            strokeWidth={1.55}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )
  }
}

/**
 * Tactile vinyl dock button anchored in the center of the bottom bar.
 * Shows live playback progress around the collar and a clean play cue when paused,
 * opening the full-screen player on tap.
 */
const DiscPlayerButton = memo(() => {
  const theme = useTheme()
  const surface = useSurface()
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const progress = useProgress(true)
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

  const ratio =
    progress.maxPlayTime > 0
      ? Math.max(0, Math.min(1, progress.nowPlayTime / progress.maxPlayTime))
      : 0
  const strokeDashoffset = DISC_RING_CIRCUMFERENCE * (1 - ratio)

  const handlePress = useCallback(() => {
    const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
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
            backgroundColor: surface.elevated,
            borderColor: surface.border,
          },
        ]}
      >
        <Svg width={DISC_SIZE} height={DISC_SIZE} style={styles.discProgressSvg}>
          <Circle
            cx={DISC_SIZE / 2}
            cy={DISC_SIZE / 2}
            r={DISC_RING_RADIUS}
            stroke={surface.border}
            strokeWidth={DISC_RING_STROKE}
            fill="none"
          />
          {ratio > 0 ? (
            <Circle
              cx={DISC_SIZE / 2}
              cy={DISC_SIZE / 2}
              r={DISC_RING_RADIUS}
              stroke={theme['c-primary']}
              strokeWidth={DISC_RING_STROKE}
              strokeDasharray={`${DISC_RING_CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
              transform={`rotate(-90 ${DISC_SIZE / 2} ${DISC_SIZE / 2})`}
            />
          ) : null}
        </Svg>
        <Animated.View style={[styles.discSpin, spinStyle]}>
          <Image url={musicInfo.pic} style={styles.discCover} />
          <View style={[styles.discGroove, { borderColor: theme['c-surface-border'] }]} />
        </Animated.View>
        {isPlay ? (
          <View
            style={[
              styles.discSpindle,
              { backgroundColor: theme['c-primary'], borderColor: theme['c-on-primary'] },
            ]}
          >
            <View style={[styles.discSpindlePin, { backgroundColor: theme['c-on-primary'] }]} />
          </View>
        ) : (
          <View style={[styles.discPlayBadge, { backgroundColor: theme['c-primary'] }]}>
            <Icon name="play" rawSize={10} color={theme['c-on-primary']} style={styles.discPlayGlyph} />
          </View>
        )}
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

  const barBg = surface.glass ? surface.surface : surface.elevated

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
          <TabIcon tabKey={tab.key} color={active ? accent : theme['c-font-label']} bg={barBg} />
        </View>
        <Text
          size={10}
          color={active ? accent : theme['c-font-label']}
          style={active ? styles.labelActive : styles.label}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    )
  }

  return (
    <View
      {...swipePan.panHandlers}
      style={[styles.bar, { backgroundColor: barBg, borderTopColor: surface.border }]}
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
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: 2,
  },
  labelActive: {
    marginTop: 2,
    fontWeight: '600',
  },
  discButton: {
    position: 'absolute',
    left: '50%',
    bottom: 9,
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
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discProgressSvg: {
    position: 'absolute',
    left: 0,
    top: 0,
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
    left: 2,
    top: 2,
    right: 2,
    bottom: 2,
    borderRadius: (DISC_COVER - 4) / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(25,24,21,0.18)',
  },
  discSpindle: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discSpindlePin: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  discPlayBadge: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discPlayGlyph: {
    marginLeft: 1.5,
  },
})
