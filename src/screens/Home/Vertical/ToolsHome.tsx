import { memo } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native'

import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { openToolPage } from '@/core/toolOverlay'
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
 */
export default memo(() => {
  const theme = useTheme()
  const surface = useSurface()
  const t = useI18n()
  const safePadding = useBottomPlayerSafePadding()
  const { width: windowWidth } = useWindowDimensions()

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
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
      >
        <View style={{ width: windowWidth, flex: 1 }}>
          <StatusBar />
          <PageTopBar title={t('nav_group_tools')} />
          <ScrollView contentContainerStyle={{ paddingBottom: safePadding + 24 }}>
            <View style={[styles.card, { backgroundColor: surface.surface, borderColor: surface.border }]}>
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
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBox: { width: 32, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { marginLeft: 8 },
})
