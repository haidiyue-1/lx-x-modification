# 修复说明 —— 相对官方 26.11.28 的改动

> 对照基线：上游 `WalnutBai/lx-lxwalnut-music-mobile` 的 **26.11.28** 源码
> 本仓库的改动 **全部由 AI 完成**，未经人工逐行审查。

---

## 一、和官方 26.11.28 相比改了什么（总览）

两件主事，对应两个明确的需求：

1. **修一个 bug**：歌单里搜索歌曲后，点击播放对不上号。
   改动文件：`src/screens/SonglistDetail/MusicList.tsx`（1 个文件）

2. **把被删掉的背景设置加回来**，并做到「拖动时实时看得见效果」：
   - 新增「背景图片不透明度」「背景模糊度」两个滑块
   - 这两个值原来在代码里已经是死值，这次打通了「设置 → 主题 → 实际渲染」的整条链路
   - 拖动滑块时背景立刻跟着变，松手自动保存，且不闪白
   - 改动/新增文件：19 个（含 i18n、设置搜索索引、主题取值逻辑、四个背景渲染点、一个原生实时模糊封装组件）

另外顺手修了两处不顺手的地方（见第五节），以及一份没有恢复的清单及原因（见第六节）。

**v6 又追加了三件事**（见第八节）：

3. **播放详情页的背景，和页面背景对不上号** —— 同一个滑块，在首页和播放详情页是两种观感。原因是播放详情页用的是另一套背景实现，既没读同一份值，模糊强度还额外乘了 2.5 倍。现已对齐。
4. **播放详情页的设置弹层里加了「模糊调节」分组** —— 不用再退回设置页才能调，两个滑块（不透明度 / 模糊度）直接放在播放详情页。
5. **三平台的「收藏的歌单」拿不全** —— QQ 音乐只拉了自建歌单、完全没拉收藏；酷狗只取第一页 100 条。网易云本来就正常。已修，并顺手控制住这部分额外请求的功耗。

**v7 / v8 / v9 又追加了这些**（见第九、十、十一节）：

6. v7：酷狗「默认收藏」（`is_def=1`，永远是 0 首的系统内置歌单）混进了自建歌单列表，已隐藏。
7. v8：「我的」页面歌单拖动排序（四个平台 + 收藏专辑 + 收藏歌手）、顶部标签页排序、内置更新日志、版本号推到 26.11.29。
8. v9：v8 的标签页拖动其实没生效（手势被外层 ScrollView 抢走），已重写为「按下即接管」；并让每个平台记住上次选中的标签页，重进 App 不再跳回空的自建歌单。

---

## 二、Bug：歌单里搜索歌曲后，点击播放对不上（已修复）

**现象**

音乐库 → 歌单 → 搜索，搜完后点第一首是对的，之后每点一首，实际播放的都是「原始歌单里同样位置」的那首歌，跟点的不是一回事。列表左侧显示的序号也跟着乱。

**原因**

26.11.28 把列表改成了「全量列表 + 显示列表」两套结构的写法。列表把点击事件抛出来的时候，给的是「当前显示列表里的下标」，而歌单详情页取歌的时候，用的是「歌单详情 store 里的列表」。没搜索时这两个列表一致，所以一切正常；一旦搜索，显示列表被过滤变短了，下标就对不上，于是只有第一次点击（过滤列表和全量列表还恰好同序）是对的。

**这不是历史遗留问题，是 26.11.28 这次重构自身引入的回归。**

**改法**（`src/screens/SonglistDetail/MusicList.tsx` 的 `handlePlayList`）

先用「当前渲染列表 + 渲染下标」取出被点击的那首歌，再用歌曲 id 去全量列表里找它真正的播放位置：

```ts
const displayed = listRef.current?.getList() ?? []
const clicked = displayed[index]
const fullIndex = clicked
  ? fullList.findIndex((m) => m.id === clicked.id)
  : -1
const queueList = fullIndex > -1 ? fullList : displayed
const playIndex = fullIndex > -1 ? fullIndex : index
```

这样「播放哪首歌」由 id 决定，不再依赖下标巧合；播放队列仍然用全量列表，所以在搜索结果里点歌，播放完这一首之后接着播放的是整个歌单，行为不变。

另外两处配套修正：

- `handleListUpdate` 在搜索状态下不再把过滤结果写回歌单详情的 store 列表，只按 id 合并回内部的全量引用。
- `ensureFullList` 在搜索状态下不会再把结果覆盖到显示列表上。

**核查范围**：其它也用同一个点击回调的页面（专辑详情、歌手详情、搜索页、相似歌曲）本来就是「显示列表 + 显示下标」的一致写法，逐个看过，只有歌单详情这一处错位。

---

## 三、被删掉的背景设置加回来（不透明度 / 模糊度）

### 新增两个设置项（设置 → 主题 → 「自定义背景」下方）

| 设置项 | 范围 |
| --- | --- |
| 背景图片不透明度 | 0 – 100 |
| 背景模糊度 | 0 – 30 |

两个滑块拖动时背景实时变化，松手才写设置。

### 为什么「光加界面」没用

26.11.28 把和背景有关的一批设置整体删掉后，`theme.picOpacity` / `theme.blur` 这两个值在代码里已经变成死值 —— 只剩迁移代码还在写它，没有任何一处读它、渲染它。所以这次把整条链路都接上了：

1. **取值优先级**（`src/theme/themes/index.ts` 的 `readBgNum`）
   主题编辑器里明确设过的值优先 → 否则用全局设置 → 否则用内置默认。
   这里有个坑要特别处理：主题编辑器会给每个用户主题注入 `bg-blur=20` / `bg-opacity=60` 的默认值，如果简单「主题值优先」，没动过编辑器的主题就会被永久锁在 60，全局滑块怎么拖都没反应。所以约定「等于注入默认值 = 视为没选过」，交给全局滑块。

2. **改动后立即生效**（`src/core/init/theme.ts`）
   订阅 `configUpdated`，值一变就重建主题并 `applyTheme`。不能走 `setTheme(id)`，它遇到同 id 同暗色会直接 `return` 跳过。

