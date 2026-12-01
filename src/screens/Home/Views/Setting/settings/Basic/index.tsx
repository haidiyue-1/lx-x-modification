import { memo } from 'react'

import Section from '../../components/Section'
import SubSectionHeading from '../../components/SubSectionHeading'
import Language from './Language'
import FontSize from './FontSize'
import ShareType from './ShareType'
import SplitLeaderboard from './SplitLeaderboard'
import IsAlwaysKeepStatusbarHeight from './IsAlwaysKeepStatusbarHeight'
import IsUseSystemFileSelector from './IsUseSystemFileSelector'
import IsStartupAutoPlay from './IsStartupAutoPlay'
import IsStartupPushPlayDetailScreen from './IsStartupPushPlayDetailScreen'
import IsHomePageScroll from './IsHomePageScroll'
import ShowSidebarFooter from './ShowSidebarFooter'
import LandscapeMode from './LandscapeMode'
import DrawerLayoutPosition from './DrawerLayoutPosition'
import SidebarDisplay from './SidebarDisplay'
import OnlinePlatformVisibility from './OnlinePlatformVisibility'
import { useI18n } from '@/lang/i18n'
import { useHorizontalMode } from '@/utils/hooks'

export default memo(() => {
  const t = useI18n()
  // The portrait layout replaced the side drawer with the bottom tab bar, so
  // drawer/sidebar-only switches have no visible effect there. Landscape still
  // uses the Aside sidebar and keeps them.
  const isHorizontalMode = useHorizontalMode()

  return (
    <>
      <Section title={t('setting_basic')}>
        <SplitLeaderboard />
        <IsAlwaysKeepStatusbarHeight />
        <IsUseSystemFileSelector />
        <IsStartupAutoPlay />
        <IsStartupPushPlayDetailScreen />
        <IsHomePageScroll />
        {isHorizontalMode ? <ShowSidebarFooter /> : null}
        <Language />
        <ShareType />
        <LandscapeMode />
        {isHorizontalMode ? <DrawerLayoutPosition /> : null}
        {/* 页面显示开关在竖屏同样必须可改：竖屏用的是底栏分页，
            但开关对应的就是这些分页本身，曾经只在横屏渲染，
            导致竖屏关掉某页后再也没有入口把它打开（备份恢复尤其明显）。 */}
        <SidebarDisplay />
        <FontSize />
        <SubSectionHeading title={t('setting_online_platform_visibility')} />
        <OnlinePlatformVisibility />
      </Section>
    </>
  )
})
