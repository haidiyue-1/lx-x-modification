import { getAppearance, getIsSupportedAutoTheme, onAppearanceChange } from '@/utils/tools'
import { setShouldUseDarkColors, applyTheme } from '@/core/theme'
import { getTheme } from '@/theme/themes/index'
import settingState from '@/store/setting/state'
import StatusBar from '@/components/common/StatusBar'
import { bootLog } from '@/utils/bootLog'

export default async (setting: LX.AppSetting) => {
  if (getIsSupportedAutoTheme()) {
    setShouldUseDarkColors(getAppearance() == 'dark')

    onAppearanceChange((color) => {
      setShouldUseDarkColors((color ?? 'light') == 'dark')
      if (settingState.setting['common.isAutoTheme']) void getTheme().then(applyTheme)
    })
  }

  bootLog('Theme restore start.')
  const theme = await getTheme()
  bootLog('Theme data loaded.')
  applyTheme(theme)
  bootLog('Theme applied.')

  global.state_event.on('themeUpdated', (theme) => {
    StatusBar.setBarStyle(theme.isDark ? 'light-content' : 'dark-content')
  })

  /*
    Background blur / opacity are global settings again (theme.blur /
    theme.picOpacity). They are baked into the active theme by getTheme(), so a
    slider move has to rebuild and apply the theme. applyTheme() is called
    directly because setTheme() would skip it when the theme id and isDark are
    unchanged - which is exactly the slider case.
  */
  global.state_event.on('configUpdated', (keys) => {
    if (!keys.includes('theme.blur') && !keys.includes('theme.picOpacity')) return
    void getTheme().then(applyTheme)
  })
}
