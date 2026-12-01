import announcementData from '../../publish/announcement.json'
import { fetchViaAccel, rawFileUrl } from '@/utils/githubAccel'

// Debug mode: use the bundled publish/announcement.json and always show it.
// Release mode: fetch the remote announcement and de-duplicate by announcementId.
export const DEBUG_MODE = false

const announcementUrl = rawFileUrl('publish/announcement.json')

export const getAnnouncementInfo = async () => {
  if (DEBUG_MODE) {
    return { ...announcementData }
  }

  // 公告只认本分支仓库（已指向 haidiyue-1/lx-x-modification 的当前分支）。
  // 远端不可用时回落到随包内置的修改版公告，绝不回落到上游原版公告。
  try {
    const info = await fetchViaAccel(
      announcementUrl,
      (data) => data != null && data.announcementId != null
    )
    if (info?.announcementId) return info
  } catch (err) {
    console.warn('[Announcement] remote fetch failed, fallback to bundled:', err?.message || err)
  }

  return { ...announcementData }
}
