import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react'
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
  type ListRenderItem,
} from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import AppLogo from '@/components/common/AppLogo'
import { Icon } from '@/components/common/Icon'
import { useSettingValue } from '@/store/setting/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import { startWyHeartbeat } from '@/screens/Home/Views/MyPlaylist/heartbeat'
import StatusBar from '@/components/common/StatusBar'
import HorizontalRow, { type HorizontalRowType } from '@/components/section/HorizontalRow'
import SectionHeader from '@/components/section/SectionHeader'
import { renderProbe } from '@/utils/drawerPerfProbe'

import GridCard from './PlaylistGridCard'
import { CARD, FONT, PAGE, RADIUS } from '@/theme/sectionMetrics'
import { scaleSizeH, scaleSizeW } from '@/utils/pixelRatio'
import { useSurface, useTheme } from '@/store/theme/hook'
import { setTempList, setActiveList } from '@/core/list'
import { updateSetting } from '@/core/common'
import { recommendStreamListId, startRecommendStream } from '@/core/recommendStream'
import { getActiveNavId, registerListLocator } from '@/core/listLocator'
import { clearPlayedList } from '@/core/player/playedList'
import { playList } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'

import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import songlistState, { type ListInfoItem } from '@/store/songlist/state'
import SonglistDetail from '@/screens/SonglistDetail'
import BoardDetail from '@/screens/Home/Views/Leaderboard/BoardDetail'
import SlideInFromRight from '@/components/common/SlideInFromRight'
import { useBottomPlayerSafePadding } from '@/hooks/useBottomPlayerSafePadding'
import StylizedRecModal from './StylizedRecModal'
import RoamModal from './RoamModal'
import { loadStylizedSelection, stylizedLabelOf, type StylizedSelection } from './stylizedRec'
import { roamLabelOf, type RoamSelection } from './roamRec'
import {
  BOARD_ROW_LIMIT,
  FEATURE_CARD_BG,
  RICH_SOURCES,
  applyFeedUpdate,
  cachedFeed,
  currentLoginMark,
  emptyFeed,
  fetchFeed,
  fetchWyDailySongs,
  fetchWyRoamSongs,
  fetchWyStylizedSongs,
  hasContent,
  invalidate,
  isLoaded,
  loadForFirstFrame,
  loadedMarkOf,
  saveFeed,
  visibleFeedSources,
  type AlbumCard,
  type ArtistCard,
  type BoardCard,
  type FeatureCard,
  type FeedBlock,
  type FeedSource,
  type HomeFeedSnapshot,
  type MvCard,
  type OnlineSong,
} from './homeFeed'

/*
  Every block on this page that can start playback owns a stable list key, and
  registers a locator under the same key, so long-press locating can come back
  here instead of guessing from the raw list id.
*/
const homeSectionListId = (source: string, section: string) => `home__${source}__${section}`
const homeCardListId = (source: string, id: string) => `home_card__${source}__${id}`

const DAILY_CARD_ID = 'wy:每日推荐'
const DAILY_CARD_LABEL = '每日推荐'

const SONG_SECTIONS = ['newSongs', 'homeRecommend', 'kugouRecommend'] as const
type SongSectionKey = (typeof SONG_SECTIONS)[number]

const PX = {
  square: scaleSizeW(CARD.square),
  songSmall: scaleSizeW(CARD.songSmall),
  songFeature: scaleSizeW(CARD.songFeature),
  rowTallW: scaleSizeW(CARD.rowTall.width),
  rowTallH: scaleSizeH(CARD.rowTall.height),
  rowWideW: scaleSizeW(CARD.rowWide.width),
  rowWideH: scaleSizeH(CARD.rowWide.height),
  mvW: scaleSizeW(CARD.mv),
  mvH: scaleSizeH((CARD.mv * 9) / 16),
  artistUnit: scaleSizeW(CARD.artistUnit),
  artistAvatar: scaleSizeW(CARD.artistAvatar),
}

const S = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: scaleSizeW(5),
    paddingRight: scaleSizeW(PAGE.paddingH),
  },
  topBarTitle: { flex: 1, marginLeft: scaleSizeW(14), fontWeight: '500' },
  listContent: { paddingTop: scaleSizeH(PAGE.scrollPaddingTop) },
  sectionHeader: {
    paddingHorizontal: scaleSizeW(PAGE.paddingH),
  },
  errorRow: { paddingVertical: scaleSizeH(16), alignItems: 'center' },
  searchEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: scaleSizeW(PAGE.paddingH),
    marginTop: 6,
    paddingHorizontal: scaleSizeW(12),
    height: 38,
    borderRadius: 10,
  },
  searchEntryText: { flex: 1, marginLeft: 8 },
  chipsWrap: {
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: scaleSizeW(PAGE.paddingH),
  },
  chipsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 3,
    overflow: 'hidden',
  },
  chip: {
    flex: 1,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipTextActive: {
    fontWeight: '600',
  },
  heroCard: {
    marginHorizontal: scaleSizeW(PAGE.paddingH),
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroMeta: {
    flex: 1,
    minWidth: 0,
    marginLeft: 13,
    justifyContent: 'space-between',
    minHeight: 92,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroEyebrow: {
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  heroTitle: {
    fontWeight: '600',
    lineHeight: 20,
    marginTop: 4,
  },
  heroActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  heroPlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroPlayLabel: {
    marginLeft: 5,
    fontWeight: '600',
  },
  heroSourceTag: {
    marginLeft: 10,
  },
  boardCard: {
    width: 158,
    height: 68,
    borderRadius: RADIUS.boardCard,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  boardIndex: {
    fontWeight: '600',
    width: 28,
    letterSpacing: -0.3,
  },
  boardMeta: {
    flex: 1,
    minWidth: 0,
    marginRight: 6,
  },
  boardTitle: {
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  boardSub: {
    marginTop: 2,
  },
  itemColumn: { justifyContent: 'flex-start' },
  skeletonRow: { flexDirection: 'row', paddingHorizontal: scaleSizeW(PAGE.paddingH) },
  nameText: {
    marginTop: 7,
    lineHeight: 17,
    fontWeight: '500',
  },
  nameTextSub: {
    marginTop: 2,
  },
  featureCard: { overflow: 'hidden', justifyContent: 'space-between' },
  featureCover: { ...StyleSheet.absoluteFillObject },
  actionHeart: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: scaleSizeH(44),
  },
  featureLabelBg: {
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: scaleSizeW(9),
    paddingVertical: 3,
    margin: scaleSizeW(10),
    alignSelf: 'flex-start',
  },
  featureBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.32)',
    paddingHorizontal: scaleSizeW(10),
    paddingVertical: 8,
  },
  cardPill: {
    position: 'absolute',
    top: scaleSizeW(10),
    right: scaleSizeW(10),
    maxWidth: '52%',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: scaleSizeW(8),
    paddingVertical: 3,
  },
  featureBottomText: { flex: 1 },
  featurePlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  wideCover: {
    position: 'absolute',
    top: scaleSizeH(12),
    right: scaleSizeW(14),
    width: scaleSizeW(88),
    height: scaleSizeW(88),
  },
  wideLabel: {
    position: 'absolute',
    top: scaleSizeH(12),
    left: scaleSizeW(16),
    width: scaleSizeW(112),
  },
  wideBottom: {
    position: 'absolute',
    left: scaleSizeW(16),
    right: scaleSizeW(70),
    bottom: scaleSizeH(12),
  },
  widePlayBtn: {
    position: 'absolute',
    right: scaleSizeW(14),
    bottom: scaleSizeH(12),
    width: scaleSizeW(44),
    height: scaleSizeW(44),
    borderRadius: scaleSizeW(22),
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.42)',
    paddingHorizontal: scaleSizeW(7),
    paddingVertical: 2,
  },
  skeletonBar: { height: 10, borderRadius: 5, marginTop: 6 },
  artistAvatar: { borderRadius: PX.artistAvatar / 2 },
  artistName: { marginTop: 5 },
  recBar: { flexDirection: 'row', alignItems: 'center' },
  recPill: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: scaleSizeW(10),
    paddingVertical: 5,
    marginLeft: 8,
  },
})

