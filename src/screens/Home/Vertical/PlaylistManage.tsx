import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { useI18n } from '@/lang'
import { useSurface, useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { useSettingValue } from '@/store/setting/hook'
import { getListMusics } from '@/core/list'
import listState from '@/store/list/state'
import { LIST_IDS } from '@/config/constant'
import { getUserListOrigin, type MyListCategory } from '@/screens/Home/Views/Mylist/listCategory'
import MyListTools, { type MyListToolsType } from '@/screens/Home/Views/Mylist/MyList'
import Menu, { type Menus, type MenuType, type Position } from '@/components/common/Menu'
import { createStyle, toast } from '@/utils/tools'
import Input from '@/components/common/Input'
import wyApi from '@/utils/musicSdk/wy/user'
import txUserApi from '@/utils/musicSdk/tx/user'
import {
  subscribePlaylist as kgCreatePlaylist,
  unsubscribePlaylist as kgDeletePlaylist,
  getUserPlaylists as kgGetUserPlaylists,
} from '@/utils/musicSdk/kg/utils/api'
import {
  addWySubscribedPlaylist,
  setTxSubscribedPlaylists,
  setKgSubscribedPlaylists,
} from '@/store/user/action'
import settingState from '@/store/setting/state'
import { scaleSizeH } from '@/utils/pixelRatio'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import {
  MY_PAGE_SOURCES,
  type MyPageSource,
  type OnlinePlaylistInfo,
  type PlatformUserData,
} from './platformUserData'
import {
  useWySubscribedAlbums,
  useTxSubscribedAlbums,
  useWyFollowedArtists,
} from '@/store/user/hook'
import { useSubscribedAlbumRows, SubscribedAlbumRow } from '@/screens/Home/Views/SubscribedAlbums'
import {
  useTxSubscribedAlbumRows,
  TxSubscribedAlbumRow,
} from '@/screens/Home/Views/TxSubscribedAlbums'
import { useFollowedArtistRows, FollowedArtistRow } from '@/screens/Home/Views/FollowedArtists'
import {
  applyStoredOrder,
  getStoredSelectedTab,
  moveItem,
  orderKey,
  saveOrder,
  saveSelectedTab,
  saveTabOrder,
} from './mineOrder'
import {
  lockHomePagerSwipe,
  notifyHomePagerAbort,
  unlockHomePagerSwipe,
} from './homePageTransition'

export type ListRow = {
  id: string
  name: string
  covers: string[]
  cover: string
  total: number
  origin: MyListCategory
  listInfo: LX.List.MyListInfo | null
  userIndex: number
  onlineInfo: OnlinePlaylistInfo | null
}

export type ManageTab = MyListCategory | 'albums' | 'artists'

const ROW_CARD_HEIGHT = scaleSizeH(90) - 8
export const ROW_STEP = ROW_CARD_HEIGHT + 8
const LONG_PRESS_MS = 350
const DRAG_CANCEL_THRESHOLD = 6

const infoCache = new Map<string, { covers: string[]; total: number }>()

const isSameInfo = (
  a: { covers: string[]; total: number },
  b: { covers: string[]; total: number }
) =>
  a.total === b.total &&
  a.covers.length === b.covers.length &&
  a.covers.every((url, index) => url === b.covers[index])

const PlaylistRowMoreBtn = memo(
  ({
    item,
    onShowMenu,
  }: {
    item: ListRow
    onShowMenu: (item: ListRow, position: Position) => void
  }) => {
    const theme = useTheme()
    const btnRef = useRef<TouchableOpacity>(null)

    const handleShow = () => {
      const node = btnRef.current as any
      if (!node) {
        if (__DEV__) console.log('[UI][playlist_row_more] no_node, ignored')
        return
      }
      let called = false
      const apply = (x: number, y: number, w: number, h: number) => {
        if (called) return
        called = true
        if (__DEV__) {
          console.log(
            `[UI][playlist_row_more] position x=${x} y=${y} w=${w} h=${h} item=${item.id}`
          )
        }
        onShowMenu(item, {
          x: Math.ceil(x),
          y: Math.ceil(y),
          w: Math.ceil(w),
          h: Math.ceil(h),
        })
      }

      if (typeof node.measureInWindow === 'function') {
        node.measureInWindow(apply)
      }
      if (typeof node.measure === 'function') {
        node.measure((_fx: number, _fy: number, w: number, h: number, px: number, py: number) =>
          apply(px, py, w, h)
        )
      }
      setTimeout(() => {
        if (called) return
        if (__DEV__)
          console.log('[UI][playlist_row_more] measure_no_callback, use fallback position')
        const { width, height } = Dimensions.get('window')
        apply(width - 80, height * 0.5, 24, 24)
      }, 60)
    }

    return (
      <TouchableOpacity
        ref={btnRef}
        style={styles.playlistMenuBtn}
        activeOpacity={0.72}
        onPress={handleShow}
      >
        <Icon name="dots-vertical" size={12} color={theme['c-font-label']} />
      </TouchableOpacity>
    )
  }
)

interface PlaylistManageArgs {
  source: MyPageSource
  platformData: PlatformUserData
  onOpenPlaylist: (listId: string) => void
  onOpenOnlinePlaylist: (info: OnlinePlaylistInfo) => void
}

export const usePlaylistManage = ({
  source,
  platformData,
  onOpenPlaylist,
  onOpenOnlinePlaylist,
}: PlaylistManageArgs) => {
  const [tab, setTabState] = useState<ManageTab>(() => {
    const saved = getStoredSelectedTab(source)
    return (saved as ManageTab | null) ?? 'created'
  })
  const allList = useMyList()
  const [infoMap, setInfoMap] = useState<Map<string, { covers: string[]; total: number }>>(
    () => new Map(infoCache)
  )
  const toolsRef = useRef<MyListToolsType>(null)
  const platformTitle = MY_PAGE_SOURCES.find((item) => item.id === source)?.title ?? ''

  const wyAlbums = useWySubscribedAlbums()
  const txAlbums = useTxSubscribedAlbums()
  const wyArtists = useWyFollowedArtists()

  const storedTabOrder = useSettingValue('my_page.tabOrder')
  const storedPlaylistOrder = useSettingValue('my_page.playlistOrder')

  const defaultTabs = useMemo<ManageTab[]>(() => {
    if (source === 'wy') return ['created', 'collected', 'albums', 'artists']
    if (source === 'tx') return ['created', 'collected', 'albums']
    return ['created', 'collected']
  }, [source])

  // 顶部 Tab 也允许用户拖动排序，存的是 tab key 数组
  const tabs = useMemo<ManageTab[]>(() => {
    const saved = storedTabOrder?.[source]
    if (!Array.isArray(saved) || saved.length === 0) return defaultTabs
    return applyStoredOrder(defaultTabs, saved, (key) => key)
  }, [defaultTabs, source, storedTabOrder])

  // tabs 顺序变化（或平台切换）后，把当前 tab 校正到有效值
  useEffect(() => {
    setTabState((prev) => (tabs.includes(prev) ? prev : tabs[0] ?? 'created'))
  }, [tabs])

  // 选中项持久化：酷狗这类账号的自建歌单常为空，用户一直待在收藏歌单，
  // 以前每次重进都复位到「自建歌单」，得手动再点一次。
  const setTab = useCallback(
    (next: ManageTab) => {
      setTabState(next)
      saveSelectedTab(source, next)
    },
    [source]
  )

  // 校正过（比如上次存的 tab 在新版本里不存在了）也顺手写一次，保持一致
  useEffect(() => {
    saveSelectedTab(source, tab)
  }, [source, tab])

  const userLists = useMemo(
    () => allList.filter((list) => list.id !== LIST_IDS.DEFAULT && list.id !== LIST_IDS.LOVE),
    [allList]
  )
  const listsByOrigin = useMemo(() => {
    const result: Record<MyListCategory, typeof userLists> = { created: [], collected: [] }
    for (const list of userLists) result[getUserListOrigin(list)].push(list)
    return result
  }, [userLists])

  const refreshInfo = useCallback(async () => {
    if (source !== 'local') return
    const entries = await Promise.all(
      userLists.map(async (list) => {
        try {
          const musics = await getListMusics(list.id)
          const firstPic = musics[0]?.meta?.picUrl
          const covers =
            typeof firstPic === 'string' && firstPic.length > 0 ? [firstPic] : ([] as string[])
          return [list.id, { covers, total: musics.length }] as const
        } catch {
          return [list.id, { covers: [] as string[], total: 0 }] as const
        }
      })
    )
    const next = new Map(entries)
    let same = infoCache.size === next.size
    if (same) {
      for (const [id, info] of next) {
        const old = infoCache.get(id)
        if (!old || !isSameInfo(old, info)) {
          same = false
          break
        }
      }
    }
    if (same) return
    infoCache.clear()
    for (const [id, info] of next) infoCache.set(id, info)
    setInfoMap(next)
  }, [userLists, source])

  useEffect(() => {
    void refreshInfo()
  }, [refreshInfo])

  useEffect(() => {
    const refresh = () => void refreshInfo()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => {
      global.app_event.off('myListMusicUpdate', refresh)
    }
  }, [refreshInfo])

  const rows = useMemo<ListRow[]>(() => {
    if (tab === 'albums' || tab === 'artists') return []
    const build = (list: any[], origin: MyListCategory): ListRow[] =>
      list.map((p) => ({
        id: p.id,
        name: p.name,
        covers: [],
        cover: p.cover,
        total: p.songCount,
        origin,
        listInfo: null,
        userIndex: -1,
        onlineInfo: p.info,
      }))
    if (source !== 'local') {
      const list = tab === 'created' ? platformData.created : platformData.collected
      const built = build(list, tab)
      return applyStoredOrder(built, storedPlaylistOrder?.[orderKey(source, tab)] ?? [], (r) => r.id)
    }
    const localRows = listsByOrigin[tab].map((list) => ({
      id: list.id,
      name: list.name,
      origin: getUserListOrigin(list),
      covers: infoMap.get(list.id)?.covers ?? [],
      cover: '',
      total: infoMap.get(list.id)?.total ?? 0,
      listInfo: list,
      userIndex: userLists.findIndex((l) => l.id === list.id),
      onlineInfo: null,
    }))
    return applyStoredOrder(
      localRows,
      storedPlaylistOrder?.[orderKey(source, tab)] ?? [],
      (r) => r.id
    )
  }, [
    source,
    tab,
    platformData,
    listsByOrigin,
    infoMap,
    userLists,
    storedPlaylistOrder,
  ])

  const createdCount =
    source === 'local' ? listsByOrigin.created.length : platformData.created.length
  const collectedCount =
    source === 'local' ? listsByOrigin.collected.length : platformData.collected.length
  const albumsCount = source === 'wy' ? wyAlbums.length : source === 'tx' ? txAlbums.length : 0
  const artistsCount = source === 'wy' ? wyArtists.length : 0

  const tabCount = useCallback(
    (key: ManageTab) =>
      key === 'created'
        ? createdCount
        : key === 'collected'
          ? collectedCount
          : key === 'albums'
            ? albumsCount
            : artistsCount,
    [createdCount, collectedCount, albumsCount, artistsCount]
  )

  const t = useI18n()
  const tabLabel = useCallback(
    (key: ManageTab) =>
      key === 'created'
        ? t('my_page_tab_created')
        : key === 'collected'
          ? t('my_page_tab_collected')
          : key === 'albums'
            ? t('collect_album')
            : t('collect_artist'),
    [t]
  )

  const [onlineMenu, setOnlineMenu] = useState<{ item: ListRow; pos: Position } | null>(null)
  const [nameDialog, setNameDialog] = useState<{
    mode: 'create' | 'rename'
    item?: ListRow
  } | null>(null)
  const [nameText, setNameText] = useState('')

  const getCookie = useCallback(() => {
    if (source === 'wy') return settingState.setting['common.wy_cookie']
    if (source === 'tx') return settingState.setting['common.tx_cookie']
    if (source === 'kg') return settingState.setting['common.kg_cookie']
    return ''
  }, [source])

  const runOnlineAction = useCallback(
    async (action: 'create' | 'rename' | 'delete' | 'unfav', item?: ListRow, rawName?: string) => {
      if (source === 'local') return
      const cookie = getCookie()
      if (!cookie) {
        toast(t('platform_login_first'))
        return
      }
      const name = (rawName ?? '').trim()
      const info = item?.onlineInfo
      try {
        if (action === 'create') {
          if (!name) return
          if (source === 'wy') {
            const created = await wyApi.createPlaylist(name)
            if (created?.id) {
              addWySubscribedPlaylist({
                id: created.id,
                userId: created.userId,
                name: created.name,
                coverImgUrl: created.coverImgUrl,
                trackCount: created.trackCount,
              })
            }
          } else if (source === 'tx') {
            const result = await txUserApi.createPlaylist(name)
            if (result?.success === false) throw new Error(t('create_failed'))
            const playlists = await txUserApi.getUserPlaylists()
            setTxSubscribedPlaylists(
              playlists.map((p: any) => ({
                id: `tx__${p.id}`,
                name: p.name,
                cover: p.cover,
                songCount: p.songCount,
                creator: { nickname: t('tx_music_name') },
                dirid: p.dirid,
                tid: p.tid,
                desc: p.desc,
                isFavorites: p.isFavorites,
                isCollected: p.isCollected,
              }))
            )
          } else {
            const userid = Number(/(?:^|;\s*)(?:userid|KugooID)=([^;]+)/.exec(cookie)?.[1] ?? 0)
            if (!userid) throw new Error(t('kg_cookie_missing_userid'))
            const result = await kgCreatePlaylist(cookie, {
              name,
              list_create_userid: userid,
              list_create_listid: Date.now(),
              type: 0,
            })
            if (!result.success) throw new Error(result.message)
            const kgResult = await kgGetUserPlaylists(cookie)
            if (kgResult.success && kgResult.data) {
              setKgSubscribedPlaylists(
                [...(kgResult.data.createdList ?? []), ...(kgResult.data.collectedList ?? [])].map(
                  (p: any) => ({
                    id: p.id || `kg_${p.listid}`,
                    listid: p.listid,
                    name: p.name,
                    cover: p.cover,
                    songCount: p.songCount,
                    desc: p.desc,
                    isCollected: p.isCollected || false,
                  })
                )
              )
            }
          }
          toast(t('playlist_created'))
          return
        }

        if (!info) return
        const numericId = (value?: string | number) =>
          Number(String(value ?? '').replace(/^[a-z]+__/, ''))
        if (action === 'rename') {
          if (source !== 'wy') {
            toast(t('platform_rename_unsupported'))
            return
          }
          if (!name) return
          await wyApi.updatePlaylist(numericId(info.id), name)
          toast(t('playlist_renamed'))
        } else if (action === 'delete') {
          if (source === 'wy') await wyApi.deletePlaylist(numericId(info.id))
          else if (source === 'tx') {
            const dirid = Number(info.dirid)
            if (!Number.isFinite(dirid) || dirid <= 0) throw new Error(t('missing_dirid'))
            await txUserApi.deletePlaylist(dirid)
          } else await kgDeletePlaylist(cookie, Number(info.listid))
          toast(t('playlist_deleted'))
        } else {
          if (source === 'wy') await wyApi.subPlaylist(numericId(info.id), false)
          else if (source === 'tx') await txUserApi.favPlaylist(numericId(info.id), false)
          else await kgDeletePlaylist(cookie, Number(info.listid))
          toast(t('music_uncollect_success'))
        }
      } catch (err: any) {
        toast(t('op_failed_colon', { message: err?.message ?? err }))
      }
    },
    [source, getCookie]
  )

  const handleCreate = useCallback(() => {
    if (source !== 'local') {
      setNameText('')
      setNameDialog({ mode: 'create' })
      return
    }
    toolsRef.current?.showCreate(listState.userList.length)
  }, [source])

  const handleShowMenu = useCallback((item: ListRow, position: Position) => {
    if (item.listInfo) {
      toolsRef.current?.showMenu({ listInfo: item.listInfo, index: item.userIndex }, position)
      return
    }
    setOnlineMenu({ item, pos: position })
  }, [])

  const closeOnlineMenu = useCallback(() => setOnlineMenu(null), [])
  const closeNameDialog = useCallback(() => setNameDialog(null), [])
  const openRenameDialog = useCallback((item: ListRow) => {
    setNameText(item.name)
    setNameDialog({ mode: 'rename', item })
  }, [])

  const moveTab = useCallback(
    (from: number, to: number) => {
      const next = moveItem(tabs as string[], from, to)
      if (next === tabs) return
      saveTabOrder(source, next)
    },
    [tabs, source]
  )

  return {
    tab,
    setTab,
    tabs,
    moveTab,
    tabCount,
    tabLabel,
    rows,
    handleCreate,
    handleShowMenu,
    toolsRef,
    platformTitle,
    source,
    refresh: refreshInfo,
    onOpenPlaylist,
    onOpenOnlinePlaylist,
    albumView: (source === 'wy' ? 'wy' : source === 'tx' ? 'tx' : null) as 'wy' | 'tx' | null,
    artistView: (source === 'wy' ? 'wy' : null) as 'wy' | null,
    canCreate: tab === 'created',
    onlineMenu,
    closeOnlineMenu,
    nameDialog,
    nameText,
    setNameText,
    closeNameDialog,
    openRenameDialog,
    runOnlineAction,
  }
}

type PlaylistManageState = ReturnType<typeof usePlaylistManage>

const TAB_LONG_PRESS_MS = 300
/** 长按激活前，手指离开这个距离就认为用户想滑动而不是拖 Tab */
const TAB_DRAG_CANCEL_THRESHOLD = 8

/**
 * 顶部 Tab 的可拖动外壳：长按 300ms 后进入拖动状态，左右移动按各 Tab 的实际宽度
 * 计算目标位置，松手时把新的 Tab 顺序写进 my_page.tabOrder。
 */
const DraggableTab = memo(
  ({
    tabKey,
    index,
    width,
    dragging,
    selected,
    onMeasure,
    onBeginDrag,
    onMoveDrag,
    onEndDrag,
    onScrollStart,
    onScrollDrag,
    onTap,
    children,
  }: {
    tabKey: string
    index: number
    width: number
    dragging: boolean
    selected: boolean
    onMeasure: (index: number, width: number) => void
    onBeginDrag: (index: number) => void
    onMoveDrag: (dx: number) => void
    onEndDrag: () => void
    onScrollStart: () => void
    onScrollDrag: (dx: number) => void
    onTap: () => void
    children: ReactNode
  }) => {
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const activatedRef = useRef(false)
    const movedRef = useRef(false)

    const clearTimer = () => {
      if (longPressTimer.current != null) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }
    useEffect(() => clearTimer, [])

    // 所有回调和 index 都存进 ref，PanResponder 只创建一次。
    // onTap 是父组件里的内联箭头函数（() => setTab(key)），每次渲染都是新引用；
    // 如果把它放进 useMemo 依赖，拖动时 dragDx 每帧变化会让 PanResponder 反复重建，
    // 手指刚拖一点手势就被打断，永远换不了位置。
    const cbRef = useRef({ index, onBeginDrag, onMoveDrag, onEndDrag, onScrollStart, onScrollDrag, onTap })
    cbRef.current = { index, onBeginDrag, onMoveDrag, onEndDrag, onScrollStart, onScrollDrag, onTap }

    // 这里必须「按下就接管手势」：顶部是横向 ScrollView，
    // 如果只靠 onMoveShouldSetPanResponder，横向滑动会先被 ScrollView 抢走，
    // 长按 300ms 后根本轮不到拖动 —— 之前 tab 拖不动就是这个原因。
    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onStartShouldSetPanResponderCapture: () => true,
          onMoveShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponderCapture: () => true,
          onPanResponderTerminationRequest: () => !activatedRef.current,
          onPanResponderGrant: () => {
            activatedRef.current = false
            movedRef.current = false
            clearTimer()
            /*
              手指一按下就锁住主页 pager，并顺手清掉可能残留的转场。
              pager 的 responder 挂在 Main 根 View 上，只认「横向 > 8」，
              标签横拖时它会把页面推到半路却又收不到 release，整页
              pointerEvents 变 none——用户看到的就是「只有底部播放器能点」。
            */
            lockHomePagerSwipe()
            notifyHomePagerAbort()
            cbRef.current.onScrollStart()
            longPressTimer.current = setTimeout(() => {
              longPressTimer.current = null
              activatedRef.current = true
              cbRef.current.onBeginDrag(cbRef.current.index)
            }, TAB_LONG_PRESS_MS)
          },
          onPanResponderMove: (_e, gs) => {
            if (!activatedRef.current) {
              if (
                Math.abs(gs.dx) > TAB_DRAG_CANCEL_THRESHOLD ||
                Math.abs(gs.dy) > TAB_DRAG_CANCEL_THRESHOLD
              ) {
                movedRef.current = true
                clearTimer()
              }
              // 长按还没生效，但手指已经横向滑了：当成滚动 Tab 条
              if (movedRef.current) cbRef.current.onScrollDrag(gs.dx)
              return
            }
            movedRef.current = true
            cbRef.current.onMoveDrag(gs.dx)
          },
          onPanResponderRelease: () => {
            clearTimer()
            unlockHomePagerSwipe()
            if (activatedRef.current) {
              activatedRef.current = false
              cbRef.current.onEndDrag()
              return
            }
            // 没进入拖动、也没明显滑动，就当成一次点击
            if (!movedRef.current) cbRef.current.onTap()
          },
          onPanResponderTerminate: () => {
            clearTimer()
            unlockHomePagerSwipe()
            if (!activatedRef.current) return
            activatedRef.current = false
            cbRef.current.onEndDrag()
          },
        }),
      []
    )

    return (
      <View
        onLayout={(e) => onMeasure(index, e.nativeEvent.layout.width)}
        style={dragging ? styles.tabDragging : null}
        accessible
        accessibilityRole="button"
        accessibilityState={{ selected }}
        {...panResponder.panHandlers}
      >
        {children}
      </View>
    )
  }
)

