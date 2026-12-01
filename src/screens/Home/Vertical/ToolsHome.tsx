import { memo } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { openToolPage } from '@/core/toolOverlay'
import { startMusicRecognition } from '@/core/musicRecognition'
import { useBottomPlayerSafePadding } from '@/hooks/useBottomPlayerSafePadding'
import PageTopBar from './PageTopBar'
import { createStyle } from '@/utils/tools'

const handleVisualizer = () => {
  const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
  if (componentId) navigations.pushVisualizerScreen(componentId)
}

const TOOL_ICON_SIZE = 20
const TOOL_ROW_HEIGHT = 52
const TOOL_ICON_BOX = 32

// One fixed raw size for every tool icon. The sidebar helper applies per-glyph
// optical scaling, which made the rows visibly different sizes; here they all
// share a single size so the list reads evenly.
const ToolRowIcon = memo(({ icon, color }: { icon: string; color: string }) =>
  icon.startsWith('svg:') ? (
    <SvgIcon name={icon.slice(4)} rawSize={TOOL_ICON_SIZE} color={color} />
  ) : (
    <Icon name={icon} rawSize={TOOL_ICON_SIZE} color={color} />
  )
)

/**
 * The "tools" page of the unified bottom-bar pager. Local music and online drive
 * are their own pager pages now, so this page only hosts the tool launchers.
 * Horizontal swiping is handled by the Main pager, so reaching 本地音乐 / 云盘 /
 * 设置 from here is a plain pager swipe and works in both directions.
 */
export default memo(() => {
  const theme = useTheme()
  const surface = useSurface()
  const t = useI18n()
  const safePadding = useBottomPlayerSafePadding()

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
    {
      icon: 'svg:music-recognition',
      label: t('nav_recognition'),
      onPress: () => void startMusicRecognition(),
    },
  ]

  return (
    // No opaque page background here: the tools page is a pager page like 首页
    // and 我的, so it must show the same theme background (bg image + veil) that
    // PageContent paints. Painting c-page-base on the root hid it completely.
    <View style={styles.root}>
      <StatusBar />
      <PageTopBar title={t('nav_group_tools')} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: safePadding + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.card, { backgroundColor: surface.elevated, borderColor: surface.border }]}
        >
          {rows.map((row, idx) => (
            <TouchableOpacity
              key={row.label}
              activeOpacity={0.7}
              onPress={row.onPress}
              style={[
                styles.row,
                idx > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: surface.border } : null,
              ]}
            >
              <View style={styles.iconBox}>
                <ToolRowIcon icon={row.icon} color={theme['c-font']} />
              </View>
              <Text size={15} style={styles.rowLabel} color={theme['c-font']}>
                {row.label}
              </Text>
              <Icon name="chevron-right" rawSize={16} color={theme['c-font-label']} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  )
})

const styles = createStyle({
  root: { flex: 1 },
  card: {
    margin: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#191815',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: 16,
  },
  iconBox: {
    width: TOOL_ICON_BOX,
    height: TOOL_ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, marginLeft: 10, fontWeight: '500' },
})
