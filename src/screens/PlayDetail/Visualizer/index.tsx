import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { View, StatusBar, BackHandler } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { usePlayMusicInfo } from '@/store/player/hook'
import { setComponentId, removeComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { createStyle } from '@/utils/tools'
import { WebViewSyncManager } from './WebViewSyncManager'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { webPlayerLog } from '@/utils/webPlayerLog'
import { resetOrientationAfterVisualizer } from '@/navigation/navigation'

const WEBVIEW_ASSETS = 'file:///android_asset/sonic-topography/index.html'

const RENDER_DETECT_SCRIPT = `
(function(){
  var done = false;
  var start = Date.now();
  function check(){
    if (done) return;
    // ⚠️ 必须用【独立探针 canvas】检测 WebGL，绝不调用 Web 播放器自身 canvas.getContext——
    // 同一 canvas 上 webgl1/webgl2 上下文互斥，抢先占用会让 sonic-topography 创建上下文返回
    // null 而进入错误循环、地形永远渲染不出来（即「界面不渲染」的根因）。
    var probe = document.createElement('canvas');
    var gl = null;
    try { gl = probe.getContext('webgl') || probe.getContext('experimental-webgl'); } catch(e){}
    var c = document.querySelector('canvas');
    var hasCanvas = !!(c && c.width > 0 && c.height > 0);
    if (gl && hasCanvas) {
      done = true;
      try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'rendered', ok:true, w:c.width, h:c.height})); } catch(e){}
      return;
    }
    if (Date.now() - start > 6000) {
      done = true;
      var reason = !gl ? 'webgl-unavailable' : 'no-canvas';
      try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'rendered', ok:false, reason:reason})); } catch(e){}
      return;
    }
    setTimeout(check, 200);
  }
  check();
})();
`

export default memo(({ componentId }: { componentId: string }) => {
  const webViewRef = useRef<WebView>(null)
  const syncRef = useRef<WebViewSyncManager | null>(null)
  const [ready, setReady] = useState(false)
  const [jsReady, setJsReady] = useState(false)
  const playMusicInfo = usePlayMusicInfo()
  const lastTrackRef = useRef('')
  const keptAwakeByThisRef = useRef(false)
  // 卸载 cleanup 只执行一次；重复 destroy 会重复走原生桥
  const disposedRef = useRef(false)

  useEffect(() => {
    webPlayerLog('page', 'web_player_page_open', { componentId })
    setComponentId(COMPONENT_IDS.visualizer, componentId)
    return () => {
      removeComponentId(componentId)
    }
  }, [componentId])

  useEffect(() => {
    if (!(global as any).lx?.isScreenKeepAwake) {
      screenkeepAwake()
      keptAwakeByThisRef.current = true
    }
    return () => {
      if (keptAwakeByThisRef.current) {
        screenUnkeepAwake()
        keptAwakeByThisRef.current = false
      }
    }
  }, [])

  useEffect(() => {
    syncRef.current = new WebViewSyncManager(webViewRef)
    syncRef.current.activate()
    return () => {
      if (disposedRef.current) return
      disposedRef.current = true
      const sync = syncRef.current
      syncRef.current = null
      webPlayerLog('page', 'page_unmount, defer release after transition')
      // 卸载阶段不要做同步原生调用：injectJavaScript / destroy 都走 JS→原生桥，
      // 放在这里会占住转场第一帧。推迟到下一轮事件循环，让 pop 动画先跑起来。
      setTimeout(() => {
        try {
          webViewRef.current?.injectJavaScript('window.pauseAudio&&window.pauseAudio()')
        } catch {}
        try {
          sync?.destroy()
        } catch {}
      }, 0)
    }
  }, [])

  useEffect(() => {
    const onBackPress = () => {
      webPlayerLog('page', 'user_back, pause web first, sync progress then pop')
      let popped = false
      const sync = syncRef.current

      // 双音根因：退出时原生播放器会被 applyExitProgress 恢复播放，而 WebView 里的音频
      // 原来要等组件卸载（setTimeout 0）才 injectJavaScript pauseAudio，时机太晚，
      // 于是两端同时响。这里在按返回的第一时间就暂停 web 音频。
      try {
        webViewRef.current?.injectJavaScript('window.pauseAudio&&window.pauseAudio()')
      } catch {}

      // 先同步进度，再退出。所有路径都保证「先 seek 再 pop」，且只同步一次。
      const exitWith = (pos: number) => {
        if (popped) return
        popped = true
        sync?.applyExitProgress(pos)
        Navigation.pop(componentId)
        setTimeout(() => resetOrientationAfterVisualizer(), 50)
      }

      // 兜底：用每秒上报上来的进度（一定能同步，最多差 1 秒）。
      // 给 evaluateJavaScript 留 500ms；超时或失败就走这个。
      const fallbackTimer = setTimeout(() => {
        exitWith(sync?.getLatestWebPosition() ?? 0)
      }, 500)

      // 精确值：直接读 WebView 里的实时进度；读到后清掉兜底定时器，
      // 用精确值再 seek 一次（exitWith 内部 applyExitProgress 不重复 pop）。
      try {
        webViewRef.current
          ?.evaluateJavaScript(
            '(function(){try{return String(window.__getVizTime?window.__getVizTime():0)}catch(e){return "0"}})()'
          )
          ?.then((v: string) => {
            clearTimeout(fallbackTimer)
            const p = Number(v) || 0
            webPlayerLog('sync', 'evaluate_exit_position', { position: p })
            if (p > 0.5) {
              // pop 还没发生：直接用精确值同步并退出
              if (!popped) exitWith(p)
            } else {
              exitWith(sync?.getLatestWebPosition() ?? 0)
            }
          })
          ?.catch(() => {
            clearTimeout(fallbackTimer)
            exitWith(sync?.getLatestWebPosition() ?? 0)
          })
      } catch {
        clearTimeout(fallbackTimer)
        exitWith(sync?.getLatestWebPosition() ?? 0)
      }
      return true
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress)
    return () => sub.remove()
  }, [componentId])

  useEffect(() => {
    if (!ready || !jsReady) return
    syncRef.current?.setReady(true)
    const t1 = setTimeout(() => syncRef.current?.onTrackChanged(), 500)
    return () => {
      clearTimeout(t1)
    }
  }, [ready, jsReady])

  useEffect(() => {
    if (!ready || !jsReady || !playMusicInfo) return
    const key = `${playMusicInfo.musicInfo?.name || ''}_${playMusicInfo.musicInfo?.singer || ''}`
    if (key !== lastTrackRef.current && key !== '_') {
      lastTrackRef.current = key
      setTimeout(() => syncRef.current?.onTrackChanged(), 100)
    }
  }, [playMusicInfo, ready, jsReady])

  const onMsg = useCallback((e: WebViewMessageEvent) => {
    syncRef.current?.handleWebViewMessage(e)
  }, [])
  const onLoadEnd = useCallback(() => {
    setReady(true)
  }, [])
  const onReady = useCallback(() => setJsReady(true), [])

  useEffect(() => {
    syncRef.current?.addSyncCallback((t) => {
      if (t === 'ready') onReady()
    })
  }, [onReady])

  return (
    <View style={s.root}>
      <StatusBar hidden />
      <WebView
        ref={webViewRef}
        source={{ uri: WEBVIEW_ASSETS, headers: { 'Cache-Control': 'no-cache' } }}
        style={s.wv}
        onMessage={onMsg}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        automaticallyAdjustContentInsets={false}
        mixedContentMode="always"
        originWhitelist={['*']}
        allowFileAccess
        allowUniversalAccessFromFileURLs
        onLoadEnd={onLoadEnd}
        setWebContentsDebuggingEnabled
        androidLayerType="hardware"
        injectedJavaScript={RENDER_DETECT_SCRIPT}
      />
    </View>
  )
})

const s = createStyle({ root: { flex: 1, backgroundColor: '#000' }, wv: { flex: 1 } })
