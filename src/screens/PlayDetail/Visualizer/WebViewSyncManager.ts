import { MUSIC_TOGGLE_MODE } from '@/config/constant'
import { updateSetting } from '@/core/common'
import AsyncStorage from '@react-native-async-storage/async-storage'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { lxmHeadlessServer } from '@/core/visualizer/LxmHeadlessServer'
import { recordExternalPlay } from '@/core/init/player/playStats'
import { pause, play as resumeNativePlay } from '@/core/player/player'
import { getPosition, setCurrentTime } from '@/plugins/player'
import { webPlayerLog } from '@/utils/webPlayerLog'

export type PlayMode = 'listLoop' | 'singleLoop' | 'random' | 'list' | 'none'
type SyncCallback = (type: string, data: any) => void

export class WebViewSyncManager {
  private syncCallbacks: SyncCallback[] = []
  private isSwitchingTrack = false
  private lastSwitchTime = 0
  private expectedSongId = ''
  private pollTimer: ReturnType<typeof setTimeout> | null = null
  private playlist: Array<{ id: string; title: string; artist: string; index: number }> = []
  private currentIndex = -1
  private playMode: PlayMode = 'listLoop'
  private dispatchLock = false
  private pendingDispatch = false
  private switchSafetyTimer: ReturnType<typeof setTimeout> | null = null
  private nativePausedByWeb = false
  // 进入可视化页时原生播放器的位置/播放状态：Web 播放器从这里接着播，不再从头开始
  private entryPosition = 0
  private entryPositionReady: Promise<void> = Promise.resolve()
  private entryWasPlaying = false
  private consumedEntryPosition = false
  // Web 播放器上报的最新进度：退出时用它把原生播放器拉回同一进度
  private webPosition = 0
  private webDuration = 0
  // 退出可视化页时：向 Web 请求即时进度，拿到后回写原生并继续退出
  private exitProgressCallback: (() => void) | null = null

  // 800ms 太长：快速点下一首会被整段吞掉；300ms 足够防抖又不影响手感
  private static SWITCH_DEBOUNCE_MS = 300
  private static POLL_INTERVAL = 100
  private static POLL_TIMEOUT = 4000

  constructor(webViewRef: React.RefObject<any>) {
    lxmHeadlessServer.setWebViewRef(webViewRef)
    this.loadPlayMode()
  }

  addSyncCallback(cb: SyncCallback) {
    this.syncCallbacks.push(cb)
  }

  activate() {
    webPlayerLog('takeover', 'web_player_active, taking over native playback')
    this.entryWasPlaying = !!playerState.isPlay
    /*
      必须在 takeoverNativePlayback() 之前读位置：暂停之后部分音频内核会把 position 归零。
      同时把这个 Promise 存下来，dispatch 里 await 它 —— 否则第一首歌可能在位置读回来之前
      就发出了 loadAndPlay，startAt 永远是 0，进度还是衔接不上。
    */
    this.entryPositionReady = getPosition()
      .then((pos) => {
        this.entryPosition = Number(pos) || 0
        webPlayerLog('takeover', 'entry_position_captured', { position: this.entryPosition })
      })
      .catch(() => {
        this.entryPosition = 0
      })
    this.takeoverNativePlayback()
  }

  private takeoverNativePlayback() {
    if (this.nativePausedByWeb) return
    this.nativePausedByWeb = true
    webPlayerLog('takeover', 'native_player_paused (avoid double audio)')
    pause().catch(() => {
      webPlayerLog('takeover', 'pause_native_player_error', {})
    })
  }

  private releaseNativePlayback() {
    if (!this.nativePausedByWeb) return
    this.nativePausedByWeb = false
    webPlayerLog('takeover', 'release_takeover (control back to native, stay paused)')
  }

  deactivate() {
    this.isSwitchingTrack = false
    this.expectedSongId = ''
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
    if (this.switchSafetyTimer) {
      clearTimeout(this.switchSafetyTimer)
      this.switchSafetyTimer = null
    }
  }

  private canSwitchTrack() {
    if (this.isSwitchingTrack) return false
    if (Date.now() - this.lastSwitchTime < WebViewSyncManager.SWITCH_DEBOUNCE_MS) return false
    return true
  }

