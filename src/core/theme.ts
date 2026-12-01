import themeActions from '@/store/theme/action'
import { getTheme } from '@/theme/themes'
import { updateSetting } from './common'
import themeState from '@/store/theme/state'
import { applyThemeFont } from './theme/font'
import { setWindowBackgroundColor } from '@/utils/nativeModules/utils'

export const setShouldUseDarkColors = (shouldUseDarkColors: boolean) => {
  themeActions.setShouldUseDarkColors(shouldUseDarkColors)
}

export const applyTheme = async (theme: LX.Theme) => {
  await applyThemeFont(theme)
  themeActions.setTheme(theme)
  /*
    The window background is what shows in the navigation-bar strip of this
    edge-to-edge activity. It has to follow the theme's own page base, otherwise
    a dark theme still flashes the light startup colour at the bottom edge.
  */
  const pageBase = themeState.theme['c-page-base']
  if (typeof pageBase === 'string' && pageBase.startsWith('#')) {
    setWindowBackgroundColor(pageBase.slice(0, 7))
  }
}

export const setTheme = (id: string) => {
  updateSetting({ 'theme.id': id })
  void getTheme().then((theme) => {
    if (theme.id == themeState.theme.id && theme.isDark == themeState.theme.isDark) return
    applyTheme(theme)
  })
}
