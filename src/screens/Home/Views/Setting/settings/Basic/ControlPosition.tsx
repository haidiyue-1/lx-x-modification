import { memo, useMemo } from 'react'

import SelectItem from '../../components/SelectItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type Position = LX.AddMusicLocationType

/**
 * Shared "top / bottom" switch for the home chips, search box and account card.
 */
export default memo(
  ({
    settingKey,
    label,
  }: {
    settingKey:
      | 'common.homeChipPosition'
      | 'common.searchBoxPosition'
      | 'common.myAccountCardPosition'
    label: string
  }) => {
    const t = useI18n()
    const value = useSettingValue(settingKey)

    const options = useMemo(
      () => [
        { id: 'top', label: t('setting_position_top') },
        { id: 'bottom', label: t('setting_position_bottom') },
      ],
      [t]
    )

    return (
      <SelectItem
        label={label}
        options={options}
        activeId={value}
        onSelect={(id) => updateSetting({ [settingKey]: id as Position })}
      />
    )
  }
)
