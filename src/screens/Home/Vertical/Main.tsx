import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSettingDetailTitle, useHideHomeHeader } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { Dimensions, Keyboard, PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing as REasing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import SearchPage from './SearchPage'
import SlideInFromRight from '@/components/common/SlideInFromRight'
import HomePage from './HomePage'
import LeaderboardPage from './LeaderboardPage'
import ToolsHome from './ToolsHome'

import Setting from '../Views/Setting'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { createStyle } from '@/utils/tools'
import { getLastDriveNavId, getLastOnlinePlaylistNavId, setNavActiveId } from '@/core/common'
import { navigations } from '@/navigation'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { closeToolPage, getToolPage } from '@/core/toolOverlay'
import { requestSettingDetailBack } from '@/core/common'
import {
  backToEntityNav,
  getBackDebugState,
  getLastEntityNavId,
  isHomeOnTop,
  isEntityNav,
  setVisibleNavIds,
  trackEntityNav,
  TOOL_NAV_IDS,
} from './v3BackNav'
import { openMv } from '@/core/mv'
import settingState from '@/store/setting/state'
import OnlinePlaylist from '../Views/OnlinePlaylist'
import { NAV_MENUS, SIDEBAR_NAV_IDS, type NAV_ID_Type } from '@/config/constant.ts'
import { useSettingValue } from '@/store/setting/hook.ts'

import OnlineDrive from '../Views/OnlineDrive'
import XiaoaiSpeaker from '../Views/XiaoaiSpeaker'
import LocalMusic from '../Views/LocalMusic'
import Header, { isOwnHeaderPage } from './Header'
import PageContent from '@/components/PageContent'
import { drawerProbeTransition } from '@/utils/drawerPerfProbe'
import { orderNavMenus } from '../sidebarNav'
import {
  isHomePagerSwipeLocked,
  notifyHomePageOpenInstant,
  notifyHomePageSettle,
  registerHomePagerAbort,
} from './homePageTransition'
import { decideHomePageAction } from './localMusicPageState'

const hideKeys = ['list.isShowAlbumName'] as Readonly<Array<keyof LX.AppSetting>>

const ANIM_DURATION = 340

const ANIM_EASING = REasing.out(REasing.quad)

const SETTLE_THRESHOLD = 0.25

type NavTransition = { from: number; to: number; direction: 1 | -1; dragging?: boolean }

const isMenuVisible = (id: NAV_ID_Type, navStatus: Partial<Record<NAV_ID_Type, boolean>>) =>
  id !== 'nav_play_history' && (id === 'nav_setting' || (navStatus[id] ?? true))

const XiaoaiSpeakerPage = () => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_xiaoai')
  const component = useMemo(() => <XiaoaiSpeaker />, [])
  useEffect(() => {
    let currentId: CommonState['navActiveId'] = commonState.navActiveId
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      currentId = id

      if (id == 'nav_xiaoai') setVisible(true)
    }
    const handleHide = () => {
      if (currentId != 'nav_setting') return
      setVisible(false)
    }
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (keys.some((k) => hideKeys.includes(k))) handleHide()
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleHide)
    global.state_event.on('languageChanged', handleHide)
    global.state_event.on('configUpdated', handleConfigUpdated)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleHide)
      global.state_event.off('languageChanged', handleHide)
      global.state_event.off('configUpdated', handleConfigUpdated)
    }
  }, [])

  return visible ? component : null
}

const LOCAL_MUSIC_PAGE_ID = 'nav_local_music'

