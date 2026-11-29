import { memo } from 'react'
import {
  Image,
  StyleSheet,
  View,
  type ImageResizeMode,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import BlurBackdropView from '@/components/BlurBackdropView'

export interface BackgroundImageProps {
  source?: ImageSourcePropType
  /** Blur radius in dp, same scale the Image `blurRadius` prop used to take. */
  blurRadius: number
  resizeMode?: ImageResizeMode
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
  pointerEvents?: 'none' | 'box-none' | 'box-only' | 'auto'
}

/*
  Background image with a live-blurred backdrop.

  The Image `blurRadius` prop cannot be animated: on Android every new value makes
  ReactImageView rebuild its Drawee controller, which decodes the bitmap again and
  re-runs the whole box blur. During that window the view has nothing to draw, so the
  page background shows through as a white/grey flash (visible when dragging the blur
  slider). `fadeDuration={0}` only removed the 300ms cross-fade, not the empty window.

  BlurBackdropView blurs its children on the GPU with RenderEffect (API 31+), so
  changing the radius is just a new effect on the already-recorded node - no decode,
  no empty frame, no flash. Below API 31 it falls back to a RenderScript pass over a
  downsampled bitmap, which also redraws the current content instead of clearing it.
*/
export default memo(
  ({
    source,
    blurRadius,
    resizeMode = 'cover',
    style,
    children,
    pointerEvents,
  }: BackgroundImageProps) => {
    /*
      Image.blurRadius ends up as (dp * density) / 2 pixels of box blur, while
      BlurBackdropView uses radiusPx = radiusDp * density, so halving keeps the
      strength the user already had.
    */
    const radius = blurRadius > 0 ? blurRadius / 2 : 0

    return (
      <View pointerEvents={pointerEvents} style={[styles.container, style]}>
        <BlurBackdropView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          blurRadius={radius}
          trueGaussian={radius > 0}
        >
          <Image
            source={source}
            resizeMode={resizeMode}
            style={StyleSheet.absoluteFill}
            fadeDuration={0}
          />
        </BlurBackdropView>
        {children}
      </View>
    )
  }
)

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
})
