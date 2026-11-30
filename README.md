<h1 align="center">⚠️ 本仓库的改动由 AI 完成 ⚠️</h1>

<p align="center"><b>本仓库相对上游的改动（缺陷修复与功能恢复）全部由 AI 完成，未经过人工逐行审查。<br>请自行评估后再使用；如发现问题，欢迎提 Issue。</b></p>

---

<p align="center"><img width="150" src="./doc/images/icon.png" alt="LX-X Music"></p>

<h1 align="center">LX-X Music 移动版</h1>

<p align="center">
  <a href="https://github.com/haidiyue-1/lx-x-modification/releases"><img src="https://img.shields.io/github/v/release/haidiyue-1/lx-x-modification" alt="Release"></a>
  <img src="https://img.shields.io/badge/React%20Native-0.73.11-61dafb" alt="React Native">
  <img src="https://img.shields.io/badge/Android-API%2021%2B-3ddc84" alt="Android">
</p>

<p align="center">一个基于 React Native 开发的 Android 音乐软件</p>

本项目在 lx-music-mobile 与 lx-netease-music-mobile 的基础上继续改造，接入少量功能。

> **测试分支 `ui-preview`（UI 大改）**：把侧边栏改成底部四栏（首页 / 我的 / 工具 / 设置），首页加入搜索入口，平台按钮、搜索框、账号卡片的位置可在设置里切换上/下，主题管理移入设置分组。为便于和正式版在同一台手机上共存测试，该分支的包名改为 `com.haidiyue.music.mobile.preview`。此分支为实验性质，稳定版请使用 master 分支的 release。

- https://github.com/lyswhut/lx-music-mobile
- https://github.com/souvenp/lx-netease-music-mobile

> [!IMPORTANT]
> - **本项目不提供、不分发任何音乐资源**，所有歌曲来自用户自行配置的音源接口，软件只负责请求、播放与管理。
> - 同步、备份等数据功能仍属实验性，升级或迁移前请自行备份列表与设置。
> - 音源接口由第三方提供，可用性与合法性由使用者自行判断，请勿用于商业用途。

## 本 Fork 相对原版（26.11.28）改了什么

修复详情见 [FIXES.md](./FIXES.md)（原「修复说明」）。

相对原版，本分支的改动集中在四个方面：

- **缺陷修复**：修正歌单搜索后点歌定位错位、启动时的黑白闪屏、曲库页面持续转圈、背景不透明度调节不生效、拖动歌单或标签页若干次后界面卡死、自建歌单与收藏歌单拖动后整页失去响应、酷狗每日推荐「播放全部」误报加载失败、网易云每日推荐偶发报错，以及可视化页进出时播放进度不衔接等问题。
- **功能恢复**：恢复背景图片不透明度与模糊度滑块，并支持拖动时实时预览；恢复播放地址缓存与换源结果的持久化，冷启动再次播放同一首歌可直接开播，无需重新换源等待。
- **交互改进**：歌单与标签页支持长按拖动排序；本地音乐新增「在线匹配」开关（默认关闭）；应用内新增更新日志入口；可视化页切歌与退出时同步播放进度。
- **国际化与文案**：自定义背景相关文案纳入 i18n；「校验播放地址」等设置项文案调整为更直观的表述。

## 参考项目

本仓库在改造过程中参考或借鉴了以下开源项目，在此致谢：

- [lyswhut/lx-music-mobile](https://github.com/lyswhut/lx-music-mobile) — 原版，仅网易云
- [souvenp/lx-netease-music-mobile](https://github.com/souvenp/lx-netease-music-mobile) — 直接上游
- [WalnutBai/lx-lxwalnut-music-mobile](https://github.com/WalnutBai/lx-lxwalnut-music-mobile) — 本分支的基线版本
- [Toskysun/MusicFree](https://github.com/Toskysun/MusicFree) — 界面与交互参考
- [hanxi/xiaomusic](https://github.com/hanxi/xiaomusic) — 小爱音箱协同
- [l-1124/QQMusicApi](https://github.com/l-1124/QQMusicApi) — QQ 音乐接口
- [MakcRe/KuGouMusicApi](https://github.com/MakcRe/KuGouMusicApi) — 酷狗音乐接口
- [bamboostrip/shiyin-music](https://github.com/bamboostrip/shiyin-music) — 时音，无需后端、多端适配的第三方音乐客户端（Flutter + Rust）
