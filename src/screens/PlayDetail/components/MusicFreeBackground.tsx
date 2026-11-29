import { useEffect, useMemo } from 'react'
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native'
import MaskedView from '@react-native-masked-view/masked-view'
import LinearGradient from 'react-native-linear-gradient'
import BackgroundImage from '@/components/common/BackgroundImage'
import { defaultHeaders } from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { useEffectiveBgNum } from '@/store/theme/bgPreview'

const IMMERSIVE_CLEAR_VISIBLE_RATIO = 0.62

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

  // Drive the backdrop from the global background sliders so it matches the page
  // background (PageContent BgImageLayer). The previous revision scaled the page blur
  // (0–30) back up to the old hard-coded 50, which made the play-detail backdrop look
  // completely different from the rest of the app; use the slider value directly.
  const themePicOpacity = useEffectiveBgNum('bg-opacity', theme['bg-opacity'])
  const themeBlur = useEffectiveBgNum('bg-blur', theme['bg-blur'])
  const backdropOpacity = themePicOpacity / 100
  const baseBlurRadius = themeBlur
  // The immersive cover keeps its artwork slightly less blurred than the base backdrop
  // (originally 34 vs 50), so the clear center stays recognizable.
  const artworkBlurRadius = themeBlur * 0.68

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
          <BackgroundImage
            style={[style.blur, { opacity: backdropOpacity }]}
            blurRadius={baseBlurRadius}
            resizeMode="cover"
            source={artworkSource}
          />
        </>
      ) : null}
      {shouldRenderImmersiveCover ? (
        <BackgroundImage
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
            <BackgroundImage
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
