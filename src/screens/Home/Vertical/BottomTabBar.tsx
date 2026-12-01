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
import useBottomInset from '@/hooks/useBottomInset'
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
// The whole 56dp circle IS the record: the artwork fills it edge to edge, the
// play glyph sits in the middle like a label, and the progress ring rides the
// outer rim of the button. An inner 44dp cover with the ring inside it left no
// room for the art and made short progress arcs look like floating debris.
const DISC_COVER = DISC_SIZE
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
 * Shows the current cover with a clean play cue when paused, opening the
 * full-screen player on tap.
 *
 * There is deliberately NO progress ring here. A 44dp disc with a 22dp play
 * badge leaves only a narrow band for an arc, and at 1-2% progress any arc
 * renders as a detached stub that reads as an off-centre artifact no matter
 * where it is anchored. Playback progress belongs in the now-playing bar and
 * the play detail page, not in a 56dp dock button.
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
      <View style={styles.discRing}>
        {/* The record: artwork filling the entire 56dp button, masked to a
            circle by a static parent so the rotating child can never escape its
            clip on Android. */}
        <View style={styles.discMask}>
          <Animated.View style={[styles.discSpin, spinStyle]}>
            <Image url={musicInfo.pic} style={styles.discCover} resizeMode="cover" />
          </Animated.View>
        </View>
        {/* Progress ring on the button's outer edge, drawn only while a track has
            progress. An always-on pale track reads as a second faint circle
            around the record — exactly the off-centre impression this button
            kept giving — so the record's own edge is the only resting ring. */}
        <Svg
          width={DISC_SIZE}
          height={DISC_SIZE}
          viewBox={`0 0 ${DISC_SIZE} ${DISC_SIZE}`}
          style={styles.discProgressSvg}
        >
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
        {/* Play glyph in the centre, on a translucent puck so it stays legible
            over any artwork. Tapping anywhere on the button opens the player. */}
        <View style={styles.discPlayBadge}>
          <Icon name="play" rawSize={14} color="#fff" style={styles.discPlayGlyph} />
        </View>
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
  const bottomInset = useBottomInset()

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

  const accent = theme['c-font']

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

  /*
    The system navigation bar (小白条 / gesture pill) is transparent because the
    activity is edge-to-edge, so the bar has to extend behind it and fill that
    strip itself. Content still lives in the 64dp band: the inset only becomes
    padding at the bottom. Without this the inset strip was painted by the
    window background, which is why a light rectangle flashed at the bottom
    while the app was showing a dark theme.
  */
  return (
    <View
      {...swipePan.panHandlers}
      style={[
        styles.bar,
        {
          backgroundColor: barBg,
          borderTopColor: surface.border,
          height: BOTTOM_NAV_HEIGHT + bottomInset,
          paddingBottom: bottomInset,
        },
      ]}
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
    bottom: 4,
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  discMask: {
    position: 'absolute',
    left: (DISC_SIZE - DISC_COVER) / 2,
    top: (DISC_SIZE - DISC_COVER) / 2,
    width: DISC_COVER,
    height: DISC_COVER,
    borderRadius: DISC_COVER / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  discProgressSvg: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: DISC_SIZE,
    height: DISC_SIZE,
  },
  discSpin: {
    width: DISC_COVER,
    height: DISC_COVER,
    borderRadius: DISC_COVER / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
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
  // Kept for reference only: the groove overlay was removed together with the
  // backdrop circle so exactly one circle outlines the disc.
  discSpindle: {
    position: 'absolute',
    left: (DISC_SIZE - 11) / 2,
    top: (DISC_SIZE - 11) / 2,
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
    left: (DISC_SIZE - 26) / 2,
    top: (DISC_SIZE - 26) / 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.34)',
  },
  discPlayGlyph: {
    marginLeft: 1.5,
  },
})