  private getCurrentUIId() {
    return (playerState.playMusicInfo as any)?.musicInfo?.id || ''
  }

  private markSwitchStart(id: string) {
    this.isSwitchingTrack = true
    this.lastSwitchTime = Date.now()
    this.expectedSongId = id
    // 兜底：任何异常路径都不能让 isSwitchingTrack 永久卡死（否则之后所有切歌都被 canSwitchTrack 拒绝）
    if (this.switchSafetyTimer) clearTimeout(this.switchSafetyTimer)
    this.switchSafetyTimer = setTimeout(() => {
      if (this.isSwitchingTrack) {
        webPlayerLog('switch', 'switch_safety_timeout, force_release', { id })
        this.markSwitchEnd()
        this.dispatch()
      }
    }, WebViewSyncManager.POLL_TIMEOUT + 1500)
  }
  private markSwitchEnd() {
    this.isSwitchingTrack = false
    this.expectedSongId = ''
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
    if (this.switchSafetyTimer) {
      clearTimeout(this.switchSafetyTimer)
      this.switchSafetyTimer = null
    }
  }

  private async switchToTrack(newIndex: number) {
    const listId = playerState.playMusicInfo?.listId
    // 关键修复：不再依赖 this.playlist（它可能还没被 dispatch 填充，导致歌单里点歌永远无效）。
    // 直接从真实播放列表按 index 取项，确保刚进页面、还没 dispatch 时点歌也能切。
    const { getListMusicSync } = await import('@/utils/listManage')
    const realList = getListMusicSync(listId || '') || []
    const rawItem = realList[newIndex]
    const itemId = String(rawItem?.id ?? this.playlist[newIndex]?.id ?? '')
    const itemTitle = rawItem?.name || rawItem?.title || this.playlist[newIndex]?.title || ''
    if (!listId || !rawItem) {
      webPlayerLog('switch', 'switch_abort_no_item', { newIndex, listId, realLen: realList.length })
      return
    }
    this.lastDispatchedId = ''
    this.markSwitchStart(itemId)
    webPlayerLog('switch', 'switch_to_list_item', { newIndex, id: itemId, title: itemTitle })
    try {
      const { playListHeadlessServer } = await import('@/core/player/player')
      await playListHeadlessServer(listId, newIndex)
      this.currentIndex = newIndex
      this.pollDataReady(itemId)
    } catch (e: any) {
      webPlayerLog('switch', 'switch_failed', { error: e?.message })
      this.markSwitchEnd()
    }
  }

  private lastDispatchedId = ''

  private pollDataReady(expectedId: string) {
    if (this.lastDispatchedId === expectedId) return
    if (this.pollTimer) clearTimeout(this.pollTimer)
    const t0 = Date.now()
    const poll = () => {
      const uiId = this.getCurrentUIId()
      // 用 String 比较：列表 id 可能是数字，getCurrentUIId 返回的可能是字符串，严格相等会永远不匹配
      if (String(uiId) === String(expectedId)) {
        this.markSwitchEnd()
        this.lastDispatchedId = expectedId
        setTimeout(() => this.dispatch(), 100)
        return
      }
      if (Date.now() - t0 > WebViewSyncManager.POLL_TIMEOUT) {
        this.markSwitchEnd()
        this.lastDispatchedId = expectedId
        webPlayerLog('sync', 'poll_timeout, force_dispatch', {})
        this.dispatch()
        return
      }
      this.pollTimer = setTimeout(poll, WebViewSyncManager.POLL_INTERVAL)
    }
    this.pollTimer = setTimeout(poll, WebViewSyncManager.POLL_INTERVAL)
  }

  onTrackChanged() {
    if (this.isSwitchingTrack) return
    const id = this.getCurrentUIId()
    if (id) this.pollDataReady(id)
  }

  setReady(ready: boolean) {
    lxmHeadlessServer.setReady(ready)
    if (ready) this.syncCallbacks.forEach((cb) => cb('ready', {}))
  }

