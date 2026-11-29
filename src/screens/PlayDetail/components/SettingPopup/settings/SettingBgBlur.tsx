import { useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from '../PopupText'
import { useSettingValue } from '@/store/setting/hook'
import Slider, { type SliderProps } from '@/components/common/Slider'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { endBgPreviewDrag, setBgPreview } from '@/store/theme/bgPreview'
import styles from './style'

const BgBlur = () => {
  const theme = useTheme()
  const bgBlur = useSettingValue('theme.blur')
  const [sliderValue, setSliderValue] = useState(bgBlur)
  const [isSliding, setSliding] = useState(false)
  const t = useI18n()

  const handleSlidingStart: SliderProps['onSlidingStart'] = (value) => {
    setSliding(true)
    setBgPreview('bg-blur', value)
  }
  const handleValueChange: SliderProps['onValueChange'] = (value) => {
    setSliderValue(value)
    setBgPreview('bg-blur', value)
  }
  const handleSlidingComplete: SliderProps['onSlidingComplete'] = (value) => {
    setSliding(false)
    endBgPreviewDrag('bg-blur')
    if (bgBlur == value) return
    updateSetting({ 'theme.blur': value })
  }

  return (
    <View style={styles.container}>
      <Text>{t('play_detail_setting_bg_blur')}</Text>
      <View style={styles.content}>
        <Text style={styles.label} color={theme['c-font-label']}>
          {isSliding ? sliderValue : bgBlur}
        </Text>
        <Slider
          minimumValue={0}
          maximumValue={30}
          onSlidingComplete={handleSlidingComplete}
          onValueChange={handleValueChange}
          onSlidingStart={handleSlidingStart}
          step={1}
          value={bgBlur}
        />
      </View>
    </View>
  )
}

export default BgBlur
