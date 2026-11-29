import AsyncStorage from '@react-native-async-storage/async-storage'

import buildInfo from '@/config/buildInfo'

/**
 * 更新日志「已看过」标记。
 * 升级（版本号变化）后首次启动弹一次，用户关掉就不再弹。
 */
const SHOWN_VERSION_KEY = 'change_log_shown_version'

export const getShownChangeLogVersion = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(SHOWN_VERSION_KEY)
  } catch {
    return null
  }
}

export const markChangeLogShown = async (): Promise<void> => {
  try {
    await AsyncStorage.setItem(SHOWN_VERSION_KEY, String(buildInfo.version ?? ''))
  } catch {}
}

/** 当前版本是否还没给用户看过更新日志 */
export const shouldShowChangeLog = async (): Promise<boolean> => {
  const shown = await getShownChangeLogVersion()
  const current = String(buildInfo.version ?? '')
  if (!current) return false
  return shown !== current
}
