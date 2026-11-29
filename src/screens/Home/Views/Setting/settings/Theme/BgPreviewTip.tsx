import { memo } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang/i18n'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()

  return (
    <View style={styles.container}>
      <Text style={styles.tip} size={12} color={theme['c-font-label']}>
        {t('setting_basic_theme_bg_preview_tip')}
      </Text>
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingRight: 16,
    marginTop: -10,
    marginBottom: 14,
  },
  tip: {
    lineHeight: 17,
    opacity: 0.85,
  },
})