3. **四个渲染点全部接上**
   - `src/components/PageContent.tsx` —— 页面背景
   - `src/components/common/PanelSheetBackground.tsx` —— 弹层背景
   - `src/screens/Home/Vertical/DrawerNav.tsx` —— 侧边栏背景
   - `src/screens/PlayDetail/components/MusicFreeBackground.tsx` —— 播放详情页背景（v5 起）

   播放详情页背景的接入方式和前三处略有不同（它在 `forceDynamicBg` 路径下走的是 `MusicFreeBackground`，不是 `PageContent` 的 `BgImageLayer`）：它原来的模糊半径和封面透明度是硬编码的 `50`/`34`/`0.5`，这次改成由全局滑块驱动——模糊度 ×2.5（默认 20→50）、封面模糊 ×1.7（默认 20→34）、背景层透明度直接取滑块值。默认值下看起来和原来完全一样，但滑块现在能真正调它了。这里仍用原生 `Image.blurRadius`（不换 `BlurBackdropView`），因为播放详情页是离屏页面、没有「拖动滑块时它就在眼前」的实时预览场景，换原生视图反而会破坏它内部 `MaskedView` 的合成结构。

4. **去掉了启动时的一段旧钳制**（`src/config/setting.ts`）
   原来每次启动都会把背景不透明度抬到 ≥ 30，会让「完全不透明」这一段在下次启动被改回去。现在只做 0–100 的范围守卫，下限真的到得了 0。

5. **设置页搜索能搜到**
   `src/core/settingSearchIndex.ts` 补了两条索引。

6. **文案简繁双语**
   `src/lang/zh-cn.json`、`src/lang/zh-tw.json` 都加了。两个滑块下面还有一行说明文字，讲清楚「拖动即时预览 / 只对自定义背景图和动态背景生效，内置主题自带的壁纸不受影响」 —— 默认主题 `editorial` 本身没有壁纸，不加提示会以为滑块坏了。

### 拖动时实时预览是怎么做的（不是「松手才刷新」）

新增 `src/store/theme/bgPreview.ts`，一个轻量的「预览值」订阅仓库：

- 拖动过程中只更新这个仓库，不去改设置、不去重建主题（`getTheme()` 要读盘而且异步，每帧调会把界面拖卡）；松手时才写一次设置，然后由主题重建把真实值接上。
- 松手后预览值保留最多 4 秒，等主题重建追上来，值一旦相等就自动撤销覆盖 —— 既不会「松手闪一下旧值」，也不会永久挡住以后的主题切换。
- 不透明度跟手不节流；模糊度做了 80ms 节流。
- `PageContent` 把背景拆成了独立的 `BgImageLayer` 组件，保证拖动时只有背景这一层重绘，列表页不掉帧。

### 拖动模糊度时不再闪白屏（这一条做过逐帧验证）

之前的做法是给图片设 `blurRadius`。读 React Native 0.73 的原生源码（`ReactImageView.java`）可以确认：每次把 `blurRadius` 设成新值，它都会把自身标脏（`mIsDirty = true`），然后在 `maybeUpdateView()` 里把整个 Drawee controller 重建一遍 —— 图片重新解码、重新跑一遍 box blur。重建的空窗期里 ImageView 没有内容，露出底下那层 `backgroundColor`（主题的 `c-root-background`，浅色），所以拖动时会看到白闪。另一种常见做法（给 `Image` 加 `fadeDuration={0}`）只能去掉 300ms 淡入动画，空窗帧依然存在，照样闪。

**这次的改法**：不再用 `Image` 自带的 `blurRadius`，改用项目里已经带着、但之前一直没被前端使用的原生实时模糊组件 `BlurBackdropView`：

```
android/app/src/main/java/com/lxwalnut/music/mobile/blur/BlurBackdropViewManager.java
```

- API 31+ 走 `RenderEffect.createBlurEffect()`，GPU 实时高斯，改半径只是换一个 effect，不需要重新解码图片，没有空窗帧；
- API < 31 自动回退到 RenderScript（`ScriptIntrinsicBlur`）。

新增 `src/components/common/BackgroundImage.tsx`，把「Image + BlurBackdropView 包裹」封成和 `ImageBackground` 同样用法的组件，上面三个渲染点全部换过来。

半径做了对齐换算：`Image.blurRadius` 内部是 `(dp*density)/2` 像素，`BlurBackdropView` 是 `dp*density`，所以传进去前统一除以 2，原有模糊强度不变（传 0 就是完全不模糊）。

### 这一条的验证方式（不是只看代码）

在 Android 15 / x86_64 模拟器上装 x86_64 包，用高频细节测试图（棋盘格 + 彩条 + 斜线）做背景，录屏拖动「背景模糊度」4 秒，再逐帧算清晰度：

| 位置 | 清晰度指标 |
| --- | --- |
| 起始（blur≈30） | 11.66 |
| 拖到最糊端 | 4.40 |
| 回拖过程 | 4.75 → 5.72 → 6.73 → 8.05 → 9.46 → 11.33 |

单调平滑回升，每帧约 +0.19，无跳变。全程画面平均亮度只在 167.6 ~ 168.2 之间浮动（差异 < 1），没有任何一帧出现白屏级亮度跳变（真白屏会到 200+）。也对比看了首尾帧：糊的一端是柔化的大色块，清的一端棋盘格锐利，说明模糊强度确实跟着手指实时变化。

**补充**：项目里原来就有一个原生实时模糊组件没被用起来（就是上面那个 `BlurBackdropView`），这次只是把它接上，没有引入新依赖，也没有改原生 Java 代码。

---

## 四、顺手修掉的两处「不顺手」

- **「自定义背景」这一块原来是全硬编码简体中文**（标题、两个按钮、toast、文件选择框标题都是写死的字符串），繁体用户界面会看到简体。现在全部走 i18n，简繁都有。
- 新增的滑块说明文字、两个滑块标题同样做了简繁两套。

---

## 五、没有恢复的项（及原因，不是漏做）

26.11.28 删掉的和背景/主题相关的设置还有几项，这次没有加回来：

- **「隐藏深色背景图」**
  这一项在老版 26.09.28 里其实也没有任何消费点（改了不生效），26.11.28 已经把它改成了主题级的 `enable-dark-mask`（在主题编辑器里配，按主题分别设置）。恢复一个无效的全局开关没有意义。

