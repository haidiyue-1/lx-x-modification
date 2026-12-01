import { useMemo } from 'react'
import { View, ScrollView } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'

/**
 * 内置更新日志的静态数据。
 *
 * 原来更新说明靠 publish/version.json 远程拉取，仓库不可达或者没网时就不会显示，
 * 用户升级上来根本看不到改了什么。这里改为把说明直接打进 App，离线也能看。
 *
 * 记录范围：从原版 26.11.28 起，到当前版本为止的全部改动。
 * 中间几版沿用了 26.11.28 这个版本号，所以用 v4 / v5 / v6 / v7 区分。
 */
export interface ChangeLogEntry {
  version: string
  /** 一行副标题，说明这一版的主线 */
  subtitle?: string
  /** 分组标题，例如「修复」「新增」「优化」 */
  sections: Array<{ title: string; items: string[] }>
}

export const CHANGE_LOG: ChangeLogEntry[] = [
  {
    version: '26.12.01（最新）',
    subtitle: '相对原版 26.11.28 的全部改动',
    sections: [
      {
        title: '新增',
        items: [
          '新增「深海荧光」主题：深海夜蓝底 + 荧光薄荷绿主色 + 霓虹粉/珊瑚点缀，内置生物荧光粒子背景。',
          '首页新增「编辑精选」大卡：置顶展示当前音源的第一张精选歌单，带收听入口与音源标签。',
          '首页榜单改为编号榜单卡（01 / 02），显示「当前音源 · 实时榜」并可直接进入榜单页。',
          '底栏中央唱片加入播放进度环：播放时常驻旋转，暂停时显示播放角标。',
        ],
      },
      {
        title: '调整',
        items: [
          '本地音乐、云盘从「工具」分组移到「我的」分组：横滑顺序变为 首页 → 榜单 → 我的 → 本地音乐 → 云盘 → 工具 → 设置，底栏仍以「我的」作为该分组主标签。',
        ],
      },
      {
        title: '修复',
        items: [
          '移除抽屉锁死后失效的左上角汉堡按钮、标题点击和播放器右滑手势。',
          '云盘页标题由「OneDrive」改为「云盘」。',
          '工具页四个入口行高、图标大小不一致。',
          '工具页内容区左右滑无法切换到「我的 / 设置」。',
          '我的页面拖动歌单几次之后界面卡死，只剩底部播放器能响应。',
          '退出可视化页面后停在横屏，还原不了竖屏。',
          '顶部标签页拖动换位后界面卡死。',
          '平台歌单、自建歌单拖动排序后不生效。',
          '重启后同一首歌要重新换源、等很久才能播放。',
          '点击「播放全部」报「歌单加载失败」的问题。',
          '冷启动时出现黑白闪烁。',
          '听歌统计页的「曲库」一直转圈。',
          '顶部标签页无法长按拖动。',
          '歌单里搜索后点歌，打开的是错误的位置。',
          '背景图片的不透明度和模糊度调不下去。',
          '拖动背景透明度、模糊度时松手才生效，拖动时和最终效果不一致。',
          '调整背景模糊时拖动卡顿。',
          '播放详情页背景和设置页不一致。',
          'QQ 收藏的歌单在我的页面里不显示。',
          '酷狗歌单只加载了第一页。',
          '去掉酷狗里那条系统默认收藏，避免自建歌单显示为空。',
        ],
      },
      {
        title: '新增',
        items: [
          '底部导航改为「首页 / 我的 / 唱片 / 工具 / 设置」，中央唱片为旋转黑胶入口，点击进入全屏播放页。',
          '所有页面统一到同一条横滑序列：首页 → 榜单 → 我的 → 工具 → 本地音乐 → 云盘 → 设置，左右滑动都能逐页切换。',
          '工具页新增「听歌识曲」入口。',
          '我的页面歌单、平台歌单支持拖动排序，标签页支持长按拖动换位。',
          '记住上次选中的标签页，不用每次重新点。',
          '本地音乐增加「在线匹配」开关，默认关闭，关闭后不再给本地歌曲自动配在线封面和歌词。',
          '背景透明度与模糊度支持实时预览。',
          '内置更新日志，升级后首次打开提示一次。',
        ],
      },
      {
        title: '优化',
        items: [
          '竖屏移除底部迷你播放器，页面底部只保留底栏。',
          '播放页主播放键与功能键改为圆形柔雾样式，带柔和阴影。',
          '统一字体字号与字重：字号收敛到固定档位，字重只用 300 / 400 / 600，中文不再出现假粗细层次。',
          '底栏、搜索框、标题栏、卡片的圆角与阴影统一，并跟随主题色。',
          '图标默认颜色跟随主题，深色主题下不再出现黑色图标。',
          '搜索改为全屏页面，返回时回到首页。',
          '播放地址会存下来，再次播放同一首歌直接开播。',
          '换源结果也会记住，不用每次冷启动重新搜一遍。',
          '减少歌单加载时的多余请求。',
        ],
      },
    ],
  },
]

export const LATEST_CHANGE_LOG_VERSION = CHANGE_LOG[0]?.version ?? ''

/** 更新日志正文（不带滚动，设置页的二级页面里由外层页面负责滚动） */
export const ChangeLogBody = () => {
  const theme = useTheme()

  const blocks = useMemo(() => CHANGE_LOG, [])

  return (
    <View>
      {blocks.map((entry) => (
        <View key={entry.version} style={styles.entry}>
          <Text style={[styles.version, { color: theme['c-primary'] }]}>{entry.version}</Text>
          {entry.subtitle ? (
            <Text style={[styles.subtitle, { color: theme['c-font-label'] }]}>
              {entry.subtitle}
            </Text>
          ) : null}
          {entry.sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme['c-font'] }]}>
                {section.title}
              </Text>
              {section.items.map((item, index) => (
                <View key={index} style={styles.itemRow}>
                  <Text style={[styles.bullet, { color: theme['c-font-label'] }]}>•</Text>
                  <Text style={[styles.item, { color: theme['c-font'] }]}>{item}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

/** 更新日志正文（弹窗里用，自带滚动） */
export const ChangeLogContent = () => (
  <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
    <ChangeLogBody />
  </ScrollView>
)

const styles = createStyle({
  content: {
    flexGrow: 0,
    flexShrink: 1,
  },
  contentContainer: {
    paddingBottom: 10,
  },
  entry: {
    marginBottom: 18,
  },
  version: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 8,
  },
  section: {
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  itemRow: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  bullet: {
    fontSize: 14,
    lineHeight: 21,
    marginRight: 6,
  },
  item: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
})
