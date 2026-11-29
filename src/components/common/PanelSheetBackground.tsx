import { StyleSheet, View } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useEffectiveBgNum } from '@/store/theme/bgPreview'
import { useWindowSize } from '@/utils/hooks'
import { defaultHeaders } from './Image'
import BackgroundImage from './BackgroundImage'

export default () => {
  const theme = useTheme()
  const { width, height } = useWindowSize()
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  // Follow the slider while it is being dragged, not only after it is released.
  const picOpacity = useEffectiveBgNum('bg-opacity', theme['bg-opacity'])
  const blur = useEffectiveBgNum('bg-blur', theme['bg-blur'])

  const isLandscape = width > height
  const themeBg = isLandscape
    ? theme['bg-image-landscape'] || theme['bg-image']
    : theme['bg-image'] || theme['bg-image-landscape']
  const source = customBgPicPath
    ? { uri: customBgPicPath, headers: defaultHeaders }
    : typeof themeBg === 'string' && themeBg
      ? { uri: themeBg, headers: defaultHeaders }
      : themeBg

  const isBuiltinSource = typeof source === 'number'
  const showImage = Boolean(source) && !isBuiltinSource

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-content-background'] }]}
    >
      {showImage ? (
        <BackgroundImage
          style={[StyleSheet.absoluteFill, { opacity: picOpacity / 100 }]}
          source={source}
          blurRadius={blur}
        />
      ) : null}
    </View>
  )
}