- **「侧边栏跟随主题 / 侧边栏跟随动态背景」**
  现在是由主题 id 自动推断（`user_theme_*` 就走跟随），不再需要开关；加回来会和现有逻辑打架。

- **「主题模糊渐变」「分区与子容器不透明度」**
  这两项在 26.09.28 版源码里也查不到实现，属于别的版本线，不在这次恢复范围。

这几项如果确实需要，可以另开 Issue 单独做。

---

## 六、构建与验证情况（如实说明）

- **全量 TypeScript 检查**：本次改动的文件零错误。还剩两条原版就有的预存在错误，与本次改动无关（把文件换回原始版本报同样的错，已逐个比对确认）：
  - `src/screens/PlayDetail/Vertical/StyleTwo.tsx` 的索引类型告警
  - `src/utils/webdav.ts` 的两处类型告警

- **产物校验**：包内 `assets/index.android.bundle` 为 Hermes 字节码，已确认 `setting_basic_theme_bg_opacity` / `setting_basic_theme_bg_blur` / `setting_basic_theme_bg_preview_tip` / `useEffectiveBgNum` / `endBgPreviewDrag` 等符号都在包里；UTF-16LE 编码的中文文案「背景图片不透明度」「背景模糊度」「拖动下方的背景滑块…」也都能在包里搜到。

- **包信息**：`com.lxwalnut.music.mobile` / versionCode `261128` / versionName `26.11.28` / minSdk 21 / targetSdk 29 / compileSdk 35。

- **签名**：本仓库构建出的包使用本机自生成的证书（证书 DN `CN=LX Walnut, OU=Mobile, O=LX, L=CN, ST=CN, C=CN`，SHA-256 `189899dd9678242a6a5c86d65b1a4c41389477e35bc6f36ba74caa2262ccad57`），**与官方原包不一致**。Android 不允许签名不同的同包名应用覆盖安装，所以从官方版升级需要先卸载，或先备份再恢复。证书文件不入库（见 `.gitignore`）。

- **实机验证**：在 Android 15 / x86_64 模拟器上装了 x86_64 包，实测了「背景模糊度」拖动逐帧（数据见第三节）；主题页里四个滑块、「自定义背景 / 选择图片 / 清除背景」、新增说明文字都确认显示正常。

- **局限**：真机（arm64 手机）没有设备可测，只测了模拟器的 x86_64 路径。`RenderEffect` 在 API 31+ 是系统标准接口，arm64 手机上走的是同一条代码路径，但没有在真机上跑过。如果装上后发现任何异常，欢迎提 Issue 反馈现象。

---

## 七、源码与重新打包

相对官方 26.11.28 源码，改动/新增的文件如下（已用 md5 逐文件比对官方原始源码确认，除下列文件外其余全部字节相同）。

### 修改的源码（14 个）

```
src/screens/SonglistDetail/MusicList.tsx          ← Bug 修复
src/components/PageContent.tsx                    ← 页面背景
src/components/common/PanelSheetBackground.tsx    ← 弹层背景
src/screens/Home/Vertical/DrawerNav.tsx           ← 侧边栏背景
src/screens/PlayDetail/components/MusicFreeBackground.tsx  ← 播放详情页背景
src/components/setting/SliderSettingItem.tsx      ← 滑块加 onPreview
src/theme/themes/index.ts                         ← 取值优先级
src/core/init/theme.ts                            ← 值变即重建主题
src/config/setting.ts                             ← 去掉 30 的下限钳制
src/core/settingSearchIndex.ts                    ← 设置搜索索引
src/screens/Home/Views/Setting/settings/ThemeScreen.tsx
src/screens/Home/Views/Setting/settings/Theme/CustomBg.tsx
src/lang/zh-cn.json
src/lang/zh-tw.json
```

### 新增的源码（5 个）

```
src/screens/Home/Views/Setting/settings/Theme/BgOpacity.tsx
src/screens/Home/Views/Setting/settings/Theme/BgBlur.tsx
src/screens/Home/Views/Setting/settings/Theme/BgPreviewTip.tsx
src/store/theme/bgPreview.ts
src/components/common/BackgroundImage.tsx          ← 原生实时模糊封装
```

### 构建相关（1 个）

`metro.config.js` —— 仅构建用：让 Metro 不去监听 `android/build` 等原生产物目录，否则打 Release 包时会和 Gradle 抢目录而崩溃；不影响运行时行为。

### 打包时自动产生的（不需要手改）

- `package-lock.json`（`npm install` 生成）
- `src/config/buildInfo.ts`（`scripts/generate-build-info.js` 生成）

### 重新打包

```bash
npm install
cd android && ./gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
```

要出模拟器用的包就写 `-PreactNativeArchitectures=arm64-v8a,x86_64`。若 Gradle 拉不到 maven 仓库，可以挂一个镜像 init 脚本（`-I <path>/init.gradle`）。`android/local.properties` 不入库，换机器时自己新建一行 `sdk.dir=<你的 SDK 路径>`。

> **关于签名**：本仓库**不包含**任何签名证书与密码。要自己构建可安装包，请自备 keystore 并在 `android/keystore.properties`（不入库）里配置，或使用 debug 签名。用自己生成的证书意味着与官方包签名不同，无法覆盖安装官方版。
>
> **这套证书是自签的测试证书，不要拿去上架任何应用商店。**

---

## 八、v6 增补：播放详情页背景统一 / 三平台歌单 / 功耗

### 8.1 播放详情页背景和页面背景不一致

**现象**

在「设置 → 主题」里拖背景不透明度、模糊度，首页背景立刻跟着变，但播放详情页的背景纹丝不动，或者变得和首页完全不是一个观感。

**原因**

主题色里有 `bg-opacity` 和 `bg-blur` 两个值，页面背景（`src/components/PageContent.tsx`）读的是它们，用的规则是：

- 不透明度：`picOpacity / 100` 作为模糊图层的透明度，再在上面盖一层 `1 - picOpacity/100` 的蒙层
- 模糊：`blurRadius = themeBlur`，不做任何缩放

而播放详情页走的是另一个组件 `src/screens/PlayDetail/components/MusicFreeBackground.tsx`，它的规则是：

- 蒙层直接就是 `picOpacity / 100`（和页面是反的）
- 模糊强度额外乘了 `PLAYDETAIL_BLUR_SCALE = 2.5`，封面那层乘 1.7