const chunk2 = <T,>(arr: T[]): T[][] => {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += 2) out.push(arr.slice(i, i + 2))
  return out
}

type Props = {
  onOpenBoards?: (tab: 'boards' | 'playlists') => void
  onOpenAlbum?: (album: AlbumCard) => void
  onOpenArtist?: (artist: ArtistCard) => void
  onOpenMv?: (mv: MvCard) => void
  onOpenSearch?: () => void
}

type Section =
  | { key: 'recBar' }
  | { key: 'heroPlaylist'; item: ListInfoItem }
  | { key: 'feature'; cards: FeatureCard[] }
  | { key: 'playlists'; items: ListInfoItem[] }
  | { key: 'boards'; items: BoardCard[] }
  | { key: 'newSongs'; songs: OnlineSong[]; skeleton: boolean }
  | { key: 'homeRecommend'; songs: OnlineSong[]; skeleton: boolean }
  | { key: 'newAlbums'; items: AlbumCard[]; skeleton: boolean }
  | { key: 'kugouRecommend'; songs: OnlineSong[]; skeleton: boolean }
  | { key: 'artists'; items: ArtistCard[] }
  | { key: 'mvs'; items: MvCard[]; skeleton: boolean }
  | { key: 'skeleton'; kind: 'feature' | 'song' | 'square' }
  | { key: 'blockError'; block: FeedBlock }

