import { memo, useCallback } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { useTheme, useSurface } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { closeToolPage, openToolPage } from '@/core/toolOverlay'
import { useBottomPlayerSafePadding } from '@/hooks/useBottomPlayerSafePadding'
import { renderSidebarIcon } from '../sidebarIcon'
import { createStyle } from '@/utils/tools'

const handleVisualizer = () => {
  const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
  if (componentId) navigations.pushVisualizerScreen(componentId)
}

/**
 * Landing page for the "tools" bottom tab. Groups all the entries that used to
 * live in the side drawer so the drawer can be removed entirely.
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
  ]

  return (
    <View style={[styles.root, { backgroundColor: theme['c-page-base'] }]}>
      <StatusBar />
      <ScrollView contentContainerStyle={{ paddingBottom: safePadding + 24 }}>
        <View style={[styles.card, { backgroundColor: surface.surface, borderColor: surface.border }]}>
          <Text size={16} style={styles.cardTitle} color={theme['c-font']}>
            {t('nav_group_tools')}
          </Text>
          {rows.map((row) => (
            <TouchableOpacity
              key={row.label}
              activeOpacity={0.7}
              onPress={row.onPress}
              style={styles.row}
            >
              <View style={styles.iconBox}>{renderSidebarIcon(row.icon, 20, theme['c-font'])}</View>
              <Text size={14} style={styles.rowLabel} color={theme['c-font']}>
                {row.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity activeOpacity={0.7} onPress={closeToolPage} style={styles.back}>
            <Text size={13} color={theme['c-font-sub']}>
              {t('back')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  )
})

const styles = createStyle({
  root: { flex: 1 },
  card: {
    margin: 16,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
  },
  cardTitle: { paddingHorizontal: 16, paddingVertical: 12, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBox: { width: 32, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { marginLeft: 8 },
  back: { paddingHorizontal: 16, paddingVertical: 14 },
})
