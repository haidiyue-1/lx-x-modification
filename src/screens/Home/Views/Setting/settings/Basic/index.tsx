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
        {isHorizontalMode ? <SidebarDisplay /> : null}
        <FontSize />
        <SubSectionHeading title={t('setting_online_platform_visibility')} />
        <OnlinePlatformVisibility />
      </Section>
    </>
  )
})