也就是说，两个页面读的是同一份值，但**换算公式不同、强度标尺也不同**。默认模糊 20 在首页是 20，在播放详情页是 50，观感自然差一大截。这不算 bug，是两套实现各自演化出来的历史差异。

**改法**

- 删掉 `PLAYDETAIL_BLUR_SCALE = 2.5`
- `backdropOpacity = themePicOpacity / 100`（与页面同义）
- `baseBlurRadius = themeBlur`（与页面同标尺，不再放大）
- `artworkBlurRadius = themeBlur * 0.68`（保留原来「中心封面比背景稍清晰」的 34/50 ≈ 0.68 比例，只是改成跟随滑块缩放）

### 8.2 播放详情页设置弹层加「模糊调节」分组

- 新增 `settings/SettingBgOpacity.tsx`、`settings/SettingBgBlur.tsx`，结构照抄同目录的 `SettingCoverSize.tsx`
- `SettingPopup/index.tsx` 的 `SettingGroupId` 加 `'blur'`，分组顺序变为：播放控制 → **模糊调节** → 歌词显示 → 封面显示
- 两个滑块都接 `setBgPreview` / `endBgPreviewDrag`，拖动时实时预览，松手才落盘

### 8.3 拖动滑块时播放详情页闪白

第一版 v6 里播放详情页的模糊仍然用 RN 原生 `<Image blurRadius>`。Android 端每换一次半径都会重建 Drawee controller、重新解码位图、重跑 box blur，空窗期没有内容可画，就露出一帧白底 —— 就是看到的「闪白」。

这个坑在 v4 给页面背景时已经踩过并解决了：改用原生 `BlurBackdropView`（GPU RenderEffect，API 31+），改半径只是在已有渲染节点上换个 effect，不重新解码。当时封装成了 `src/components/common/BackgroundImage.tsx`，但播放详情页那条分支图省事保留了 `Image.blurRadius`，于是复发。

现在三处模糊层（基础背景 / 沉浸式背景 / 沉浸式封面）全部改走 `BackgroundImage`，和页面背景同一条路径。`BackgroundImage` 为此新增了 `resizeMode` prop（默认 `cover`），因为播放详情页还需要 `stretch` 和 `contain`。

### 8.4 三平台「收藏的歌单」拿不全

| 平台 | 原状况 | 根因 | 改法 |
| --- | --- | --- | --- |
| QQ 音乐 | 只有自己建的歌单，收藏的一个都没有 | 启动时只调 `getUserPlaylists()`（`fcg_user_created_diss`，自建），从没调过 `getFavPlaylists()`（`music.musicasset.PlaylistFavRead/CgiGetPlaylistFavInfo`，收藏） | `dataInit.ts` 改成 `Promise.all([自建, 翻页拉收藏])`，合并后一起写入 |
| 酷狗 | 歌单数量对不上，只显示一部分 | `v7/get_all_list` 写死 `page:1, pagesize:100`，没有翻页，第 101 条之后全丢 | 改成 `PAGE_SIZE=30` 翻页循环，`total` 取 `list_count`，按 id 去重，直到拿满或没有更多 |
| 网易云 | 正常 | `weapi/user/playlist` 一次 `limit: 1000` 就够 | 未改动 |

**功耗控制**（这是 8.4 引入的额外网络请求，刻意加了三道闸）：

1. QQ 收藏翻页上限 20 页 × 200 条 = 4000 个歌单，实际拿到 `hasMore=false` 就提前 break
2. 酷狗翻页上限 20 页 × 30 条 = 600 个歌单，同样拿到 `list_count` 就 break
3. 酷狗「空封面歌单补首图」原本会逐个请求歌曲列表，现在最多补 20 个，其余保持占位图

这三道闸意味着最坏情况下的请求数是有上限的常量，不会因为用户歌单特别多而无限翻页。

### 8.5 v6 涉及的源码文件

修改：

```
src/screens/PlayDetail/components/MusicFreeBackground.tsx   ← 背景标尺对齐 + 换 BlurBackdropView
src/screens/PlayDetail/components/SettingPopup/index.tsx    ← 新增「模糊调节」分组
src/components/common/BackgroundImage.tsx                   ← 新增 resizeMode prop
src/core/init/dataInit.ts                                   ← QQ 收藏歌单合并 + 翻页上限
src/utils/musicSdk/kg/utils/api.ts                          ← 酷狗翻页 + 封面补全上限
src/lang/zh-cn.json / src/lang/zh-tw.json                   ← 两条新文案
```

新增：

```
src/screens/PlayDetail/components/SettingPopup/settings/SettingBgOpacity.tsx
src/screens/PlayDetail/components/SettingPopup/settings/SettingBgBlur.tsx
```

### 8.6 v6 验证情况

- 交付树源码与构建副本逐文件 md5 比对：零差异
- TypeScript 全量检查：本次改动文件零新增错误；`getUserPlaylists` 原本缺 `message` 字段的 `TS2741`（本次翻页改动沿用了同一返回结构）已补 `message: ''`
- APK 校验：`apksigner verify` 通过（证书同上）；`aapt2 dump badging` 包名 / 版本 / 架构正确
- bundle 符号命中：`MusicFreeBackground`、`BackgroundImage`、`BlurBackdropView`、`getFavPlaylists`、`play_detail_setting_bg_opacity`、`play_detail_setting_bg_blur` 均在包内
- **局限（必须说明）**：三平台歌单这部分**没有条件做真机联网验证** —— 手上没有登录态的 QQ / 酷狗 Cookie，无法真连服务器数歌单条数。代码路径与 PC 端参考实现（`lx-m_lx-Miao-moe-music-desktop` 的 `cookiePlaylistApi.ts`）逐段比对过，但真实账号下的表现需要你装上实测：QQ 看收藏歌单有没有出现、酷狗看总数是否和酷狗 App 里一致。

---

## 九、v7 增补：隐藏酷狗「默认收藏」

### 9.1 问题

酷狗账号的歌单列表里会多出一条「默认收藏」，点进去永远是 0 首歌曲。它是酷狗账号自带的系统歌单（`is_def = 1`），不是用户创建的，但因为 `type = 0`、`list_create_userid` 等于自己的 userid，被 `isCollected = list_create_userid !== myUserId || type === 1` 判成了「自建歌单」。

