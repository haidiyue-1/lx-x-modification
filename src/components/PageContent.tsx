import { ImageBackground, View, StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useTheme } from '@/store/theme/hook'
import themeState from '@/store/theme/state'
import { useWindowSize } from '@/utils/hooks'
import { memo, useMemo } from 'react'
import PageBackground from '@/components/common/PageBackground'
import BackgroundImage from '@/components/common/BackgroundImage'

import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'
import { useBgPic } from '@/store/common/hook'

import { useSettingValue } from '@/store/setting/hook'
import { useEffectiveBgNum } from '@/store/theme/bgPreview'

import { DARK_MASK_COLOR } from '@/theme'
import MusicFreeBackground from '@/screens/PlayDetail/components/MusicFreeBackground'
import { immersiveCoverFadeValue } from '@/screens/PlayDetail/immersiveCoverFade'

interface Props {
  children: React.ReactNode
  allowDynamicBackground?: boolean
  forceDynamicBg?: boolean
  immersiveCover?: boolean
  disableBackground?: boolean
  contentBackgroundColor?: string
  glassSourceNativeId?: string
  plainBlurBackground?: boolean
  simplifyBackground?: boolean
}

interface BgImageLayerProps {
  source: React.ComponentProps<typeof ImageBackground>['source']
  isPresetThemeBg: boolean
  contentBackgroundColor: string
  /** Theme values; the live slider preview overrides them while dragging. */
  themePicOpacity: number
  themeBlur: number
}

/*
  Kept as its own component on purpose: the two background sliders publish a preview value
  on every frame, and only this layer should re-render for it. Rendering it inline would
  re-render the whole page subtree (all lists under this PageContent) on every slider frame.
*/
const BgImageLayer = memo(
  ({
    source,
    isPresetThemeBg,
    contentBackgroundColor,
    themePicOpacity,
    themeBlur,
  }: BgImageLayerProps) => {
    const picOpacity = useEffectiveBgNum('bg-opacity', themePicOpacity)
    const blur = useEffectiveBgNum('bg-blur', themeBlur)

    return (
      <BackgroundImage
        style={{ flex: 1 }}
        source={source}
        // Blurring is done by the native backdrop view, so the picture itself
        // never has to be re-decoded while the slider moves (that was the flash).
        blurRadius={isPresetThemeBg ? 0 : blur}
      >
        {isPresetThemeBg ? null : (
          <View
            style={{
              flex: 1,
              backgroundColor: contentBackgroundColor,
              opacity: 1 - picOpacity / 100,
            }}
          />
        )}
      </BackgroundImage>
    )
  }
)

export default ({
  children,
  allowDynamicBackground = false,
  forceDynamicBg = false,
  disableBackground = false,
  contentBackgroundColor,
  glassSourceNativeId,
  plainBlurBackground = false,
  simplifyBackground = false,
  immersiveCover = false,
}: Props) => {
  const theme = useTheme()
  const windowSize = useWindowSize()
  const dynamicPic = useBgPic()
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  const dynamicBgGlobal = useSettingValue('theme.dynamicBgGlobal')
  const pic = disableBackground
    ? null
    : plainBlurBackground
      ? (dynamicBgGlobal ? dynamicPic : null) || customBgPicPath || null
      : (allowDynamicBackground && forceDynamicBg ? dynamicPic : null) ||
        (dynamicBgGlobal ? dynamicPic : null) ||
        customBgPicPath ||
        (allowDynamicBackground ? dynamicPic : null)

  const immersiveCoverStyle = useAnimatedStyle(() => ({
    opacity: 1 - immersiveCoverFadeValue.value,
  }))

  const isAutoTheme = useSettingValue('common.isAutoTheme')
  const isDarkThemeSetting = useSettingValue('common.isDarkTheme')
  const isDarkMode = isAutoTheme ? themeState.shouldUseDarkColors : isDarkThemeSetting

  const contentComponent = useMemo(() => {
    const isLandscape = windowSize.width > windowSize.height
    const portraitBg = theme['bg-image']
    const landscapeBg = theme['bg-image-landscape']
    const themeBg = disableBackground
      ? null
      : isLandscape
        ? landscapeBg || portraitBg
        : portraitBg || landscapeBg
    const isUserBg = !disableBackground && typeof themeBg === 'string'
    const hasThemeBg = !disableBackground && themeBg != null
    const darkMaskRaw =
      (theme as unknown as Record<string, string | boolean | undefined>)['enable-dark-mask'] ??
      (
        theme as unknown as {
          darkConfig?: { extInfo?: Record<string, string | undefined> }
        }
      ).darkConfig?.extInfo?.['enable-dark-mask']
    const darkMaskEnabled = darkMaskRaw === 'true' || darkMaskRaw === true
    const hasBg = disableBackground
      ? false
      : plainBlurBackground
        ? true
        : !!pic || (hasThemeBg && !darkMaskEnabled)
    const themeBgSource = isUserBg ? { uri: themeBg as string, headers: defaultHeaders } : themeBg
    const bgSource = pic ? { uri: pic, headers: defaultHeaders } : themeBgSource

    const isPresetThemeBg = typeof bgSource === 'number'

    const bgLayer =
      forceDynamicBg && !plainBlurBackground && typeof pic === 'string' ? (
        <>
          {}
          <MusicFreeBackground pic={pic} immersiveCoverEnabled showImmersiveCover={false} />
          {}
          {immersiveCover ? (
            <Animated.View style={[StyleSheet.absoluteFill, immersiveCoverStyle]}>
              <MusicFreeBackground
                pic={pic}
                immersiveCoverEnabled
                showImmersiveCover
                renderBase={false}
              />
            </Animated.View>
          ) : null}
        </>
      ) : disableBackground ? null : (
        <View
          style={{
            position: 'absolute',
            left: -2,
            top: -2,
            right: -2,
            bottom: -2,
            backgroundColor: theme['c-root-background'],
          }}
        >
          {bgSource == null ? null : (
            <BgImageLayer
              source={bgSource}
              isPresetThemeBg={isPresetThemeBg}
              contentBackgroundColor={theme['c-content-background']}
              themePicOpacity={theme['bg-opacity']}
              themeBlur={theme['bg-blur']}
            />
          )}
          {darkMaskEnabled ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]}
            />
          ) : null}
        </View>
      )

    return (
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {glassSourceNativeId == null || bgLayer == null ? (
          bgLayer
        ) : (
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
            nativeID={glassSourceNativeId}
            collapsable={false}
          >
            {bgLayer}
          </View>
        )}
        <View
          style={{
            flex: 1,
            flexDirection: 'column',

            backgroundColor: isPresetThemeBg
              ? (contentBackgroundColor ?? theme['c-main-background'])
              : undefined,
          }}
        >
          {children}
        </View>
      </View>
    )
  }, [
    children,
    pic,
    theme,
    forceDynamicBg,
    windowSize.height,
    windowSize.width,
    disableBackground,
    plainBlurBackground,
    immersiveCover,
    contentBackgroundColor,
    glassSourceNativeId,
    isDarkMode,
  ])

  return (
    <>
      <SizeView />
      {contentComponent}
    </>
  )
}