export const PlaylistTabs = memo(
  ({ state, onOpenMylist }: { state: PlaylistManageState; onOpenMylist?: () => void }) => {
    const theme = useTheme()
    const surface = useSurface()
    const t = useI18n()
    const { tabs, tab, setTab, tabCount, tabLabel, canCreate, handleCreate, moveTab, source } = state
    const widthsRef = useRef<number[]>([])
    const scrollRef = useRef<ScrollView>(null)
    const scrollXRef = useRef(0)
    const [dragFrom, setDragFrom] = useState<number | null>(null)
    // 拖动位移直接喂给 Animated.Value，不再走 setState。
    // 以前每帧 setDragDx 会让整条 Tab 列（以及外层列表）每帧重新渲染，
    // 手指快速来回拖几下之后 JS 线程就排满了，看起来就是「拖几次卡死」。
    const dragDxAnim = useRef(new Animated.Value(0)).current

    // Tab 外壳在按下时就接管手势（否则横滑会被外层 ScrollView 抢走，长按永远等不到），
    // 所以「没进入拖动时的横向滑动」要由我们自己滚，才不会丢失滚动能力。
    // gs.dx 是「相对按下点」的累计位移，所以起点要单独记一次。
    const scrollStartRef = useRef(0)
    const handleScrollStart = useCallback(() => {
      scrollStartRef.current = scrollXRef.current
    }, [])
    const handleScrollDrag = useCallback((dx: number) => {
      scrollRef.current?.scrollTo({
        x: Math.max(0, scrollStartRef.current - dx),
        animated: false,
      })
    }, [])

    const handleMeasure = useCallback((index: number, width: number) => {
      widthsRef.current[index] = width
    }, [])

    // 拖动的中间状态放 ref 里：如果 handleMoveDrag / handleEndDrag 依赖 dragDx state，
    // 它们每帧都会换新函数，DraggableTab 里的 useMemo(PanResponder) 会随之重建，
    // 手势会被中途打断（这是 RN 里 PanResponder 的经典坑）。
    const dragFromRef = useRef<number | null>(null)
    const dragDxRef = useRef(0)
    const tabsRef = useRef(tabs)
    tabsRef.current = tabs
    const moveTabRef = useRef(moveTab)
    moveTabRef.current = moveTab

    const handleBeginDrag = useCallback((index: number) => {
      dragFromRef.current = index
      dragDxRef.current = 0
      dragDxAnim.setValue(0)
      setDragFrom(index)
    }, [dragDxAnim])

    const handleMoveDrag = useCallback((dx: number) => {
      dragDxRef.current = dx
      dragDxAnim.setValue(dx)
    }, [dragDxAnim])

    const handleEndDrag = useCallback(() => {
      const from = dragFromRef.current
      const dx = dragDxRef.current
      dragFromRef.current = null
      dragDxRef.current = 0
      dragDxAnim.setValue(0)
      setDragFrom(null)
      if (from == null || Math.abs(dx) < 8) return
      const count = tabsRef.current.length
      let target = from
      let acc = 0
      if (dx > 0) {
        while (target < count - 1) {
          const w = widthsRef.current[target + 1] ?? 80
          if (dx < acc + w / 2) break
          acc += w
          target += 1
        }
      } else {
        while (target > 0) {
          const w = widthsRef.current[target - 1] ?? 80
          if (-dx < acc + w / 2) break
          acc += w
          target -= 1
        }
      }
      if (target !== from) moveTabRef.current(from, target)
    }, [])

    const draggingKey = dragFrom != null ? tabs[dragFrom] : null

    return (
      <View style={styles.playlistTabs}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.playlistTabText}
          contentContainerStyle={styles.playlistTabContent}
          scrollEnabled={false}
          onScroll={(e) => {
            scrollXRef.current = e.nativeEvent.contentOffset.x
          }}
          scrollEventThrottle={16}
        >
          {tabs.map((key, index) => {
            const selected = tab === key
            const draggingThis = draggingKey === key
            return (
              <DraggableTab
                key={key}
                tabKey={key}
                index={index}
                width={widthsRef.current[index] ?? 0}
                dragging={draggingThis}
                selected={selected}
                onMeasure={handleMeasure}
                onBeginDrag={handleBeginDrag}
                onMoveDrag={handleMoveDrag}
                onEndDrag={handleEndDrag}
                onScrollStart={handleScrollStart}
                onScrollDrag={handleScrollDrag}
                onTap={() => setTab(key)}
              >
                <Animated.View
                  style={[
                    styles.playlistTabBtn,
                    index > 0 && styles.tabGap,
                    {
                      backgroundColor: selected
                        ? theme['c-primary-light-700-alpha-600']
                        : surface.elevated,
                    },
                    draggingThis ? { transform: [{ translateX: dragDxAnim }] } : null,
                  ]}
                >
                  <Text
                    size={12}
                    style={selected ? styles.playlistTabLabelSelected : null}
                    color={selected ? theme['c-primary'] : theme['c-font-label']}
                  >
                    {`${tabLabel(key)} ${tabCount(key)}`}
                  </Text>
                </Animated.View>
              </DraggableTab>
            )
          })}
        </ScrollView>
        <View style={styles.playlistActions}>
          {canCreate ? (
            <TouchableOpacity
              style={[
                styles.createChip,
                {
                  backgroundColor: surface.surface,
                  borderColor: surface.border,
                  borderWidth: StyleSheet.hairlineWidth,
                },
              ]}
              activeOpacity={0.7}
              onPress={handleCreate}
              accessibilityRole="button"
            >
              <Icon name="add_folder" size={15} color={theme['c-primary']} />
              <Text size={12} color={theme['c-primary']} style={styles.createChipText}>
                {t('playlist_create_action')}
              </Text>
            </TouchableOpacity>
          ) : null}
          {state.source === 'local' && onOpenMylist ? (
            <TouchableOpacity
              style={[
                styles.openMylistBtn,
                {
                  backgroundColor: surface.surface,
                  borderColor: surface.border,
                  borderWidth: StyleSheet.hairlineWidth,
                },
              ]}
              activeOpacity={0.7}
              onPress={onOpenMylist}
              accessibilityRole="button"
              accessibilityLabel={t('a11y_open_all_playlists')}
            >
              <SvgIcon name="music-list" size={15} color={theme['c-primary']} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    )
  }
)

export const PlaylistRowItem = memo(
  ({
    item,
    onOpenPlaylist,
    onOpenOnlinePlaylist,
    platformTitle,
    onShowMenu,
    rowIndex = -1,
    dragSource = false,
    translateY,
    onDragStart,
    onDragMove,
    onDragEnd,
    onDragCancel,
  }: {
    item: ListRow
    onOpenPlaylist: (listId: string) => void
    onOpenOnlinePlaylist: (info: OnlinePlaylistInfo) => void
    platformTitle: string
    onShowMenu: (item: ListRow, position: Position) => void
    rowIndex?: number
    dragSource?: boolean
    translateY?: Animated.Value
    onDragStart?: (index: number) => void
    onDragMove?: (dy: number) => void
    onDragEnd?: () => void
    onDragCancel?: () => void
  }) => {
    const theme = useTheme()

    const surface = useSurface()
    const t = useI18n()

    const draggable = rowIndex >= 0 && Boolean(onDragStart)
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const activatedRef = useRef(false)
    const clearLongPressTimer = () => {
      if (longPressTimer.current != null) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }
    useEffect(() => clearLongPressTimer, [])
    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => draggable,
          onStartShouldSetPanResponderCapture: () => draggable,
          onPanResponderTerminationRequest: () => !activatedRef.current,
          onPanResponderGrant: () => {
            activatedRef.current = false
            clearLongPressTimer()
            // 行拖是同一条线：按住把手时也锁住 pager，避免左右移动被翻页抢走。
            lockHomePagerSwipe()
            notifyHomePagerAbort()
            longPressTimer.current = setTimeout(() => {
              longPressTimer.current = null
              activatedRef.current = true
              onDragStart?.(rowIndex)
            }, LONG_PRESS_MS)
          },
          onPanResponderMove: (_e, gs) => {
            if (!activatedRef.current) {
              if (
                Math.abs(gs.dy) > DRAG_CANCEL_THRESHOLD ||
                Math.abs(gs.dx) > DRAG_CANCEL_THRESHOLD
              ) {
                clearLongPressTimer()
              }
              return
            }
            onDragMove?.(gs.dy)
          },
          onPanResponderRelease: () => {
            clearLongPressTimer()
            unlockHomePagerSwipe()
            if (!activatedRef.current) return
            activatedRef.current = false
            onDragEnd?.()
          },
          onPanResponderTerminate: () => {
            clearLongPressTimer()
            unlockHomePagerSwipe()
            if (!activatedRef.current) return
            activatedRef.current = false
            onDragCancel?.()
          },
        }),
      [draggable, rowIndex, onDragStart, onDragMove, onDragEnd, onDragCancel]
    )

    const renderCover = (covers: string[]) => {
      if (covers.length > 0) return <Image url={covers[0]} style={styles.playlistCover} />
      return (
        <View
          style={[
            styles.playlistCover,
            { backgroundColor: theme['c-primary-light-700-alpha-500'] },
          ]}
        />
      )
    }

    const isOnline = item.onlineInfo != null
    const isFixedList = item.id === LIST_IDS.DEFAULT || item.id === LIST_IDS.LOVE
    return (
      <Animated.View
        style={[
          styles.playlistCard,
          {
            height: ROW_CARD_HEIGHT,

            backgroundColor: surface.surface,
            borderColor: surface.border,
          },
          translateY ? { transform: [{ translateY }] } : null,
          dragSource
            ? {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowRadius: 4,
                shadowOpacity: 0.25,
                elevation: 8,
              }
            : null,
        ]}
      >
        <TouchableOpacity
          style={styles.playlistMainButton}
          activeOpacity={0.78}
          onPress={() =>
            isOnline
              ? onOpenOnlinePlaylist(item.onlineInfo as OnlinePlaylistInfo)
              : onOpenPlaylist(item.id)
          }
        >
          {isOnline ? (
            item.cover ? (
              <Image url={item.cover} style={styles.playlistCover} />
            ) : (
              <View
                style={[
                  styles.playlistCover,
                  { backgroundColor: theme['c-primary-light-700-alpha-500'] },
                ]}
              />
            )
          ) : (
            renderCover(item.covers)
          )}
          <View style={styles.playlistInfo}>
            <Text size={15} numberOfLines={1} style={styles.playlistTitle} color={theme['c-font']}>
              {item.name}
            </Text>
            <Text size={12} numberOfLines={1} color={theme['c-font-label']}>
              {t('my_page_count_songs', { num: item.total })}
            </Text>
          </View>
        </TouchableOpacity>
        {!isFixedList && draggable ? (
          <View style={styles.playlistDragHandle} {...panResponder.panHandlers}>
            <SvgIcon name="drag-handle" size={21} color={theme['c-font-label']} />
          </View>
        ) : null}
        <PlaylistRowMoreBtn item={item} onShowMenu={onShowMenu} />
      </Animated.View>
    )
  }
)