const LocalMusicPage = () => {
  const [visible, setVisible] = useState(commonState.navActiveId == LOCAL_MUSIC_PAGE_ID)
  const [epoch, setEpoch] = useState(0)
  const component = useMemo(() => <LocalMusic key={epoch} toolsTarget="header" />, [epoch])
  useEffect(() => {
    const runAction = (
      event: 'navActiveIdUpdated' | 'themeUpdated' | 'languageChanged',
      targetId?: string
    ) => {
      const action = decideHomePageAction({
        event,
        pageId: LOCAL_MUSIC_PAGE_ID,
        navActiveId: commonState.navActiveId,
        targetId,
      })
      if (action === 'show') {
        setVisible(true)
      } else if (action === 'hide') {
        setVisible(false)
      } else if (action === 'remount') {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => setEpoch((v) => v + 1))
        })
      }
    }
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      runAction('navActiveIdUpdated', id)
    }
    const handleThemeUpdated = () => runAction('themeUpdated')
    const handleLanguageChanged = () => runAction('languageChanged')
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    global.state_event.on('themeUpdated', handleThemeUpdated)
    global.state_event.on('languageChanged', handleLanguageChanged)
    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
      global.state_event.off('themeUpdated', handleThemeUpdated)
      global.state_event.off('languageChanged', handleLanguageChanged)
    }
  }, [])

  return visible ? component : null
}

const SettingPage = () => {
  const [visible, setVisible] = useState(commonState.navActiveId == 'nav_setting')
  const component = useMemo(() => <Setting />, [])
  useEffect(() => {
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      if (id == 'nav_setting') setVisible(true)
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
    }
  }, [])
  return visible ? component : null
}

type PageRole = 'active' | 'hidden' | 'next-out' | 'next-in' | 'prev-out' | 'prev-in'

const PUSH_RATIO = 0.3

const PageLayer = memo(
  ({
    navId,
    role,
    offset,
    pushRatio,
    progress,
    content,
  }: {
    navId: NAV_ID_Type
    role: PageRole

    offset: number

    /** Travel of the outgoing page relative to the incoming one: 0.3 for a tap, 1 for a drag. */
    pushRatio: SharedValue<number>

    progress: SharedValue<number>

    content: ReactNode
  }) => {
    const animatedStyle = useAnimatedStyle(() => {
      const p = progress.value
      const ratio = pushRatio.value
      let x = offset
      if (role === 'next-out') x = -offset * ratio * p
      else if (role === 'next-in') x = offset * (1 - p)
      else if (role === 'prev-out') x = offset * ratio * p
      else if (role === 'prev-in') x = -offset * (1 - p)
      else if (role === 'active') x = 0
      return { transform: [{ translateX: x }] }
    }, [role, offset, progress, pushRatio])
    const hidden = role === 'hidden'
    const isMoving = role !== 'active' && role !== 'hidden'

    /*
      The body is built once per page. This component re-renders whenever its role changes,
      and rebuilding the subtree there would re-create the full-screen background image of
      every page in the same frame the finger starts moving.
    */
    const body = useMemo(
      () => (
        <View collapsable={false} style={styles.pageBody}>
          <PageContent>
            {isOwnHeaderPage(navId) ? null : <Header navId={navId} />}
            {content}
          </PageContent>
        </View>
      ),
      [navId, content]
    )

    return (
      <Animated.View
        collapsable={false}
        /*
          Keep the moving pages rasterised for the length of the transition. Without it the
          UI thread re-composites both page subtrees every frame - two full pages with their
          theme backgrounds - and the switch drops frames.
        */
        renderToHardwareTextureAndroid={isMoving}
        pointerEvents={role === 'active' ? 'auto' : 'none'}
        style={[
          styles.pageLayer,
          animatedStyle,
          {
            opacity: hidden ? 0 : 1,
            zIndex: role === 'next-in' || role === 'prev-in' ? 2 : 1,
          },
        ]}
      >
        {body}
      </Animated.View>
    )
  }
)

