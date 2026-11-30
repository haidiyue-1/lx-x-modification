import { Animated } from 'react-native'

export const homePageTransitionProgress = new Animated.Value(0)

let settleHandler: (() => void) | null = null

export const registerHomePageSettle = (handler: () => void) => {
  settleHandler = handler
  return () => {
    if (settleHandler === handler) settleHandler = null
  }
}

export const notifyHomePageSettle = () => {
  settleHandler?.()
}

let openInstantHandler: (() => void) | null = null

export const registerHomePageOpenInstant = (handler: () => void) => {
  openInstantHandler = handler
  return () => {
    if (openInstantHandler === handler) openInstantHandler = null
  }
}

export const notifyHomePageOpenInstant = () => {
  openInstantHandler?.()
}

/**
 * 横向拖动歌单标签时，主页 pager 绝不能接管手势。
 *
 * pager 的 responder 挂在 Main 根 View 上，判定条件只有「横向位移 > 8」。
 * 标签拖动虽然在 DraggableTab 里按下即接管，但手指一旦横向移动，
 * pager 仍可能被系统判定为下一个响应者而「抢」到手势：它的 move 回调
 * 已经把 transition 置成 dragging 状态、页面被推到一边（role 变成
 * next-in / next-out，pointerEvents = 'none'），而 release 却落到了标签那边
 * —— 于是 transition 永远停在半路，整页收不到任何点击，只剩 bottom 播放器
 * （它渲染在 Main 之外）还能用。这就是用户报的「拖动标签之后整个 app 只有
 * 底部播放器能点」。
 *
 * 这里用一个带过期时间的软锁：拖动期间锁住 pager，锁不释放也会自动过期，
 * 不会反过来把左右翻页永久弄坏。
 */
let pagerSwipeLockUntil = 0

export const LOCK_HOLD_MS = 900

export const lockHomePagerSwipe = () => {
  pagerSwipeLockUntil = Date.now() + LOCK_HOLD_MS
}

export const unlockHomePagerSwipe = () => {
  pagerSwipeLockUntil = 0
}

export const isHomePagerSwipeLocked = () => Date.now() < pagerSwipeLockUntil

/**
 * 「把 pager 从半路状态强行拉回静止」的钩子。
 *
 * 主页 pager 在 role 不是 active 时会把自己的 pointerEvents 设成 'none'，
 * 所以只要 transition 卡住（手势被抢、release 没走到 commit / abort），
 * 整个页面就再也收不到点击。歌单标签开始拖动时先调一次这里，把可能残留的
 * 转场清干净；pager 自己在超时看门狗里也调。
 */
let pagerAbortHandler: (() => void) | null = null

export const registerHomePagerAbort = (handler: () => void) => {
  pagerAbortHandler = handler
  return () => {
    if (pagerAbortHandler === handler) pagerAbortHandler = null
  }
}

export const notifyHomePagerAbort = () => {
  pagerAbortHandler?.()
}