export const PlaylistTools = memo(
  ({
    toolsRef,
    onJumpToList,
  }: {
    toolsRef: PlaylistManageState['toolsRef']
    onJumpToList?: () => void
  }) => {
    return <MyListTools showList={false} ref={toolsRef} onJumpToList={onJumpToList} />
  }
)

export type MineListRow =
  | { kind: 'playlist'; key: string; row: ListRow }
  | { kind: 'album'; key: string; source: 'wy' | 'tx'; item: unknown }
  | { kind: 'artist'; key: string; artist: unknown }

export const useMineListRows = (
  manage: PlaylistManageState
): { rows: MineListRow[]; refresh: () => void } => {
  const wyAlbums = useSubscribedAlbumRows()
  const txAlbums = useTxSubscribedAlbumRows()
  const wyArtists = useFollowedArtistRows()
  const storedPlaylistOrder = useSettingValue('my_page.playlistOrder')

  const refresh = useCallback(() => {
    if (manage.tab === 'albums') {
      if (manage.source === 'wy') wyAlbums.onRefresh()
      else if (manage.source === 'tx') txAlbums.onRefresh()
      return
    }
    if (manage.tab === 'artists') {
      wyArtists.onRefresh()
      return
    }
    manage.refresh()
  }, [
    manage.tab,
    manage.source,
    manage.refresh,
    wyAlbums.onRefresh,
    txAlbums.onRefresh,
    wyArtists.onRefresh,
  ])

  const rows = useMemo(() => {
    const stored = storedPlaylistOrder?.[orderKey(manage.source, manage.tab)] ?? []
    if (manage.tab === 'created' || manage.tab === 'collected') {
      const mapped = manage.rows.map((row) => ({ kind: 'playlist' as const, key: row.id, row }))
      return applyStoredOrder(mapped, stored, (r) => r.key)
    }
    if (manage.tab === 'albums') {
      let mapped: Array<{ kind: 'album'; key: string; source: 'wy' | 'tx'; item: unknown }> = []
      if (manage.source === 'wy') {
        if (!wyAlbums.enabled) return []
        mapped = wyAlbums.albums.map((item: any) => ({
          kind: 'album' as const,
          key: 'alb_wy_' + String(item.id),
          source: 'wy' as const,
          item,
        }))
      } else if (manage.source === 'tx') {
        if (!txAlbums.enabled) return []
        mapped = txAlbums.albums.map((item: any) => ({
          kind: 'album' as const,
          key: 'alb_tx_' + String(item.id),
          source: 'tx' as const,
          item,
        }))
      }
      return applyStoredOrder(mapped, stored, (r) => r.key)
    }
    if (manage.tab === 'artists') {
      const mapped = wyArtists.artists.map((artist: any) => ({
        kind: 'artist' as const,
        key: 'art_wy_' + String(artist.id),
        artist,
      }))
      return applyStoredOrder(mapped, stored, (r) => r.key)
    }
    return []
  }, [
    manage.tab,
    manage.rows,
    manage.source,
    storedPlaylistOrder,
    wyAlbums.enabled,
    wyAlbums.albums,
    txAlbums.enabled,
    txAlbums.albums,
    wyArtists.artists,
  ])

  return { rows, refresh }
}

