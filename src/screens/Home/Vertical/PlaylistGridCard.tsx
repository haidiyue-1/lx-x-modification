import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { useSurface, useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { FONT, RADIUS } from '@/theme/sectionMetrics'

export default memo(
  ({
    name,
    cover,
    playCount,
    width,
    onPress,
  }: {
    name: string
    cover?: string

    playCount?: string
    width: number
    onPress: () => void
  }) => {
    const theme = useTheme()
    const surface = useSurface()
    const coverBorder = theme.isDark ? 'rgba(245,242,235,0.10)' : 'rgba(25,24,21,0.08)'
    return (
      <TouchableOpacity activeOpacity={0.78} onPress={onPress} style={{ width }}>
        <View
          style={[
            styles.cardCover,
            {
              width,
              height: width,
              backgroundColor: surface.surface,
              borderColor: coverBorder,
            },
          ]}
        >
          {cover ? (
            <Image url={cover} style={{ width: '100%', height: '100%' }} />
          ) : (
            <Image url={undefined} style={{ width: '100%', height: '100%' }} />
          )}
        </View>
        <Text
          size={FONT.cardTitle}
          color={theme['c-font']}
          numberOfLines={2}
          style={styles.cardName}
        >
          {name}
        </Text>
        {playCount ? (
          <Text
            size={FONT.cardSubtitle}
            color={theme['c-font-label']}
            numberOfLines={1}
            style={styles.cardMeta}
          >
            {playCount}
          </Text>
        ) : null}
      </TouchableOpacity>
    )
  }
)

const styles = createStyle({
  cardCover: {
    borderRadius: RADIUS.playlistCard,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    marginTop: 7,
    lineHeight: 17,
    fontWeight: '500',
  },
  cardMeta: {
    marginTop: 2,
  },
})
