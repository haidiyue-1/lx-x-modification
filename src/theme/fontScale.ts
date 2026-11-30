/**
 * 统一字阶 / 字重（借鉴 jotsy、Material Design 的字号阶梯做法）
 *
 * 项目里 <Text size={n}> 散落了 16 种字号（9~28）、5 套字重（400/500/600/700/bold）。
 * 这里在全局 Text 封装（components/common/Text.tsx）一处做柔性归一：
 * 只把明显孤立、和主流阶梯只差 1 的字号吸附到相邻主流字号，
 * 并把字重写法收敛到统一集合。幅度很小，不会撑破既有布局，
 * 但能让整套 App 的字体观感一致。
 */

// 孤立字号 → 相邻主流字号（差值均为 1，视觉几乎无感）
const SIZE_SNAP: Record<number, number> = {
  9: 10,
  15: 14,
  17: 16,
  19: 18,
}

/** 把孤立字号吸附到主流阶梯，其余原样返回 */
export function snapFontSize(size: number): number {
  return SIZE_SNAP[size] ?? size
}

// 字重写法归一：bold/normal 转数字，500 归到 600（与项目主流强调字重一致）
const WEIGHT_SNAP: Record<string, string> = {
  bold: '700',
  normal: '400',
  '500': '600',
}

/** 把字重写法收敛到 400 / 600 / 700 三档 */
export function normalizeFontWeight(weight: unknown): unknown {
  if (weight == null) return weight
  return WEIGHT_SNAP[String(weight)] ?? weight
}
