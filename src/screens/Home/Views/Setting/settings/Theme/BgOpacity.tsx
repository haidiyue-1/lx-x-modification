import { memo } from 'react'

import SliderSettingItem from '@/components/setting/SliderSettingItem'
import { endBgPreviewDrag, setBgPreview } from '@/store/theme/bgPreview'

const OPACITY_MIN = 0
const OPACITY_MAX = 100

export default memo(() => (
  <SliderSettingItem
    settingKey="theme.picOpacity"
    title="setting_basic_theme_bg_opacity"
    min={OPACITY_MIN}
    max={OPACITY_MAX}
    step={1}
    fallback={60}
    onPreview={(value) => {
      if (value == null) endBgPreviewDrag('bg-opacity')
      else setBgPreview('bg-opacity', value)
    }}
  />
))
