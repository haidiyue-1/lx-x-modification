import { useEffect, useSyncExternalStore } from 'react'

export type BgPreviewKey = 'bg-opacity' | 'bg-blur'

/*
  Live preview for the two background sliders.

  The rendered background reads `theme['bg-opacity']` / `theme['bg-blur']`, and both are
  baked into the active theme by `buildActiveThemeColors()`. Rebuilding the theme is
  asynchronous (it re-reads user themes from disk), so doing it on every slider frame
  both stutters and would make the value jump back for a frame on release.

  While the finger is down the value therefore lives here instead: a tiny external store
  that only the background layers subscribe to. The setting is still written once, on
  release. The override is kept after the release as well, until the rebuilt theme
  reports the same number (`useEffectiveBgNum` drops it then), so the background never
  snaps back to the old value while the theme is still being rebuilt. A timeout clears
  it in case the theme ends up with a different number (e.g. a theme-level override).
*/
const preview: { 'bg-opacity'?: number; 'bg-blur'?: number } = {}

const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const notifyListeners = () => {
  listeners.forEach((listener) => {
    listener()
  })
}

/*
  Every blur value change makes the native side rebuild the blurred bitmap, which is the
  expensive half of the pair, so its notifications are capped. Opacity is a plain style
  prop and is applied on every frame.
*/
const BLUR_NOTIFY_INTERVAL = 80
let lastBlurNotifyAt = 0
let blurTimer: ReturnType<typeof setTimeout> | null = null

/** How long a released override may outlive the release while the theme is rebuilt. */
const RELEASE_TIMEOUT = 4000
const releaseTimers: Partial<Record<BgPreviewKey, ReturnType<typeof setTimeout>>> = {}

const clearReleaseTimer = (key: BgPreviewKey) => {
  const timer = releaseTimers[key]
  if (!timer) return
  clearTimeout(timer)
  delete releaseTimers[key]
}

const notify = (key: BgPreviewKey) => {
  if (key === 'bg-opacity') {
    notifyListeners()
    return
  }
  const wait = BLUR_NOTIFY_INTERVAL - (Date.now() - lastBlurNotifyAt)
  if (wait <= 0) {
    lastBlurNotifyAt = Date.now()
    notifyListeners()
    return
  }
  if (blurTimer) return
  blurTimer = setTimeout(() => {
    blurTimer = null
    lastBlurNotifyAt = Date.now()
    notifyListeners()
  }, wait)
}

/** Set a live value, or pass `null` to drop the override for that key. */
export const setBgPreview = (key: BgPreviewKey, value: number | null) => {
  clearReleaseTimer(key)
  if (value == null) {
    if (preview[key] == null) return
    delete preview[key]
  } else {
    if (preview[key] === value) return
    preview[key] = value
  }
  notify(key)
}

/**
 * The drag ended. Keep showing the last value until the theme catches up, but never
 * longer than RELEASE_TIMEOUT — after that the theme is the only source of truth again.
 */
export const endBgPreviewDrag = (key: BgPreviewKey) => {
  if (preview[key] == null) return
  clearReleaseTimer(key)
  releaseTimers[key] = setTimeout(() => {
    delete releaseTimers[key]
    if (preview[key] == null) return
    delete preview[key]
    notifyListeners()
  }, RELEASE_TIMEOUT)
}

export const clearBgPreview = () => {
  clearReleaseTimer('bg-opacity')
  clearReleaseTimer('bg-blur')
  if (preview['bg-opacity'] == null && preview['bg-blur'] == null) return
  delete preview['bg-opacity']
  delete preview['bg-blur']
  notifyListeners()
}

const useBgPreviewValue = (key: BgPreviewKey): number | undefined =>
  useSyncExternalStore(
    subscribe,
    () => preview[key],
    () => preview[key]
  )

/**
 * Value the background should render: the live preview while the slider is being dragged
 * (and briefly after), otherwise the theme value. Once the rebuilt theme reports the
 * dragged value the override is dropped, so it can never shadow a later theme change.
 */
export const useEffectiveBgNum = (key: BgPreviewKey, themeValue: number): number => {
  const previewValue = useBgPreviewValue(key)
  useEffect(() => {
    if (previewValue != null && previewValue === themeValue) setBgPreview(key, null)
  }, [key, previewValue, themeValue])
  return previewValue != null ? previewValue : themeValue
}