  private getPlaylistLength(): number {
    if (this.playlist.length > 0) return this.playlist.length
    try {
      const listId = playerState.playMusicInfo?.listId
      const { getListMusicSync } = require('@/utils/listManage')
      return (getListMusicSync(listId || '') || []).length
    } catch {
      return 0
    }
  }

  private getNextIndex(direction: 'next' | 'prev', isAutoToggle = false): number {
    const len = this.getPlaylistLength()
    if (len === 0) return -1
    if (direction === 'prev') return (this.currentIndex - 1 + len) % len
    switch (this.playMode) {
      case 'singleLoop':
        if (isAutoToggle) return this.currentIndex
        return (this.currentIndex + 1) % len
      case 'random': {
        if (len <= 1) return 0
        let next: number
        do {
          next = Math.floor(Math.random() * len)
        } while (next === this.currentIndex)
        return next
      }
      case 'list':
        return this.currentIndex + 1 < len ? this.currentIndex + 1 : -1
      case 'listLoop':
      default:
        return (this.currentIndex + 1) % len
    }
  }

  handleWebViewMessage(event: any) {
    try {
      const data = JSON.parse(event.nativeEvent.data)
      webPlayerLog('web_to_rn', data.type, data.type === 'log' ? (data.message ?? data) : data)
      switch (data.type) {
        case 'ready':
          this.setReady(true)
          break
        case 'playbackState':
          webPlayerLog('playback_state', 'web_reported_playback_state', {
            playing: data.playing,
            paused: data.paused,
            ended: data.ended,
          })
          if (!this.isSwitchingTrack && data.ended) this.handleEnded()
          break
        case 'prev': {
          if (this.canSwitchTrack()) {
            const i = this.getNextIndex('prev')
            webPlayerLog('switch', 'web_request_prev', { index: i })
            if (i >= 0) this.switchToTrack(i)
          }
          break
        }
        case 'next': {
          if (this.canSwitchTrack()) {
            const i = this.getNextIndex('next')
            webPlayerLog('switch', 'web_request_next', { index: i })
            if (i >= 0) this.switchToTrack(i)
          }
          break
        }
        case 'playFromList':
          if (data.index != null && this.canSwitchTrack()) {
            webPlayerLog('switch', 'web_request_play_index', { index: data.index })
            this.switchToTrack(data.index)
          }
          break
        case 'playMode':
          this.setPlayMode(data.mode || 'listLoop')
          break
        case 'progress':
          // Web 每秒上报一次进度；退出时这条是 requestProgress 的应答，回写后立即放行退出
          this.webPosition = Number(data.currentTime) || 0
          this.webDuration = Number(data.duration) || 0
          webPlayerLog('sync', 'progress_reported', {
            currentTime: this.webPosition,
            exit: !!data.exit,
          })
          if (data.exit && this.exitProgressCallback) {
            const cb = this.exitProgressCallback
            this.exitProgressCallback = null
            this.syncProgressBackToNative()
            cb()
          }
          break
        case 'needTrackData':
          if (!this.isSwitchingTrack) {
            this.dispatch()
          }
          break
        case 'exitSync':
          this.deactivate()
          webPlayerLog('sync', 'web_request_exit_sync')
          break
        case 'rendered':
          webPlayerLog('render', 'web_reported_render', {
            ok: data.ok,
            reason: data.reason,
            w: data.w,
            h: data.h,
          })
          break
        case 'log':
          break
        default:
          webPlayerLog('web_to_rn', `unknown_message_type: ${data.type}`)
      }
      this.syncCallbacks.forEach((cb) => cb(data.type, data))
    } catch (e: any) {
      webPlayerLog('web_to_rn', 'message_parse_failed', {
        error: e?.message,
        raw: event?.nativeEvent?.data,
      })
    }
  }

  private handleEnded() {
    if (!this.canSwitchTrack()) return
    if (settingState.setting['player.togglePlayMethod'] === MUSIC_TOGGLE_MODE.none) {
      webPlayerLog('playback_state', 'auto_switch_disabled, stop after current track')
      return
    }
    const i = this.getNextIndex('next', true)
    webPlayerLog('playback_state', 'track_ended_naturally, auto_next', { nextIndex: i })
    if (i >= 0) this.switchToTrack(i)
  }