`is_def` 的三个取值：`2` = 「我喜欢」（顶部卡片已经单独展示），`1` = 系统「默认收藏」（应隐藏），其余为用户歌单。

### 9.2 参考实现

`bamboostrip/shiyin-music` 的 `lib/models/playlist.dart`：

```dart
bool get isLikedPlaylist => isDefault == 2 || title.trim() == '我喜欢';
bool get isSystemDefaultCollect => isDefault == 1 || title.trim() == '默认收藏';
```

它的 `createdPlaylists` / `collectedPlaylists` 都不包含系统「默认收藏」。

### 9.3 改法

`src/store/user/state.ts` 的 `KgPlaylistInfo` 增加两个字段：

```ts
  isCollected?: boolean
  /** KuGou `is_def` raw value: 2 = 我喜欢, 1 = 系统「默认收藏」 */
  isDef?: number
  /** KuGou 系统「默认收藏」歌单（is_def=1），非用户自建，列表中不展示 */
  isSystemDefaultCollect?: boolean
```

`src/utils/musicSdk/kg/utils/api.ts` 的 `getUserPlaylists` 在 `allList` 的 map 里写入标记，两个过滤各加一个条件：

```ts
    const isSystemDefaultCollect = item.is_def === 1
    ...
    const createdList = allList.filter((p: any) => !p.isCollected && !p.isSystemDefaultCollect)
    const collectedList = allList.filter((p: any) => p.isCollected && !p.isSystemDefaultCollect)
```

`MyPage.tsx` 的歌单计数与 `platformUserData.ts` 的 kg 分支无需改动，过滤后自然生效。

### 9.4 验证

用 MuMu 模拟器（Android 15 / x86_64）+ 真实酷狗账号登录实测：

| | v6 | v7 |
| --- | --- | --- |
| 歌单总数 | 13 | **12** |
| 自建歌单 | 7 | **6** |
| 收藏歌单 | 6 | 6 |

自建列表第一项从「默认收藏 0 首」变为「中文 278 首」。

### 9.5 关于「歌单不全」的调查结论

用真实 Cookie 直连 `/v7/get_all_list` 抓原始返回，确认：

- 该账号共 14 个歌单（`list_count = 14`），`pagesize = 30` **一页就全返回**，`page = 2` 为空
- `type = 0` 返回 8 条（自建）、`type = 1` 返回 6 条（收藏）、`type = 2` 返回 14 条（全部）——一条没漏
- 因此 v6 给酷狗加的翻页循环在这个账号上不会触发第二轮；它仍然是有价值的防御（攒到 600 个歌单以上时生效），但不是当时「看起来不全」的原因

真正的差异是**分类**而非**数量**：多出的「默认收藏」占了一个自建歌单位置，而「我喜欢」被顶部「我的收藏」卡片吸收（按设计如此）。

---

## 十、v8 增补：歌单拖动排序 + 内置更新日志（版本号 26.11.29）

### 10.1 版本号

此前 v4–v7 都沿用 `26.11.28` 这个版本号，导致升级时系统层面看起来「还是同一个版本」。v8 起改为 `versionName = 26.11.29`、`versionCode = 261129`，改动位置是 `package.json`（`android/app/build.gradle` 的 `verCode`/`verName` 从 `package.json` 读取），并由 `scripts/generate-build-info.js` 写进 `src/config/buildInfo.ts`。

### 10.2 歌单拖动排序不生效的根因

旧实现有两道锁：

1. **拖拽手柄只给本地歌单**。`PlaylistManage.tsx` 的 `PlaylistRowItem` 里手柄渲染条件是 `!isOnline && !isFixedList`，而 QQ / 网易云 / 酷狗的歌单 `isOnline === true`，于是平台歌单连手柄都没有。
2. **落库用的是 userIndex**。`MyPage.tsx` 的 `handleDragEnd` 取 `moved.row.userIndex` / `target.row.userIndex`，再调 `updateUserListPosition`。但 `PlaylistManage.tsx` 构造行数据时平台歌单的 `userIndex` 恒为 `-1`（只有本地歌单才 `userLists.findIndex(...)`），于是拖完算出的位置仍是 `-1`，等于白拖。

也就是说：本地歌单能拖能存，平台歌单既没手柄、拖了也不存。

### 10.3 改法：按 id 存顺序，渲染时再重排

新增 `src/screens/Home/Vertical/mineOrder.ts`，把顺序当成设置项存起来：

- `orderKey(source, tab)` → `"<平台>:<分类>"`，例如 `kg:collected`
- `applyStoredOrder(items, storedIds, getId)`：按存下来的 id 顺序重排；不在存储里的追加到末尾；已经消失的 id 直接丢弃（歌单被删/取消收藏后不会留下空洞）
- `saveOrder` / `saveTabOrder`：值没变化就不写，避免多余的状态更新
- `moveItem(items, from, to)`：真正搬动元素

设置键 `my_page.playlistOrder`（`Record<"平台:分类", string[]>`）与 `my_page.tabOrder`（`Record<平台, string[]>`），三处必须同时改，否则存不进去：

- `src/config/defaultSetting.ts`：默认值 `{}`
- `src/types/app_setting.d.ts`：类型声明
- `src/config/setting.ts` 的 `DEEP_KEYS`：`mergeSetting` 只对 `DEEP_KEYS` 里的非原始值放行，漏了这条数组会被直接丢弃

`PlaylistManage.tsx` 里 `rows` 构造完之后套一层 `applyStoredOrder`，`tabs` 同理；`MyPage.tsx` 的 `handleDragEnd` 重写为：本地歌单仍走原来的 `updateUserListPosition`（因为本地顺序还要同步给侧边栏），其它情况（平台歌单 / 收藏专辑 / 收藏歌手）走 `moveItem + saveOrder`。

### 10.4 收藏专辑 / 收藏歌手

这两类行是 `SubscribedAlbumRow` / `TxSubscribedAlbumRow` / `FollowedArtistRow`，本身没有拖拽实现。新增 `DraggableRowFrame` 外壳（PanResponder 长按 350ms 激活、位移超 6px 取消），在 `MineListRowItem` 的 album / artist 分支外面包一层，行右侧补一个拖拽手柄。