const Main = () => {
  const settingDetailTitle = useSettingDetailTitle()
  const isFullscreenDetail = useHideHomeHeader()
  const theme = useTheme()
  const { width: windowWidth } = useWindowDimensions()

  const pageOffset =
    Math.round(windowWidth) ||
    Math.round(Dimensions.get('window').width) ||
    Math.round(Dimensions.get('screen').width) ||
    360
  const screenWidth = pageOffset
  const navStatus = useSettingValue('common.navStatus')
  const splitLeaderboard = useSettingValue('common.splitLeaderboard')
  const homePageScroll = useSettingValue('common.homePageScroll')

  // Search is no longer a pager page: it opens as a full-screen overlay on top of Home.
  const [searchOpen, setSearchOpen] = useState(false)
  const searchOpenRef = useRef(false)
  const searchCloseRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    searchOpenRef.current = searchOpen
    // Share the state with the Home-level back handler. BackHandler listeners
    // can fire in registration order, so Home must know a search overlay is up
    // and yield instead of running its double-press-to-exit branch.
    ;(global as any).__homeSearchOpen = searchOpen
  }, [searchOpen])

  // Deeplinks and other external triggers still call setNavActiveId('nav_search').
  // Route them into the overlay instead of the pager, then bounce the active nav home.
  useEffect(() => {
    const handleNavId = (id: NAV_ID_Type) => {
      if (id !== 'nav_search' || searchOpenRef.current) return
      setSearchOpen(true)
      setNavActiveId('nav_love')
    }
    global.state_event.on('navActiveIdUpdated', handleNavId)
    return () => global.state_event.off('navActiveIdUpdated', handleNavId)
  }, [])

  useEffect(() => {
    trackEntityNav(commonState.navActiveId)
  }, [commonState.navActiveId])

  useEffect(() => {
    setVisibleNavIds(visibleNavs.map((nav) => nav.id))
  }, [visibleNavs])

  useBackHandler(() => {
    const toolPage = getToolPage()
    if (__DEV__) {
      const state = getBackDebugState()
      console.log(
        `[Main.back] ── 入口 toolPage=${toolPage ?? 'null'} nav=${state.current} 是实体页=${isEntityNav(
          state.current
        )} lastEntity=${state.lastEntityNavId} settingDetailTitle=${JSON.stringify(
          commonState.settingDetailTitle
        )} settingDetailActive=${Boolean((global as any).lx.settingDetailActive)} visible=${state.visibleIds.join(
          '|'
        )} screens=[${state.screens}]`
      )
    }

    // Search overlay must close first, before any home-top or pager checks.
    if (searchOpenRef.current) {
      searchCloseRef.current?.()
      return true
    }

    if (!isHomeOnTop()) {
      if (__DEV__) console.log('[UI][main_back] yield (top is not home) -> false')
      return false
    }

    if (toolPage) {
      if (toolPage === 'setting' && (settingDetailTitle || global.lx.settingDetailActive)) {
        if (__DEV__)
          console.log('[UI][main_back] branch1 setting_detail_back (inside overlay) -> true')
        requestSettingDetailBack()
        return true
      }
      if (__DEV__) console.log(`[UI][main_back] branch2 close_tool_overlay ${toolPage} -> true`)
      closeToolPage()
      return true
    }

    if (!isEntityNav(commonState.navActiveId)) {
      if (__DEV__)
        console.log('[UI][main_back] branch3 nav_leftover_tool_id, fallback_to_entity -> true')
      backToEntityNav()
      return true
    }

    if (__DEV__) console.log('[UI][main_back] branch4 entity_page -> false (system handles home)')
    return false
  }, 'Main')

  const visibleNavs = useMemo(() => {
    // The bottom bar is now one unified horizontal pager:
    // 首页 → 榜单 → 我的 → 本地音乐 → 云盘 → 工具 → 设置.
    // 本地音乐 / 云盘 belong to the "我的" group (the bottom bar already highlights
    // the 我的 tab on those pages), so they sit right after 我的 and before 工具;
    // 我的 stays the anchor tab of that group.
    // Tools/setting used to be overlays with their own gesture system, which is
    // why swiping could never cross between the tab groups. They are real pager
    // pages now; only the sub-tool pages (xiaoai/download/plugin/theme) stay
    // as overlays launched from the tools page.
    const unifiedOrder: NAV_ID_Type[] = [
      'nav_love',
      'nav_top',
      'nav_plaza_songlist',
      'nav_my_playlist',
      'nav_local_music',
      'nav_onedrive',
      'nav_tools',
      'nav_setting',
    ]
    const overlayOnlyTools: ReadonlyArray<string> = [
      'nav_xiaoai',
      'nav_plugin_manage',
      'nav_theme',
      'nav_download',
    ]
    const menus = SIDEBAR_NAV_IDS.filter((id) => {
      if (id === 'nav_plaza_songlist' && !splitLeaderboard) return false
      if (overlayOnlyTools.includes(id)) return false
      // Search now opens as a full-screen overlay instead of a pager page.
      if (id === 'nav_search') return false
      return true
    })
      .map((id) => NAV_MENUS.find((menu) => menu.id === id))
      .filter((menu): menu is (typeof NAV_MENUS)[number] => menu !== undefined)
      .filter((menu) => isMenuVisible(menu.id, navStatus))
    menus.sort((a, b) => unifiedOrder.indexOf(a.id) - unifiedOrder.indexOf(b.id))
    return menus
  }, [navStatus, splitLeaderboard])

  const { viewMap, indexMap } = useMemo(() => {
    const viewMap: Partial<Record<NAV_ID_Type, number>> = {}
    const indexMap: NAV_ID_Type[] = []
    visibleNavs.forEach((nav, index) => {
      viewMap[nav.id] = index
      indexMap.push(nav.id)
    })
    const onlineIndex = viewMap.nav_my_playlist
    if (onlineIndex != null) {
      viewMap.nav_tx_playlist = onlineIndex
      viewMap.nav_kg_playlist = onlineIndex
    }
    const driveIndex = viewMap.nav_onedrive
    if (driveIndex != null) viewMap.nav_webdav = driveIndex
    return { viewMap, indexMap }
  }, [visibleNavs])

  const getInitialIndex = () => {
    let index = viewMap[commonState.navActiveId]
    if (index == null && visibleNavs.length > 0) index = 0
    return index ?? 0
  }

  const menuOpenRef = useRef(false)
  const menuOpenBeforeToolRef = useRef(false)

  const reopenMenuRef = useRef(false)
  useEffect(() => {
    const handleMenuVisible = (visible: boolean) => {
      menuOpenRef.current = visible
    }
    global.app_event.on('changeMenuVisible', handleMenuVisible)
    return () => {
      global.app_event.off('changeMenuVisible', handleMenuVisible)
    }
  }, [])

  const [activeIndex, setActiveIndex] = useState(getInitialIndex)
  const activeIndexRef = useRef(activeIndex)
  const [transition, setTransition] = useState<NavTransition | null>(null)
  const transitionRef = useRef<NavTransition | null>(null)

  /*
    Mount a page only once the user reaches it. Every sidebar page used to be mounted at
    launch, so a cold start fired the home feed, the leaderboard, the mine page and the
    local library scan in one batch: the app spent the first seconds loading screens the
    user was not even looking at. Visited pages stay mounted, so switching back is instant.
  */
  const [warmNavIds, setWarmNavIds] = useState<NAV_ID_Type[]>([])
  const activeNavId = indexMap[activeIndex]
  const transitionFromId = transition ? indexMap[transition.from] : undefined
  const transitionToId = transition ? indexMap[transition.to] : undefined
  useEffect(() => {
    const ids = [activeNavId, transitionFromId, transitionToId].filter(
      (id): id is NAV_ID_Type => !!id
    )
    if (!ids.length) return
    setWarmNavIds((prev) => {
      if (ids.every((id) => prev.includes(id))) return prev
      return [...new Set([...prev, ...ids])]
    })
  }, [activeNavId, transitionFromId, transitionToId])

  const progress = useSharedValue(0)
  /*
    Lives in a shared value instead of a prop: switching it between the tap ratio and 1
    would otherwise re-render every page the moment a drag starts.
  */
  const pushRatio = useSharedValue(PUSH_RATIO)

  const dragProgressRef = useRef(0)
  /** 最后一次 pager 手势活动时间，看门狗靠它区分「用户慢慢拖」和「回调丢了」。 */
  const lastPagerGestureAtRef = useRef(0)
  const screenWidthRef = useRef(screenWidth)
  screenWidthRef.current = screenWidth

  const resolveNavId = useCallback(
    (selectedId: NAV_ID_Type): NAV_ID_Type => {
      const onlineNavIds: NAV_ID_Type[] = [
        'nav_love',
        'nav_my_playlist',
        'nav_tx_playlist',
        'nav_kg_playlist',
      ]
      const driveNavIds: NAV_ID_Type[] = ['nav_onedrive', 'nav_webdav']
      const isSamePageAsSelected = viewMap[commonState.navActiveId] === viewMap[selectedId]
      if (selectedId === 'nav_my_playlist') {
        return isSamePageAsSelected && onlineNavIds.includes(commonState.navActiveId)
          ? commonState.navActiveId
          : getLastOnlinePlaylistNavId()
      }
      if (selectedId === 'nav_onedrive') {
        return isSamePageAsSelected && driveNavIds.includes(commonState.navActiveId)
          ? commonState.navActiveId
          : getLastDriveNavId()
      }
      return selectedId
    },
    [viewMap]
  )

  const commit = useCallback(
    (index: number, settle = true) => {
      activeIndexRef.current = index
      transitionRef.current = null
      // Close the pager frame window; the drawer's own window is unaffected.
      drawerProbeTransition(false, { surface: 'pager', to: index })
      setActiveIndex(index)
      setTransition(null)

      if (settle) notifyHomePageSettle()
      if (reopenMenuRef.current) {
        reopenMenuRef.current = false

        notifyHomePageOpenInstant()
      }
      /*
        `progress` is parked by the effect that watches `transition` instead of here: zeroing
        it before React re-renders the roles would put the pages back at their start position
        for one frame, i.e. a visible blink at the end of every swipe.
      */
      global.lx.homePagerIdle = true

      const id = indexMap[index]
      if (!id) return
      const targetId = resolveNavId(id)
      if (targetId !== commonState.navActiveId) setNavActiveId(targetId)
    },
    [indexMap, resolveNavId]
  )

  const goTo = useCallback(
    (index: number, animated = true) => {
      const from = activeIndexRef.current
      if (index == null) return

      if (index === from) {
        notifyHomePageSettle()
        return
      }
      Keyboard.dismiss()
      const fromId = indexMap[from]
      const toId = indexMap[index]
      const enteringTool = isEntityNav(fromId) && !isEntityNav(toId)
      const backToEntity = !isEntityNav(fromId) && isEntityNav(toId)
      if (enteringTool) menuOpenBeforeToolRef.current = menuOpenRef.current
      /*
        Open the pager frame window before `notifyHomePageSettle()`: that closes the drawer,
        which opens the drawer's own probe window, and the probe keeps a single window at a
        time -- so the pager's would be dropped and its frame data lost.
      */
      drawerProbeTransition(true, { surface: 'pager', from, to: index })
      notifyHomePageSettle()

      reopenMenuRef.current = backToEntity && menuOpenBeforeToolRef.current

      if (!animated) {
        commit(index)
        return
      }
      global.lx.homePagerIdle = false
      pushRatio.value = PUSH_RATIO
      /*
        Tab taps must respect the pager order: moving to a lower index slides the
        incoming page in from the left (prev-in), moving up slides from the right.
        A hardcoded forward direction made 我的 → 首页 look like a push (right enter).
      */
      const direction: 1 | -1 = index > from ? 1 : -1
      const next: NavTransition = { from, to: index, direction }
      transitionRef.current = next
      setTransition(next)
    },
    [commit, indexMap, pushRatio]
  )

  const commitRef = useRef(commit)
  commitRef.current = commit

  /** Back to a consistent resting state when a transition is interrupted. */
  const resetAfterAbort = useCallback(() => {
    transitionRef.current = null
    setTransition(null)
    progress.value = 0
    global.lx.homePagerIdle = true
  }, [progress])
  const resetAfterAbortRef = useRef(resetAfterAbort)
  resetAfterAbortRef.current = resetAfterAbort

  /*
    自愈：让别的组件（歌单标签拖动）能把 pager 从半路状态拉回来。
    卡住时 `transition` 不是 null，页面 role 停在 next-in / next-out，
    PageLayer 的 pointerEvents 就是 'none'——整页点不动，只剩 Main 之外的
    底部播放器还能用。这里把状态、进度、role 一起复位。
  */
  useEffect(
    () =>
      registerHomePagerAbort(() => {
        resetAfterAbortRef.current()
      }),
    []
  )

  /*
    看门狗：正常运行中 transition 只会在动画的几百毫秒里存在。
    它只在「最后手势活动之后又过了很久仍然没结束」时才复位 —— 这样一来
    用户按住慢慢拖（transition 全程不是 null）不会被误杀，只有 release /
    terminate 的回调真的丢了（手势被别的 responder 抢走、动画回调没回来）
    才会兜底复位，避免整页永久失活。
  */
  useEffect(() => {
    if (!transition) return
    const idleLimit = ANIM_DURATION * 3 + 500
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      if (!transitionRef.current) return
      if (Date.now() - lastPagerGestureAtRef.current < idleLimit) {
        timer = setTimeout(tick, 400)
        return
      }
      resetAfterAbortRef.current()
    }
    timer = setTimeout(tick, idleLimit)
    return () => clearTimeout(timer)
  }, [transition])

  /*
    A transition ref left behind after an interrupted animation would reject every later
    swipe, so clear it whenever the state says no transition is running.
  */
  useEffect(() => {
    if (!transition) transitionRef.current = null
  }, [transition])

  const goToRef = useRef(goTo)
  goToRef.current = goTo

  useEffect(() => {
    ;(global as any).__homeNavIntent = (id: NAV_ID_Type) => {
      const index = viewMap[id]
      if (index == null) return false
      if (activeIndexRef.current === index) {
        // Re-tapping the active tab works like a "back to root" affordance:
        // on the settings page, close the open second-level screen first.
        if (
          commonState.navActiveId === 'nav_setting' &&
          (commonState.settingDetailTitle || global.lx.settingDetailActive)
        ) {
          requestSettingDetailBack()
          return true
        }
        notifyHomePageSettle()
        return true
      }
      goToRef.current(index)
      return true
    }
    return () => {
      ;(global as any).__homeNavIntent = null
    }
  }, [viewMap])

  useEffect(() => {
    if (!transition) return
    /*
      A drag owns `progress`: the pan responder writes it on every move. Letting the timer
      animation run as well cancels it on the first move, and the cancelled animation calls
      back with `finished === false`, which aborts the transition - so a swipe could never
      settle on the next page.
    */
    if (transition.dragging) return
    /*
      Dereference the refs before building the worklet. A `xRef.current` expression inside a
      worklet hands the whole ref object to Reanimated, which freezes it into a shareable;
      every later `xRef.current = ...` on the JS side then warns and, worse, silently keeps
      the stale function, so the animation settles on an outdated `commit`.
    */
    const to = transition.to
    const commitFn = commitRef.current
    const abortFn = resetAfterAbortRef.current
    progress.value = 0
    progress.value = withTiming(1, { duration: ANIM_DURATION, easing: ANIM_EASING }, (finished) => {
      if (finished) {
        runOnJS(commitFn)(to)
        return
      }
      runOnJS(abortFn)()
    })
    return () => {
      cancelAnimation(progress)
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transition, progress])

  useEffect(() => {
    if (transition) return
    cancelAnimation(progress)
    progress.value = 0
  }, [transition, progress])

  /*
    A settings sub-page no longer blocks the horizontal swipe: the pager can be
    dragged away from it like from any other page. The open detail stays mounted
    on the settings page (peek-and-return keeps the user's place); closing it
    stays available via system back, the header back button or re-tapping the
    settings tab.
  */
  const swipeEnabled =
    !!homePageScroll && !isFullscreenDetail && commonState.navActiveId !== 'nav_play_history'
  const swipeEnabledRef = useRef(swipeEnabled)
  swipeEnabledRef.current = swipeEnabled

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => {
          if (!swipeEnabledRef.current) return false
          // Search overlay is on top: never let the pager steal its touches.
          if (searchOpenRef.current) return false
          if (transitionRef.current) return false
          /*
            歌单标签正在拖动时绝不能接管横向手势：一旦接下来，页面被推到
            半路而 release 落到标签那边，transition 就永远停在 dragging，
            整页 pointerEvents 变成 none。软锁带过期时间，不会长期挡住翻页。
          */
          if (isHomePagerSwipeLocked()) return false

          if (Math.abs(g.dx) < 8) return false
          if (Math.abs(g.dx) <= Math.abs(g.dy) * 1.2) return false
          const from = activeIndexRef.current
          const direction: 1 | -1 = g.dx < 0 ? 1 : -1
          const to = from + direction
          if (to < 0 || to >= indexMap.length) return false
          lastPagerGestureAtRef.current = Date.now()
          const next: NavTransition = { from, to, direction, dragging: true }
          transitionRef.current = next
          dragProgressRef.current = 0
          progress.value = 0
          pushRatio.value = 1
          Keyboard.dismiss()
          global.lx.homePagerIdle = false
          setTransition(next)
          return true
        },
        onPanResponderMove: (_e, g) => {
          const current = transitionRef.current
          if (!current) return
          lastPagerGestureAtRef.current = Date.now()
          const width = Math.max(1, screenWidthRef.current)
          const p = Math.min(1, Math.max(0, Math.abs(g.dx) / width))
          dragProgressRef.current = p
          progress.value = p
        },
        onPanResponderRelease: (_e, g) => {
          const current = transitionRef.current
          if (!current) return
          lastPagerGestureAtRef.current = Date.now()
          const p = dragProgressRef.current
          const abortFn = resetAfterAbortRef.current
          const shouldComplete = p > SETTLE_THRESHOLD || Math.abs(g.vx) > 0.35
          progress.value = withTiming(
            shouldComplete ? 1 : 0,
            {
              duration: shouldComplete ? ANIM_DURATION * (1 - p) : ANIM_DURATION * p,
              easing: ANIM_EASING,
            },
            (finished) => {
              if (shouldComplete && finished) {
                runOnJS(commit)(current.to)
                return
              }
              runOnJS(abortFn)()
            }
          )
        },
        onPanResponderTerminate: () => {
          const current = transitionRef.current
          if (!current) return
          lastPagerGestureAtRef.current = Date.now()
          const abortFn = resetAfterAbortRef.current
          progress.value = withTiming(0, { duration: ANIM_DURATION, easing: ANIM_EASING }, () => {
            runOnJS(abortFn)()
          })
        },
      }),
    [indexMap.length, progress, pushRatio, commit]
  )

  useEffect(() => {
    const handleNavIdUpdate = (id: CommonState['navActiveId']) => {
      const index = viewMap[id]
      if (index == null) return
      if (activeIndexRef.current !== index) goTo(index)
    }
    global.state_event.on('navActiveIdUpdated', handleNavIdUpdate)
    return () => {
      global.state_event.off('navActiveIdUpdated', handleNavIdUpdate)
    }
  }, [viewMap, goTo])

  useEffect(() => {
    let index = viewMap[commonState.navActiveId]
    if (index == null && visibleNavs.length > 0) {
      index = 0
      if (visibleNavs[0]) setNavActiveId(visibleNavs[0].id)
    }
    if (index == null) return
    if (activeIndexRef.current !== index) goTo(index)
  }, [viewMap, visibleNavs, goTo])

  useEffect(() => {
    const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
      if (!keys.includes('common.navStatus')) return
      const isActiveVisible = isMenuVisible(commonState.navActiveId, navStatus)
      if (!isActiveVisible && visibleNavs.length > 0) setNavActiveId(visibleNavs[0].id)
    }
    global.state_event.on('configUpdated', handleConfigUpdated)
    return () => {
      global.state_event.off('configUpdated', handleConfigUpdated)
    }
  }, [navStatus, visibleNavs])

  const pageComponents = useMemo(() => {
    const map: Partial<Record<NAV_ID_Type, ReactNode>> = {
      nav_top: splitLeaderboard ? <LeaderboardPage fixedTab="boards" /> : <LeaderboardPage />,
      nav_plaza_songlist: <LeaderboardPage fixedTab="playlists" />,
      nav_love: (
        <HomePage
          onOpenSearch={() => setSearchOpen(true)}
          onOpenArtist={(artist) => {
            const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
            if (!componentId) return
            navigations.pushArtistDetailScreen(componentId, {
              id: artist.id,
              mid: artist.mid,
              name: artist.name,
              picUrl: artist.cover,
              source: artist.source,
            })
          }}
          onOpenAlbum={(album) => {
            const componentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
            if (!componentId) return
            navigations.pushAlbumDetailScreen(componentId, {
              id: album.id,
              name: album.name,
              author: album.artist,
              source: album.source,
            })
          }}
          onOpenMv={(mv) => {
            void openMv(
              {
                platform: mv.source === 'tx' ? 'tx' : mv.source === 'kg' ? 'kg' : 'wy',
                id: String(mv.id),
                songName: mv.name,
                singerName: mv.artist,
              },
              { title: mv.name, artist: mv.artist }
            )
          }}
        />
      ),
      nav_my_playlist: <OnlinePlaylist />,
      nav_onedrive: <OnlineDrive />,
      nav_local_music: <LocalMusicPage />,
      // Tools and settings are now real pager pages so the bottom-bar tabs and
      // horizontal swipes share one gesture system and can reach each other.
      nav_tools: <ToolsHome />,
      nav_setting: <Setting />,
    }
    return map
  }, [splitLeaderboard])

  return (
    <View
      style={[styles.container, { backgroundColor: theme['c-page-base'] }]}
      {...panResponder.panHandlers}
    >
      {visibleNavs.map((nav, index) => {
        const isWarm =
          nav.id === activeNavId ||
          nav.id === transitionFromId ||
          nav.id === transitionToId ||
          warmNavIds.includes(nav.id)
        if (!isWarm) return null
        const forward = transition?.direction !== -1
        const role: PageRole = transition
          ? index === transition.from
            ? forward
              ? 'next-out'
              : 'prev-out'
            : index === transition.to
              ? forward
                ? 'next-in'
                : 'prev-in'
              : 'hidden'
          : index === activeIndex
            ? 'active'
            : 'hidden'
        return (
          <PageLayer
            key={nav.id}
            navId={nav.id}
            role={role}
            offset={pageOffset}
            pushRatio={pushRatio}
            progress={progress}
            content={pageComponents[nav.id] ?? null}
          />
        )
      })}
      {searchOpen ? (
        <View style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>
          <SlideInFromRight
            onClosed={() => {
              searchCloseRef.current = null
              setSearchOpen(false)
            }}
          >
            {(close) => {
              searchCloseRef.current = close
              return (
                // The search overlay sits above the pager, outside any PageLayer,
                // so it has to paint the same theme background itself: an opaque
                // c-page-base here flattened the bg image and veil into one colour.
                <PageContent>
                  <SearchPage onBack={close} />
                </PageContent>
              )
            }}
          </SlideInFromRight>
        </View>
      ) : null}
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },

  pageLayer: {
    position: 'absolute' as const,
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  pageBody: {
    flex: 1,
  },
})

export default Main
