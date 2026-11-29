import { memo } from 'react'

import SliderSettingItem from '@/components/setting/SliderSettingItem'
import { endBgPreviewDrag, setBgPreview } from '@/store/theme/bgPreview'

const BLUR_MIN = 0
const BLUR_MAX = 30

export default memo(() => (
  <SliderSettingItem
    settingKey="theme.blur"
    title="setting_basic_theme_bg_blur"
    min={BLUR_MIN}
    max={BLUR_MAX}
    step={1}
    fallback={20}
    onPreview={(value) => {
      if (value == null) endBgPreviewDrag('bg-blur')
      else setBgPreview('bg-blur', value)
    }}
  />
))
