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
import ControlPosition from './ControlPosition'
import SidebarDisplay from './SidebarDisplay'
import OnlinePlatformVisibility from './OnlinePlatformVisibility'
import { useI18n } from '@/lang/i18n'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section title={t('setting_basic')}>
        <SplitLeaderboard />
        <IsAlwaysKeepStatusbarHeight />
        <IsUseSystemFileSelector />
        <IsStartupAutoPlay />
        <IsStartupPushPlayDetailScreen />
        <IsHomePageScroll />
        <ShowSidebarFooter />
        <Language />
        <ShareType />
        <LandscapeMode />
        <DrawerLayoutPosition />
        <ControlPosition
          settingKey="common.homeChipPosition"
          label={t('setting_home_chip_position')}
        />
        <ControlPosition
          settingKey="common.searchBoxPosition"
          label={t('setting_search_box_position')}
        />
        <ControlPosition
          settingKey="common.myAccountCardPosition"
          label={t('setting_account_card_position')}
        />
        <SidebarDisplay />
        <FontSize />
        <SubSectionHeading title={t('setting_online_platform_visibility')} />
        <OnlinePlatformVisibility />
      </Section>
    </>
  )
})