### 10.5 顶部 Tab 拖动

`PlaylistTabs` 原来只是一排 `TouchableOpacity`。新增 `DraggableTab`：长按 300ms 激活，`onLayout` 量出每个 tab 的宽度，拖动时用累计宽度判断落点 index，松手调 `moveTab(from, to)` 写进 `my_page.tabOrder`；拖动期间 `scrollEnabled = false` 避免滑动冲突。

### 10.6 内置更新日志

原来的更新说明是远程拉 `publish/announcement.json`，仓库不可达或者断网时根本不弹，用户升级上来不知道改了什么。改为把日志打进包内：

- `src/screens/Home/Views/Setting/settings/ChangeLog.tsx`：静态数据 `CHANGE_LOG`，六段完整历史（26.11.29 v8 / 26.11.28 v7 / v6 / v5 / v4 / 原版起点），导出 `ChangeLogBody`（设置二级页用）与 `ChangeLogContent`（弹窗用，自带滚动）
- `src/utils/changeLog.ts`：AsyncStorage 记 `change_log_shown_version`，只有「记的版本 ≠ 当前 buildInfo.version」才弹
- `src/navigation/components/ChangeLogModal.tsx`：仿 `AndroidVersionWarningModal` 的最简弹窗外壳，标题「更新日志 <版本>」，单按钮「我知道了」
- `src/core/init/index.ts`：启动 3200ms 后检查（错开 2500ms 的低版本警告弹窗，避免撞车）
- 设置 → 关于：入口区新增「日志」按钮，二级页展示完整历史

### 10.7 验证

`npx tsc --noEmit`：本次改动文件零新增错误（残留的都是 pristine 原版就有的 `defaultSetting.ts` TS2739 与几处 `globalThis.lx` TS2339）。

MuMu 模拟器（Android 15 / x86_64）实测：
- 首次启动弹出「更新日志 26.11.29 (v8)」，滚动可看到六段历史，点「我知道了」关闭后不再重复弹
- 切到收藏歌单 tab，6 条平台歌单每行右侧都有拖拽手柄（v7 时没有）
- bundle 内六段版本标题与副标题各命中 1 次

**已知局限**：`adb input draganddrop` 这类合成手势与「长按 350ms 再移动」的 PanResponder 激活逻辑不兼容，自动化脚本上拖动排序未复现出顺序变化；需要真机手指长按拖动确认。这也是本次唯一没能自动化验证的部分。

---

## 十一、v9 增补：标签页真的能拖了 + 记住上次选中的标签页

### 11.1 需求来源

v8 交付后用户反馈两件事：

> 你漏了一个。我说上面歌单那一栏，也就是标题：自建歌单、收藏歌单等等，这个你没有做可拖动。因为什么呢，比如酷狗音乐我我总是听那个收藏歌单的话也就是说那个自建歌单我用不着但是每次即使我从收藏歌单那里退出的时候，再进入这个软件，它还是会在那个自建歌单那里，然后我的自建歌单又是空的，这就很麻烦，需要我再点一次，你懂我意思吧

拆开就是两条：① 顶部标签页要真的能拖；② 要记住上次选中的标签页。

### 11.2 为什么 v8 的标签拖动完全没生效

`DraggableTab` 当时的 PanResponder 是：

```ts
onStartShouldSetPanResponder: () => false
onStartShouldSetPanResponderCapture: () => false
onMoveShouldSetPanResponder: () => activatedRef.current
```

而 `activatedRef` 只在 `onPanResponderGrant` 之后 300ms 才置 `true`。可 `onPanResponderGrant` 的前提是这层 View 先接管手势 —— 按下阶段全部返回 `false`，横向 `ScrollView` 就直接把手势拿走了。**grant 永远不会发生，`activatedRef` 永远是 `false`，长按定时器永远等不到。** 这是一个逻辑死锁，所以怎么按都拖不动。

### 11.3 v9 的改法

改成「按下就接管」：

```ts
onStartShouldSetPanResponder: () => true
onStartShouldSetPanResponderCapture: () => true
onMoveShouldSetPanResponder: () => true
onMoveShouldSetPanResponderCapture: () => true
onPanResponderTerminationRequest: () => !activatedRef.current
```

`onPanResponderGrant` 里立刻起 300ms 长按定时器：

- 定时器到点 → `activatedRef = true` → `onBeginDrag(index)`
- 未激活时位移超过 8px → 认为是滑动，清掉定时器，并调 `onScrollDrag(gs.dx)` 手工滚标签栏
- 未激活且没明显位移 → 松手时当点击，调 `onTap()`

因为外壳接管了手势，横向滚动必须由我们自己补，所以 `ScrollView` 改成 `scrollEnabled={false}` + `scrollRef.current.scrollTo()`，并用 `scrollXRef` / `scrollStartRef` 记录滚动位置（`gs.dx` 是相对按下点的累计位移，起点要单独记一次）。

拖动中的跟手位移与放大靠 `styles.tabDragging` + `transform: [{ translateX: dragDx }]`。

### 11.4 第二个坑：PanResponder 被每帧重建

v8 的 `handleMoveDrag` / `handleEndDrag` 依赖 `[dragFrom, dragDx, ...]`，`dragDx` 每帧变 → 函数每帧换新引用 → `DraggableTab` 里的 `useMemo(() => PanResponder.create(...), [...])` 每帧重建 → 手势中途被中断。

v9 把拖动中间态从 state 换成 ref：

```ts
const dragFromRef = useRef<number | null>(null)
const dragDxRef = useRef(0)
const tabsRef = useRef(tabs); tabsRef.current = tabs
const moveTabRef = useRef(moveTab); moveTabRef.current = moveTab

const handleBeginDrag = useCallback((index: number) => { ... }, [])
const handleMoveDrag = useCallback((dx: number) => { ... }, [])
const handleEndDrag = useCallback(() => { ... }, [])
```

`handleMoveDrag` 只写 ref 并 `setDragDx` 供渲染；`handleEndDrag` 从 ref 读值、用 `tabsRef.current.length` / `moveTabRef.current`，依赖数组为空 → PanResponder 稳定不重建。

### 11.5 记住上次选中的标签页

`PlaylistManage.tsx` 原来写死：

```ts
const [tab, setTab] = useState<ManageTab>('created')
```

