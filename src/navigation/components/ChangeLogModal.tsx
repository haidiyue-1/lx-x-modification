import { memo, useState } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { Navigation } from 'react-native-navigation'

import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { markChangeLogShown } from '@/utils/changeLog'
import Text from '@/components/common/Text'
import ModalContent from './ModalContent'
import { ChangeLogContent, LATEST_CHANGE_LOG_VERSION } from '@/screens/Home/Views/Setting/settings/ChangeLog'

/**
 * 升级后首次打开 App 时弹出的更新日志。
 * 只在版本号变化后的第一次启动出现，点「我知道了」后不再打扰。
 */
const ChangeLogModal = memo(({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const [isVisible, setIsVisible] = useState(true)

  const handleClose = () => {
    void markChangeLogShown()
    setIsVisible(false)
    setTimeout(() => {
      void Navigation.dismissOverlay(componentId)
    }, 100)
  }

  if (!isVisible) return null

  return (
    <ModalContent>
      <View style={styles.main}>
        <Text style={[styles.title, { color: theme['c-font'] }]}>
          {`更新日志 ${LATEST_CHANGE_LOG_VERSION}`}
        </Text>
        <ChangeLogContent />
      </View>
      <View style={styles.btns}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: theme['c-button-background'] }]}
          onPress={handleClose}
        >
          <Text color={theme['c-button-font']}>我知道了</Text>
        </TouchableOpacity>
      </View>
    </ModalContent>
  )
})

const styles = createStyle({
  main: {
    flexShrink: 1,
    marginTop: 15,
    marginLeft: 15,
    marginRight: 15,
    marginBottom: 10,
    maxHeight: 420,
  },
  title: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 15,
    fontWeight: 'bold',
  },
  btns: {
    paddingBottom: 15,
    paddingLeft: 15,
    paddingRight: 15,
  },
  actionBtn: {
    minHeight: 38,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
})

export default ChangeLogModal
