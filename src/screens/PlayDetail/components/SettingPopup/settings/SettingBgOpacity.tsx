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

const BgOpacity = () => {
  const theme = useTheme()
  const bgOpacity = useSettingValue('theme.picOpacity')
  const [sliderValue, setSliderValue] = useState(bgOpacity)
  const [isSliding, setSliding] = useState(false)
  const t = useI18n()

  const handleSlidingStart: SliderProps['onSlidingStart'] = (value) => {
    setSliding(true)
    setBgPreview('bg-opacity', value)
  }
  const handleValueChange: SliderProps['onValueChange'] = (value) => {
    setSliderValue(value)
    setBgPreview('bg-opacity', value)
  }
  const handleSlidingComplete: SliderProps['onSlidingComplete'] = (value) => {
    setSliding(false)
    endBgPreviewDrag('bg-opacity')
    if (bgOpacity == value) return
    updateSetting({ 'theme.picOpacity': value })
  }

  return (
    <View style={styles.container}>
      <Text>{t('play_detail_setting_bg_opacity')}</Text>
      <View style={styles.content}>
        <Text style={styles.label} color={theme['c-font-label']}>
          {isSliding ? sliderValue : bgOpacity}
        </Text>
        <Slider
          minimumValue={0}
          maximumValue={100}
          onSlidingComplete={handleSlidingComplete}
          onValueChange={handleValueChange}
          onSlidingStart={handleSlidingStart}
          step={1}
          value={bgOpacity}
        />
      </View>
    </View>
  )
}

export default BgOpacity
