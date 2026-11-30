import { memo, useRef } from 'react'
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'

import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { closeToolPage, openToolPage } from '@/core/toolOverlay'
import { setNavActiveId } from '@/core/common'
import { useBottomPlayerSafePadding } from '@/hooks/useBottomPlayerSafePadding'
import LocalMusic from '@/screens/Home/Views/LocalMusic'
import OnlineDrive from '@/screens/Home/Views/OnlineDrive'
import PageTopBar from './PageTopBar'
import { createStyle } from '@/utils/tools'

const handleVisualizer = () => {
  const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
  if (componentId) navigations.pushVisualizerScreen(componentId)
}

const TOOL_ICON_SIZE = 20
const TOOL_ROW_HEIGHT = 52
const TOOL_ICON_BOX = 32

// The sidebar helper applies per-glyph optical scaling, which made the four
// tools rows look different sizes. Use one fixed raw size for all of them.
const ToolRowIcon = memo(({ icon, color }: { icon: string; color: string }) =>
  icon.startsWith('svg:') ? (
    <SvgIcon name={icon.slice(4)} rawSize={TOOL_ICON_SIZE} color={color} />
  ) : (
    <Icon name={icon} rawSize={TOOL_ICON_SIZE} color={color} />
  )
)

/**
 * Landing page for the "tools" bottom tab. A 3-page horizontal pager:
 * tools / local music / online drive. Every page carries the same StatusBar +
 * PageTopBar header so the title size matches the rest of the app.
 *
 * The pager is nested inside the tools overlay, which covers the Main pager.
 * To reach the neighbouring main tabs without leaving the content area, an
 * edge swipe on the FIRST tools page (right) opens "mine", and an edge swipe
 * on the LAST tools page (left) opens "setting". Middle pages and the inward
 * direction stay with the internal pager.
 */
export default memo(() => {
  const theme = useTheme()
  const surface = useSurface()
  const t = useI18n()
  const safePadding = useBottomPlayerSafePadding()
  const { width: windowWidth } = useWindowDimensions()

  const pagerRef = useRef<ScrollView>(null)
  const pageIndexRef = useRef(0)
  const LAST_PAGE = 2

  const goMainTab = (target: 'mine' | 'setting') => {
    if (target === 'setting') {
      openToolPage('setting')
      return
    }
    closeToolPage()
    const handled = (global as any).__homeNavIntent?.('nav_my_playlist') === true
    if (!handled) setNavActiveId('nav_my_playlist' as any)
  }

  /*
    The pager is a native horizontal ScrollView, so a JS PanResponder cannot
    steal its gesture -- that is why the v3 edge-swipe never fired. Plain touch
    events still bubble from the native pager even when the pager consumed the
    scroll, so track the start point here and decide on release. On the two edge
    pages a swipe outward switches to the neighbouring main tab; every other
    swipe is left to the pager.
  */
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const onPagerTouchStart = (e: GestureResponderEvent) => {
    touchStartRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
  }

  const onPagerTouchEnd = (e: GestureResponderEvent) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start) return
    const dx = e.nativeEvent.pageX - start.x
    const dy = e.nativeEvent.pageY - start.y
    if (Math.abs(dx) < 30 || Math.abs(dx) <= Math.abs(dy) * 1.5) return
    const idx = pageIndexRef.current
    if (idx === 0 && dx > 0) goMainTab('mine')
    else if (idx === LAST_PAGE && dx < 0) goMainTab('setting')
  }

  const rows = [
    {
      icon: 'svg:speaker',
      label: t('nav_xiaoai'),
      onPress: () => openToolPage('xiaoai'),
    },
    {
      icon: 'download-2',
      label: t('nav_download'),
      onPress: () => openToolPage('download'),
    },
    {
      icon: 'javascript',
      label: t('nav_plugin_manage'),
      onPress: () => openToolPage('plugin'),
    },
    {
      icon: 'svg:web-visualizer',
      label: t('nav_web_visualizer'),
      onPress: handleVisualizer,
    },
  ]

  return (
    <View style={[styles.root, { backgroundColor: theme['c-page-base'] }]}>
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
        onTouchStart={onPagerTouchStart}
        onTouchEnd={onPagerTouchEnd}
        onMomentumScrollEnd={(e) => {
          pageIndexRef.current = Math.round(e.nativeEvent.contentOffset.x / windowWidth)
        }}
      >
        <View style={{ width: windowWidth, flex: 1 }}>
          <StatusBar />
          <PageTopBar title={t('nav_group_tools')} />
          <ScrollView contentContainerStyle={{ paddingBottom: safePadding + 24 }}>
            <View
              style={[styles.card, { backgroundColor: surface.surface, borderColor: surface.border }]}
            >
              {rows.map((row) => (
                <TouchableOpacity
                  key={row.label}
                  activeOpacity={0.7}
                  onPress={row.onPress}
                  style={styles.row}
                >
                  <View style={styles.iconBox}>
                    <ToolRowIcon icon={row.icon} color={theme['c-font']} />
                  </View>
                  <Text size={14} style={styles.rowLabel} color={theme['c-font']}>
                    {row.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
        <View style={{ width: windowWidth, flex: 1 }}>
          <LocalMusic toolsTarget="header" />
        </View>
        <View style={{ width: windowWidth, flex: 1 }}>
          <StatusBar />
          <PageTopBar title={t('nav_drive')} />
          <OnlineDrive />
        </View>
      </ScrollView>
    </View>
  )
})

const styles = createStyle({
  root: { flex: 1 },
  pager: { flex: 1 },
  card: {
    margin: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: TOOL_ROW_HEIGHT,
    paddingHorizontal: 16,
  },
  iconBox: {
    width: TOOL_ICON_BOX,
    height: TOOL_ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { marginLeft: 8 },
})