改法：

- `mineOrder.ts` 新增 `getStoredSelectedTab(source)` / `saveSelectedTab(source, tab)`，读写 `settingState.setting['my_page.selectedTab']`
- `tab` 初值改为 `() => getStoredSelectedTab(source) ?? 'created'`
- `setTab` 包一层 `useCallback`：`setTabState(next)` + `saveSelectedTab(source, next)`
- 另加一个 `useEffect` 在 `tabs` 变化时校正（`tabs.includes(prev) ? prev : tabs[0] ?? 'created'`），并顺手再写一次设置，保证与渲染一致

设置键三件套：

- `src/config/defaultSetting.ts`：`'my_page.selectedTab': {}`
- `src/types/app_setting.d.ts`：`'my_page.selectedTab': Record<string, string>`
- `src/config/setting.ts` 的 `DEEP_KEYS`：加 `'my_page.selectedTab'`（**必须加，否则对象值会被 `mergeSetting` 丢弃**）

### 11.6 版本号

v8 只改了 `versionName`（26.11.29）没改 `versionCode`（仍 261129），从 v8 升 v9 会被系统认为同版本。v9 把 `package.json` 的 `versionCode` 抬到 **261130**，`versionName` 仍是 26.11.29。

### 11.7 验证

`npx tsc --noEmit`：本次改动文件零新增错误。

MuMu 模拟器（Android 15 / x86_64，真实酷狗账号）：

- 长按「收藏歌单」标签往左拖 → 「收藏歌单」与「自建歌单」位置互换；`force-stop` 重进后仍是新顺序
- 切到「收藏歌单」→ 杀进程重进 → 仍停在「收藏歌单」（v8 必回「自建歌单」）
- 长按歌单行「ACG」往上拖两位 → 列表立刻变为 ACG 在最前，重启后顺序保留
- 落库确认：`AsyncStorage` 的 `@setting_v1` 里读到 `my_page.tabOrder = {"kg": ["collected","created"]}`、`my_page.selectedTab = {"kg": "collected"}`、`my_page.playlistOrder = {"kg:collected": [...] }`

**v8 遗留的「拖动落点未验证」至此补齐**：v8 时用 `input draganddrop` 拖不动，v9 换成 `input motionevent DOWN → sleep → 分段 MOVE → UP`（并给足 300ms 让长按定时器触发）后，歌单行与标签页的拖动都成功复现，顺序也确实落库了。


---

## 十二、v10 增补（启动闪屏、拖动卡死、曲库转圈）

版本 26.11.30。本节记录 v9 之后、v11 之前的三项稳定性修复。

### 12.1 冷启动黑白闪烁

现象：冷启动时先闪一下黑屏或白屏，再进入主界面。

改法：调整启动页与原生窗口背景的衔接，让第一帧就带上主题背景，避免主题读取完成前后的底色跳变。相关逻辑在启动入口与 `Splash`/主题初始化路径上。

### 12.2 拖动歌单偶发卡死

现象：反复拖动歌单若干次后，界面卡住。

根因：拖拽期间给非拖拽行起的 native-driver spring 动画在松手后仍可能继续抢值，越积越多，最终把 UI 线程拖满。

改法：在拖拽重置时对每个动画先 `stopAnimation()` 再 `setValue(0)`；对已经不在当前列表里的动画节点做清理（`dragAnimsRef` 不再只增不删）；每行记录当前的目标偏移，目标没变就不重复起 spring，目标为 0 时直接复位而不起动画。

### 12.3 曲库页面持续转圈

现象：进入曲库（音乐库）页面后一直显示加载态。

改法：修正列表加载完成的判定与状态收尾，避免分页/空数据场景下状态停留在 loading。

### 12.4 验证

 MuMu 模拟器上冷启动不再闪屏；反复拖动歌单不再卡死；曲库页面正常出内容。

---

## 十三、v11 增补（可视化页修复、本地音乐在线匹配开关）

版本 26.11.30。

### 13.1 可视化页切歌与交互修复

- 修复「可视化页点下一首/上一首没反应」：补齐 WebView 与原生播放器之间的切歌消息同步。
- 修复「连点只切一首」：切歌期间加状态锁（`isSwitchingTrack`），避免重复点击产生竞态。
- 修复「同名歌曲切错位置」：切歌以歌曲 id 定位，不再只靠标题匹配。
- 改善加载偏慢与退出卡顿：减少重复请求，退出时清理定时器与监听。

### 13.2 本地音乐「在线匹配」开关

原版会把本地扫描到的歌曲自动拿去在线匹配封面与歌词，导致录音等本地文件被错误配上封面/歌词。

改法：新增「在线匹配」开关，**默认关闭**；关闭时不发起在线匹配，本地文件保持原样。设置项位于本地音乐相关设置区。

### 13.3 验证

可视化页切歌、连点、同名歌曲场景均正常；关闭在线匹配后录音文件不再被配封面与歌词。

---

## 十四、v12 增补（换源缓存、拖动卡死、每日推荐、进度衔接）

版本 26.11.30（v12）。本节是最近一轮改动，包含五组修复。

### 14.1 换源与播放地址缓存（冷启动秒播）

现象：刚听过的歌，重启 App 后又要「歌曲链接获取中 → 降级 → 换源」等很久才能播放。

根因有两层：

1. `src/config/defaultSetting.ts` 中 `player.enableCacheValidation` 默认 `false`，而 `src/core/music/online.ts` 把它同时当成「是否写缓存」的开关——关闭时 `saveUrl()` 直接跳过，播放地址**从来不落盘**。
2. 换源结果（某首歌在哪个平台可用）只存在内存里的 `otherSourceCache`（Map，`size > 10` 就清空），重启即失效，每次冷启动都要重新跨平台搜索一遍。

改法：

