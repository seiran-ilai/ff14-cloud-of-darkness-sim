# 暗黑之雲機制模擬器（正式版 1.0）

> 正式版 1.0：機制與數值多為估計，可能和實戰有出入，發現問題歡迎回報（Threads 或 GitHub Issues）。
>
> **版本號**：網站只有一個版本（正式版），部署在網站根目錄。版本號寫在 `package.json` 的 `version`，建置時注入（`vite.config.ts` 的 `__APP_VERSION__`，`src/core/version.ts`），頁首與 `<title>` 只顯示主版號和次版號，例如「正式版 1.0」。

FF14「滅・暗黑之雲激鬥戰」的機制練習器：P1 開場、P2／P4 魔法陣（兩條時間軸）、P3 華容道，可以單一階段、連續打到最後、單一機制或隨機練習。
在網頁上用鍵盤滑鼠操作角色，有 23 名照攻略跑位的隊友，可看示範、慢動作回放失誤。

**直接玩：** https://seiran-ilai.github.io/ff14-cloud-of-darkness-sim/

Vite + TypeScript（strict）+ Canvas 2D，沒有 UI 框架。

## 資料來源與攻略來源

本模擬器的機制與打法整理自以下來源，感謝原作者：

| 用途 | 來源 |
|---|---|
| 本攻略原文（イディル改） | [イディルシャイア居住區](https://kanatan.info/archives/38822195.html) |
| 中文翻譯 | [cycleapple FF14 繁中高難攻略 — 滅・暗黑之雲激鬥戰](https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness/) |
| 站位小抄 | [cycleapple 小抄工具](https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness-cheatsheet/) |
| 各機制說明（機制效果、減益秒數、時間軸） | [FF14 灰機 wiki](https://ff14.huijiwiki.com/)（簡體中文，已轉繁體整理）；減益秒數模擬器使用推算值 |
| 子言+MMW 打法（華容道） | [bilibili 子言+MMW 影片](https://www.bilibili.com/video/BV1KMPVeSEbr)、[cycleapple 小抄「子言+MMW」](https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness-cheatsheet/) |

- 整理後的機制文件：[`docs/cod-mechanics.md`](docs/cod-mechanics.md)（P1、P2、P4）、[`docs/p2-strategy.md`](docs/p2-strategy.md)（P3 華容道）、[`docs/zy-strategy.md`](docs/zy-strategy.md)（子言+MMW 打法與待確認清單）。打法以標「【攻略處理】」的內容為準。
- **招式名稱用台服官方譯名**（cactbot 收錄），說明文字每段第一次出現時標註玩家俗稱，例如「火光（俗稱核爆）」；詠唱條、失誤訊息等短文字只用官方名。官方名／俗稱／英文名／Action ID 對照集中在 [`src/core/names.ts`](src/core/names.ts)。
- **各技能詠唱秒數、AOE 大小、場地尺寸大多是估計值**（攻略與 wiki 都沒寫明），集中在 [`src/core/tuning.ts`](src/core/tuning.ts) 並標「估計」，主要用來練習順序、面向與反應。發現與實戰不符歡迎開 issue。
- © SQUARE ENIX｜FINAL FANTASY XIV 為 SQUARE ENIX 的商標。本工具為玩家自製的非官方練習工具，與 SQUARE ENIX 無關。
- 圖示：[XIVAPI](https://v2.xivapi.com/)（狀態與玩家技能的遊戲圖示，存在 `public/icons/`、檔名＝Icon ID，執行時不外連；王的技能在遊戲裡都是同一個通用圖示，模擬器不放圖示、只寫招式名）。
- 模擬器製作：[@ilainosu.ffxiv](https://www.threads.net/@ilainosu.ffxiv)（Threads）

## 指令

重構前的單檔版本在 `legacy/cod-sim.html`（測試的對照基準）。

```
npm install
npm run dev      # 開發伺服器
npm test         # Vitest：幾何、示範模式自動跑、legacy 對照、イディル改固定種子對照、名詞標示與圖鑑、UI 冒煙測試
npm run build    # 型別檢查 + 打包到 dist/
```

## 結構

```
src/
  main.ts            進入點：組裝模組、固定步長迴圈（模擬 1/120 秒，渲染插值）
  debug.ts           dev 模式才載入：window.__sim，以及截圖用網址參數（見下）
  core/              常數、幾何、判定圈碰撞（hit.ts）、可設定種子的亂數、localStorage、設定、
                     tuning.ts（所有估計值集中處，依實戰校正只改這裡）、攻略站位（positions.ts）
  game/              狀態型別、事件排程、判定結果、模擬一步、技能、隊友自動跑位、Session（開局／種子／起點／錄影）、
                     回放錄影（replay.ts）、紀錄與失誤統計（stats.ts）
  mechanics/         每個機制一檔：(G, t0, 參數) => 結束時間；檔頭註解寫時間點、判定規則、估計值
  drills/            階段（P1～P4、時間軸 1／2）、單一機制（可串成「弱點練習」）、隨機練習
  render/            Canvas 繪製（只讀狀態）：鏡頭、場地、王與手勢、預兆、特效、角色
  ui/                DOM：HUD、技能列、說明、覆蓋層（結算／回放）、設定、音效
  input/             鍵盤、滑鼠
tests/
```

## 截圖／除錯網址參數（只在 `npm run dev`）

`/?drill=tl1&seed=7&t=40&auto=1&cam=follow` 會用示範模式直接快轉到 40 秒並停住；加 `&gloss=關鍵字` 會打開圖鑑並搜尋。
`drill` 可用 `tl1`、`tl2`、`embrace`、`volley`、`death`、`aero`、`blade`、`flareholy`、`petrify`、`beam`，以及 P3 華容道的 `p2open`、`p2grid`（程式裡沿用 p2 命名），P1 開場是 `opener`。

## 分享這局的連結

結算卡、失誤卡的「複製這局的連結」：`?strategy=zy&drill=run:one:p3&al=A&role=D3&seed=123456&at=240`（`drill` 不含 `zy:` 前綴；`at` 是起點秒數，從頭開始不帶）。打開後停在同一局的準備卡，之後第一次開新局就把這些參數從網址拿掉（只留 `strategy`）。參數名稱固定，之後只能加、不能改（`src/game/share.ts`）。舊的 `?strategy=` 連結照舊。

## 打法

可選 **イディル改**（預設）或 **子言+MMW**：電腦版在頁首的「打法」切換（開始畫面和設定不再放打法）；手機版收在「座位：… ▾」面板裡，開始畫面也能選。網址參數 `?strategy=zy`。兩套打法的練習紀錄分開。
兩套的階段命名相同（P1 開場／P2 第一次魔法陣／P3 華容道／P4 回到鑽石場地），差別在華容道的處理與火光（俗稱核爆）站位；子言的魔法陣階段沿用イディル改，只有火光不同。
兩套打法哪裡不同只寫在 `src/drills/stratdiff.ts` 一份（模擬器說明卡、教學頁的「兩套打法對照表」`guide.html#compare`、圖鑑的「子言+MMW 專用」共用）。
詳見 [`docs/zy-strategy.md`](docs/zy-strategy.md)。練習項目 key 加 `zy:` 前綴就是子言版（例如 `zy:run:one:p3`），程式在 `src/mechanics/zy/`、`src/drills/strat.ts`、`src/drills/zy.ts`。

## 練習模式

- **連續**：從選的階段一路打到最後（P1 開場 → P2 第一次魔法陣 → P3 華容道 → P4 第二次魔法陣，P4 用 P2 沒用到的時間軸，最後是暗之大氾濫強制團滅）。
- **單一階段**：只打 P1～P4 其中一段。魔法陣（P2／P4）隨機一套時間軸；階段列的「時間軸 1」「時間軸 2」只練其中一套。
- **單一機制**：從 P2／P4 魔法陣、P3 華容道兩列裡選一個機制單獨練。圖鑑裡的王招式、小王招式也有「練這招」，直接切到對應的練習項目和那招的起點（停在準備卡）。
- **練習中換項目先確認**：自己練、倒數或進行中時換練習項目、打法或座位，會先問「目前這局會中斷，確定要換嗎？」；暫停中、結算後、準備卡和看示範時直接換。
- **隨機**：從勾選的機制（全選 → 階段 → 單一機制）隨機出題，可選重複／不重複、1～5 分鐘；不同場地的機制會瞬間切換場地。
- **機制教學頁**（`guide.html`，模擬器左邊查資料面板最下面的「機制教學」；手機版在頁首）：一整頁往下捲、左側索引（手機是下拉選單）快速跳到指定機制；各階段流程、每個機制的效果／預兆／應對全部展開，動態圖（捲到哪段播哪段）直接播放模擬器的示範（照攻略站位自動跑的隊友），可選座位看自己的站位與走位、調速度、換一局。程式在 `src/guide.ts`。
- **開始方式**：失誤即停／失誤不停／看示範。
- **手機版**：版面窄到一欄（≤ 720px）自動切換，只能看示範（選座位 → 選階段或單一機制 → 看示範），畫面下方有「機制提示」卡（目前詠唱的處理方式、提示、王台詞與這局的提示紀錄）。程式在 `src/ui/mobile.ts`。
- **名詞標示與圖鑑**：說明文字裡的專有名詞依分類標示（王招式金色螢光筆、小王招式紫色、狀態紅底＋遊戲圖示、玩家技能綠底＋遊戲圖示、站位用語底線），同一張說明卡只標第一次；滑鼠移上去顯示一句話說明，點一下打開「圖鑑」並跳到那一筆（手機點一下先顯示小卡）。圖鑑可用官方名、俗稱、英文名、關鍵字搜尋，分類篩選，顯示效果、目前打法的處理方式與出現階段；模擬器與教學頁都有「圖鑑」按鈕，電腦版快捷鍵 `/`。詞庫在 `src/core/glossary.ts`（和名詞標示共用），畫面在 `src/ui/glossary.ts`。
- **畫面圖示**：狀態列、隊友頭上的狀態、技能列用遊戲圖示（`public/icons/`）；王與小王的詠唱條分開兩條，只寫招式名（遊戲裡王的技能都是同一個通用圖示，不放圖示）；陰冷擁抱手勢與頭頂點名標記是自繪的（`src/render/hands.ts`、`src/render/marks.ts`）。
- **電腦版版面**（2026-12-27 重整）：頁首一列（標題、練習、打法、座位、操作說明、設定），練習和座位按下去是下拉選單（第一次來自動打開座位選單），程式在 `src/ui/pop.ts`。左邊「查資料」面板預設收合成直書分頁（攻略、時間軸、紀錄，下面是圖鑑、機制教學、關於），展開後內容在面板裡捲動並記住上次的分頁（設定值 `refTab`，`src/ui/refpanel.ts`）。右欄是機制提示、「接下來」（時間軸的後 3 招和幾秒後）、紀錄、這局出現過的提示。舞台邊長用視窗高度減掉頁首、留白和技能列，1366×768、1440×900 整頁不用捲動。原本的頁尾收在「關於」視窗（版本標籤或查資料的「關於」）。
- **機制提示卡**：電腦版在右欄最上面（右欄自己捲動）。遊戲畫面寬度小於 760px（較小的電腦螢幕）時，詠唱提示與王台詞不疊在畫面上（避免擋住王的手勢與跑位），只顯示在這張卡；按右欄的「收起」時改疊在畫面上。

網址參數 `drill` 也可以用 `run:cont:p1`、`run:one:p3`、`rand:r:3:p3fear,p3spin` 這種格式；子言版加 `zy:` 前綴或另外加 `&strategy=zy`。

## P3 華容道

攻略整理在 `docs/p2-strategy.md`。場地與機制尺寸大多是從攻略示意圖推估的，集中在 `src/core/tuning.ts` 的 `P2`、`DOMAIN`、`TRIPLE`、`WAVEBALL`。
場地幾何與攻略站位在 `src/core/p2.ts`，格子規則在 `src/game/p2state.ts`，內場隊友自動跑位的格子導航與刷新在 `src/game/p2nav.ts`，機制在 `src/mechanics/p2/`。