/**
 * 给「收藏专辑 / 收藏歌手」这类不是歌单卡片、又没有拖拽能力的行套一层拖动外壳。
 * 手势逻辑与 PlaylistRowItem 保持一致：长按 350ms 激活，位移超过阈值则取消。
 */
const DraggableRowFrame = memo(
  ({
    rowIndex,
    dragSource,
    translateY,
    onDragStart,
    onDragMove,
    onDragEnd,
    onDragCancel,
    children,
  }: {
    rowIndex: number
    dragSource?: boolean
    translateY?: Animated.Value
    onDragStart?: (index: number) => void
    onDragMove?: (dy: number) => void
    onDragEnd?: () => void
    onDragCancel?: () => void
    children: ReactNode
  }) => {
    const theme = useTheme()
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const activatedRef = useRef(false)
    const clearLongPressTimer = () => {
      if (longPressTimer.current != null) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }
    useEffect(() => clearLongPressTimer, [])
    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onStartShouldSetPanResponderCapture: () => true,
          onPanResponderTerminationRequest: () => !activatedRef.current,
          onPanResponderGrant: () => {
            activatedRef.current = false
            clearLongPressTimer()
            // 行拖是同一条线：按住把手时也锁住 pager，避免左右移动被翻页抢走。
            lockHomePagerSwipe()
            notifyHomePagerAbort()
            longPressTimer.current = setTimeout(() => {
              longPressTimer.current = null
              activatedRef.current = true
              onDragStart?.(rowIndex)
            }, LONG_PRESS_MS)
          },
          onPanResponderMove: (_e, gs) => {
            if (!activatedRef.current) {
              if (
                Math.abs(gs.dy) > DRAG_CANCEL_THRESHOLD ||
                Math.abs(gs.dx) > DRAG_CANCEL_THRESHOLD
              ) {
                clearLongPressTimer()
              }
              return
            }
            onDragMove?.(gs.dy)
          },
          onPanResponderRelease: () => {
            clearLongPressTimer()
            unlockHomePagerSwipe()
            if (!activatedRef.current) return
            activatedRef.current = false
            onDragEnd?.()
          },
          onPanResponderTerminate: () => {
            clearLongPressTimer()
            unlockHomePagerSwipe()
            if (!activatedRef.current) return
            activatedRef.current = false
            onDragCancel?.()
          },
        }),
      [rowIndex, onDragStart, onDragMove, onDragEnd, onDragCancel]
    )

    return (
      <Animated.View
        style={[
          {
            zIndex: dragSource ? 99 : undefined,
            backgroundColor: dragSource ? theme['c-popup-background'] : undefined,
          },
          translateY ? { transform: [{ translateY }] } : null,
          dragSource
            ? {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowRadius: 4,
                shadowOpacity: 0.25,
                elevation: 8,
              }
            : null,
        ]}
      >
        <View style={styles.albumDragWrap}>
          <View style={styles.albumDragContent}>{children}</View>
          <View style={styles.playlistDragHandle} {...panResponder.panHandlers}>
            <SvgIcon name="drag-handle" size={21} color={theme['c-font-label']} />
          </View>
        </View>
      </Animated.View>
    )
  }
)

