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
    version: '26.12.01（完整更新）',
    subtitle: '相对原版 26.11.28 的全部改动 · 稳定线 modification',
    sections: [
      {
        title: '修复',
        items: [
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
  {
    version: '26.11.30（v12）',
    subtitle: '拖动卡死、换源缓存',
    sections: [
      {
        title: '修复',
        items: [
          '我的页面拖动歌单几次之后界面卡死。',
          '重启后同一首歌要重新换源、等很久才能播放。',
        ],
      },
      {
        title: '优化',
        items: [
          '播放地址会存下来，再次播放同一首歌直接开播。',
          '换源结果也会记住，不用每次冷启动重新搜一遍。',
        ],
      },
    ],
  },
  {
    version: '26.11.30（v11）',
    subtitle: '可视化页修复、本地音乐在线匹配开关',
    sections: [
      {
        title: '修复',
        items: [
          '可视化页面点下一首没反应，连点也只能切一首。',
          '可视化页面遇到同名歌曲时会切到错误的位置。',
          '可视化页面打开偏慢。',
          '退出可视化页面时卡顿，并且会停在横屏。',
        ],
      },
      {
        title: '新增',
        items: [
          '本地音乐增加「在线匹配」开关，默认关闭。关闭后不再给本地歌曲自动配在线封面和歌词。',
        ],
      },
    ],
  },
  {
    version: '26.11.30（v10）',
    subtitle: '启动闪屏、拖动卡死、曲库转圈',
    sections: [
      {
        title: '修复',
        items: [
          '冷启动时出现黑白闪烁。',
          '拖动歌单后偶发卡死，只剩底部播放器能响应。',
          '听歌统计页的「曲库」一直转圈。',
        ],
      },
    ],
  },
  {
    version: '26.11.29（v9）',
    subtitle: '标签页拖动、记住上次的标签',
    sections: [
      {
        title: '修复',
        items: [
          '顶部标签页现在可以长按拖动了。',
          '记住上次选中的标签页，不用每次重新点。',
        ],
      },
      {
        title: '新增',
        items: [
          '拖动标签页时会跟手并轻微放大。',
        ],
      },
    ],
  },
  {
    version: '26.11.29（v8）',
    subtitle: '歌单排序、内置更新日志',
    sections: [
      {
        title: '修复',
        items: [
          '我的页面的歌单列表支持拖动排序。',
          '平台歌单列表支持拖动排序。',
          '标签页支持长按拖动换位。',
        ],
      },
      {
        title: '新增',
        items: [
          '内置更新日志，升级后首次打开会提示一次。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v7）',
    subtitle: '酷狗歌单',
    sections: [
      {
        title: '修复',
        items: [
          '去掉酷狗里那条系统默认收藏，避免自建歌单显示为空。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v6）',
    subtitle: '播放详情页背景、平台歌单',
    sections: [
      {
        title: '修复',
        items: [
          '播放详情页背景和设置页不一致。',
          '调整背景模糊时拖动卡顿。',
          'QQ 收藏的歌单在我的页面里不显示。',
          '酷狗歌单只加载了第一页。',
        ],
      },
      {
        title: '新增',
        items: [
          '背景透明度与模糊度支持实时预览。',
        ],
      },
      {
        title: '优化',
        items: [
          '减少歌单加载时的多余请求。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v5）',
    subtitle: '背景调节实时预览',
    sections: [
      {
        title: '修复',
        items: [
          '拖动背景透明度、模糊度时松手才生效。',
          '拖动时背景和最终效果不一致。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v4）',
    subtitle: '歌单搜索定位、背景调节',
    sections: [
      {
        title: '修复',
        items: [
          '歌单里搜索后点歌，打开的是错误的位置。',
          '背景图片的不透明度和模糊度调不下去。',
        ],
      },
      {
        title: '说明',
        items: [
          '设置项未手动改过时跟随默认值，改过之后以手动值为准。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（原版）',
    subtitle: '初始',
    sections: [
      {
        title: '说明',
        items: [
          '更新日志从这里开始记录。',
        ],
      },
    ],
  },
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
