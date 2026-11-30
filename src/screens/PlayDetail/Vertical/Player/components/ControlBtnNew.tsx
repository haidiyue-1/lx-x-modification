import { TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { useIsPlay } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'
import { useWindowDimensions } from 'react-native'
import { useMemo } from 'react'
import { SvgIcon } from '@/components/common/SvgIcon'
import { scaleSizeW } from '@/utils/pixelRatio'
import { usePlayModeToggle } from '@/screens/PlayDetail/components/usePlayModeToggle'
import { usePlayerForeground } from '@/screens/PlayDetail/usePlayerInk'

const ControlBtnNew = () => {
  const winSize = useWindowDimensions()
  const isPlay = useIsPlay()
  const iconColor = usePlayerForeground()

  const { toggleNextPlayMode, playModeIcon } = usePlayModeToggle()

  const { size, extraBtnSize, paddingV } = useMemo(() => {
    const containerWidth = winSize.width
    const maxPlayBtn = containerWidth * 0.18
    const minPlayBtn = scaleSizeW(36)
    const mainBtn = Math.min(Math.max(maxPlayBtn, minPlayBtn), scaleSizeW(72))
    const sideBtn = Math.round(mainBtn * 0.6)
    const pV = Math.round(winSize.height * 0.025)
    return { size: mainBtn, extraBtnSize: sideBtn, paddingV: Math.max(pV, 12) }
  }, [winSize.width, winSize.height])

  const iconSize = Math.round(size * 0.45)
  const sideIconSize = Math.round(extraBtnSize * 0.55)

  const handleShowPlaylist = () => {
    global.app_event.emit('showPlaylist')
  }

  return (
    <View style={[styles.newContainer, { paddingVertical: paddingV }]}>
      <TouchableOpacity
        style={[styles.controlBtn, { width: extraBtnSize, height: extraBtnSize }]}
        activeOpacity={0.5}
        onPress={toggleNextPlayMode}
      >
        {playModeIcon?.startsWith('svg:') ? (
          <SvgIcon name={playModeIcon.slice(4)} rawSize={sideIconSize} color={iconColor} />
        ) : (
          <Icon name={playModeIcon} color={iconColor} rawSize={sideIconSize} />
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlBtn, { width: size, height: size }]}
        activeOpacity={0.5}
        onPress={() => void playPrev()}
      >
        <Icon name="prevMusic" color={iconColor} rawSize={iconSize} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlBtn, styles.mainPlay, { width: size * 1.1, height: size * 1.1 }]}
        activeOpacity={0.5}
        onPress={togglePlay}
      >
        <Icon name={isPlay ? 'pause' : 'play'} color={iconColor} rawSize={iconSize} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlBtn, { width: size, height: size }]}
        activeOpacity={0.5}
        onPress={() => void playNext()}
      >
        <Icon name="nextMusic" color={iconColor} rawSize={iconSize} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlBtn, { width: extraBtnSize, height: extraBtnSize }]}
        activeOpacity={0.5}
        onPress={handleShowPlaylist}
      >
        <Icon name="menu" color={iconColor} rawSize={sideIconSize} />
      </TouchableOpacity>
    </View>
  )
}

export default ControlBtnNew

const styles = createStyle({
  controlBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowOpacity: 1,
    textShadowRadius: 1,
  },
  // 主播放键：圆形柔雾底 + 柔和阴影，兼容明暗主题
  mainPlay: {
    borderRadius: 999,
    backgroundColor: 'rgba(128,128,128,0.16)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  newContainer: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    flexGrow: 1,
    flexShrink: 1,
    paddingHorizontal: '3%',
  },
})
