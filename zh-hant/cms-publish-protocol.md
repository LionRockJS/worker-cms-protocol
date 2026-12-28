# CMS 發佈協定

**版本：** 1（草案）
**草案修訂號：** 1（[變更記錄](changelog.md)）
**狀態：** 待發表草案
**原文：** [英文版](../en/cms-publish-protocol.md)。如兩個版本有歧異，以英文版為準。
**參考 CMS：** [Worker CMS](https://github.com/LionRockJS/worker-cms)
**相關文件：** [CMS 核心協定](cms-core-protocol.md)、[CMS 功能協定](cms-features-protocol.md)、[CMS 插件協定](plugin-protocol.md)、[CMS 安全協定](cms-security-protocol.md)、[CMS 符合性協定](cms-conformance-protocol.md)

本文件規定內容管理系統（CMS）如何公開頁面、保存已發佈副本的發佈庫，以及公開網站如何讀取該發佈庫並把提交內容寫入其中。目標是讓開發者能以任何程式語言，建立可向現有網站供應內容的 CMS，或可配合任何 CMS 的網站。

## 目錄

1. [慣例](#1-慣例)
2. [範圍](#2-範圍)
3. [符合性](#3-符合性)
4. [快照](#4-快照)
5. [發佈](#5-發佈)
6. [撤回](#6-撤回)
7. [標籤](#7-標籤)
8. [已發佈資料庫](#8-已發佈資料庫)
9. [已發佈檔案](#9-已發佈檔案)
10. [讀取](#10-讀取)
11. [提交內容](#11-提交內容)
12. [獲准公開的個人資料](#12-獲准公開的個人資料)
13. [版本與擴充](#13-版本與擴充)
14. [安全考慮](#14-安全考慮)
15. [附錄 A：測試向量](#附錄-a測試向量)
16. [附錄 B：實作檢查清單](#附錄-b實作檢查清單)
17. [附錄 C：參考 CMS 說明](#附錄-c參考-cms-說明)

---

## 1. 慣例

本文件以粗體標示規範用語：**必須**（MUST）、**不得**（MUST NOT）、**需要**（REQUIRED）、**建議**（SHOULD）、**不建議**（SHOULD NOT）、**推薦**（RECOMMENDED）、**可以**（MAY）及**可選**（OPTIONAL）。只有以粗體出現時，這些用語才按 RFC 2119 及 RFC 8174 對相應英文大寫用語的定義解釋。

規則中的指示即使沒有採用這些用語，例如「須提供理由」或「切勿儲存 token」，亦與**必須**或**不得**具同等約束力。標明僅供參考的部分除外。

頁面、lect、標籤、分類及其他內容用語，定義見[核心協定](cms-core-protocol.md#1-慣例)。JSON 以 UTF-8 編碼。

| 用語 | 意思 |
| --- | --- |
| 目標（target） | CMS 發佈到的地方：資料庫、一組檔案或插件。 |
| 發佈庫（store） | 網站直接讀取的目標，採用第 8 及 9 節所述兩種形式之一。 |
| 快照（snapshot） | CMS 為一個頁面送往目標的內容。 |
| 已發佈副本（published copy） | 目標所持有的頁面。 |
| 網站（site） | 讀取發佈庫並向訪客顯示的程式。 |
| 提交內容（submission） | 網站寫入發佈庫的記錄，例如表格答案。 |

## 2. 範圍

```
            snapshot            read
  +-----+  ----------> +-------+ --------> +------+
  | CMS |              | Store |           | Site |
  +-----+ <----------  +-------+ <-------- +------+
             import             submission
```

圖中文字：CMS 把快照（snapshot）寫入發佈庫（Store），網站（Site）讀取（read）發佈庫；網站把提交內容（submission）寫入發佈庫，再由 CMS 匯入（import）。

以下各項不在本文件範圍內：

- 草稿、版本及回收筒，見核心協定[第 12 節](cms-core-protocol.md#12-頁面生命週期)；
- CMS 如何把快照送往插件，見插件協定[第 12 節](plugin-protocol.md#12-發佈目標)；
- 網站的公開網址、設計及搜尋；
- CMS 如何記錄失敗的操作，或由誰批准發佈。

## 3. 符合性

各參與方**必須**按自身角色及已啟用的功能遵守 [CMS 安全協定](cms-security-protocol.md)。請依照 [CMS 符合性協定](cms-conformance-protocol.md)測試並報告已實作的部分。可選模組仍屬可選。

| 角色 | 須遵從 | **可選**部分 |
| --- | --- | --- |
| CMS | 第 4 至 7 節，以及第 8 或 9 節 | 另一種發佈庫形式、多個 CMS（8.3 至 8.4）、提交內容（11）、獲准公開的個人資料（12） |
| 只讀取的網站 | 第 8 或 9 節，以及第 10 節 | 無 |
| 會寫入的網站 | 第 8 及 11 節 | |

- 只向插件發佈的 CMS 遵從第 4 至 7 節，毋須發佈庫。
- 提交內容需要資料庫。對網站而言，檔案是唯讀的。
- 要執行已存在的網站，CMS **必須**提供該網站所讀取的形式。目前已知的網站，全部以 SQLite 讀取資料庫（第 8 節）。

## 4. 快照

快照載有目標就一個頁面所需的一切，取自草稿在某一刻的內容。其 JSON 形式及欄位載於插件協定[第 12 節](plugin-protocol.md#12-發佈目標)。

| 部分 | 內容 |
| --- | --- |
| `page` | 核心協定[第 4 節](cms-core-protocol.md#4-頁面)的頁面欄位。`lect` 已按第 4.1 節縮減 |
| `tags` | 頁面的標籤連結，按其權重排序 |
| `tagCatalogue` | 這些連結所指的每個標籤各一次，資料完整 |
| `publishedAt` | 發佈時間，採用 ISO 8601 UTC |

- 頁面及標籤以 `uuid` 識別，見核心協定[第 4.4 節](cms-core-protocol.md#44-id-與-uuid)。`tags` 的每一項有連結的 `uuid`，並在 `tag_uuid` 載有標籤的 `uuid`。
- 指標**必須**載有 uuid。如插件在草稿中留下 id，見插件協定[第 9.12 節](plugin-protocol.md#912-id-與-uuid)，CMS **必須**改為傳送該頁面的 `uuid`；如沒有頁面具有該 id，則傳送空字串。
- 每次傳送前須略去頁面存取限制、版本歷史、草稿的 `revision`、`creator`、`editors` 及其他編輯中繼資料。須移除頁面及標籤 lect 各層的 `_modifier` 及 `_updated_at`，包括區塊及可重複欄位。單獨傳送標籤時亦然。任何欄位規則或批准均不得恢復這些值。插件協定第 12 節的傳送修訂號標頭與草稿修訂號分開處理。
- 同一次發佈的所有目標**必須**得到相同的快照，插件協定[第 12.1 節](plugin-protocol.md#121-目標接收甚麼)對個別插件隱藏的部分除外。

### 4.1 縮減 lect

移除編輯中繼資料（第 4 節）後，CMS **必須**在送往任何目標前按以下次序縮減餘下的 lect。

1. **欄位規則**：套用所有適用的 `publishLect` 規則，包括保留下來的限制。只保留每項規則均容許的欄位。`keep` 只留下所列的頂層鍵，`drop` 則移除所列的鍵。名稱 `link` 亦涵蓋 `link__url` 及所有以 `link__` 開頭的鍵。同一規則中兩者同時存在時以 `keep` 為準。使用 `keep` 時，`_type` 及 `_pointers` 亦會保留，但其他鍵不會，因此要發佈 `_blocks`，就**必須**把它列出。
2. **私隱標示**：移除所有由現行 `sensitiveFields` 政策標示的欄位。唯一例外是只屬 `pii`、並經管理員批准公開的欄位（第 12 節）。一律移除 `spi` 及 `phi`。

私隱標示在最後處理，以免欄位規則重新加入私隱欄位。所有目標均須套用[插件協定第 5.7 節](plugin-protocol.md#57-內容類型)及以下限制。只有確認沒有規則、標示或保留的發佈限制時，才可送出完整 lect。政策不明時，按第 5.1 節拒絕發佈該頁。

**更改發佈欄位。** 移除插件、清除標示或更改欄位規則本身**不得**擴大可送出 CMS 的資料範圍。原有發佈限制須與可編輯的私隱標示分開保存。另行決定前，原有限制及現行規則同時適用。若無法安全重現原有保護，略去該欄位。移除允許清單等情況下，亦須繼續排除原本不涵蓋的未來欄位。

- 擴大發佈範圍時，具 `content:publish` 權限的管理員**必須**按[安全協定第 6 節](cms-security-protocol.md#6-後台操作)審核並確認確切的租戶、類型、政策修訂號、欄位、呈現形式及目的地。顯示屆時可見的內容，拒絕已失效的批准。對一個目的地的決定**不得**擴大另一個目的地的範圍。各目的地限制不同時，第 4 節的共用快照只包含所有目的地均允許的內容。
- 批准只改變許可範圍，**不得**觸發傳送、凌駕現行標示（第 12 節除外）或繞過第 5 節。手動、自動、排隊及重試傳送都要檢查限制。按第 5.3 節取消已失效的傳送。
- 收緊規則若影響已上線的副本，CMS **必須**盡快以獲授權的縮減快照取代它們，或按第 6 節撤回。令受影響的快取失效，追蹤尚未確認的清理工作直至完成。

例如，管理員清除保留的 `guest.email` 標示後，下次發佈仍會略去先前已移除的電郵地址。發佈該欄位須另作決定，並執行一次獲授權的發佈。

頁面的 `name` 及 `slug` 是公開的，不會縮減，因此不應放入個人資料。某類型的名稱如以 `pageName` 標示為個人資料（[插件協定第 5.7 節](plugin-protocol.md#57-內容類型)），除非該名稱已獲批准公開（第 12 節），否則快照**必須**以 `page_type` 作為 `name`。
即使名稱已獲批准公開，已標示的名稱仍須配以經核實的隨機 slug。完成插件協定第 5.7 節的遷移前不得傳送。含舊有個人資料 slug 的副本須按收緊規則的程序清理。

## 5. 發佈

發佈須由有權限的使用者或獲授權的服務執行。插件呼叫另需寫入範圍及 `publish:trigger`。儲存草稿**不得**觸發首次發佈。已上線的頁面只有在符合以下所有條件時，才**可以**於儲存時重新發佈：

- 擁有該類型的插件在 `autoPublishTypes` 宣告了此類型，且管理員已另行批准該類型自動發佈（插件協定第 6.3 節）。
- 使用者有權發佈該頁面，或服務對該頁面有 `page-publish` 授權。
- 如經插件呼叫，該插件亦須具備上述發佈權。

否則，獲准的一般儲存只更改草稿。明確要求發佈卻沒有權限時，**必須**拒絕。

[對等複寫](plugin-protocol.md#108-cms-對等複寫)的寫入**必須**只儲存草稿，即使該類型已啟用自動重新發佈亦然。B **必須**保持複本私有。發佈或轉送複本內容須另獲來源授權及本地批准。其後發佈時須完整套用第 4 至 6 節。複寫授權不能放寬 PII、SPI 或 PHI 的過濾規則。

### 5.1 不能發佈的內容

遇到以下情況，CMS **必須**拒絕整個頁面，並且不向任何目標傳送任何內容：

- 發佈時段按[核心協定第 4.2 節](cms-core-protocol.md#42-發佈時段)屬無效，拒絕原因為 `invalid_publication_window`；
- 其頁面類型是提交內容類型（第 11 節），因為原件已在發佈庫中；
- 不知道其頁面類型的規則（第 4.1 節）；或
- 如 CMS 設有健康資料的分級，而頁面的類型或其中一個標籤被列為健康資料，或無法讀取該分級。

拒絕並不等於目標失敗。CMS **必須**告知使用者原因，而**不得**通報 `publish`。

### 5.2 執行發佈

1. 取得快照。
2. 把快照送往每個可接收該頁面類型的目標。其中一個目標失敗，**不得**令其他目標停止。
3. 逐一列出失敗目標的名稱。如沒有任何目標可接收該頁面，須說明此事，因為頁面並未發佈。
4. 每次發佈操作中，每個頁面在首個合資格目標確認接收時通報一次 `publish`，包括重試時才收到的首次確認（核心協定[第 12.7 節](cms-core-protocol.md#127-事件)）。須一併持久記錄確認及通報決定。其後收到其他確認、重試或重新啟動，均**不得**為同一頁面的同一次操作再次產生事件。

沒有合資格目標或尚未收到任何確認時，不得通報 `publish`。逾時表示傳送結果未明。部分成功時，保留已確認的副本，並列出所有尚未確認的目標。事件只表示至少一個目標確認接收，並不說明其他目標的狀態或頁面是否在發佈時段內。

- 再次發佈同一頁面會完全取代副本。快照中不再存在的欄位、連結或標籤，在副本中亦**必須**消失。
- 以 `uuid` 找出副本。
- **可以**同時傳送多個頁面。每個頁面**必須**要麼完整寫入，要麼完全沒有寫入。

### 5.3 重試

目標可能已儲存頁面，卻未能回應。因此每項操作**必須**可以安全地重複，而 CMS **必須**為每項操作指定一個 id，並在重複時沿用。插件目標亦會檢查[插件協定第 12 節](plugin-protocol.md#12-發佈目標)的頁面修訂號，並拒絕遲到的操作。對其他發佈庫，CMS **必須**依次寫入或以等效方式確保次序。

CMS **可以**自行重複失敗的操作。在此之前：

- **必須**再次檢查第 5.1 節的所有項目、使用者或服務的現行權限及目標批准。如已批准的內容或政策有變，取消舊發佈，要求重新授權及執行。
- **不得**覆寫同一頁面較後操作的結果。
- 重試時**不得**換上較新的草稿。撤回是第 6 節的清理工作，毋須重新取得發佈權。

## 6. 撤回

撤回會從每個目標移除副本，連同其連結。以 `uuid` 識別頁面。傳送至插件時，亦附有操作及修訂號標頭（插件協定第 12 節）。

- 撤回**必須**送往每個目標，包括可能已不再獲准接收該頁面類型的目標。
- 移除未知的 `uuid` 視為成功。
- 撤回**不得**移除提交內容（第 11.4 節），而如沒有撤回任何內容，**必須**告知使用者。
- **必須**回報失敗的目標，因為頁面在該處可能仍然公開。
- CMS 通報 `unpublish`，見核心協定[第 12.7 節](cms-core-protocol.md#127-事件)。
- 頁面所顯示的檔案留在原處。

為每個目標持久保存最新預期狀態及待處理操作。尚未確認時回報 `pending`，所有必要移除均獲確認後才回報 `complete`。CMS **必須**逐步延長等待時間，重試暫時失敗的操作。若遭永久拒絕，通知管理員並在修正後繼續。不可為恢復移除權而傳送新內容。還原後獲授權的新發佈，只會取代該目的地先前的撤回操作。不可重試已被取代的操作。

任何刪除路由把頁面移至回收筒時，均會撤回該頁面，見核心協定[第 12.4 節](cms-core-protocol.md#124-回收筒)。撤回可能失敗，因此回收筒內的頁面仍可能有副本。CMS **不得**清除這樣的頁面後便置之不理：它要保留 `uuid`，並重複撤回直至成功。

## 7. 標籤

發佈庫有自己的標籤清單。網站需要它才能把連結轉為名稱。

| CMS 中的變更 | 發佈庫中的變更 |
| --- | --- |
| 發佈頁面 | 先新增或取代 `tagCatalogue` 內的標籤，然後才處理連結 |
| 建立或更改標籤 | 新增或取代該標籤 |
| 更改分類的 slug，或刪除分類 | 取代其所有標籤 |
| 刪除標籤 | 移除該標籤及其連結，其下層標籤的 `parent_id` 及 `parent_uuid` 變為 null |

- 標籤的變更**建議**立即送達發佈庫，毋須重新發佈頁面。
- 分類不會發佈。以標籤上的 `taxonomy_slug` 作為分組的鍵。
- 標籤可能比其上層標籤更早送達。待上層標籤送達時，兩者便會連結（第 8.2 節）。
- CMS **建議**提供重新傳送全部標籤的功能，以照顧曾遺漏部分標籤的發佈庫。
- 發佈庫會得到標籤的名稱及移除編輯中繼資料後的 `lect`（第 4 節）。私隱標示不適用於標籤，因此標籤不應載有個人資料。

檔案形式把標籤存於每個頁面內，因此標籤改名後，檔案中的標籤會維持原狀，直至頁面再次發佈。

## 8. 已發佈資料庫

由於網站直接查詢資料表，以下名稱屬本協定的一部分。

每個資料庫只供一個 CMS 發佈內容。兩個 CMS 共用時，兩者會匯入相同的提交內容，而且各自會把對方的頁面當作遺留的副本（第 11.3 節）。連接多個 CMS 的方法載於第 8.3 節。

### 8.1 資料表

`pages`：

| 欄 | 類型 | 內容 |
| --- | --- | --- |
| `id` | 64 位元整數，唯一 | 由此資料庫給予，與 CMS 中的 `id` 無關 |
| `uuid` | 文字，唯一 | 頁面的 `uuid` |
| `created_at` | 文字 | 該列首次寫入的時間 |
| `updated_at` | 文字 | 該列最近一次寫入的時間 |
| `name`、`slug` | 文字 | 與草稿相同。`slug` 在此**並非**唯一 |
| `weight` | 數字 | 排序值 |
| `start`、`end`、`timezone` | 文字或 null | 發佈時段 |
| `page_type` | 文字或 null | null 表示 `default` |
| `lect` | 文字或 null | 已縮減的 lect，以 JSON 編碼 |
| `parent_id` | 64 位元整數或 null | 上層頁面在此資料表中的 `id`，見第 8.2 節 |
| `parent_uuid` | 文字或 null | 上層頁面的 `uuid`，即使它不在發佈庫內 |
| `creator`、`editors` | 整數、文字或 null | 舊有欄位。發佈方在新增及取代時均**必須**寫入 null |

`page_tags`：

| 欄 | 類型 | 內容 |
| --- | --- | --- |
| `id` | 64 位元整數，唯一 | 由發佈庫選定 |
| `uuid` | 文字，唯一 | 連結的 `uuid` |
| `page_id` | 64 位元整數 | `pages` 中的 `id` |
| `tag_id` | 64 位元整數 | `tags` 中的 `id` |
| `weight` | 數字 | 連結的排序值 |
| `created_at`、`updated_at` | 文字 | 與 `pages` 相同 |

`tags`：

| 欄 | 類型 | 內容 |
| --- | --- | --- |
| `id` | 64 位元整數，唯一 | 由此資料庫給予 |
| `uuid`、`slug` | 文字，唯一 | 與 CMS 相同 |
| `parent_id` | 64 位元整數或 null | 上層標籤在此資料表中的 `id`，見第 8.2 節 |
| `parent_uuid` | 文字或 null | 上層標籤的 `uuid` |
| `name`、`weight`、`taxonomy_slug`、`lect` | 與核心協定[第 9 節](cms-core-protocol.md#9-標籤與分類)相同 | `lect` 為文字，以 JSON 編碼 |
| `created_at`、`updated_at` | 文字 | 與 `pages` 相同 |

- `created_at` 及 `updated_at` 為 UTC，寫成 `2026-04-02 10:30:00`。
- 插入時如略去 `id`、`uuid`、`created_at` 及 `updated_at`，資料庫**必須**自動填入。寫入提交內容的網站依賴這一點。
- 資料庫**可以**有更多欄及資料表。網站**必須**指明所讀取的欄，而**不得**依賴其他欄。

### 8.2 寫入

- CMS **必須**先寫入頁面的標籤，再寫入其連結，以免有連結指向不存在的標籤。
- CMS **必須**在同一交易內寫入頁面及其連結。
- CMS **不得**更改或移除並非由它寫入的列。例外情況見下文，以及第 11.3 及 11.4 節。
- CMS **必須**以 `uuid` 尋找頁面或標籤的列。已存在的列保留其 `id`，新的列則由資料庫給予 `id`。
- `parent_id` 是 `parent_uuid` 所指的列的 `id`，如沒有該列則為 null。CMS 加入頁面時，**必須**為以它作為上層頁面的列設定 `parent_id`；移除頁面時，則把該值改回 null。這包括並非由它寫入的列。標籤的 `parent_id` 的運作方式相同。
- 標籤的 `slug` 可能已被 `uuid` 不同的另一標籤佔用。此時 CMS **必須**把該目標視為失敗（第 5.2 節），並告知使用者哪兩個標籤互相衝突。如頁面的標籤無法寫入，該頁面亦**不得**寫入。
- 在葉資料庫（第 8.3 節）中，所有標籤都來自該 CMS，因此它**可以**直接取代造成衝突的標籤。
- 只有 CMS 會建立及更改資料表，網站**不得**如此。

### 8.3 多個 CMS

授予另一 CMS 工作資料庫的存取權前，先套用[第 8.4 節](#84-管理權限範圍與複寫)的管理權限範圍。

**可選**。CMS 可發佈到多個資料庫。每個資料庫屬於以下其中一種：

- **葉資料庫**（leaf），供網站使用；或
- 另一個 CMS 的**工作資料庫**（working database），載有其草稿。該 CMS 再發佈到自己的資料庫。

由於每個資料庫只供一個 CMS 發佈內容，各 CMS 與資料庫組成一棵樹。樹的分支及層數不限，葉資料庫可位於任何一層：

```
                         +--------+
                    +--> | Leaf 1 | <--> Site 1
  +-------+         |    +--------+
  | CMS A | <-------+
  +-------+         |    +------------------+       +--------+
                    +--> | Working database | <---> | Leaf 2 | <--> Site 2
                         | of CMS B         |       +--------+
                         +------------------+
```

頁面由左至右傳送，提交內容則由右至左，每次經過一個資料庫。兩者共用一個資料表，原因就在於此：毋須另外同步第二個資料表。

- 每個資料庫自行給予 id，因此各 CMS 毋須就任何事情互相協調。它們只共用 uuid，見核心協定[第 4.4 節](cms-core-protocol.md#44-id-與-uuid)。
- 兩個 CMS 的標籤可能有相同的 slug。這是餘下的唯一一種衝突（第 8.2 節）。
- 網站**必須**只使用葉資料庫。工作資料庫載有未經發佈的草稿。
- 對 CMS B 而言，CMS A 發佈的頁面與任何草稿無異。其 slug 可能與另一份草稿相同，兩者都會保留。是否再向下發佈，由 CMS B 決定。
- 在 CMS B 的工作資料庫中，CMS A 亦會看到 CMS B 的草稿。它**必須**不理會這些草稿，但會匯入當中的提交內容（第 11.3 節）。
- 提交內容由葉資料庫向上傳送至其上的每個 CMS，永遠不會傳到另一分支。

### 8.4 管理權限範圍與複寫

只有同一管理機構掌管兩個 CMS、其儲存權限及營運人員，才可按第 8.3 節共用工作資料庫。A **不得**直接存取由另一機構獨立管理的 B 的工作資料庫。這類部署可透過已批准的插件目標傳送過濾後的快照，或按[插件協定第 10.8 節](plugin-protocol.md#108-cms-對等複寫)建立私有可編輯複本。系統**可以**支援其中一種或兩種方式。兩者的憑證、批准、複本及修訂計數器須分開保存。

| 事件 | 已發佈快照 | 私有複本 |
| --- | --- | --- |
| A 儲存草稿 | 套用第 5 節 | 通知 B，由 B 讀取已獲授權的記錄 |
| B 儲存本地修改 | 本協定不會向上游寫入 | B 向 A 送出有條件的 PATCH |
| A 撤回發佈 | 按第 6 節移除快照 | 重新檢查存取權。單是撤回不會刪除草稿 |
| A 將來源移至回收筒 | 撤回所有已發佈副本 | 停止寫入並令複本失效 |
| A 撤銷複寫授權 | 獨立的發佈權不變 | 停止同步並執行保留決定 |

發佈 hook 或 `publish/remove` 均不能證明仍有草稿存取權。第 11 節的提交內容是獨立的新記錄。複本**不得**經提交途徑更新現有記錄。

## 9. 已發佈檔案

第二種形式是一組 JSON 檔案，供沒有資料庫的網站使用：

| 檔案 | 內容 |
| --- | --- |
| `pages/<uuid>.json` | 一個頁面 |
| `index.json` | 所有頁面的清單 |

頁面檔案有 `uuid`、`name`、`slug`、`weight`、`start`、`end`、`timezone`、`page_type`、`parent_uuid`、`lect`、`tags` 及 `published_at`。其中 `lect` 是物件而非文字。`tags` 的每一項有連結的 `uuid`、`tag_uuid` 及 `weight`，以及標籤的 `slug`、`name` 及 `taxonomy_slug`。

索引為 `{ "generated_at": "...", "pages": [...] }`。每一項有 `uuid`、`name`、`slug`、`page_type`、`weight`、`start`、`end`、`timezone`、`parent_uuid`、`tags` 及 `published_at`，其值均與頁面檔案相同。其次序沒有意義。

- CMS **必須**先寫入頁面檔案，再寫入索引。撤回頁面時，**必須**先移除檔案，再移除索引中的項目。
- 兩次同時進行的發佈**不得**遺失索引中的項目（第 5.3 節）。
- 檔案不載有頁面 `id`。指標或上層頁面指向 `pages/<uuid>.json`。
- 只有目前索引列出該 UUID，且目前頁面檔案存在並載有相同 UUID，頁面才可見。內容、slug、排序及發佈時段（第 10.1 節）以檔案為準。以索引找出候選頁面。提供頁面或清單項目前須核實兩者，讀取快取時亦然（第 10.4 節）。**可以**使用一致的快照或經等效驗證的快取，省卻分開讀取。切勿顯示過時的索引欄位。任何一項無法核實時須隱藏頁面。
- 因此，只有新檔案時頁面仍隱藏，替換檔案優先於過時的索引資料，而檔案已移除的頁面即使仍在索引中亦視為已撤回。每次變更均須使受影響的快取失效，或在提供內容前重新驗證。按第 5.3 節重試未完成的寫入。只有檔案及索引項目均已移除，才可確認撤回（第 6 節）。

## 10. 讀取

### 10.1 顯示哪些頁面

發佈庫的內容不限於公開頁面。當中有提交內容，亦有只供某類網站在簽署連結後顯示的頁面，例如活動的賓客。

- 網站**必須**有一份它所顯示的頁面類型清單，並在頁面、列表、標籤頁、搜尋及 feed 中**必須**忽略所有其他類型。單有一份要隱藏的類型清單並不足夠：下一個插件就會帶來新的類型。
- 網站**必須**在每次讀取時檢查頁面的發佈時段，見核心協定[第 4.2 節](cms-core-protocol.md#42-發佈時段)。狀態為 `scheduled` 、`ended` 或發佈時段無效的頁面，看起來**必須**與不存在的頁面一樣。
- 讀取端**必須**接受含有編輯中繼資料（第 4 節）的舊副本並忽略這些資料。切勿顯示或轉發這些資料。

### 10.2 尋找頁面

- **按 slug**：同時以類型及 slug 查找。兩個副本可能有相同的 slug，因為草稿可以改名，並在兩者尚未重新發佈之前，把舊 slug 讓給另一頁面。此時取最後寫入的一個。如資料庫中兩者的時間相同，則取 `id` 較大的一個，令每次讀取都找到同一頁面。
  使用檔案儲存時，比較各檔案的 `published_at` 所指的時刻。相同時按 ASCII 字典序選取最大的小寫 UUID。
- **列表**：先按 `weight`，再按 `name` 排序。某標籤的頁面則先按連結的權重排序。
- **上層頁面與指標**：`parent_id` 指向上層頁面，`parent_uuid` 則識別它。指標載有 `uuid`。其背後的頁面可能是草稿、已撤回、不在發佈時段內，或屬於網站不顯示的類型。這些情況一律視為沒有頁面。
- **指向單一頁面的連結**：網址或簽署連結**必須**以 `slug` 或 `uuid` 識別頁面，而非 `id`。單憑 `uuid` 不能證明訪客可以觀看該頁面。
- **標籤**：`tag_id` 可能不指向任何標籤，標籤的 `parent_id` 亦可能不指向任何上層標籤。網站**不得**因此捨棄頁面。

### 10.3 顯示內容

- 次序、語言及欄位變更的規則載於核心協定[第 5.3 節](cms-core-protocol.md#53-讀取)。標籤的譯名在其 lect 內。
- lect 並非安全的 HTML。網站**必須**加以轉義，容許 rich text 之處則要消毒。
- lect 內的網址可以載有指令碼。有關 scheme 的規則載於核心協定[第 14 節](cms-core-protocol.md#14-安全考慮)。
- 無法讀取的 lect 視為空白。
- 媒體值，例如 `/media/2026/cover.jpg`，是 CMS 上的路徑。網站**必須**在前面加上 CMS 的 origin，或自行在該路徑提供相同的檔案。

### 10.4 快取

讀取快取時**必須**執行與重新讀取相同的可見性檢查。快取的判斷結果最遲**必須**在發佈時段的下一個界限失效。確認撤回時使快取失效，或在提供內容前重新驗證。如網站無法可靠接收失效通知，提供快取頁面前**必須**檢查目前的發佈庫，確認頁面未被撤回。列表、搜尋及資訊提供亦適用。

## 11. 提交內容

網站可以接受輸入，例如對邀請的回覆，而毋須呼叫 CMS。它把一列寫入已發佈資料庫，稍後由 CMS 匯入。

提交內容採用專供提交內容使用的頁面類型，即**提交內容類型**（submission type）。CMS 有一份這些類型的清單。插件以 `submissionTypes` 加入自己擁有的類型，見插件協定[第 5.7 節](plugin-protocol.md#57-內容類型)；管理員亦可加入其他類型。

- 屬於提交內容類型的每一列都是提交內容，其他列則不是。
- 不論頁面由誰建立，CMS **不得**發佈屬於提交內容類型的頁面。它**不得**把頁面的類型改為提交內容類型，或由提交內容類型改為其他類型。
- 如 CMS 已發佈某類型的頁面，在撤回這些頁面之前，**不得**把該類型加入清單。
- 類型會留在清單上，直至管理員把它移除，即使其插件不在線或已移除亦然。
- 如有多個 CMS（第 8.3 節），葉資料庫之上的每個 CMS 都須在自己的清單上有該類型。提交內容向上傳送時，會止於第一個沒有該類型的 CMS。CMS **不建議**讓使用者建立或複製這類頁面，因為上層的 CMS 亦會匯入它們。

### 11.1 寫入提交內容

一項提交內容是 `pages` 的一個新列：

| 欄 | 值 |
| --- | --- |
| `id` | 略去，由資料庫給予 |
| `uuid` | 新的隨機值，或略去 |
| `created_at` | 略去，或目前時間。匯入按此次序進行 |
| `name` | 給編輯者看的簡短標籤文字，不能為空。除非第 11.3 節會取代它，否則**不建議**載有個人資料 |
| `slug` | 符合 `^[a-z0-9-]+$`。不得含個人資料。名稱屬個人資料時須使用至少 64 個隨機位元 |
| `page_type` | 一種提交內容類型，**不得**是網站會顯示的類型 |
| `lect` | 有效的 lect，以 JSON 編碼 |
| `parent_id` | 所屬已發佈頁面的 `id`，或 null |
| `parent_uuid` | 該頁面的 `uuid`，或 null |

- 網站**必須**只作插入。它**不得**更改或刪除任何列，即使是自己寫入的。更正即是一項新的提交內容。
- 網站**不得**寫入其他資料表。
- 網站**必須**從發佈庫中找到的頁面取得 `parent_id` 及 `parent_uuid`，永遠不能未經檢查便採用訪客提供的值。
- 如因 `id` 已存在而插入失敗，**建議**重試。
- 網站**可以**讀取自己的提交內容，例如用來顯示之前的答案。它**必須**預期受標示的欄位在匯入後會消失（第 11.3 節）。

CMS 據此建立的草稿有自己的 `id`（第 11.3 節）。對上層的每個 CMS 而言，`page_type` 表明該列是提交內容，`uuid` 則表明是同一項。

### 11.2 網站必須檢查的事項

CMS 不信任提交內容中的任何東西，但只有網站能看到訪客。網站**必須**在該處檢查請求是否獲准，例如以簽署連結核實，並**建議**限制大小、數量及頻率。

### 11.3 匯入

CMS 會定期匯入提交內容，亦會在插件要求時匯入，見插件協定[第 10.1 節](plugin-protocol.md#101-發佈)。

CMS 在它發佈到的每個資料庫中，讀取屬於其提交內容類型的列。對每個 `uuid` 未知的列：

1. 建立一份草稿，沿用相同的 `uuid`，配以自己的 `id`，以及該列的 `name`、`slug`、發佈時段、`page_type`、`weight`、`lect` 及 `created_at`。如 slug 已被佔用，則加上數字，見核心協定[第 4.1 節](cms-core-protocol.md#41-slug)。
   名稱有個人資料標示時，改為產生新的隨機 slug（插件協定第 5.7 節）。
2. 保留 `parent_uuid`，並把 `parent_id` 設為它所指的草稿的 `id`；如沒有該草稿，則設為 null。
3. 如 CMS 保留版本歷史，則新增第一個版本。
4. 通報 `submission`，而非 `create`。

- 匯入**必須**可以安全地重複。`uuid` 可說明某列是否已匯入。
- 儲存草稿之前，CMS **必須**按核心協定[第 5.1 節](cms-core-protocol.md#51-已儲存內容的規則)的規則清理該列的 lect。
- 如 `uuid` 在回收筒內，或其資料已被刪除（第 11.4 節），則**不得**再次匯入。
- 經過另一個 CMS 的提交內容，可能較其他項目遲到，其 `created_at` 卻較早。匯入時**必須**同樣能找到它。
- 把類型加入清單後，匯入時**必須**同樣能找到該類型之前已寫入的列。
- CMS **不得**匯入任何其他類型的列。這樣的列如沒有草稿，可能是頁面已不存在的副本、類型不在清單上的提交內容，或另一個 CMS 的草稿（第 8.3 節）。CMS **不得**撤回它，除非確知是由自己發佈的。在葉資料庫中，CMS **建議**向管理員顯示這些列的類型。
- 除非該類型有私隱標示或保留的發佈限制，否則該列以寫入時的樣子留在發佈庫。有上述任一限制時，草稿儲存後，CMS **必須**以縮減後的 lect（第 4.1 節）取代該列的 lect，並以 `page_type` 取代其 `name`。草稿保留原來的名稱。如有 `pageName` 標示，亦須以草稿的隨機 slug 取代提交記錄的 slug。在此之前，發佈庫保存訪客送出的內容。此規則不適用於另一個 CMS 的草稿（第 8.3 節）。

### 11.4 匯入之後

匯入的提交內容可像任何草稿一樣編輯及刪除，但不能發佈或撤回。

- 把它移至回收筒時，該列仍留在發佈庫。
- 清除它時，**必須**同時刪除該列。CMS **必須**在嘗試之前先記下 `uuid`，重複至成功為止，並且永遠不再匯入該 `uuid`，即使發佈庫是從備份還原的亦然。
- 如該列是另一個 CMS 的草稿（第 8.3 節），CMS **不得**刪除它。刪除資料的要求，須在由葉至根的每個 CMS 分別執行。

## 12. 獲准公開的個人資料

**可選**。個人資料只有在原意是公開時才會發佈，例如講者的姓名。CMS **可以**讓管理員批准頁面類型的個別 `pii` 欄位公開。沒有該批准時，一律略去已標示欄位（第 4.1 節）。以 `pageName` 標示的頁面名稱亦視為這樣的欄位。

- 批准須指明一個頁面類型及確切的欄位，並按第 4.1 節擴大發佈範圍的步驟進行。插件**不得**作此決定。
- 該值會以明文送往每個獲准的目的地，因此任何人都可能看到它。CMS **必須**在管理員確認之前說明這一點。
- 類別為 `spi` 或 `phi` 的欄位**不得**獲批准。欄位取得其中一個類別時，批准即告終止。
- 批准不涵蓋其他欄位、頁面類型或目的地。撤回批准時，CMS 按第 4.1 節取代或撤回已上線的副本。
- CMS **不得**發佈加密值，亦**不得**發佈讀取它們的金鑰。曾把金鑰存於 `published_page_keys` 資料表的 CMS **必須**在沒有它們的情況下重新發佈該等頁面，並清空該資料表。

## 13. 版本與擴充

本文件為版本 1。現有部署**必須**按第 8.4 節檢討共用工作資料庫的存取權，並在使用第 8.3 節前移除跨營運者的存取權。快照格式不變。複寫屬可選。

- 同一版本內**可以**加入新的可選欄、資料表及檔案欄位。網站**必須**忽略不認識的內容。
- 移除本文件任何內容，或改變其意思，均需要新版本。版本 1 仍屬草案期間，只需新的草案修訂號，見[插件協定第 16 節](plugin-protocol.md#16-版本與擴充)。

## 14. 安全考慮

- **發佈庫並不公開**：它載有個人資料、`start` 較後的頁面，以及需要簽署連結的類型。資料庫**必須**只供 CMS 及其網站連接。檔案**不得**原樣向公眾提供，除非當中每個頁面現在都可讓人看到。
- **讀取權**：不寫入提交內容的網站，**建議**只有讀取權。
- **寫入權**：SQLite 沒有針對個別資料表的權限。可加入提交內容的網站，因此亦可讀取、更改及刪除該資料庫中的每個頁面及提交內容，入侵該網站的人亦然。如資料庫支援，**建議**這類網站只可讀取它所顯示的內容及作插入。否則，CMS **建議**給它一個只載有該網站所需內容的資料庫。
- **輸入**：提交內容中的一切都來自陌生人，而編輯者及插件其後會看到。顯示它的一方**必須**加以轉義。
- **遺留副本**：在 CMS 中已沒有頁面的副本會繼續公開，而後台中沒有人看得到它。CMS **建議**不時把發佈庫與草稿比對。
- **刪除資料**：刪除個人資料的要求須涵蓋發佈庫、檔案、曾接收該頁面的插件，以及提交內容。插件經撤回及 `purge`（[插件協定第 11 節](plugin-protocol.md#11-生命週期-hook)）得知。

## 附錄 A：測試向量

以下內容屬協定的一部分。

縮減 lect（第 4.1 節）。`approved` 列出獲准公開的欄位（第 12 節）：

```json
[
  {
    "case": "Without a field rule all content remains after metadata removal",
    "lect": { "_type": "event", "date": "2026-05-01", "_blocks": [{ "_type": "text", "_weight": 0 }] },
    "result": { "_type": "event", "date": "2026-05-01", "_blocks": [{ "_type": "text", "_weight": 0 }] }
  },
  {
    "case": "Editing metadata is stripped even when named in keep",
    "lect": { "_type": "event", "_modifier": 42, "_updated_at": "2026-05-01 10:00:00", "speakers": [{ "_id": "s1", "name": "Alex", "_modifier": 42 }] },
    "publishLect": { "keep": ["_modifier", "_updated_at", "speakers"] },
    "result": { "_type": "event", "speakers": [{ "_id": "s1", "name": "Alex" }] }
  },
  {
    "case": "keep leaves the named keys, _type and _pointers",
    "lect": { "_type": "guest", "_pointers": { "event": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11" }, "_blocks": [{ "_type": "text", "_weight": 0 }], "name": { "en": "Ada" }, "phone": "555" },
    "publishLect": { "keep": ["name"] },
    "result": { "_type": "guest", "_pointers": { "event": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11" }, "name": { "en": "Ada" } }
  },
  {
    "case": "An empty keep leaves no content",
    "lect": { "_type": "file", "title": { "en": "Contract" } },
    "publishLect": { "keep": [] },
    "result": { "_type": "file" }
  },
  {
    "case": "drop removes the named keys",
    "lect": { "_type": "event", "date": "2026-05-01", "passcode": "1234" },
    "publishLect": { "drop": ["passcode"] },
    "result": { "_type": "event", "date": "2026-05-01" }
  },
  {
    "case": "keep wins over drop",
    "lect": { "_type": "event", "date": "2026-05-01", "place": "Hall" },
    "publishLect": { "keep": ["date"], "drop": ["date"] },
    "result": { "_type": "event", "date": "2026-05-01" }
  },
  {
    "case": "Labelled fields are removed, also when keep names them",
    "lect": { "_type": "guest", "email": "a@example.com", "status": "new", "visits": [{ "_weight": 0, "note": "x", "day": "1" }] },
    "publishLect": { "keep": ["email", "status", "visits"] },
    "sensitiveFields": { "fields": { "email": { "class": "pii" }, "visits[*].note": { "class": "phi" } } },
    "result": { "_type": "guest", "status": "new", "visits": [{ "_weight": 0, "day": "1" }] }
  },
  {
    "case": "An approved pii field is sent, spi and phi are still removed",
    "lect": { "_type": "guest", "email": "a@example.com", "phone": "555", "id_no": "x", "diagnosis": "x" },
    "sensitiveFields": { "fields": { "email": { "class": "pii" }, "phone": { "class": "pii" }, "id_no": { "class": "spi" }, "diagnosis": { "class": "phi" } } },
    "approved": ["email"],
    "result": { "_type": "guest", "email": "a@example.com" }
  }
]
```

發佈時段（第 10.1 節）。`now` 採用 UTC。每頁均有已儲存的副本。測試結果 `invalid` 表示拒絕發佈並隱藏任何現有副本。

```json
[
  { "case": "No window", "now": "2026-05-01T10:00:00Z", "start": null, "end": null, "timezone": null, "status": "live" },
  { "case": "Without a time zone the time is UTC", "now": "2026-05-01T09:59:59Z", "start": "2026-05-01T10:00", "end": null, "timezone": null, "status": "scheduled" },
  { "case": "Live at the exact start", "now": "2026-05-01T10:00:00Z", "start": "2026-05-01T10:00", "end": null, "timezone": null, "status": "live" },
  { "case": "Ended at the exact end", "now": "2026-05-01T10:00:00Z", "start": null, "end": "2026-05-01 10:00:00", "timezone": null, "status": "ended" },
  { "case": "Offset as time zone", "now": "2026-05-01T01:59:00Z", "start": "2026-05-01T10:00", "end": null, "timezone": "+0800", "status": "scheduled" },
  { "case": "Positive offset limit", "now": "2026-05-01T10:00:00Z", "start": "2026-05-02T00:00+14:00", "end": null, "timezone": null, "status": "live" },
  { "case": "Negative offset limit", "now": "2026-05-01T10:00:00Z", "start": "2026-04-30T20:00", "end": null, "timezone": "-1400", "status": "live" },
  { "case": "Offset exceeds limit", "now": "2026-05-01T10:00:00Z", "start": "2026-05-02T00:00+14:01", "end": null, "timezone": null, "status": "invalid" },
  { "case": "Offset minutes overflow", "now": "2026-05-01T10:00:00Z", "start": null, "end": "2026-05-02T00:00", "timezone": "-0860", "status": "invalid" },
  { "case": "Offset hours overflow", "now": "2026-05-01T10:00:00Z", "start": "2026-05-01T00:00", "end": null, "timezone": "+1500", "status": "invalid" },
  { "case": "Named time zone in summer time", "now": "2026-07-01T08:30:00Z", "start": "2026-07-01T09:30", "end": null, "timezone": "Europe/London", "status": "live" },
  { "case": "Named time zone in winter time", "now": "2026-01-15T08:30:00Z", "start": "2026-01-15T09:30", "end": null, "timezone": "Europe/London", "status": "scheduled" },
  { "case": "An offset in the value wins", "now": "2026-05-01T10:00:00Z", "start": "2026-05-01T10:00Z", "end": null, "timezone": "Asia/Hong_Kong", "status": "live" },
  { "case": "A date alone starts at 00:00", "now": "2026-05-01T00:00:00Z", "start": "2026-05-01", "end": null, "timezone": null, "status": "live" },
  { "case": "The end is checked first", "now": "2026-05-01T10:00:00Z", "start": "2026-06-01T00:00", "end": "2026-04-01T00:00", "timezone": null, "status": "ended" },
  { "case": "An unreadable bound hides the page", "now": "2026-05-01T10:00:00Z", "start": "soon", "end": null, "timezone": null, "status": "invalid" },
  { "case": "An unknown required zone hides the page", "now": "2026-05-01T10:00:00Z", "start": "2026-05-01T09:00", "end": null, "timezone": "Invalid/Zone", "status": "invalid" },
  { "case": "A date that does not exist hides the page", "now": "2026-05-01T10:00:00Z", "start": "2026-02-30", "end": null, "timezone": null, "status": "invalid" },
  { "case": "A local time that the clock skips hides the page", "now": "2026-05-01T10:00:00Z", "start": "2026-03-29T01:30", "end": null, "timezone": "Europe/London", "status": "invalid" },
  { "case": "A local time that comes twice hides the page", "now": "2026-12-01T10:00:00Z", "start": "2026-10-25T01:30", "end": null, "timezone": "Europe/London", "status": "invalid" },
  { "case": "An offset says which of the two is meant", "now": "2026-10-25T00:30:00Z", "start": "2026-10-25T01:30+01:00", "end": null, "timezone": "Europe/London", "status": "live" }
]
```

寫入頁面（第 8 及 9 節）。上層頁面早已在資料庫中，即 `id` 為 31 的列。每個發佈庫自行給予 id，因此數字可以不同，但 `parent_id`、`page_id` 及 `tag_id` 必須指向相同的列。若 CMS 在快照中保留自己的 id，這些 id 不得在發佈庫中出現。由發佈庫設定的時間，以及連結的 id，均已略去：

```json
{
  "snapshot": {
    "page": {
      "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d", "name": "Spring Gala", "slug": "spring-gala",
      "weight": 5, "start": "2026-04-01T09:00", "end": null, "timezone": "Asia/Hong_Kong", "page_type": "event",
      "lect": "{\"_type\":\"event\",\"_pointers\":{\"venue\":\"5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11\"},\"title\":{\"en\":\"Gala\"}}",
      "parent_uuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25"
    },
    "tags": [{ "uuid": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69", "tag_uuid": "9d2c7e10-6b3f-4a8c-9e21-7c5b4a392817", "weight": 1, "slug": "design", "name": "Design" }],
    "tagCatalogue": [{
      "uuid": "9d2c7e10-6b3f-4a8c-9e21-7c5b4a392817", "name": "Design", "slug": "design", "weight": 5,
      "taxonomy_slug": "track", "parent_uuid": null, "lect": "{\"name\":{\"fr\":\"Conception\"}}"
    }],
    "publishedAt": "2026-04-02T10:30:00.000Z"
  },
  "database": {
    "pages": [{
      "id": 31, "uuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25", "name": "Season 2026", "slug": "season-2026",
      "weight": 5, "start": null, "end": null, "timezone": null, "page_type": "season",
      "lect": "{\"_type\":\"season\"}", "parent_id": null, "parent_uuid": null, "creator": null, "editors": null
    }, {
      "id": 57, "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d", "name": "Spring Gala", "slug": "spring-gala",
      "weight": 5, "start": "2026-04-01T09:00", "end": null, "timezone": "Asia/Hong_Kong", "page_type": "event",
      "lect": "{\"_type\":\"event\",\"_pointers\":{\"venue\":\"5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11\"},\"title\":{\"en\":\"Gala\"}}",
      "parent_id": 31, "parent_uuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25", "creator": null, "editors": null
    }],
    "page_tags": [{ "uuid": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69", "page_id": 57, "tag_id": 8, "weight": 1 }],
    "tags": [{
      "id": 8, "uuid": "9d2c7e10-6b3f-4a8c-9e21-7c5b4a392817", "name": "Design", "slug": "design", "weight": 5,
      "taxonomy_slug": "track", "parent_id": null, "parent_uuid": null, "lect": "{\"name\":{\"fr\":\"Conception\"}}"
    }]
  },
  "files": {
    "pages/0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d.json": {
      "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d", "name": "Spring Gala", "slug": "spring-gala",
      "weight": 5, "start": "2026-04-01T09:00", "end": null, "timezone": "Asia/Hong_Kong", "page_type": "event", "parent_uuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25",
      "lect": { "_type": "event", "_pointers": { "venue": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11" }, "title": { "en": "Gala" } },
      "tags": [{ "uuid": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69", "tag_uuid": "9d2c7e10-6b3f-4a8c-9e21-7c5b4a392817", "weight": 1, "slug": "design", "name": "Design", "taxonomy_slug": "track" }],
      "published_at": "2026-04-02T10:30:00.000Z"
    },
    "index.json": {
      "pages": [{
        "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d", "name": "Spring Gala", "slug": "spring-gala",
        "page_type": "event", "weight": 5, "start": "2026-04-01T09:00", "end": null, "timezone": "Asia/Hong_Kong",
        "parent_uuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25",
        "tags": [{ "uuid": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69", "tag_uuid": "9d2c7e10-6b3f-4a8c-9e21-7c5b4a392817", "weight": 1, "slug": "design", "name": "Design", "taxonomy_slug": "track" }],
        "published_at": "2026-04-02T10:30:00.000Z"
      }]
    }
  }
}
```

匯入提交內容（第 11 節）。`row` 是網站為上述例子的頁面所插入的列。`draft` 是 CMS 據此建立的頁面。其上層頁面在草稿中有另一個 `id`，因此按 `parent_uuid` 尋找：

```json
{
  "row": {
    "name": "Response", "slug": "response-1777629600000", "page_type": "rsvp_response",
    "lect": "{\"_type\":\"rsvp_response\",\"status\":\"confirmed\"}",
    "parent_id": 57, "parent_uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d"
  },
  "draft": {
    "name": "Response", "slug": "response-1777629600000", "weight": 5, "page_type": "rsvp_response",
    "lect": "{\"_type\":\"rsvp_response\",\"status\":\"confirmed\"}",
    "parent_uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d"
  }
}
```

## 附錄 B：實作檢查清單

**CMS**

- [ ] 在指標、上層頁面及標籤連結中傳送 uuid（4）
- [ ] 按測試向量縮減 lect，私隱標示放在最後（4.1）
- [ ] 清除政策後，在另行批准前保留原發佈限制（4.1）
- [ ] 拒絕提交內容，以及規則未知的類型（5.1）
- [ ] 回報失敗的目標，以及沒有任何目標可接收的頁面（5.2）
- [ ] 以 `uuid` 找出副本並完全取代（5.2）
- [ ] 再次檢查後才重複失敗的操作（5.3）
- [ ] 從每個目標撤回，並在撤回成功後才放下已清除的頁面（6）
- [ ] 立即傳送已更改及已刪除的標籤（7）
- [ ] 先寫入標籤再寫入連結，並在同一交易內寫入頁面及其連結（8.2）
- [ ] 先寫入頁面檔案再寫入索引，並且不遺失索引中的項目（9）
- [ ] 在索引項目載列頁面的發佈時段、上層頁面及標籤（9）
- [ ] 名稱標示為個人資料時，以頁面類型代替（4.1）
- [ ] 以 `uuid` 尋找列，並永不更改其 `id`（8.2）
- [ ] 把頁面及標籤連結到較後才送達的上層頁面或標籤（8.2）
- [ ] 遇到已被佔用的標籤 slug 時拒絕寫入（8.2）
- [ ] 共用工作資料庫前確認由同一機構管理（8.4）
- [ ] 複本保持私有，儲存對等修改時不重新發佈（5）
- [ ] 不理會另一個 CMS 的草稿（8.3）
- [ ] 從它發佈到的每個資料庫匯入（11.3）
- [ ] 保存提交內容類型的清單，並永不發佈屬於這些類型的頁面（11）
- [ ] 每項提交內容只匯入一次，並沿用其 `uuid`（11.3）
- [ ] 向管理員顯示類型不明的列，並且不移除它們（11.3）
- [ ] 清理匯入的 lect，並取代發佈庫中受標示的值及名稱（11.3）
- [ ] 刪除已清除提交內容的列，並永不再次匯入（11.4）
- [ ] 只在獲批准後發佈 `pii` 欄位，並永不發佈加密值或金鑰（12）

**只讀取的網站**

- [ ] 只顯示自己清單上的頁面類型（10.1）
- [ ] 每次讀取時檢查發佈時段（10.1）
- [ ] 只使用葉資料庫，永不使用 CMS 的工作資料庫（8.3）
- [ ] 在網址及簽署連結中以 `slug` 或 `uuid` 識別頁面（10.2）
- [ ] 能處理相同的 slug，以及不指向任何內容的連結（10.2）
- [ ] 轉義內容，檢查網址的 scheme，並在媒體路徑加上 CMS 的 origin（10.3）
- [ ] 讀取快取時重新檢查可見性，並遵從撤回決定（10.4）

**會寫入的網站**

- [ ] 只作插入，只寫入 `pages`，並略去 `id`（11.1）
- [ ] 採用提交內容類型，而沒有網站會顯示該類型（11.1）
- [ ] 檢查訪客並限制輸入（11.2）

## 附錄 C：參考 CMS 說明

*僅供參考。* 以下描述 Worker CMS，並非要求。

- 程式碼在 `src/features/publish`，資料表在 `migrations/published`。測試向量在 `test/cms-publish-protocol.test.ts` 對它執行。這些向量取自其 `docs` 資料夾內的本文件副本，該副本可能較舊。
- `PUBLISH_TARGETS` 選擇發佈庫：`d1` 是資料庫，`r2` 是檔案。資料庫為 Cloudflare D1，即 SQLite。
- 使用 `keep` 時，它亦會留下 `_draft` 鍵。
- 它在 `pages` 及 `tags` 加入 `last_operation_id` 欄，並把相同的 id 加入頁面檔案的 metadata，以查明操作是否已送達。
- 它每次執行最多匯入 8 項提交內容，並每天一次從第一列重新開始。版本動作 `ingest-submission` 用作標記它們。使用者手動從發佈庫取回的頁面會標記為 `pull-published`，並以同樣方式處理。

它尚未遵從以下各點：

- 它仍把 `parent_id` 欄在 `pages` 命名為 `page_id`，在 `tags` 命名為 `parent_tag`（第 8.1 節）。
- 無法查詢插件目標持有甚麼內容，因此插件目標所遺漏的撤回不會自動重複，而要等待管理員處理（第 6 節）。
- 若指標持有的 id 沒有頁面使用，它會把指標原樣傳送，而不是傳送空字串（第 4 節）。
- 除了提交內容類型的列外，它亦把每一列 `id` 為負數的列視為提交內容，不論其類型為何（第 11 節）。較舊的網站會寫入這樣的 `id`。
- 它容許使用者建立及複製屬於提交內容類型的頁面，但不會發佈它們（第 11 節）。
- 它未完全支援多個 CMS（第 8.3 節）。它只能發佈到一個資料庫。
- 它不會鎖定 `index.json`，因此兩次同時進行的發佈可能遺失一個項目（第 9 節）。下次發佈該頁面時會重新加入。
- 其索引的項目不載有發佈時段、上層頁面或標籤（第 9 節）。
- 它把已匯入提交內容的 `name` 留在發佈庫（第 11.3 節）。
- 它仍可發佈加密的 `pii` 欄位，並把其金鑰存於 `published_page_keys`（第 12 節）。
- 它不會拒絕發佈時段無效的頁面（第 5.1 節）。它把無法解讀的界限當作不設限，把未知的時區當作 UTC，並在出現兩次的本地時間中取其一。因此第 10.1 節要求隱藏的頁面，它會顯示為 `live`。
- 它在儲存時重新發佈 `autoPublishTypes` 所列的每個類型，而沒有逐一按類型批准（第 5 節）。
- 它不向插件目標傳送頁面修訂號，亦不檢查 `pageRevisions` 或 `staleRevisionErrors`（第 5.3 節）。
