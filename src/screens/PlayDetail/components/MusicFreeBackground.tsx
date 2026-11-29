import { useEffect, useMemo } from 'react'
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native'
import MaskedView from '@react-native-masked-view/masked-view'
import LinearGradient from 'react-native-linear-gradient'
import { defaultHeaders } from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { useEffectiveBgNum } from '@/store/theme/bgPreview'

const IMMERSIVE_CLEAR_VISIBLE_RATIO = 0.62

/*
  The play-detail backdrop uses a much stronger blur than the page background (the
  original code hard-coded `blurRadius={50}`). The global blur slider goes 0-30 with a
  default of 20, so scale it back up to keep the default (20 → 50) looking identical to
  before while still letting the slider control it.
*/
const PLAYDETAIL_BLUR_SCALE = 2.5

function getImmersiveCoverHeight(windowWidth: number) {
  return windowWidth
}

interface IBackgroundProps {
  pic: string
  immersiveCoverEnabled?: boolean
  renderImmersiveCover?: boolean
  showImmersiveCover?: boolean
  renderBase?: boolean
}

export default function MusicFreeBackground(props: IBackgroundProps) {
  const {
    pic,
    immersiveCoverEnabled = false,
    renderImmersiveCover,
    showImmersiveCover = false,
    renderBase = true,
  } = props
  const { width: windowWidth } = useWindowDimensions()
  const theme = useTheme()

  // The play-detail backdrop used to hard-code its blur (50 / 34) and its opacity (0.5).
  // Drive both from the global background sliders so they live-preview here too, while
  // keeping the old defaults identical (blur slider 20 → 50 / 34; opacity 60 → 0.6 ≈ 0.5).
  const themePicOpacity = useEffectiveBgNum('bg-opacity', theme['bg-opacity'])
  const themeBlur = useEffectiveBgNum('bg-blur', theme['bg-blur'])
  const backdropOpacity = themePicOpacity / 100
  const baseBlurRadius = themeBlur * PLAYDETAIL_BLUR_SCALE
  const artworkBlurRadius = themeBlur * 1.7

  const artworkSource = useMemo(
    () => (/^https?:/i.test(pic) ? { uri: pic, headers: defaultHeaders } : { uri: pic }),
    [pic]
  )

  useEffect(() => {
    if (!immersiveCoverEnabled || !pic) {
      return
    }
    Image.prefetch(pic)
  }, [immersiveCoverEnabled, pic])

  if (!pic) {
    return null
  }

  const immersiveCoverHeight = getImmersiveCoverHeight(windowWidth)
  const immersiveClearHeight = immersiveCoverHeight * IMMERSIVE_CLEAR_VISIBLE_RATIO
  const immersiveFadeHeight = immersiveCoverHeight - immersiveClearHeight
  const immersiveBlurSolidHeight = immersiveCoverHeight * 0.82
  const immersiveBlurFadeHeight = immersiveCoverHeight - immersiveBlurSolidHeight
  const shouldRenderImmersiveCover =
    immersiveCoverEnabled && (renderImmersiveCover ?? showImmersiveCover)

  return (
    <>
      {renderBase ? (
        <>
          {/* base layers are only needed once per stack; a second copy is composite-identical */}
          <View style={style.background} />
          <Image
            fadeDuration={0}
            style={[style.blur, { opacity: backdropOpacity }]}
            blurRadius={baseBlurRadius}
            resizeMode="cover"
            source={artworkSource}
          />
        </>
      ) : null}
      {shouldRenderImmersiveCover ? (
        <Image
          fadeDuration={0}
          style={[style.blur, style.immersiveBaseBlur, { opacity: backdropOpacity }]}
          blurRadius={baseBlurRadius}
          resizeMode="stretch"
          source={artworkSource}
        />
      ) : null}
      {shouldRenderImmersiveCover ? (
        <View pointerEvents="none" style={style.immersiveLayer} collapsable={false}>
          <MaskedView
            style={[
              style.immersiveArtworkMask,
              {
                width: immersiveCoverHeight,
                height: immersiveCoverHeight,
              },
            ]}
            androidRenderingMode="hardware"
            collapsable={false}
            maskElement={
              <View style={style.immersiveMask}>
                <View style={[style.immersiveMaskSolid, { height: immersiveBlurSolidHeight }]} />
                <LinearGradient
                  colors={['rgba(0,0,0,1)', 'rgba(0,0,0,0)']}
                  style={{ height: immersiveBlurFadeHeight }}
                />
              </View>
            }
          >
            <Image
              fadeDuration={0}
              blurRadius={artworkBlurRadius}
              resizeMode="contain"
              style={style.immersiveArtwork}
              source={artworkSource}
            />
          </MaskedView>
          <MaskedView
            style={[
              style.immersiveArtworkMask,
              {
                width: immersiveCoverHeight,
                height: immersiveCoverHeight,
              },
            ]}
            androidRenderingMode="hardware"
            collapsable={false}
            maskElement={
              <View style={style.immersiveMask}>
                <View style={[style.immersiveMaskSolid, { height: immersiveClearHeight }]} />
                <LinearGradient
                  colors={['rgba(0,0,0,1)', 'rgba(0,0,0,0)']}
                  style={{ height: immersiveFadeHeight }}
                />
              </View>
            }
          >
            <Image
              fadeDuration={0}
              style={[
                style.immersiveArtwork,
                {
                  width: immersiveCoverHeight,
                  height: immersiveCoverHeight,
                },
              ]}
              resizeMode="contain"
              source={artworkSource}
            />
          </MaskedView>
        </View>
      ) : null}
    </>
  )
}

const style = StyleSheet.create({
  background: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
  },
  blur: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.5,
  },
  immersiveBaseBlur: {
    opacity: 0.5,
  },
  immersiveLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
  },
  immersiveArtworkMask: {
    position: 'absolute',
    top: 0,
  },
  immersiveMask: {
    width: '100%',
    height: '100%',
  },
  immersiveMaskSolid: {
    width: '100%',
    backgroundColor: 'black',
  },
  immersiveArtwork: {
    width: '100%',
    height: '100%',
  },
})
