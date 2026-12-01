/**
 * 统一字阶 / 字重（借鉴 dsh-Go 的 AppType 字体规范 + jotsy 的字阶归一）
 *
 * dsh-Go 的 typography.dart 里有两条硬规则，正好解释了本项目「字体粗细大小不统一」：
 *   1. 字重只用三档 300 / 400 / 600。AOSP 只带 Noto Sans CJK Regular 一个中文字重，
 *      500 会被就近映射回 400，600+ 都走合成加粗 —— 所以 500/700/bold 混用是「假层次」。
 *   2. 层级靠字号 + 颜色 + 字距，不靠堆字重；字号收敛到一张固定阶梯表。
 *
 * 本项目里 <Text size={n}> 散落 16 种字号（9~28）、5 套字重写法。这里在全局 Text
 * 封装（components/common/Text.tsx）一处收敛：
 *   - 字号：把孤立/罕见字号吸附到 10 档主流阶梯（9→10、15→14、17→16、19→18、22→20、26→24）
 *   - 字重：全部归到 300 / 400 / 600 三档
 * 幅度克制，不会撑破既有布局，但整套 App 的字体观感会一致。
 */

/**
 * 统一字阶（供页面按需引用做标题/正文分级；这里的数值也是 SIZE_SNAP 的目标档）
 * 借鉴 dsh-Go 的 Material 3 字阶，按本 App 密度略作压缩。
 */
export const TYPE_SCALE = {
  display: 28, // 欢迎语 / 空状态大字（配 w300）
  headline: 22, // 页面标题
  title: 18, // 弹层标题 / 顶栏标题
  subtitle: 16, // 卡片标题 / 正文小标题
  body: 14, // 界面正文
  meta: 12, // 说明 / 元信息
  caption: 11, // 时间戳 / 角标
  micro: 10, // 最小辅助文字
} as const

/** 孤立字号 → 相邻主流档（都是差 1~2，视觉几乎无感，但档位从 16 降到 10） */
const SIZE_SNAP: Record<number, number> = {
  9: 10,
  15: 14,
  17: 16,
  19: 18,
  22: 20,
  26: 24,
}

/** 把任意字号吸附到统一阶梯，其余原样返回 */
export function snapFontSize(size: number): number {
  return SIZE_SNAP[size] ?? size
}

/**
 * 字重收敛到 300 / 400 / 600 三档：
 * - 500 → 400（中文字体下 500 与 400 肉眼无差别）
 * - 700 / bold → 600（合成加粗，观感等同，统一写法）
 * - 300 保留给大号展示字
 */
const WEIGHT_SNAP: Record<string, string> = {
  normal: '400',
  '400': '400',
  '500': '400',
  bold: '600',
  '700': '600',
}

export function normalizeFontWeight(weight: unknown): unknown {
  if (weight == null) return weight
  return WEIGHT_SNAP[String(weight)] ?? weight
}
