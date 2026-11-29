import { memo, useRef } from 'react'
import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import FileSelect, { type FileSelectType } from '@/components/common/FileSelect'
import { createStyle, toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang/i18n'
import { privateStorageDirectoryPath, mkdir, copyFile, unlink, existsFile } from '@/utils/fs'

const BG_PIC_DIR = privateStorageDirectoryPath + '/backgrounds'

export default memo(() => {
  const t = useI18n()
  const customBgPath = useSettingValue('theme.customBgPicPath')
  const fileSelectRef = useRef<FileSelectType>(null)

  const handleSelectPath = () => {
    fileSelectRef.current?.show(
      {
        title: t('setting_basic_theme_custom_bg_select_title'),
        dirOnly: false,
        filter: ['jpg', 'jpeg', 'png', 'webp'],
      },
      async (path) => {
        if (!path) return

        try {
          await mkdir(BG_PIC_DIR)

          if (customBgPath && customBgPath.startsWith('file://' + BG_PIC_DIR)) {
            if (await existsFile(customBgPath.replace('file://', ''))) {
              await unlink(customBgPath.replace('file://', ''))
            }
          }
          const extension = path.split('.').pop()?.split('?')[0] || 'jpg'
          const newFileName = `bg_${Date.now()}.${extension}`
          const newPath = `${BG_PIC_DIR}/${newFileName}`
          await copyFile(path, newPath)
          updateSetting({ 'theme.customBgPicPath': `file://${newPath}` })
          global.app_event.webdavSyncChanged('images')
          toast(t('setting_basic_theme_custom_bg_success'))
        } catch (error: any) {
          console.error(
            '[UI][custom_bg] set_background_image_failed:',
            error instanceof Error ? error.message : error
          )
          toast(
            t('setting_basic_theme_custom_bg_failed', {
              message: error instanceof Error ? error.message : String(error),
            }),
            'long'
          )
        }
      }
    )
  }

  const handleClearPath = async () => {
    if (customBgPath && customBgPath.startsWith('file://' + BG_PIC_DIR)) {
      try {
        if (await existsFile(customBgPath.replace('file://', ''))) {
          await unlink(customBgPath.replace('file://', ''))
        }
      } catch (e) {
        console.error(
          '[UI][custom_bg] delete_old_background_image_failed:',
          e instanceof Error ? e.message : e
        )
      }
    }
    updateSetting({ 'theme.customBgPicPath': '' })
    global.app_event.webdavSyncChanged('images')
  }

  return (
    <>
      <SubTitle title={t('setting_basic_theme_custom_bg')}>
        {customBgPath ? (
          <Text style={styles.path} numberOfLines={2}>
            {t('setting_basic_theme_custom_bg_current', { path: customBgPath })}
          </Text>
        ) : null}
        <View style={styles.btns}>
          <Button onPress={handleSelectPath}>{t('setting_basic_theme_custom_bg_select')}</Button>
          <Button onPress={handleClearPath}>{t('setting_basic_theme_custom_bg_clear')}</Button>
        </View>
      </SubTitle>
      <FileSelect ref={fileSelectRef} />
    </>
  )
})

const styles = createStyle({
  path: {
    marginBottom: 10,
  },
  btns: {
    flexDirection: 'row',
  },
})