export const MineListRowItem = memo(
  ({
    row,
    onOpenPlaylist,
    onOpenOnlinePlaylist,
    platformTitle,
    onShowMenu,
    rowIndex,
    dragSource,
    translateY,
    onDragStart,
    onDragMove,
    onDragEnd,
    onDragCancel,
  }: {
    row: MineListRow
    onOpenPlaylist: (listId: string) => void
    onOpenOnlinePlaylist: (info: OnlinePlaylistInfo) => void
    platformTitle: string
    onShowMenu: (item: ListRow, position: Position) => void
    rowIndex?: number
    dragSource?: boolean
    translateY?: Animated.Value
    onDragStart?: (index: number) => void
    onDragMove?: (dy: number) => void
    onDragEnd?: () => void
    onDragCancel?: () => void
  }) => {
    if (row.kind === 'album') {
      const content =
        row.source === 'wy' ? (
          <SubscribedAlbumRow item={row.item} />
        ) : (
          <TxSubscribedAlbumRow item={row.item} />
        )
      return rowIndex != null && rowIndex >= 0 && onDragStart ? (
        <DraggableRowFrame
          rowIndex={rowIndex}
          dragSource={dragSource}
          translateY={translateY}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onDragCancel={onDragCancel}
        >
          {content}
        </DraggableRowFrame>
      ) : (
        content
      )
    }
    if (row.kind === 'artist') {
      const content = <FollowedArtistRow artist={row.artist} />
      return rowIndex != null && rowIndex >= 0 && onDragStart ? (
        <DraggableRowFrame
          rowIndex={rowIndex}
          dragSource={dragSource}
          translateY={translateY}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onDragCancel={onDragCancel}
        >
          {content}
        </DraggableRowFrame>
      ) : (
        content
      )
    }
    return (
      <PlaylistRowItem
        item={row.row}
        onOpenPlaylist={onOpenPlaylist}
        onOpenOnlinePlaylist={onOpenOnlinePlaylist}
        platformTitle={platformTitle}
        onShowMenu={onShowMenu}
        rowIndex={rowIndex}
        dragSource={dragSource}
        translateY={translateY}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      />
    )
  }
)