  private async dispatch() {
    if (this.dispatchLock) {
      // 不再直接丢弃：记下来，等当前 dispatch 完后再补一次，避免连续切歌被吞
      this.pendingDispatch = true
      return
    }
    this.dispatchLock = true
    try {
      const pMusicInfo = (playerState.playMusicInfo as any)?.musicInfo
      if (!pMusicInfo) {
        webPlayerLog('sync', 'no_current_track, abort_dispatch')
        return
      }
      const uiId = String(pMusicInfo.id || '')
      if (this.expectedSongId && uiId !== String(this.expectedSongId)) {
        webPlayerLog('sync', 'track_id_mismatch, skip', {
          expected: this.expectedSongId,
          actual: uiId,
        })
        return
      }

      this.takeoverNativePlayback()

      webPlayerLog('sync', 'fetch_url_and_lyric_start', {
        id: uiId,
        name: pMusicInfo.name,
        source: pMusicInfo.source,
        singer: pMusicInfo.singer,
      })
      // 加载速度优化：只等 URL（音频起播的关键路径），歌词异步补齐，不再阻塞播放
      const url = await lxmHeadlessServer.getSongUrl()
      if (!url) {
        webPlayerLog('sync', 'get_url_failed, try_next', {})
        const { playNext } = await import('@/core/player/player')
        void playNext(true)
        return
      }

      const list = await lxmHeadlessServer.getPlaylist()
      this.playlist = list
      // 关键修复：用 id 匹配而非歌名，重名/带后缀的歌不会算错位置
      this.currentIndex = list.findIndex((i) => String(i.id) === String(uiId))
      if (this.currentIndex < 0) this.currentIndex = 0

      void recordExternalPlay(
        pMusicInfo as LX.Music.MusicInfo,
        'web',
        this.parseInterval(pMusicInfo.interval)
      )

      // 先用空歌词让画面/音频立刻起来，歌词拿到后再单独推给 WebView
      /*
        进入可视化页时原生播放器可能已经播到一半：把它的位置作为 startAt 传给 Web 播放器，
        让画面和声音接着原进度走。只有本次进页面后的第一首歌需要这样做，
        之后在可视化页里切歌都从 0 开始（否则每首都从上一首的位置起播）。
      */
      await this.entryPositionReady
      const startAt = this.consumedEntryPosition ? 0 : this.entryPosition
      if (!this.consumedEntryPosition) {
        this.consumedEntryPosition = true
        webPlayerLog('sync', 'apply_entry_position', { startAt })
      }
      lxmHeadlessServer.send('loadAndPlay', {
        id: uiId,
        title: pMusicInfo.name || '',
        singer: pMusicInfo.singer || '',
        url,
        pic: pMusicInfo.meta?.picUrl || '',
        duration: this.parseInterval(pMusicInfo.interval),
        album: pMusicInfo.meta?.albumName || '',
        lrc: '',
        startAt,
      })
      lxmHeadlessServer.send('play', {})
      if (list.length > 0) {
        lxmHeadlessServer.send('loadPlaylist', { list, currentIndex: this.currentIndex })
      }
      lxmHeadlessServer.send('playMode', { mode: this.playMode })

      // 歌词异步加载，拿到后仅当还是同一首歌才推送，避免切歌后旧歌词串台
      lxmHeadlessServer.getLrc().then((lrc) => {
        const nowId = String((playerState.playMusicInfo as any)?.musicInfo?.id || '')
        if (lrc && nowId === uiId) {
          lxmHeadlessServer.send('lrc', { lrc })
        }
      })
    } finally {
      this.dispatchLock = false
      if (this.pendingDispatch) {
        this.pendingDispatch = false
        setTimeout(() => this.dispatch(), 50)
      }
    }
  }

  async setPlayMode(mode: PlayMode) {
    this.playMode = mode
    webPlayerLog('play_mode', 'set_play_mode', { mode })
    try {
      await AsyncStorage.setItem('viz_play_mode', mode)
      const map: Record<string, string> = {
        singleLoop: MUSIC_TOGGLE_MODE.singleLoop,
        random: MUSIC_TOGGLE_MODE.random,
        list: MUSIC_TOGGLE_MODE.list,
      }
      await updateSetting({ 'player.togglePlayMethod': map[mode] || MUSIC_TOGGLE_MODE.listLoop })
      lxmHeadlessServer.send('playMode', { mode })
    } catch {}
  }