const HomePage = ({
  onOpenBoards,
  onOpenAlbum,
  onOpenArtist,
  onOpenMv,
  onOpenSearch,
}: Props) => {
  renderProbe('home-list')
  const theme = useTheme()
  const surface = useSurface()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()

  const storedSource = useSettingValue('common.homeFeedSource') as FeedSource
  /*
    First frame comes from the in-memory snapshot. This page is remounted whenever the
    home surface is rebuilt (landscape mode switches pages), and starting from an empty
    feed meant a full skeleton + list rebuild on every return instead of an instant paint.
  */
  /** Snapshot that belongs to the account currently logged in on that platform. */
  const weldedFeed = (src: FeedSource): HomeFeedSnapshot | null => {
    const snapshot = cachedFeed(src)
    if (!snapshot || snapshot.source !== src) return null
    return (snapshot.loginMark ?? '') === currentLoginMark(src) ? snapshot : null
  }
  const [feed, setFeed] = useState<HomeFeedSnapshot>(() => {
    const visible = visibleFeedSources()
    const initial = visible.some((item) => item.id === storedSource)
      ? storedSource
      : (visible[0]?.id ?? storedSource)
    return weldedFeed(initial) ?? emptyFeed(initial)
  })
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)
  const handledTickRef = useRef(0)

  const refreshTickRef = useRef(refreshTick)
  refreshTickRef.current = refreshTick
  const feedRef = useRef(feed)
  feedRef.current = feed
  const dailySongsRef = useRef<OnlineSong[]>([])
  const dailyTokenRef = useRef(0)
  const userCardsRef = useRef<Map<string, FeatureCard>>(new Map())
  const [recBusy, setRecBusy] = useState(false)
  const [stylizedActive, setStylizedActive] = useState(false)
  const [stylizedSelection, setStylizedSelection] = useState<StylizedSelection | null>(null)
  const [stylizedVisible, setStylizedVisible] = useState(false)
  const [roamVisible, setRoamVisible] = useState(false)
  const [roamBusy, setRoamBusy] = useState(false)
  const [openPlaylist, setOpenPlaylist] = useState<ListInfoItem | null>(null)
  const [playlistScrollInfo, setPlaylistScrollInfo] = useState<LX.Music.MusicInfoOnline | null>(
    null
  )
  const [boardDetail, setBoardDetail] = useState<{
    id: string
    name: string
    cover?: string
  } | null>(null)
  const [boardScrollInfo, setBoardScrollInfo] = useState<LX.Music.MusicInfoOnline | null>(null)
  const [detail, setDetail] = useState<{
    id: string
    title: string
    subtitle: string
    songs: OnlineSong[]
    cover?: string
  } | null>(null)
  const [detailScrollInfo, setDetailScrollInfo] = useState<LX.Music.MusicInfoOnline | null>(null)
  const homeListRef = useRef<FlatList<Section>>(null)
  const rowRefs = useRef<Record<string, MutableRefObject<HorizontalRowType | null>>>({})
  const openCardDetail = useCallback(
    (
      listId: string,
      next: { title: string; subtitle: string; songs: OnlineSong[]; cover?: string },
      scrollInfo: LX.Music.MusicInfoOnline | null = null
    ) => {
      const slot = songlistState.listDetailInfo
      slot.id = listId
      slot.source = feed.source
      slot.total = next.songs.length
      slot.list = next.songs as unknown as LX.Music.MusicInfoOnline[]
      setDetailScrollInfo(scrollInfo)
      setDetail({ id: listId, ...next })
    },
    [feed.source]
  )
  const cardDetailInfo = useMemo<ListInfoItem>(
    () => ({
      id: detail?.id ?? '',
      source: feed.source,
      name: detail?.title ?? '',
      author: detail?.subtitle.split('·')[0].trim() ?? '',
      img: detail?.cover,
    }),
    [detail, feed.source]
  )
  const safeBottom = useBottomPlayerSafePadding()
  const platformVisibility = useSettingValue('online.platformVisibility')
  const wyCookie = useSettingValue('common.wy_cookie')
  const wyPlaylists = useWySubscribedPlaylists()
  const wyUid = useWyUid()
  const sources = useMemo(() => visibleFeedSources(), [platformVisibility])
  /*
    The selected platform is a setting, not component state: the home page lives inside
    the nav pager and is remounted on every launch (and on nav switches), so a local
    `useState('wy')` made the feed snap back to NetEase no matter what the user picked.
  */
  const source = useMemo<FeedSource>(() => {
    if (sources.some((item) => item.id === storedSource)) return storedSource
    return sources[0]?.id ?? storedSource
  }, [sources, storedSource])
  const setSource = useCallback((id: FeedSource) => {
    updateSetting({ 'common.homeFeedSource': id })
  }, [])
  const playingRef = useRef(false)
  const showSkeleton =
    (!hasContent(feed) || feed.source !== source) && !(loadFailed && feed.source === source)

  useEffect(() => {
    let mounted = true
    void (async () => {
      /*
        The welded snapshot is already in memory (preloaded from disk during app init), so
        the first frame needs no read and no request. The disk read below only covers the
        very first launch after the snapshot key changed.
      */
      if (!cachedFeed(source)) {
        const fromDisk = await loadForFirstFrame(source)
        if (
          mounted &&
          fromDisk &&
          fromDisk.source === source &&
          (fromDisk.loginMark ?? '') === currentLoginMark(source)
        )
          setFeed(fromDisk)
      }
      if (!mounted) return
      /*
        One background refresh per source per launch. While it runs the page keeps showing
        the welded content; only the blocks whose content really changed are swapped in.
      */
      if (
        refreshTick === handledTickRef.current &&
        isLoaded(source) &&
        loadedMarkOf(source) === currentLoginMark(source)
      )
        return
      const tokenAtStart = dailyTokenRef.current
      setBusy(true)
      try {
        const data = await fetchFeed(source)
        if (!mounted) return
        if (!hasContent(data)) {
          setLoadFailed(true)
          return
        }

        setLoadFailed(false)
        const stored = saveFeed(data)
        const overrides =
          dailyTokenRef.current !== tokenAtStart && userCardsRef.current.size
            ? userCardsRef.current
            : null
        if (overrides) {
          userCardsRef.current = new Map()
          const featureCards = stored.featureCards.map((card) => overrides.get(card.id) ?? card)
          for (const [id, card] of overrides) {
            if (!featureCards.some((item) => item.id === id)) featureCards.unshift(card)
          }
          const withOverrides = saveFeed({ ...stored, featureCards })
          setFeed((prev) => applyFeedUpdate(prev, withOverrides))
          return
        }
        setFeed((prev) => applyFeedUpdate(prev, stored))
        setStylizedActive(false)
      } catch (e: any) {
        if (!mounted) return
        setLoadFailed(true)
        if (!hasContent(cachedFeed(source) ?? emptyFeed(source)))
          toast(e?.message ?? t('home_load_failed'))
      } finally {
        if (mounted) {
          setBusy(false)
          handledTickRef.current = refreshTick
        }
      }
    })()
    return () => {
      mounted = false
    }
  }, [source, refreshTick])

  useEffect(() => {
    handledTickRef.current = refreshTickRef.current
    setLoadFailed(false)
    /*
      Platform switch: show that platform's welded snapshot immediately. The feed of the
      platform being left is never blanked, and an empty feed is only used when this
      platform has no snapshot at all (first launch).
    */
    setFeed((prev) => {
      if (prev.source === source && hasContent(prev)) return prev
      return weldedFeed(source) ?? emptyFeed(source)
    })
  }, [source])

  useEffect(() => {
    if (!refreshing) return
    let cancelled = false
    const started = Date.now()
    const timer = setInterval(() => {
      if (cancelled) return
      if (!busy || Date.now() - started > 8000) {
        clearInterval(timer)
        setRefreshing(false)
      }
    }, 400)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [refreshing, busy])

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    setRefreshTick((v) => v + 1)
  }, [])

  const handleRetryLoad = useCallback(() => {
    setLoadFailed(false)
    setRefreshTick((v) => v + 1)
  }, [])

  useEffect(() => {
    void loadStylizedSelection().then((saved) => {
      if (saved) setStylizedSelection(saved)
    })
  }, [])

  useEffect(() => {
    if (stylizedActive) return
    const card = feed.featureCards.find((item) => item.id === DAILY_CARD_ID)
    if (card && !card.stylized && card.songs.length) {
      dailySongsRef.current = card.songs
    }
  }, [feed, stylizedActive])

  const stylizedRestoredRef = useRef(false)
  useEffect(() => {
    if (stylizedRestoredRef.current) return
    const card = feed.featureCards.find((item) => item.id === DAILY_CARD_ID)
    if (!card) return
    stylizedRestoredRef.current = true
    if (card.stylized) setStylizedActive(true)
  }, [feed])

  const applyDailyCard = useCallback((songs: OnlineSong[], label: string, stylized = false) => {
    const prev = feedRef.current
    const card: FeatureCard = {
      id: DAILY_CARD_ID,
      label,
      songs,
      cover: songs.find((song) => song.meta?.picUrl)?.meta.picUrl ?? '',
      background: FEATURE_CARD_BG.daily,
      stylized,
    }
    const exists = prev.featureCards.some((item) => item.id === DAILY_CARD_ID)
    const featureCards = exists
      ? prev.featureCards.map((item) => (item.id === DAILY_CARD_ID ? card : item))
      : [card, ...prev.featureCards]
    dailyTokenRef.current += 1
    userCardsRef.current.set(card.id, card)
    setFeed(saveFeed({ ...prev, featureCards }))
  }, [])

  const loadStylized = useCallback(
    async (selection: StylizedSelection) => {
      if (!wyCookie) {
        toast(t('platform_login_first'))
        return
      }
      setRecBusy(true)
      try {
        const songs = await fetchWyStylizedSongs(selection)
        if (!songs.length) {
          toast(t('no_content_available'))
          return
        }
        applyDailyCard(songs, DAILY_CARD_LABEL, true)
        setStylizedActive(true)
      } catch (err: any) {
        toast(t('load_failed_colon', { message: err?.message ?? err }))
      } finally {
        setRecBusy(false)
      }
    },
    [applyDailyCard, t, wyCookie]
  )

  const handleRefreshDaily = useCallback(async () => {
    if (!wyCookie) {
      toast(t('platform_login_first'))
      return
    }
    setRecBusy(true)
    try {
      const songs = await fetchWyDailySongs()
      if (!songs.length) {
        toast(t('no_content_available'))
        return
      }
      dailySongsRef.current = songs
      applyDailyCard(songs, DAILY_CARD_LABEL)
    } catch (err: any) {
      toast(t('load_failed_colon', { message: err?.message ?? err }))
    } finally {
      setRecBusy(false)
    }
  }, [applyDailyCard, t, wyCookie])

  const handleOpenStylized = useCallback(() => {
    if (!wyCookie) {
      toast(t('platform_login_first'))
      return
    }
    setStylizedVisible(true)
  }, [t, wyCookie])

  const handleBackToDefault = useCallback(() => {
    setStylizedActive(false)
    if (dailySongsRef.current.length) applyDailyCard(dailySongsRef.current, DAILY_CARD_LABEL)
    else void handleRefreshDaily()
  }, [applyDailyCard, handleRefreshDaily])

  const handleConfirmStylized = useCallback(
    (selection: StylizedSelection) => {
      setStylizedVisible(false)
      setStylizedSelection(selection)
      void loadStylized(selection)
    },
    [loadStylized]
  )

  const handleStartHeartbeat = useCallback(() => {
    if (!wyCookie) {
      toast(t('platform_login_first'))
      return
    }
    const liked = wyPlaylists.find((item) => item.name.endsWith('喜欢的音乐'))
    void startWyHeartbeat(liked?.id ?? '', String(wyUid ?? ''), String(wyCookie))
  }, [t, wyCookie, wyPlaylists, wyUid])

  const roamCard = useMemo(
    () => feed.featureCards.find((card) => card.stream === 'wyRoam'),
    [feed.featureCards]
  )

  const roamSelection = useMemo<RoamSelection>(() => {
    const scene = roamCard?.streamContext?.scene ?? ''
    return {
      mode: roamCard?.streamContext?.mode ?? (scene ? 'SCENE_RCMD' : 'DEFAULT'),
      submode: scene,
    }
  }, [roamCard])

  const handleOpenRoam = useCallback(() => {
    if (!wyCookie) {
      toast(t('platform_login_first'))
      return
    }
    setRoamVisible(true)
  }, [t, wyCookie])

  const handleConfirmRoam = useCallback(
    async (selection: RoamSelection) => {
      setRoamVisible(false)
      setRoamBusy(true)
      try {
        const songs = await fetchWyRoamSongs(selection)
        if (!songs.length) {
          toast(t('no_content_available'))
          return
        }
        const prev = feedRef.current
        const index = prev.featureCards.findIndex((card) => card.stream === 'wyRoam')
        if (index < 0) return
        const old = prev.featureCards[index]
        const featureCards = prev.featureCards.slice()
        const roamCard: FeatureCard = {
          ...old,
          songs,
          cover: songs.find((song) => song.meta?.picUrl)?.meta.picUrl ?? old.cover,
          streamContext: { ...old.streamContext, mode: selection.mode, scene: selection.submode },
        }
        featureCards[index] = roamCard
        dailyTokenRef.current += 1
        userCardsRef.current.set(roamCard.id, roamCard)
        setFeed(saveFeed({ ...prev, featureCards }))
      } catch (err: any) {
        toast(t('load_failed_colon', { message: err?.message ?? err }))
      } finally {
        setRoamBusy(false)
      }
    },
    [t]
  )

  const handleLongPressChip = useCallback(
    (id: FeedSource, label: string) => {
      invalidate(id)
      if (id !== source) setSource(id)
      setRefreshTick((v) => v + 1)
      toast(t('home_refreshing_recommend', { label }))
    },
    [setSource, source, t]
  )

  const playSongs = useCallback(
    async (songs: OnlineSong[], startIndex = 0, section: SongSectionKey = 'newSongs') => {
      if (playingRef.current || !songs.length) return
      playingRef.current = true
      try {
        await setTempList(homeSectionListId(feed.source, section), songs)
        clearPlayedList()
        setActiveList(LIST_IDS.TEMP)
        void playList(LIST_IDS.TEMP, startIndex)
      } catch (e: any) {
        toast(t('play_failed_detail', { message: e?.message ?? e }))
      } finally {
        playingRef.current = false
      }
    },
    [feed.source]
  )

  const playCardSongs = useCallback(
    async (card: FeatureCard) => {
      if (card.action === 'heartbeat') {
        handleStartHeartbeat()
        return
      }
      if (card.stream) {
        void startRecommendStream(card.stream, card.label, card.songs, card.streamContext).catch(
          (e: any) => {
            toast(t('play_failed_detail', { message: e?.message ?? e }))
          }
        )
        return
      }
      if (!card.songs.length || playingRef.current) return
      playingRef.current = true
      try {
        await setTempList(homeCardListId(feed.source, card.id), card.songs)
        clearPlayedList()
        setActiveList(LIST_IDS.TEMP)
        void playList(LIST_IDS.TEMP, 0)
      } catch (e: any) {
        toast(t('play_failed_detail', { message: e?.message ?? e }))
      } finally {
        playingRef.current = false
      }
    },
    [feed.source, handleStartHeartbeat, t]
  )

  const openBoard = useCallback(
    (b: BoardCard, scrollInfo: LX.Music.MusicInfoOnline | null = null) => {
      setBoardScrollInfo(scrollInfo)
      setBoardDetail({ id: `${feed.source}__${b.bangid}`, name: b.name, cover: b.cover })
    },
    [feed.source]
  )

  const openPlaylistTarget = useCallback(
    (info: ListInfoItem, scrollInfo: LX.Music.MusicInfoOnline | null = null) => {
      setPlaylistScrollInfo(scrollInfo)
      // Plugins may omit `source`; fill it in so the play-list key matches the locator key.
      setOpenPlaylist(info.source ? info : { ...info, source: feed.source })
    },
    [feed.source]
  )

  const sections = useMemo<Section[]>(() => {
    const list: Section[] = []
    const failed = (block: FeedBlock) => !showSkeleton && feed.failures?.[block] === true
    const blockError = (block: FeedBlock) => list.push({ key: 'blockError', block })
    if (feed.source === 'wy' && (feed.featureCards.length > 0 || showSkeleton)) {
      list.push({ key: 'recBar' })
    }
    const hasFeatureBlock =
      RICH_SOURCES.includes(feed.source) &&
      (feed.featureCards.length > 0 || showSkeleton || failed('feature'))
    if (RICH_SOURCES.includes(feed.source)) {
      if (feed.featureCards.length) list.push({ key: 'feature', cards: feed.featureCards })
      else if (showSkeleton) list.push({ key: 'skeleton', kind: 'feature' })
      else if (failed('feature')) blockError('feature')
    }
    if (feed.playlists.length) {
      if (!hasFeatureBlock && feed.playlists.length > 1) {
        list.push({ key: 'heroPlaylist', item: feed.playlists[0] })
        list.push({ key: 'playlists', items: feed.playlists.slice(1) })
      } else {
        list.push({ key: 'playlists', items: feed.playlists })
      }
    } else if (showSkeleton) list.push({ key: 'skeleton', kind: 'square' })
    else if (failed('playlists')) blockError('playlists')
    if (feed.boards.length) list.push({ key: 'boards', items: feed.boards })
    else if (failed('boards')) blockError('boards')
    if (feed.source !== 'tx') {
      if (feed.newSongs.length)
        list.push({ key: 'newSongs', songs: feed.newSongs, skeleton: false })
      else if (showSkeleton) list.push({ key: 'newSongs', songs: [], skeleton: true })
      else if (failed('newSongs')) blockError('newSongs')
    }
    if (feed.homeRecommendSongs.length)
      list.push({ key: 'homeRecommend', songs: feed.homeRecommendSongs, skeleton: false })
    else if (showSkeleton && feed.source === 'tx')
      list.push({ key: 'homeRecommend', songs: [], skeleton: true })
    // A failed recommend stream only hides this block: retrying in place never
    // recovered it and the error row sat in the middle of the feed.
    if (feed.newAlbums.length)
      list.push({ key: 'newAlbums', items: feed.newAlbums, skeleton: false })
    else if (showSkeleton && feed.source === 'wy')
      list.push({ key: 'newAlbums', items: [], skeleton: true })
    else if (failed('newAlbums')) blockError('newAlbums')
    if (feed.kugouRecommendSongs.length)
      list.push({ key: 'kugouRecommend', songs: feed.kugouRecommendSongs, skeleton: false })
    else if (showSkeleton && feed.source === 'kg')
      list.push({ key: 'kugouRecommend', songs: [], skeleton: true })
    else if (failed('kugouRecommend')) blockError('kugouRecommend')
    if (feed.artists.length) list.push({ key: 'artists', items: feed.artists })
    else if (failed('artists')) blockError('artists')
    if (feed.mvs.length) list.push({ key: 'mvs', items: feed.mvs, skeleton: false })
    else if (showSkeleton && feed.source === 'wy')
      list.push({ key: 'mvs', items: [], skeleton: true })
    else if (failed('mvs')) blockError('mvs')
    return list
  }, [feed, showSkeleton])
  const sectionsRef = useRef<Section[]>(sections)
  sectionsRef.current = sections

  const scrollToSection = useCallback((key: string) => {
    const index = sectionsRef.current.findIndex((item) => item.key === key)
    if (index < 0) return
    try {
      homeListRef.current?.scrollToIndex({ index, viewPosition: 0, animated: true })
    } catch {}
  }, [])

  useEffect(() => {
    const navId = 'nav_love' as const
    const isActive = () => getActiveNavId() === 'nav_love'
    const unregisterAll: Array<() => void> = []

    const songsOf = (key: SongSectionKey): OnlineSong[] => {
      const section = sections.find((item) => item.key === key)
      return section && 'songs' in section ? section.songs : []
    }

    for (const key of SONG_SECTIONS) {
      unregisterAll.push(
        registerListLocator(homeSectionListId(feed.source, key), {
          navId,
          isActive,
          scroll: (musicInfo) => {
            scrollToSection(key)
            const index = songsOf(key).findIndex((song) => song.id === musicInfo.id)
            if (index < 0) return false
            rowRefs.current[key]?.current?.scrollToIndex(index)
            return true
          },
        })
      )
    }

    for (const card of feed.featureCards) {
      if (!card.stream) continue
      const cardIndex = feed.featureCards.findIndex((item) => item.id === card.id)
      unregisterAll.push(
        registerListLocator(recommendStreamListId(card.stream), {
          navId,
          isActive,
          scroll: () => {
            scrollToSection('feature')
            rowRefs.current.feature?.current?.scrollToIndex(cardIndex)
          },
        })
      )
    }

    const targets = new Map<string, (musicInfo: LX.Music.MusicInfo) => void>()
    for (const card of feed.featureCards) {
      if (card.stream) continue
      if (card.playlist) {
        const info = card.playlist
        targets.set(String(`${info.source ?? feed.source}__${info.id}`), (musicInfo) =>
          openPlaylistTarget(info, musicInfo as LX.Music.MusicInfoOnline)
        )
      } else {
        const listId = homeCardListId(feed.source, card.id)
        targets.set(listId, (musicInfo) =>
          openCardDetail(
            listId,
            {
              title: card.label,
              subtitle: t('home_card_subtitle', { num: card.songs.length }),
              songs: card.songs,
              cover: card.cover,
            },
            musicInfo as LX.Music.MusicInfoOnline
          )
        )
      }
    }
    for (const playlist of feed.playlists) {
      targets.set(String(`${playlist.source ?? feed.source}__${playlist.id}`), (musicInfo) =>
        openPlaylistTarget(playlist, musicInfo as LX.Music.MusicInfoOnline)
      )
    }
    for (const board of feed.boards) {
      targets.set(`${feed.source}__${board.bangid}`, (musicInfo) =>
        openBoard(board, musicInfo as LX.Music.MusicInfoOnline)
      )
    }
    for (const [listId, open] of targets) {
      unregisterAll.push(
        registerListLocator(listId, {
          navId,
          isActive,
          activate: (musicInfo) => {
            open(musicInfo)
            return true
          },
          scroll: () => {},
        })
      )
    }

    return () => {
      unregisterAll.forEach((unregister) => unregister())
    }
  }, [feed, sections, openBoard, openCardDetail, openPlaylistTarget, scrollToSection, t])

  const renderSongSmall = useCallback(
    (songs: OnlineSong[], section: SongSectionKey) =>
      ({ item, index }: { item: OnlineSong; index: number }) => (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void playSongs(songs, index, section)}
          style={[S.itemColumn, { width: PX.songSmall }]}
        >
          <Cover
            url={item.meta?.picUrl ?? undefined}
            w={PX.songSmall}
            h={PX.songSmall}
            radius={RADIUS.playlistCard}
          />
          <Text
            style={S.nameText}
            size={FONT.cardTitle}
            color={theme['c-font']}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          <Text
            size={FONT.cardSubtitle}
            color={theme['c-font-label']}
            numberOfLines={1}
            style={S.nameTextSub}
          >
            {item.singer}
          </Text>
        </TouchableOpacity>
      ),
    [playSongs, theme]
  )

  const renderSongFeature = useCallback(
    (songs: OnlineSong[], section: SongSectionKey) =>
      ({ item, index }: { item: OnlineSong; index: number }) => (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void playSongs(songs, index, section)}
          style={[S.itemColumn, { width: PX.songFeature }]}
        >
          <Cover
            url={item.meta?.picUrl ?? undefined}
            w={PX.songFeature}
            h={PX.songFeature}
            radius={RADIUS.playlistCard}
          />
          <Text
            style={S.nameText}
            size={FONT.cardTitle}
            color={theme['c-font']}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          <Text
            size={FONT.cardSubtitle}
            color={theme['c-font-label']}
            numberOfLines={1}
            style={S.nameTextSub}
          >
            {item.singer}
          </Text>
        </TouchableOpacity>
      ),
    [playSongs, theme]
  )

  const renderFeatureCard = useCallback(
    ({ item: card }: { item: FeatureCard }) => {
      const wide = feed.source === 'tx'
      const first = card.songs[0]
      const isDaily = card.label === DAILY_CARD_LABEL
      const openCard = () => {
        if (card.playlist) {
          openPlaylistTarget(card.playlist)
          return
        }
        openCardDetail(homeCardListId(feed.source, card.id), {
          title: card.label,
          subtitle: t('home_card_subtitle', { num: card.songs.length }),
          songs: card.songs,
          cover: card.cover,
        })
      }
      const onCardPress = () => {
        if (isDaily) {
          openCard()
          return
        }
        if (card.action === 'heartbeat') {
          handleStartHeartbeat()
          return
        }
        if (card.stream) {
          void startRecommendStream(card.stream, card.label, card.songs, card.streamContext).catch(
            (e: any) => {
              toast(t('play_failed_detail', { message: e?.message ?? e }))
            }
          )
          return
        }
        openCard()
      }
      const onPlayPress = () => void playCardSongs(card)
      const iconName = card.playlist ? 'chevron-right' : 'play'
      const roamLabel =
        card.stream === 'wyRoam'
          ? roamLabelOf({
              mode: card.streamContext?.mode ?? 'DEFAULT',
              submode: card.streamContext?.scene ?? '',
            })
          : ''
      const styleLabel = stylizedLabelOf(stylizedSelection)
      const dailyPillLabel =
        card.id === DAILY_CARD_ID
          ? stylizedActive
            ? `${styleLabel || t('home_wy_stylized_rec')} ▾`
            : `${t('home_wy_style_short')} ▾`
          : ''
      if (wide) {
        return (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onCardPress}
            style={[
              S.featureCard,
              { width: PX.rowWideW, height: PX.rowWideH, borderRadius: RADIUS.rowWideCard },
            ]}
          >
            <View style={[StyleSheet.absoluteFill, { backgroundColor: card.background }]} />
            <View style={S.wideCover}>
              <Cover
                url={card.cover}
                w={scaleSizeW(88)}
                h={scaleSizeW(88)}
                radius={scaleSizeW(10)}
              />
            </View>
            <Text style={S.wideLabel} size={20} color="#fff" numberOfLines={2}>
              {card.label}
            </Text>
            <View style={S.wideBottom}>
              <Text size={13} color="#fff" numberOfLines={1}>
                {first?.name ?? ''}
              </Text>
              <Text size={12} color="rgba(255,255,255,0.8)" numberOfLines={1}>
                {first?.singer ?? ''}
              </Text>
            </View>
            {isDaily ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onPlayPress}
                style={[S.widePlayBtn, { backgroundColor: '#fff' }]}
              >
                <Icon name={iconName} size={24} color={card.background} />
              </TouchableOpacity>
            ) : (
              <View style={[S.widePlayBtn, { backgroundColor: '#fff' }]}>
                <Icon name={iconName} size={24} color={card.background} />
              </View>
            )}
          </TouchableOpacity>
        )
      }
      return (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onCardPress}
          style={[
            S.featureCard,
            { width: PX.rowTallW, height: PX.rowTallH, borderRadius: RADIUS.playlistCard },
          ]}
        >
          <View style={[StyleSheet.absoluteFill, { backgroundColor: card.background }]} />
          {card.action === 'heartbeat' ? (
            <View style={S.actionHeart}>
              <Icon name="love-filled" size={46} color="rgba(255,255,255,0.92)" />
            </View>
          ) : (
            <View style={S.featureCover}>
              <Cover
                url={card.cover}
                w={PX.rowTallW}
                h={PX.rowTallH}
                radius={RADIUS.playlistCard}
              />
            </View>
          )}
          <View style={S.featureLabelBg}>
            <Text size={13} color="#fff" numberOfLines={1}>
              {card.label}
            </Text>
          </View>
          {card.stream === 'wyRoam' ? (
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={roamBusy}
              onPress={handleOpenRoam}
              style={S.cardPill}
            >
              <Text size={10} color="#fff" numberOfLines={1}>
                {roamBusy ? '···' : `${roamLabel} ▾`}
              </Text>
            </TouchableOpacity>
          ) : card.id === DAILY_CARD_ID ? (
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={recBusy}
              onPress={handleOpenStylized}
              style={S.cardPill}
            >
              <Text size={10} color="#fff" numberOfLines={1}>
                {recBusy ? '···' : dailyPillLabel}
              </Text>
            </TouchableOpacity>
          ) : null}
          <View style={S.featureBottom}>
            <View style={S.featureBottomText}>
              <Text size={13} color="#fff" numberOfLines={1}>
                {card.action === 'heartbeat' ? t('home_heartbeat_sub') : (first?.name ?? '')}
              </Text>
              <Text size={11} color="rgba(255,255,255,0.8)" numberOfLines={1}>
                {card.action === 'heartbeat' ? '' : (first?.singer ?? '')}
              </Text>
            </View>
            {isDaily ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onPlayPress}
                style={[S.featurePlayBtn, { backgroundColor: '#fff' }]}
              >
                <Icon name={iconName} size={18} color={card.background} />
              </TouchableOpacity>
            ) : (
              <View style={[S.featurePlayBtn, { backgroundColor: '#fff' }]}>
                <Icon name={iconName} size={18} color={card.background} />
              </View>
            )}
          </View>
        </TouchableOpacity>
      )
    },
    [
      feed.source,
      handleOpenRoam,
      handleOpenStylized,
      handleStartHeartbeat,
      openCardDetail,
      openPlaylistTarget,
      playCardSongs,
      recBusy,
      roamBusy,
      stylizedActive,
      stylizedSelection,
      t,
    ]
  )

  const renderPlaylist = useCallback(
    ({ item: p }: { item: ListInfoItem }) => (
      <GridCard
        name={p.name}
        cover={p.img}
        playCount={p.total ? t('my_page_count_tracks', { num: p.total }) : undefined}
        width={PX.square}
        onPress={() => openPlaylistTarget(p)}
      />
    ),
    [t, openPlaylistTarget]
  )

  const activeSourceLabel = useMemo(
    () => sources.find((s) => s.id === feed.source)?.label ?? '',
    [sources, feed.source]
  )

  const renderBoard = useCallback(
    ({ item: b, index }: { item: BoardCard; index: number }) => (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => void openBoard(b)}
        style={[
          S.boardCard,
          {
            backgroundColor: surface.elevated,
            borderColor: theme.isDark ? 'rgba(245,242,235,0.10)' : 'rgba(25,24,21,0.08)',
          },
        ]}
      >
        <Text size={18} color={theme['c-primary-font']} style={S.boardIndex}>
          {String(index + 1).padStart(2, '0')}
        </Text>
        <View style={S.boardMeta}>
          <Text size={15} color={theme['c-font']} numberOfLines={1} style={S.boardTitle}>
            {b.name}
          </Text>
          <Text size={11} color={theme['c-font-label']} numberOfLines={1} style={S.boardSub}>
            {activeSourceLabel} · 实时榜
          </Text>
        </View>
        <Icon name="chevron-right" size={13} color={theme['c-font-label']} />
      </TouchableOpacity>
    ),
    [activeSourceLabel, openBoard, surface.elevated, theme]
  )

  const renderAlbum = useCallback(
    ({ item: a }: { item: AlbumCard }) => (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onOpenAlbum?.(a)}
        style={[S.itemColumn, { width: PX.songFeature }]}
      >
        <Cover url={a.cover} w={PX.songFeature} h={PX.songFeature} radius={RADIUS.playlistCard} />
        <Text
          style={S.nameText}
          size={FONT.cardTitle}
          color={theme['c-font']}
          numberOfLines={1}
        >
          {a.name}
        </Text>
        <Text
          size={FONT.cardSubtitle}
          color={theme['c-font-label']}
          numberOfLines={1}
          style={S.nameTextSub}
        >
          {a.artist}
        </Text>
      </TouchableOpacity>
    ),
    [onOpenAlbum, theme]
  )

  const renderArtistColumn = useCallback(
    ({ item: col }: { item: ArtistCard[] }) => (
      <View>
        {col.map((artist) => (
          <TouchableOpacity
            key={artist.id}
            activeOpacity={0.8}
            onPress={() => onOpenArtist?.(artist)}
            style={{ width: PX.artistUnit, alignItems: 'center', marginBottom: 8 }}
          >
            <Cover
              url={artist.cover}
              w={PX.artistAvatar}
              h={PX.artistAvatar}
              radius={PX.artistAvatar / 2}
            />
            <Text
              style={S.artistName}
              size={FONT.artistName}
              color={theme['c-font']}
              numberOfLines={1}
            >
              {artist.name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    ),
    [onOpenArtist, theme]
  )

  const renderMv = useCallback(
    ({ item: m }: { item: MvCard }) => (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onOpenMv?.(m)}
        style={[S.itemColumn, { width: PX.mvW }]}
      >
        <Cover url={m.cover} w={PX.mvW} h={PX.mvH} radius={RADIUS.playlistCard} />
        <Text
          style={S.nameText}
          size={FONT.cardTitle}
          color={theme['c-font']}
          numberOfLines={1}
        >
          {m.name}
        </Text>
        <Text
          size={FONT.cardSubtitle}
          color={theme['c-font-label']}
          numberOfLines={1}
          style={S.nameTextSub}
        >
          {m.artist}
        </Text>
      </TouchableOpacity>
    ),
    [onOpenMv, theme]
  )

  const renderSkeleton = useCallback(
    (kind: 'feature' | 'song' | 'small' | 'square' | 'mv') => {
      const wide = feed.source === 'tx'
      const w =
        kind === 'feature'
          ? wide
            ? PX.rowWideW
            : PX.rowTallW
          : kind === 'song'
            ? PX.songFeature
            : kind === 'small'
              ? PX.songSmall
              : kind === 'mv'
                ? PX.mvW
                : PX.square
      const h = kind === 'feature' ? (wide ? PX.rowWideH : PX.rowTallH) : kind === 'mv' ? PX.mvH : w
      const radius =
        kind === 'feature' ? (wide ? RADIUS.rowWideCard : RADIUS.playlistCard) : RADIUS.skeleton
      return (
        <View style={[S.itemColumn, { width: w }]}>
          <View
            style={{
              width: w,
              height: h,
              borderRadius: radius,
              backgroundColor: `${theme['c-primary-font']}1A`,
            }}
          />
          <View
            style={[
              S.skeletonBar,
              { width: w * 0.72, backgroundColor: `${theme['c-primary-font']}4D` },
            ]}
          />
        </View>
      )
    },
    [feed.source, theme]
  )

  const skeletonData = useMemo(() => [0, 1, 2, 3, 4], [])

  const renderSkeletonRow = useCallback(
    (kind: 'feature' | 'song' | 'small' | 'square' | 'mv') => (
      <View style={[S.skeletonRow]}>
        {skeletonData.map((i) => (
          <View key={i} style={{ marginRight: scaleSizeW(PAGE.rowGap) }}>
            {renderSkeleton(kind)}
          </View>
        ))}
      </View>
    ),
    [renderSkeleton, skeletonData]
  )

  const rowRefOf = useCallback((key: string) => {
    let ref = rowRefs.current[key]
    if (!ref) {
      ref = { current: null }
      rowRefs.current[key] = ref
    }
    return ref
  }, [])

  const renderRecBar = useCallback(
    () => (
      <View style={[S.recBar, S.sectionHeader]}>
        <Text size={FONT.sectionTitle} color={theme['c-primary-font']} numberOfLines={1}>
          {t('my_page_card_daily')}
        </Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={recBusy}
          onPress={stylizedActive ? handleBackToDefault : () => void handleRefreshDaily()}
          style={[S.recPill, { borderColor: surface.border }]}
        >
          <Text size={11} color={theme['c-font-label']}>
            {stylizedActive
              ? t('home_wy_default_rec')
              : recBusy
                ? t('home_wy_refreshing')
                : t('home_wy_refresh')}
          </Text>
        </TouchableOpacity>
      </View>
    ),
    [handleBackToDefault, handleRefreshDaily, recBusy, stylizedActive, surface.border, t, theme]
  )

  const renderSection: ListRenderItem<Section> = useCallback(
    ({ item }) => {
      const content = (() => {
        switch (item.key) {
          case 'recBar':
            return renderRecBar()
          case 'heroPlaylist': {
            const p = item.item
            const cleanTitle = p.name.replace(/^【([^】]+)】\s*/, '$1 · ').replace(/[—\-–|]+\s*$/, '').trim()
            const countText = p.total ? t('my_page_count_tracks', { num: p.total }) : '精选曲目'
            const borderCol = theme.isDark ? 'rgba(245,242,235,0.10)' : 'rgba(25,24,21,0.08)'
            return (
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => openPlaylistTarget(p)}
                style={[
                  S.heroCard,
                  {
                    backgroundColor: surface.elevated,
                    borderColor: borderCol,
                  },
                ]}
              >
                <Cover url={p.img} w={92} h={92} radius={10} />
                <View style={S.heroMeta}>
                  <View style={S.heroTopRow}>
                    <Text size={11} color={theme['c-primary-font']} style={S.heroEyebrow}>
                      编辑精选
                    </Text>
                    <Text size={11} color={theme['c-font-label']}>
                      {countText}
                    </Text>
                  </View>
                  <Text size={15} color={theme['c-font']} numberOfLines={2} style={S.heroTitle}>
                    {cleanTitle}
                  </Text>
                  <View style={S.heroActionRow}>
                    <View style={[S.heroPlayPill, { backgroundColor: theme['c-font'] }]}>
                      <Icon name="play" size={10} color={theme['c-main-background']} />
                      <Text size={11} color={theme['c-main-background']} style={S.heroPlayLabel}>
                        收听歌单
                      </Text>
                    </View>
                    <Text size={11} color={theme['c-font-label']} style={S.heroSourceTag}>
                      {activeSourceLabel}精选
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )
          }
          case 'feature':
            return (
              <HorizontalRow
                rowRef={rowRefOf('feature')}
                data={item.cards}
                keyExtractor={(c) => c.id}
                renderItem={renderFeatureCard}
                itemWidth={feed.source === 'tx' ? CARD.rowWide.width : CARD.rowTall.width}
                itemHeight={feed.source === 'tx' ? CARD.rowWide.height : CARD.rowTall.height}
              />
            )
          case 'playlists':
            return (
              <View>
                <SectionHeader
                  title={t('home_section_recommend_playlists')}
                  actionLabel={onOpenBoards ? t('home_more_playlists') : undefined}
                  onPressAction={onOpenBoards ? () => onOpenBoards('playlists') : undefined}
                  trailing={!onOpenBoards ? `${item.items.length} 张` : undefined}
                  style={S.sectionHeader}
                />
                <HorizontalRow
                  data={item.items}
                  keyExtractor={(p) => `${p.source ?? feed.source}__${p.id}`}
                  renderItem={renderPlaylist}
                  itemWidth={CARD.square}
                />
              </View>
            )
          case 'boards':
            return (
              <View>
                <SectionHeader
                  title={t('home_section_recommend_boards')}
                  actionLabel={onOpenBoards ? t('leaderboard_page_more') : undefined}
                  onPressAction={onOpenBoards ? () => onOpenBoards('boards') : undefined}
                  trailing={!onOpenBoards ? `${Math.min(item.items.length, BOARD_ROW_LIMIT)} 榜` : undefined}
                  style={S.sectionHeader}
                />
                <HorizontalRow
                  data={item.items.slice(0, BOARD_ROW_LIMIT)}
                  keyExtractor={(b) => b.bangid}
                  renderItem={renderBoard}
                  itemWidth={158}
                />
              </View>
            )
          case 'newSongs':
            return (
              <View>
                <SectionHeader title={t('home_section_new_songs')} style={S.sectionHeader} />
                {item.skeleton ? (
                  renderSkeletonRow('song')
                ) : (
                  <HorizontalRow
                    rowRef={rowRefOf('newSongs')}
                    data={item.songs}
                    keyExtractor={(s) => `${s.source}__${s.meta?.songId ?? s.id}`}
                    renderItem={renderSongFeature(item.songs, 'newSongs')}
                    itemWidth={CARD.songFeature}
                  />
                )}
              </View>
            )
          case 'homeRecommend':
            return (
              <View>
                <SectionHeader title={t('home_section_recommend')} style={S.sectionHeader} />
                {item.skeleton ? (
                  renderSkeletonRow('small')
                ) : (
                  <HorizontalRow
                    rowRef={rowRefOf('homeRecommend')}
                    data={item.songs}
                    keyExtractor={(s) => `${s.source}__${s.meta?.songId ?? s.id}`}
                    renderItem={renderSongSmall(item.songs, 'homeRecommend')}
                    itemWidth={CARD.songSmall}
                  />
                )}
              </View>
            )
          case 'newAlbums':
            return (
              <View>
                <SectionHeader title={t('home_section_new_albums')} style={S.sectionHeader} />
                {item.skeleton ? (
                  renderSkeletonRow('song')
                ) : (
                  <HorizontalRow
                    data={item.items}
                    keyExtractor={(a) => a.id}
                    renderItem={renderAlbum}
                    itemWidth={CARD.songFeature}
                  />
                )}
              </View>
            )
          case 'kugouRecommend':
            return (
              <View>
                <SectionHeader title={t('home_section_song_recommend')} style={S.sectionHeader} />
                {item.skeleton ? (
                  renderSkeletonRow('small')
                ) : (
                  <HorizontalRow
                    rowRef={rowRefOf('kugouRecommend')}
                    data={item.songs}
                    keyExtractor={(s) => `${s.source}__${s.meta?.songId ?? s.id}`}
                    renderItem={renderSongSmall(item.songs, 'kugouRecommend')}
                    itemWidth={CARD.songSmall}
                  />
                )}
              </View>
            )
          case 'artists':
            return (
              <View>
                <SectionHeader title={t('home_section_hot_artists')} style={S.sectionHeader} />
                <HorizontalRow
                  data={chunk2(item.items)}
                  keyExtractor={(_, i) => `col${i}`}
                  renderItem={renderArtistColumn}
                  itemWidth={CARD.artistUnit}
                  gap={8}
                />
              </View>
            )
          case 'mvs':
            return (
              <View>
                <SectionHeader title={t('home_section_mv')} style={S.sectionHeader} />
                {item.skeleton ? (
                  renderSkeletonRow('mv')
                ) : (
                  <HorizontalRow
                    data={item.items}
                    keyExtractor={(m) => m.id}
                    renderItem={renderMv}
                    itemWidth={CARD.mv}
                    itemHeight={PX.mvH}
                  />
                )}
              </View>
            )
          case 'skeleton':
            return renderSkeletonRow(item.kind)
          case 'blockError':
            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleRetryLoad}
                style={[S.sectionHeader, S.errorRow]}
              >
                <Text size={FONT.cardSubtitle + 1} color={theme['c-font-label']}>
                  {t('list_error')}
                </Text>
              </TouchableOpacity>
            )
          default:
            return null
        }
      })()

      return content
    },
    [
      feed.source,
      handleRetryLoad,
      onOpenBoards,
      renderAlbum,
      renderArtistColumn,
      renderBoard,
      renderFeatureCard,
      renderMv,
      renderPlaylist,
      renderRecBar,
      renderSkeletonRow,
      renderSongFeature,
      renderSongSmall,
      rowRefOf,
      t,
      theme,
    ]
  )

  return (
    <>
      <StatusBar />
      <View style={S.container}>
        {/* Search entry and source rail share the exact same horizontal inset grid. */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => onOpenSearch?.()}
          accessibilityRole="button"
          accessibilityLabel={t('bottom_nav_search')}
          style={[
            S.searchEntry,
            {
              marginTop: statusBarHeight + 6,
              backgroundColor: surface.surface,
            },
          ]}
        >
          <Icon name="search-2" size={15} color={theme['c-font']} style={{ opacity: 0.65 }} />
          <Text size={13} color={theme['c-font-label']} style={S.searchEntryText}>
            {t('home_search_placeholder')}
          </Text>
        </TouchableOpacity>
        <View style={S.chipsWrap}>
          <View
            style={[
              S.chipsPill,
              {
                backgroundColor: surface.surface,
              },
            ]}
          >
            {sources.map(({ id, label }) => {
              const selected = id === source
              return (
                <TouchableOpacity
                  key={id}
                  activeOpacity={0.8}
                  onPress={() => setSource(id)}
                  onLongPress={() => handleLongPressChip(id, label)}
                  delayLongPress={400}
                  style={[
                    S.chip,
                    selected
                      ? [
                          S.chipActive,
                          {
                            backgroundColor: surface.elevated,
                            borderColor: theme.isDark
                              ? 'rgba(245,242,235,0.10)'
                              : 'rgba(25,24,21,0.08)',
                          },
                        ]
                      : null,
                  ]}
                >
                  <Text
                    size={13}
                    color={selected ? theme['c-font'] : theme['c-font-label']}
                    style={selected ? S.chipTextActive : null}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {loadFailed && !hasContent(feed) ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleRetryLoad}
            style={[S.sectionHeader, S.errorRow]}
          >
            <Text size={FONT.cardSubtitle + 1} color={theme['c-font-label']}>
              {t('list_error')}
            </Text>
          </TouchableOpacity>
        ) : null}

        <FlatList
          ref={homeListRef}
          data={sections}
          keyExtractor={(s, i) => `${s.key}-${i}`}
          renderItem={renderSection}
          contentContainerStyle={[S.listContent, { paddingBottom: safeBottom }]}
          ItemSeparatorComponent={() => <View style={{ height: scaleSizeH(PAGE.sectionGapV) }} />}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          initialNumToRender={4}
          maxToRenderPerBatch={3}
          windowSize={5}
          // Sections have variable heights: land near the target, then align exactly once it exists.
          onScrollToIndexFailed={(info) => {
            homeListRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: true,
            })
            setTimeout(() => {
              try {
                homeListRef.current?.scrollToIndex({
                  index: info.index,
                  viewPosition: 0,
                  animated: true,
                })
              } catch {}
            }, 300)
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[theme['c-primary']]}
              tintColor={theme['c-primary']}
            />
          }
        />
      </View>
      {openPlaylist ? (
        <SlideInFromRight onClosed={() => setOpenPlaylist(null)}>
          {(close) => (
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-main-background'] }]}
            >
              <SonglistDetail
                info={openPlaylist}
                onBack={close}
                initialScrollToInfo={playlistScrollInfo}
                /*
                  Home recommended playlist: the collect button stays, but it
                  collects into the platform account (showSubscribe) rather than
                  into the local "my lists". 2026-11-05 user: removing it lost
                  the feature, put it back.
                */
                showSubscribe
              />
            </View>
          )}
        </SlideInFromRight>
      ) : null}
      {boardDetail ? (
        <SlideInFromRight onClosed={() => setBoardDetail(null)}>
          {(close) => (
            <BoardDetail
              source={feed.source}
              id={boardDetail.id}
              name={boardDetail.name}
              cover={boardDetail.cover}
              initialScrollToInfo={boardScrollInfo}
              /* Home board card: play-all only, same as above */
              hideCollect
              onBack={close}
            />
          )}
        </SlideInFromRight>
      ) : null}
      {detail ? (
        <SlideInFromRight onClosed={() => setDetail(null)}>
          {(close) => (
            <SonglistDetail
              info={cardDetailInfo}
              onBack={close}
              initialScrollToInfo={detailScrollInfo}
              /* Home single-song card: play-all only, no collect (user 2026-11-05) */
              hideCollect
              useLocalData
              localMusics={detail.songs as unknown as LX.Music.MusicInfoOnline[]}
            />
          )}
        </SlideInFromRight>
      ) : null}
      <StylizedRecModal
        visible={stylizedVisible}
        onClose={() => setStylizedVisible(false)}
        onConfirm={handleConfirmStylized}
      />
      <RoamModal
        visible={roamVisible}
        value={roamSelection}
        onClose={() => setRoamVisible(false)}
        onConfirm={(selection) => void handleConfirmRoam(selection)}
      />
    </>
  )
}

const Cover = memo(
  ({ url, w, h, radius }: { url?: string; w: number; h: number; radius: number }) => {
    const theme = useTheme()
    const surface = useSurface()
    const [failed, setFailed] = useState(false)
    useEffect(() => {
      setFailed(false)
    }, [url])
    const borderColor = theme.isDark ? 'rgba(245,242,235,0.10)' : 'rgba(25,24,21,0.08)'
    return (
      <View
        style={{
          width: w,
          height: h,
          borderRadius: radius,
          borderWidth: 1,
          borderColor,
          overflow: 'hidden',
          backgroundColor: surface.surface,
        }}
      >
        <Image
          url={!url || failed ? undefined : url}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%' }}
        />
      </View>
    )
  }
)

export default memo(HomePage)
