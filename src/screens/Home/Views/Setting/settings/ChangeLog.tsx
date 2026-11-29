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
    version: '26.11.30（v10）',
    subtitle: '冷启动闪屏、拖动卡死、曲库转圈',
    sections: [
      {
        title: '修复',
        items: [
          '安卓冷启动「白黑白」闪屏：AppCompatActivity 走 DayNight 主题，会在加载布局时用主题静态背景色覆盖掉我们按「已存主题模式」设好的启动背景；当浅色主题 + 系统深色模式时就会出现 白→黑→白。现在在原生 Activity 初始化完成后再按已存模式重设一次启动背景，让开屏色和最终主题背景一致。',
          '拖动歌单后偶发卡死（只有底部播放器能动）：拖动时给其它行起的原生 spring 动画不会自动停，反复拖动会越积越多、把界面线程跑满。现在每次松手都先停掉所有拖拽动画再归零。',
          '听歌统计页第三栏「曲库」一直转圈：原来把「本地曲库为空」误判成「还在加载」。现在加载完成后即使没扫描过本地曲库，也会显示「尚未建立本地曲库，请先在本地音乐中扫描」的空态，而不是一直转圈。',
        ],
      },
    ],
  },
  {
    version: '26.11.29（v9）',
    subtitle: '记住上次的标签页、标签页拖动',
    sections: [
      {
        title: '修复',
        items: [
          '顶部「自建歌单 / 收藏歌单 / 收藏专辑 / 收藏歌手」这次是真的能长按拖动了。上一版虽然写了拖动逻辑，但外层是横向滚动容器，手指一按下就被滚动层抢走手势，长按 300ms 永远等不到，等于没生效；这一版在按下时就接管手势，长按后左右移动即可换位置，没长按时左右滑动依然能滚动标签栏。',
          '标签页的选中状态以前完全不保存，每次重新打开 App 都会跳回第一项「自建歌单」。酷狗这类账号的自建歌单常常是空的，用户实际一直待在「收藏歌单」，于是每次都得手动再点一次。现在每个平台会各自记住上次选中的标签页。',
        ],
      },
      {
        title: '新增',
        items: [
          '标签页拖动过程中会跟手位移并轻微放大，松手后自动落到新位置。',
        ],
      },
    ],
  },
  {
    version: '26.11.29（v8）',
    subtitle: '歌单排序、更新日志',
    sections: [
      {
        title: '修复',
        items: [
          '「我的」页面歌单列表拖动排序不生效：以前只有本地歌单能拖，QQ / 网易云 / 酷狗的歌单拖完不会保存。现在四个平台的歌单、收藏专辑、收藏歌手都能拖动排序并记住位置。',
          '平台歌单列表里根本没有显示拖拽手柄（只有本地歌单有），已给所有可拖动的行补上手柄。',
          '顶部「自建歌单 / 收藏歌单 / 收藏专辑 / 收藏歌手」标签页以前完全不能调整顺序，现支持长按拖动换位置。',
        ],
      },
      {
        title: '新增',
        items: [
          '新增内置更新日志：升级后首次打开会弹一次，之后可在「设置 → 关于 → 日志」随时查看完整历史。',
        ],
      },
      {
        title: '其它',
        items: [
          '版本号改为 26.11.29 / 261129（此前一直沿用的是 26.11.28）。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v7）',
    subtitle: '酷狗歌单列表',
    sections: [
      {
        title: '修复',
        items: [
          '酷狗音乐把系统「默认收藏」当成一条自建歌单显示，点进去永远是 0 首。已按 is_def = 1 识别并隐藏，自建列表从 7 条变回 6 条。',
        ],
      },
      {
        title: '调查结论',
        items: [
          '针对「酷狗歌单不全」做了完整排查：实际接口按 one page 返回了全部 14 个歌单（8 条自建 + 6 条收藏），type=0 得 8 条、type=1 得 6 条、type=2 得 14 条，list_count 是总数而不是页长。结论是数量其实没缺，缺的是分类正确性。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v6）',
    subtitle: '播放详情页背景、三平台歌单',
    sections: [
      {
        title: '修复',
        items: [
          '播放详情页的背景和别的页面背景对不上：详情页把模糊半径额外放大了 2.5 倍、蒙层透明度也算反了。现已统一成与页面背景完全相同的取值。',
          '在播放详情页拖动背景不透明度 / 模糊滑块会闪白：因为用的是系统图片模糊，每改一次半径都要重新解码整张图。已换成原生高斯模糊渲染（只换 RenderNode 的 effect，不重解码），拖动时不再闪。',
          'QQ 音乐收藏的歌单在「我的」页面里看不到：启动时只拉了「我创建的」，没拉收藏。已补上收藏歌单接口并按页取全。',
          '酷狗音乐歌单获取改成按 list_count 翻页拉全，不再只取第一页 100 条。',
        ],
      },
      {
        title: '新增',
        items: [
          '播放详情页设置里新增「模糊调节」分组，含背景不透明度与背景模糊度两个滑块，拖动时实时预览。',
        ],
      },
      {
        title: '优化',
        items: [
          '控制功耗：歌单翻页最多 20 页（最多 600 条），封面补全最多 20 张，避免一次请求过多造成耗电和流量浪费。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v5）',
    subtitle: '背景设置实时预览',
    sections: [
      {
        title: '修复',
        items: [
          '拖动「背景图片不透明度」「背景模糊度」滑块时背景不跟着变，要退出重进才生效。现在拖动过程就能实时看到效果，松手后自动落到设置里保存。',
          '拖动背景设置滑块时页面背景会闪白一下，改用原生高斯模糊渲染解决。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（v4）',
    subtitle: '搜索点击错位、恢复背景不透明度',
    sections: [
      {
        title: '修复',
        items: [
          '「音乐库 → 歌单」里搜索歌曲后点击播放错位：只有第一次点击是对的，之后每次点的歌都会变成原列表同一位置那首。原因是搜索后的列表用过滤后的下标去索引原始歌单，已改为按歌曲 id 定位。',
          '恢复被移除的「背景图片不透明度」设置项（设置 → 主题），并修掉它被强制钳制到最小值 30 的问题，现在可以真正调到 0。',
          '恢复「背景模糊度」设置项，与不透明度一起放在主题设置里。',
        ],
      },
      {
        title: '说明',
        items: [
          '主题编辑器会给每个主题写入一份默认的背景参数，导致滑块被锁死。已改为「值等于默认值就视为未单独设置」，跟随全局设置。',
        ],
      },
    ],
  },
  {
    version: '26.11.28（原版）',
    subtitle: '起点',
    sections: [
      {
        title: '说明',
        items: [
          '本更新日志记录的起点是上游原版 26.11.28。上面所有条目都是在这个版本之后做的修改。',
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