  private async loadPlayMode() {
    try {
      const s = await AsyncStorage.getItem('viz_play_mode')
      if (s && ['listLoop', 'singleLoop', 'random', 'list'].includes(s))
        this.playMode = s as PlayMode
    } catch {}
  }

  private parseInterval(s: string | null | undefined): number {
    if (!s || typeof s !== 'string') return 0
    const p = s.split(':')
    return p.length === 2 ? (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0) : 0
  }

  /**
   * 退出前主动向 Web 请求一次即时进度。
   * 不做这件事的话，只能依赖每秒一次的 timeupdate 上报，而 unmount 时 WebView 可能已销毁，
   * 最后一段进度到不了 RN，退出后原生播放器就停在进入时的位置（表现为「没同步」）。
   */
  captureProgressBeforeExit(onDone: () => void) {
    this.exitProgressCallback = onDone
    try {
      lxmHeadlessServer.send('requestProgress', {})
    } catch {}
    // 兜底：Web 没回包也不能把用户卡在页面里。
    // 关键：这里必须用每秒上报上来的 webPosition 主动回写一次原生进度，
    // 否则 requestProgress 若因 isReady=false 被塞进 pendingMessages 而没发出，
    // web 应答永远不到，退出就只剩 pop、原生停在进入时的位置（进度没同步）。
    setTimeout(() => {
      if (this.exitProgressCallback) {
        const cb = this.exitProgressCallback
        this.exitProgressCallback = null
        this.syncProgressBackToNative()
        webPlayerLog('sync', 'request_progress_timeout, sync_from_last_report and exit', {
          webPosition: this.webPosition,
        })
        cb()
      }
    }, 250)
  }

  /**
   * 退出可视化页时把 Web 播放器的进度交还给原生播放器。
   * 之前两端各播各的：Web 从 0 开始、原生停在进入时的位置，退出后听感上「跳回原处」。
   */
  /** 退出兜底用：Web 每秒上报的最新进度（最多差 1 秒）。 */
  getLatestWebPosition(): number {
    return this.webPosition
  }

  /** 把 Web 侧进度交还给原生播放器，并按需恢复播放。 */
  applyExitProgress(pos: number) {
    if (!(pos > 0.5)) return
    webPlayerLog('sync', 'sync_progress_back_to_native', {
      position: pos,
      duration: this.webDuration,
    })
    // seekTo 的 promise resolve 不代表进度真的落地：退出转场期间 TrackPlayer 可能
    // 还没处理完就换页，进度被覆盖。这里 seek 后复查真实位置，不对就延迟重试。
    const doSeek = (p: number, retry: number) => {
      void setCurrentTime(p)
        .then(async () => {
          // 关键：seekTo 只改 TrackPlayer 内部位置；暂停态下底部播放器的进度 store
          // 不跑定时器，UI 会停在进入可视化前的位置。主动同步一次进度 store，
          // 底部播放器（含 mini player / MediaSession）才会显示 web 端的新进度。
          global.app_event.setProgress(p)
          let cur = 0
          try { cur = Number(await getPosition()) || 0 } catch {}
          if (retry < 3 && Math.abs(cur - p) > 2) {
            await new Promise((r) => setTimeout(r, 250))
            doSeek(p, retry + 1)
          }
        })
        .catch((e: any) => {
          webPlayerLog('sync', 'sync_progress_back_failed', { error: e?.message })
        })
    }
    doSeek(pos, 0)
    if (this.entryWasPlaying) {
      void resumeNativePlay()
    }
    this.webPosition = 0
  }

  private syncProgressBackToNative() {
    this.applyExitProgress(this.webPosition)
  }

  destroy() {
    this.deactivate()
    this.releaseNativePlayback()
    this.syncProgressBackToNative()
    webPlayerLog('sync', 'destroy', {})
    try {
      lxmHeadlessServer.send('exitSync', {})
    } catch {}
    this.syncCallbacks = []
    this.playlist = []
    this.lastDispatchedId = ''
  }
}
