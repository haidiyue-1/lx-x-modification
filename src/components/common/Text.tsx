import { memo, type ComponentProps } from 'react'
import {
  Text,
  type TextProps as _TextProps,
  StyleSheet,
  Animated,
  type ColorValue,
  type TextStyle,
} from 'react-native'
import { useTextShadow, useTheme } from '@/store/theme/hook'
import { setSpText } from '@/utils/pixelRatio'
import { useAnimateColor } from '@/utils/hooks/useAnimateColor'
import { DEFAULT_DURATION, useAnimateNumber } from '@/utils/hooks/useAnimateNumber'
import { CUSTOM_FONT_FAMILY } from '@/utils/nativeModules/font'
import { snapFontSize, normalizeFontWeight } from '@/theme/fontScale'
// import { AppColors } from '@/theme'

export interface TextProps extends _TextProps {
  size?: number
  color?: ColorValue
}

const useCustomFontFamily = (): string | undefined => {
  const theme = useTheme()
  return theme['font-family'] ? CUSTOM_FONT_FAMILY : undefined
}

/**
 * 统一字重：借鉴 dsh-Go 的字体规范，把 fontWeight 收敛到 300 / 400 / 600 三档
 * （中文字体下 500≈400、700/bold 都走合成加粗≈600，混用只会造成假层次）。
 * 注意：animated 分支的 style 里 color/opacity 是 Animated 插值对象，不能用
 * StyleSheet.flatten（会破坏动画），所以这里只递归处理数组/对象的 fontWeight 字段，
 * 原样保留其它所有字段（包括 Animated 值）。
 */
const normalizeStyleWeight = (style: unknown): unknown => {
  if (!style) return style
  if (Array.isArray(style)) {
    return style.map(normalizeStyleWeight)
  }
  if (typeof style !== 'object') return style
  const obj = style as Record<string, unknown>
  if (obj.fontWeight == null) return style
  const normalized = normalizeFontWeight(obj.fontWeight)
  if (normalized === obj.fontWeight) return style
  return { ...obj, fontWeight: normalized }
}

export default memo(({ style, size = 14, color, children, ...props }: TextProps) => {
  const theme = useTheme()
  const textShadow = useTextShadow()
  const customFontFamily = useCustomFontFamily()
  style = StyleSheet.compose(
    textShadow
      ? {
          ...(customFontFamily ? { fontFamily: customFontFamily } : null),
          textShadowColor: theme['c-primary-dark-300-alpha-800'],
          textShadowOffset: { width: 0.2, height: 0.2 },
          textShadowRadius: 2,
          fontSize: setSpText(snapFontSize(size)),
          color: color ?? theme['c-font'],
        }
      : {
          ...(customFontFamily ? { fontFamily: customFontFamily } : null),
          fontSize: setSpText(snapFontSize(size)),
          color: color ?? theme['c-font'],
        },
    style
  )

  return (
    <Text style={normalizeStyleWeight(style) as TextStyle} {...props}>
      {children}
    </Text>
  )
})

interface AnimatedTextProps extends _AnimatedTextProps {
  size?: number
  color?: ColorValue
}

type _AnimatedTextProps = ComponentProps<(typeof Animated)['Text']>
interface AnimatedColorTextProps extends _AnimatedTextProps {
  size?: number
  color?: string
  opacity?: number
  animate?: boolean
}
export const AnimatedColorText = ({
  style,
  size = 14,
  opacity: _opacity,
  color: _color,
  animate = true,
  children,
  ...props
}: AnimatedColorTextProps) => {
  const theme = useTheme()
  const textShadow = useTextShadow()
  const customFontFamily = useCustomFontFamily()

  const [animColor] = useAnimateColor(_color ?? theme['c-font'], animate)
  const [animOpacity] = useAnimateNumber(_opacity ?? 1, DEFAULT_DURATION, false, animate)

  style = StyleSheet.compose(
    textShadow
      ? {
          ...(customFontFamily ? { fontFamily: customFontFamily } : null),
          textShadowColor: theme['c-primary-dark-300-alpha-800'],
          textShadowOffset: { width: 0.2, height: 0.2 },
          textShadowRadius: 2,
          fontSize: setSpText(snapFontSize(size)),
          color: animColor as unknown as ColorValue,
          opacity: animOpacity,
        }
      : {
          ...(customFontFamily ? { fontFamily: customFontFamily } : null),
          fontSize: setSpText(snapFontSize(size)),
          color: animColor as unknown as ColorValue,
          opacity: animOpacity,
        },
    style as TextStyle
  )

  return (
    <Animated.Text style={normalizeStyleWeight(style) as TextStyle} {...props}>
      {children}
    </Animated.Text>
  )
}