const styles = createStyle({
  playlistTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 14,
  },
  playlistTabText: {
    flex: 1,
  },
  playlistTabContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playlistTabBtn: {
    minHeight: 27,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginLeft: 8,
  },
  createChipText: {
    marginLeft: 4,
  },
  openMylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginLeft: 8,
  },
  playlistTabLabelSelected: {
    fontWeight: '600',
  },
  tabGap: {
    marginLeft: 8,
  },
  tabDragging: {
    opacity: 0.72,
    transform: [{ scale: 1.05 }],
  },
  playlistActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  playlistMainButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  playlistMenuBtn: {
    alignSelf: 'stretch',
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistDragHandle: {
    paddingHorizontal: 6,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumDragWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  albumDragContent: {
    flex: 1,
  },
  playlistCover: {
    width: 70,
    height: 70,
    borderRadius: 8,
  },
  playlistInfo: {
    flex: 1,
    minWidth: 0,
    marginLeft: 15,
  },
  playlistTitle: {
    fontWeight: '500',
    marginBottom: 5,
  },
  dialogBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: 'transparent',
  },
  dialogPanel: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  dialogTitle: {
    marginBottom: 12,
  },
  dialogInput: {
    borderRadius: 8,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
  },
  dialogBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

export const PlatformPlaylistDialogs = memo(({ state }: { state: PlaylistManageState }) => {
  const theme = useTheme()
  const t = useI18n()
  const { onlineMenu, closeOnlineMenu, nameDialog, nameText, setNameText, closeNameDialog } = state
  const { openRenameDialog, runOnlineAction, source, platformTitle } = state
  const menuRef = useRef<MenuType>(null)

  const items: Menus =
    onlineMenu == null
      ? []
      : onlineMenu.item.origin === 'created'
        ? [
            ...(source === 'wy' ? [{ action: 'rename', label: t('playlist_rename_action') }] : []),
            { action: 'delete', label: t('playlist_delete_action') },
          ]
        : [{ action: 'unfav', label: t('uncollect') }]

  useEffect(() => {
    if (!onlineMenu) return
    const raf = requestAnimationFrame(() => menuRef.current?.show(onlineMenu.pos))
    return () => cancelAnimationFrame(raf)
  }, [onlineMenu])

  return (
    <>
      {onlineMenu ? (
        <Menu
          ref={menuRef}
          menus={items}
          presentation="sheet"
          actionSheetInfo={{
            title: onlineMenu.item.name,
            subtitle: platformTitle,
            image: onlineMenu.item.cover,
          }}
          onPress={(menu) => {
            const row = onlineMenu.item
            closeOnlineMenu()
            if (menu.action === 'rename') openRenameDialog(row)
            else void runOnlineAction(menu.action as 'delete' | 'unfav', row)
          }}
        />
      ) : null}

      {nameDialog ? (
        <Modal transparent visible animationType="fade" onRequestClose={closeNameDialog}>
          <TouchableOpacity
            style={styles.dialogBackdrop}
            activeOpacity={1}
            onPress={closeNameDialog}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={() => {}}
              style={[
                styles.dialogPanel,
                {
                  backgroundColor: theme['c-music-bar'] || theme['c-page-base'],
                  borderColor: theme['c-surface-border'],
                },
              ]}
            >
              <Text size={16} color={theme['c-font']} style={styles.dialogTitle}>
                {nameDialog.mode === 'create'
                  ? t('playlist_create_action')
                  : t('playlist_rename_action')}
              </Text>
              <Input
                value={nameText}
                onChangeText={setNameText}
                placeholder={t('playlist_name_label')}
                autoFocus
                style={[
                  styles.dialogInput,
                  { backgroundColor: theme['c-primary-input-background'] },
                ]}
              />
              <View style={styles.dialogActions}>
                <TouchableOpacity
                  style={[styles.dialogBtn, { backgroundColor: theme['c-button-background'] }]}
                  activeOpacity={0.8}
                  onPress={closeNameDialog}
                >
                  <Text color={theme['c-button-font']}>{t('cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.dialogBtn,
                    {
                      marginLeft: 10,
                      backgroundColor: theme['c-primary-light-700-alpha-500'],
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => {
                    const text = nameText.trim()
                    if (!text) return
                    const dialog = nameDialog
                    closeNameDialog()
                    void runOnlineAction(
                      dialog.mode === 'create' ? 'create' : 'rename',
                      dialog.item,
                      text
                    )
                  }}
                >
                  <Text color={theme['c-primary']}>{t('confirm')}</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      ) : null}
    </>
  )
})