- **写入与校验解耦**：`online.ts` 的 `saveUrl()` 改为无条件写盘，不再受 `enableCacheValidation` 控制；校验开关只决定「读缓存时是否探测地址有效性」。
- **校验关闭时直接用缓存**：`online.ts` 新增 `if (!isRefresh && !enableCacheValidation)` 分支，命中缓存直接返回，跳过 3 秒 `validateAudioUrl` 探测。
- **跨音质兜底**：新增 `getAnyCachedMusicUrl()`（`src/utils/data.ts`），精确音质 key 未命中时，按 master → atmos_plus → ... → 128k 顺序回退，避免「存的是 320k、请求的是 flac」导致 miss。
- **换源结果落盘**：`src/core/music/utils.ts` 的 `getOtherSource()` 在发起搜索前先读本地存储 `@music_other_source__*`，命中直接返回；搜索成功后 `saveOtherSourceFromStore()`。刷新（`isRefresh`）时主动清掉旧映射。
- **离线缓存同样解耦**：`src/core/player/player.ts` 两处离线回退去掉开关判断，`recordOfflineUrl()` 改为无条件调用。

设置项文案也一并调整：「启用URL缓存」改为「校验播放地址」，warning 改为「开启后每次播放前都会探测地址是否还有效，会略微增加等待时间」——因为现在**无论开关状态，缓存都会写**。

验证：冷启动后播放同一首歌，logcat 只剩插件自身的请求，没有任何 music/url 请求，`media_session` 直接 `state=PLAYING(3)`；本地存储中确认写入了 16 条 `@music_url__*` 与 `@music_other_source__*` 记录。

### 14.2 拖动标签页/歌单后整页卡死（只有底部播放器能点）

现象：把自建歌单与收藏歌单左右互换几次后，整个页面只剩底部播放器可以点击。

复现关键：`adb shell input swipe` 拖不动标签，必须用 `adb shell input draganddrop <x1> <y1> <x2> <y2> <ms>` 才能稳定触发长按拖拽。

根因（靠 `kill -3` 抓栈确认 JS 线程空闲，排除死循环）：`src/screens/Home/Vertical/Main.tsx` 的 pager `PanResponder` 挂在根 View 上，`onMoveShouldSetPanResponder` 只判「横向位移 ≥ 8px」；标签横拖时 pager 也抢到了手势，把 `transition` 置成 dragging 并推进 `progress`，页面角色变成 `next-in`/`next-out`，于是 `PageLayer` 的 `pointerEvents={role === 'active' ? 'auto' : 'none'}` 把整页失活；但 release 落在标签那边，`commit` / `resetAfterAbort` 都没跑，transition 永久卡住。底部播放器由 `Content.tsx` 的 `overlayContent` 渲染，在 Main 之外，所以还能点。

改法（三处）：

- `src/screens/Home/Vertical/homePageTransition.ts` 新增 pager 手势软锁 `lockHomePagerSwipe()` / `unlockHomePagerSwipe()` / `isHomePagerSwipeLocked()`（带 900ms 过期时间，避免永久挡住翻页），以及强制回位钩子 `registerHomePagerAbort()` / `notifyHomePagerAbort()`。
- `Main.tsx`：`onMoveShouldSetPanResponder` 里加 `if (isHomePagerSwipeLocked()) return false`；注册 abort 钩子回调 `resetAfterAbortRef.current()`；加看门狗——`transition` 存在时若距最后一次手势活动超过 `ANIM_DURATION*3+500`ms 就强制回位（按手势活动判断，避免误杀「按住慢慢拖」）。
- `PlaylistManage.tsx`：标签与歌单行的 PanResponder 在 `onPanResponderGrant` 里 `lockHomePagerSwipe() + notifyHomePagerAbort()`，在 `onPanResponderRelease` / `onPanResponderTerminate` 里 `unlockHomePagerSwipe()`。

另外标签拖动位移由每帧 `setDragDx` 改为 `Animated.Value.setValue(dx)`，避免每帧整列重渲染。

验证：连续 10 次交替拖动标签页后，`uiautomator dump` 正常，点歌/跳转正常，`gfxinfo` 无异常帧堆积。

### 14.3 每日推荐两项报错

**酷狗/本地模式「播放全部」误报加载失败**：`src/screens/SonglistDetail/MusicList.tsx` 的 `loadLocalList()` 只把歌曲塞给列表视图，没有写回 store 的 `listDetailInfo.list`，而 `ActionBar` 的「播放全部」读的正是这个字段，于是从别的歌单切进来时读到旧数据或空数组，误报「歌单加载失败，请返回重试」（单点某首歌走列表行，所以正常）。改法：`loadLocalList()` 里把本次歌曲写回 `listDetailInfo.list`，并把 `page`/`maxPage` 置 1。

**网易云每日推荐报 `try max num`**：`src/utils/musicSdk/wy/dailyRec.js` 的 `getList()` 在 catch 里立刻无间隔递归，连续三次请求把限流打成持续失败，最后把内部错误 `try max num` 直接抛给用户。改法：达到重试上限时抛出可读的中文提示（「登录状态失效或请求过于频繁，请稍后重试」），重试之间加 400ms×(retry+1) 退避；`musicDetail.js` 的 `getList()` 同样处理。

### 14.4 可视化页进出进度衔接

现象：进入可视化页从头播放；退出后底部播放器停在进入前的位置，不跟 Web 端进度。

进入侧：`WebViewSyncManager.ts` 的 `activate()` 在接管原生播放前先 `getPosition()` 记下 `entryPosition`，`dispatch()` 发 `loadAndPlay` 时带上 `startAt`；Web 端 `main-CmwZ09fY.js` 在 `canplay` 时把 `currentTime` 设为 `startAt`。只有进页第一首用该位置，之后切歌从 0 开始。

退出侧：`onBackPress` 改为「先同步进度，再 pop」——用 `evaluateJavaScript` 直读 WebView 内的实时进度（`window.__getVizTime()`），配 500ms 兜底（用每秒上报的最新进度）；`applyExitProgress(pos)` 里 `TrackPlayer.seekTo(pos)` 后：

1. 主动 `global.app_event.setProgress(pos)`：因为暂停态下进度 store 的定时器不跑，不主动通知的话底部 UI 会停在旧位置。
2. `getPosition()` 复查真实位置，误差 > 2 秒就延迟 250ms 重试，最多 3 次——防止退出转场期间 seek 被覆盖。

Web 端加了 `progress` 每秒上报、`seek` 与 `requestProgress` 消息处理，作为进出的双向同步通道。

验证：进入时 Web 进度与原生存量吻合；Web 内拖到 2:40 后退出，底部播放器显示同步到对应位置（用户确认「进出切换有点慢，但成功了」）。
