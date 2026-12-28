# CMS 核心協定

**版本：** 1（草案）
**草案修訂號：** 1（[變更記錄](changelog.md)）
**狀態：** 待發表草案
**原文：** [英文版](../en/cms-core-protocol.md)。如兩個版本有歧異，以英文版為準。
**參考 CMS：** [Worker CMS](https://github.com/LionRockJS/worker-cms)
**相關文件：** [CMS 發佈協定](cms-publish-protocol.md)、[CMS 功能協定](cms-features-protocol.md)、[CMS 插件協定](plugin-protocol.md)、[CMS 安全協定](cms-security-protocol.md)、[CMS 符合性協定](cms-conformance-protocol.md)

本文件規定內容管理系統（CMS）的內容模型，以及改變內容的規則：頁面、結構化內容、內容類型、標籤、語言、角色及頁面生命週期。目標是讓開發者能以任何程式語言建立 CMS，保存相同的內容、得出相同的結果，並執行相同的插件。頁面如何送達公開網站，以及插件如何經 HTTPS 呼叫 CMS，載於相關文件。

## 目錄

1. [慣例](#1-慣例)
2. [範圍](#2-範圍)
3. [符合性](#3-符合性)
4. [頁面](#4-頁面)
5. [Lect](#5-lect)
6. [Blueprint](#6-blueprint)
7. [合併](#7-合併)
8. [內容類型](#8-內容類型)
9. [標籤與分類](#9-標籤與分類)
10. [語言](#10-語言)
11. [使用者、角色與權限](#11-使用者角色與權限)
12. [頁面生命週期](#12-頁面生命週期)
13. [版本與擴充](#13-版本與擴充)
14. [安全考慮](#14-安全考慮)
15. [附錄 A：測試向量](#附錄-a測試向量)
16. [附錄 B：實作檢查清單](#附錄-b實作檢查清單)
17. [附錄 C：參考 CMS 說明](#附錄-c參考-cms-說明)

---

## 1. 慣例

本文件以粗體標示規範用語：**必須**（MUST）、**不得**（MUST NOT）、**需要**（REQUIRED）、**建議**（SHOULD）、**不建議**（SHOULD NOT）、**推薦**（RECOMMENDED）、**可以**（MAY）及**可選**（OPTIONAL）。只有以粗體出現時，這些用語才按 RFC 2119 及 RFC 8174 對相應英文大寫用語的定義解釋。

規則中的指示即使沒有採用這些用語，例如「須提供理由」或「切勿儲存 token」，亦與**必須**或**不得**具同等約束力。標明僅供參考的部分除外。

- 內容為 JSON，以 UTF-8 編碼。
- 正規表達式採用 ECMAScript 語法。
- 「純量」（scalar）指 JSON 字串、數字、布林值或 null。

| 用語 | 意思 |
| --- | --- |
| CMS | 儲存內容並讓人編輯的系統。插件協定稱之為主機（host）。 |
| 頁面（page） | 內容的基本單位。每個頁面都有一個「頁面類型」（page type）。 |
| Lect | 頁面的結構化內容，為一個 JSON 物件（第 5 節）。 |
| Blueprint | 頁面類型或區塊類型所宣告的欄位清單（第 6 節）。 |
| 區塊（block） | 頁面中具有類型的部分，編輯者可新增、移除及重新排序。 |
| 分類（taxonomy） | 一組有名稱的標籤。 |
| 草稿（draft） | 頁面的工作副本，供編輯者修改。 |
| 已發佈副本（published copy） | 已送往公開網站的頁面副本。 |
| 讀取端（reader） | 任何讀取內容的程式：網站、插件或匯出工具。 |

## 2. 範圍

本文件涵蓋插件、公開網站，以及來自其他 CMS 的內容所依賴的部分。以下各項不在範圍內：

- 內容如何儲存。CMS **可以**使用任何資料庫，亦毋須把一個頁面存成一筆記錄；
- 後台本身的畫面及網址。插件會用到的少數幾個，載於插件協定[第 13.7 節](plugin-protocol.md#137-主機頁面與動作)；
- 使用者如何登入；
- 公開網站所讀取的發佈庫，見[發佈協定](cms-publish-protocol.md)；
- 媒體、搜尋、介面語言、點數、背景工作、搬移設定及審計日誌，見[功能協定](cms-features-protocol.md)。

## 3. 符合性

各參與方**必須**按自身角色及已啟用的功能遵守 [CMS 安全協定](cms-security-protocol.md)。請依照 [CMS 符合性協定](cms-conformance-protocol.md)測試並報告已實作的部分。可選模組仍屬可選。

CMS 遵從第 4 至 12 節，即屬符合本協定。以下部分為**可選**：

| 部分 | 章節 | 不支援時 |
| --- | --- | --- |
| 由管理員定義的類型 | 8.1 | 類型只來自 CMS 本身及插件 |
| 自訂角色 | 11.2 | 只有四個標準角色 |
| 頁面存取 | 11.4 | 誰能讀取及修改頁面，只由角色決定 |
| 版本歷史 | 12.3 | 儲存後不能復原，但 `If-Match` 仍然有效 |

讀取端遵從第 4 至 6 節及第 10 節，即屬符合本協定。

要執行現有插件，CMS 亦**必須**是插件協定中的主機。單靠本文件並不足以令插件運作。

## 4. 頁面

```json
{
  "id": 1201,
  "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d",
  "page_type": "event",
  "name": "Spring Gala",
  "slug": "spring-gala",
  "weight": 5,
  "start": null,
  "end": null,
  "timezone": null,
  "parent_id": null,
  "parent_uuid": null,
  "created_at": "2026-04-01 09:00:00",
  "updated_at": "2026-04-02 10:30:00",
  "lect": { "_type": "event", "date": "2026-05-01" }
}
```

| 欄位 | 意思 |
| --- | --- |
| `id` | 正整數，最大為 2^53 − 1。只在此 CMS 自己的資料庫內使用，見第 4.4 節 |
| `uuid` | 在其他所有地方識別該頁面。在草稿、回收筒及已發佈副本之間保持不變，見第 4.4 節 |
| `page_type` | 頁面類型的 slug，見第 8.3 節。未指定時為 `default` |
| `name` | 向編輯者顯示的名稱。**需要**，且不能為空 |
| `slug` | 見第 4.1 節 |
| `weight` | 數字，預設為 5。用作排序，較小者在前 |
| `start`、`end`、`timezone` | 發佈時段，見第 4.2 節 |
| `parent_id` | 上層頁面的 `id`，或 null，見第 4.3 節 |
| `parent_uuid` | 上層頁面的 `uuid`，或 null，見第 4.3 節 |
| `created_at`、`updated_at` | 由 CMS 設定。草稿的每次變更都會設定 `updated_at`，包括更改權重、匯入及還原 |
| `revision` | 伺服器管理的草稿修訂號。第 4.5 節的複寫記錄**需要**提供此欄位，其他情況屬可選 |
| `lect` | 結構化內容，見第 5 節 |

頁面的 `name` 供編輯者及列表使用。給訪客看的標題應放在 lect，才可以翻譯。

### 4.1 Slug

- slug **必須**符合 `^[a-z0-9-]+$`，並且最多有 200 個字元，包括所加的數字。
- 它在所有頁面類型的草稿中**必須**唯一。如想用的 slug 已被佔用，CMS **必須**依次嘗試 `-2`、`-3` 等後綴，直至唯一。每次取原始基底的首 `200 - length(suffix)` 個字元（如較短則全部取用），再加上後綴。**不得**因重複而拒絕該頁面。
- 由名稱產生 slug 的方法：轉為小寫，把每一段連續的 `a-z` 及 `0-9` 以外字元換成一個 `-`，再移除首尾的 `-`，並縮短至上限長度。如結果為空，對頁面類型套用相同步驟，例如 `press_release` 會變成 `press-release`。
- 名稱屬個人資料時，slug **必須**是隨機的，而不是由名稱產生，見插件協定[第 5.7 節](plugin-protocol.md#57-內容類型)。

呼叫方**必須**從回應讀取獲分配的 slug，不能假設得到的就是自己要求的那個。

### 4.2 發佈時段

`start` 及 `end` 是本地日期時間，例如 `2026-05-01T18:30`。值**必須**符合以下格式，並且是真實存在的日期及時間，小時最大為 23，分鐘及秒數最大為 59：

```
^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)?(?:Z|[+-]\d{2}:?\d{2})?$
```

沒有時間即表示 00:00。結尾帶有 `Z` 或 `+08:00` 之類的時差時，以它為準，不理會 `timezone`。

`timezone` 是 IANA 名稱，例如 `Asia/Hong_Kong`，或符合 `^[+-]\d{2}:?\d{2}$` 的時差，例如 `+0800`。如未提供，按 UTC 解讀。界限本身帶有時差時，毋須另用時區。非 null 的界限若無法解讀、所需時區無法識別，或本地時間有歧義或不存在而又未明示時差，發佈時段均屬無效。CMS **必須**拒絕設定無效時段的變更，亦**不得**發佈時段無效的頁面。讀取端**必須**隱藏已有的無效頁面，直至時段獲修正。

界限本身或解讀界限所用的 `timezone` 如採用數字時差，其絕對值**不得**超過 14 小時。分鐘範圍為 00 至 59，小時為 14 時，分鐘**必須**為 00。`+14:00` 及 `-1400` 均有效。正零及負零均按 UTC 解讀。時差超出範圍時須拒絕，不得自行換算。

時段有效時，按以下次序判斷頁面狀態：

| 狀態 | 條件 |
| --- | --- |
| `draft` | 沒有已發佈副本 |
| `ended` | `end` 是現在或更早 |
| `scheduled` | `start` 晚於現在 |
| `live` | 其他情況 |

界限為 null 表示該端不設限。發佈時段本身不會發佈任何內容。顯示已發佈頁面的網站**必須**在每次讀取時檢查它。

### 4.3 上層頁面

`parent_uuid` 指明頁面的上層頁面。`parent_id` 是該上層頁面在此資料庫中的 `id`，讓 CMS 可快速找到某頁面的下層頁面。

- 儲存頁面時，如上層頁面不存在，或會形成循環，CMS **必須**拒絕，或把它存為 null。
- 來自另一個 CMS 的頁面，可能比其上層頁面更早送達，見發佈協定[第 8.3 節](cms-publish-protocol.md#83-多個-cms)。此時它保留 `parent_uuid`，而 `parent_id` 為 null。
- 頁面被建立、還原或送達時，CMS **必須**為 `parent_uuid` 指向它的頁面設定 `parent_id`。
- 上層頁面日後可能消失，因此讀取端**必須**把找不到對應頁面的 id 或 uuid 視為沒有上層頁面。

### 4.4 Id 與 uuid

每個頁面及標籤都有兩個識別值：

| | `id` | `uuid` |
| --- | --- | --- |
| 由誰給予 | 資料庫，在加入該列時 | 建立頁面或標籤的一方 |
| 唯一範圍 | 一個資料庫的一個資料表 | 任何地方 |
| 用途 | 該資料庫內的連結，例如 `parent_id` 及標籤連結 | 資料庫以外的一切 |

- 同一頁面在每個資料庫可以有不同的 `id`，而相同的 `id` 在另一資料庫可以是另一頁面。`id` **不得**由一個資料庫帶到另一個資料庫。
- 已發佈副本、其他 CMS、插件、網站、指標及電郵內的連結，都屬於外部。它們**必須**以 `uuid` 識別頁面及標籤。只有插件仍可使用 id，見插件協定[第 9.12 節](plugin-protocol.md#912-id-與-uuid)。
- 頁面傳送到另一資料庫時，在該處以 `uuid` 尋找。該列保留它在該處的 `id`，其連結則按 `uuid` 查出。
- `uuid` 以小寫書寫。新的 `uuid` **建議**為隨機值（版本 4）。以時間為基礎的 uuid（版本 7）會透露頁面在何時建立。
- `uuid` 是名稱，而不是秘密。它**不得**取代權限檢查或簽署。

### 4.5 可編輯的複本

在[插件協定第 10.8 節](plugin-protocol.md#108-cms-對等複寫)中，CMS A 擁有來源記錄，CMS B 保存私有工作複本。B **必須**把每份複本綁定至已驗證的來源租戶、註冊及來源 UUID。單憑 UUID 相同**不得**覆寫無關的本地頁面。A 接受前，本地修改維持待處理狀態。B **必須**保留 A 的分類，並同時執行本地權限檢查。以較嚴格的規則為準。

A **必須**為每份複寫的草稿指定正整數 `revision`，上限為 9007199254740991。每次提交變更，包括變更標籤連結、移至回收筒及還原，都要在同一原子操作中遞增修訂號。即使還原或清除後，同一來源 UUID 亦不能重用修訂號。若下一次遞增會耗盡可用號碼而導致重用，須拒絕變更。本地版本記錄屬可選。此計數器獨立於發佈傳送次序、時間戳記及插件協定第 10.8 節的 HTTP 驗證器。

B **必須**在可編輯的 lect 以外儲存來源身分、最後接受的來源修訂號、驗證器、待處理修改的基準資料、已改動路徑及同步狀態。實作可自行設計資料結構。以下節錄離線修改後的部分欄位，省略了基準資料及驗證器。

```json
{
  "source_cms": "https://a.example.test",
  "source_uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d",
  "source_revision": 15,
  "sync_status": "pending",
  "modified_fields": ["attendance", "checkin_at"]
}
```

編輯內容或還原版本均不可改變來源綁定、複寫權限或政策。B **必須**從發佈內容排除私有同步中繼資料，並對基準資料、佇列及歷史記錄施加與來源欄位相同的保護。

## 5. Lect

lect 是採用 [LECT](https://lectjs.com/index.html) 格式的 JSON 物件，並加上第 5.4 節所列的補充：

| 內容 | 形式 | 例子 |
| --- | --- | --- |
| 屬性（attribute） | 純量 | `"date": "2026-05-01"`、`"price": 29.99`、`"featured": true` |
| 多語欄位（localized field） | 以語言為鍵的物件 | `"title": { "en": "Gala", "fr": "Gala" }` |
| 指標（pointer） | `_pointers` 下的頁面 `uuid` | `"_pointers": { "venue": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11" }` |
| 可重複欄位（repeatable） | 物件陣列 | `"speakers": [{ "_weight": 0, "name": { "en": "A" } }]` |
| 區塊（block） | `_blocks` 內的一項 | `{ "_type": "text", "_id": "...", "_weight": 0 }` |
| 內嵌標籤 | `_tags` | 由 CMS 定義 |

可重複欄位的項目及區塊本身亦是 lect，可包含屬性、多語欄位、`_pointers` 及自己的可重複欄位。

### 5.1 已儲存內容的規則

- 指標**必須**寫成頁面的 `uuid`，即小寫的字串。插件仍可能在草稿中留下 id，見插件協定[第 9.12 節](plugin-protocol.md#912-id-與-uuid)。
- 儲存時，屬性**建議**保留其 JSON 類型：`29.99` 不會變成 `"29.99"`，`true` 亦不會變成 `"true"`。新屬性不論類型，初始值都是 `""`（第 6.2 節），因此讀取端預期是數字或布林值時，**必須**接受 `""`。讀取端亦**建議**接受以文字寫成的數字。
- 帶有雙底線的名稱（例如 `link__label`）是一個鍵。雙底線只表示 `link__label` 與 `link__url` 屬於同一組：

  ```json
  { "link__label": { "en": "More" }, "link__url": "/more" }
  ```
- 陣列成員**必須**是物件。CMS 會捨棄純量成員。
- **必須**在每一層移除 `__proto__`、`prototype` 及 `constructor` 這些鍵，不論使用甚麼程式語言。
- CMS **必須**保留 blueprint 沒有宣告的欄位。插件可儲存自己的欄位，而類型亦可能失去某個欄位，其後再取回。

### 5.2 保留鍵

以 `_` 開頭的鍵保留給協定及 CMS 使用。

| 鍵 | 意思 |
| --- | --- |
| `_type` | 頁面類型或區塊類型 |
| `_id` | 1 至 64 個字元的不透明字串，識別區塊或可重複欄位的項目，見下文 |
| `_name` | 區塊的標籤文字，向編輯者顯示 |
| `_weight` | 項目或區塊的排序值 |
| `_pointers` | 指標 |
| `_blocks` | 區塊 |
| `_tags` | 內嵌標籤 |
| `_modifier`、`_updated_at` | **可選**的管理資料：最後儲存者的使用者 id（插件為 0）及其時間 |

CMS 儲存 lect 時，**必須**為每個沒有 `_id` 的區塊及項目加上一個，並**必須**保留已有的。`_id` 在其所屬陣列內**必須**唯一。不符合上述格式的值視為沒有。

沒有 `_type` 的區塊屬於 `default` 類型。沒有 `_weight` 的區塊，以它在陣列中的位置為權重。

欄位**不建議**命名為 `attributes`、`pointers`、`values`、`blocks` 或 `tags`。舊有的內容形態使用這些鍵，仍會讀取該形態的 CMS 可能把 lect 誤認為它。

### 5.3 讀取

- **次序**：項目及區塊按 `_weight` 排序，較小者在前。權重相同者保持在陣列中的次序，沒有權重者當作 0。讀取端**不得**只依賴陣列次序。
- **語言**：以某語言讀取多語欄位時，如該語言的鍵存在，就用它的值；否則用預設內容語言的值；再沒有就用空字串。鍵存在而值為空，仍算有值，因此編輯者可以刻意留空某個譯文。
- **不一致**：內容儲存後，blueprint 仍可能改變。讀取端預期是多語欄位卻讀到純量時，**建議**把該純量用於所有語言。

### 5.4 與 LECT 的關係

LECT 的說明載於 [lectjs.com](https://lectjs.com/index.html)。該頁與本文件不同時，以本文件為準。

| LECT | 本文件 |
| --- | --- |
| Attribute | 屬性 |
| Multilingual object | 多語欄位 |
| Collection | 可重複欄位 |
| `_type`、`_pointers` | 相同 |

本文件補充或收窄了以下各項：

- 屬性的值可以是 `null`；
- 區塊、內嵌標籤，以及第 5.2 節中 LECT 沒有的其他鍵；
- 按 `_weight` 排序，而 LECT 只有陣列次序（第 5.3 節）；
- 指標是頁面的 `uuid`，而 LECT 容許任何 id（第 5.1 節）；
- 語言代碼的格式，以及代碼 `mis`（第 10 節）。

LECT 內容的指標及語言代碼符合本文件要求的格式後，就是有效的 lect。其欄位名稱**建議**遵從第 5.2 節。反過來，只認識 LECT 的程式也能讀取 lect，但顯示項目的次序可能有誤。

## 6. Blueprint

Blueprint 是由條目組成的 JSON 陣列：

```json
[
  "@date:date",
  "*venue:page/venue",
  "title",
  "link__label",
  "@link__url:url",
  { "speakers": ["@email:email", "name", "*company:page/company"] }
]
```

### 6.1 條目

| 條目 | 宣告 |
| --- | --- |
| `"@name"` 或 `"@name:type"` | 屬性 |
| `"*name"` 或 `"*name:type"` | 指向另一頁面的指標 |
| `"name"` 或 `"name:type"` | 多語欄位 |
| `{ "name": [entries] }` | 可重複欄位 |

- `type` 決定編輯者看到的控制項，**不得**改變所儲存的內容。未指定時為 `text`，指標則為 `page/basic`。CMS 不認識某個類型時，**必須**顯示文字控制項，而**不得**拒絕該 blueprint。
- 對指標而言，`page/<type>` 指出它所指向的頁面類型。
- 雙底線是名稱的一部分：`link__url` 儲存於 `link__url`，`*link__page` 儲存於 `_pointers.link__page`（第 5.1 節）。
- 可重複欄位可以巢狀。編輯器及表單只需支援兩層。

### 6.2 初始化頁面內容

建立頁面時，CMS 先按頁面類型的 blueprint 建立空白的 lect。如該類型沒有 blueprint，則使用名為 `default` 的 blueprint。然後按第 7 節合併所收到的值。

| 條目 | 初始值 |
| --- | --- |
| 頁面本身 | `_type` 設為頁面類型 |
| 屬性 | `""` |
| 指標 | `_pointers` 下的 `""` |
| 多語欄位 | `{ "<default language>": "" }` |
| 可重複欄位 | 空陣列 `[]` |

每個可重複欄位的初始值**必須**是 `[]`。編輯器**可以**顯示一行空白欄位供輸入，但**不得**只因顯示了這一行就把它儲存為項目。編輯器新增項目時，按該項目本身的條目初始化各欄位。巢狀的可重複欄位亦以 `[]` 開始。

**例子。** 頁面類型 `event` 使用以下 blueprint，預設內容語言為 `en`。

```json
[
  "@date:date",
  "*venue:page/venue",
  "title",
  { "speakers": ["name", { "talks": ["title"] }] }
]
```

尚未提供任何值時，初始 lect 如下。

```json
{
  "_type": "event",
  "date": "",
  "_pointers": { "venue": "" },
  "title": { "en": "" },
  "speakers": []
}
```

呼叫方提供標題及日期。

```json
{ "title": { "en": "Spring Gala" }, "date": "2026-05-01" }
```

CMS 儲存合併後的 lect。此時仍沒有講者。

```json
{
  "_type": "event",
  "date": "2026-05-01",
  "_pointers": { "venue": "" },
  "title": { "en": "Spring Gala" },
  "speakers": []
}
```

編輯者其後加入第一位講者。儲存後的 `speakers` 欄位有一個項目，該項目有自己的 `_id`，暫時沒有演講。

```json
{
  "speakers": [
    { "_id": "s1", "_weight": 0, "name": { "en": "Alex" }, "talks": [] }
  ]
}
```

更新時，略去 `speakers` 會保留這位講者。傳送 `{"speakers": []}` 會移除所有講者，欄位的值仍為 `[]`。日後儲存時，CMS **可以**為 blueprint 新增而頁面缺少的欄位設定初始值。此步驟**必須**保留已儲存的值，包括空陣列。

讀取端**必須**忽略沒有內容的項目，包括舊記錄中的空白項目。`_id` 及 `_weight` 本身均不算內容。

### 6.3 區塊

按第 6.2 節以區塊本身的 blueprint 初始化新區塊。把 `_type` 設為區塊類型，另加 `_id`、`_name` 及 `_weight`。區塊及可重複欄位的項目均按第 5.2 節取得 `_id`。空陣列中首個項目的初始權重為 0。其後編輯器每次新增項目時，以該陣列的最高權重加一作為新項目的權重。

## 7. 合併

儲存或更新時，會把傳入的 lect 合併到已儲存的 lect：

1. 物件以遞迴方式合併。
2. 陣列逐項合併。結果採用**傳入**陣列的長度及次序，因此要新增、移除或移動項目，請傳送完整陣列。哪些項目互相對應，見下文。
3. 純量直接取代，null 亦然。純量也會取代物件或陣列，反之亦然。
4. 傳入的 lect 中沒有的鍵，保留已儲存的值。

合併前，兩邊都先按第 5.1 節的規則清理。

頁面的 lect 頂層有三個鍵屬於 CMS：`_type`（永遠等於頁面的 `page_type`），以及 CMS 如有保存的 `_modifier` 及 `_updated_at`（第 5.2 節）。CMS **必須**自行設定它們，並忽略傳入的值。

規則 2 亦適用於 `_blocks`：`"_blocks": []` 會移除所有區塊，結果亦不再有 `_blocks` 鍵。傳送方如不想改動區塊，**必須**略去該鍵。

**哪些項目互相對應。** 傳入的項目如對應某個已儲存的項目，就會合併到該項目。其他傳入的項目均屬新項目，按所傳送的內容儲存。

- 陣列中如至少有一個傳入項目帶有 `_id`，項目就對應具有相同 `_id` 的已儲存項目。沒有 `_id` 的項目屬新項目，`_id` 未曾儲存的項目亦然。兩個傳入項目的 `_id` 相同時，第二個屬新項目，並會取得另一個 `_id`。
- 如沒有任何傳入項目帶有 `_id`，項目按索引對應。
- 區塊所指明的 `_type` 如與已儲存的區塊不同，則永不合併，而是完全取代它。沒有指明 `_type` 的區塊保留已儲存的類型。

傳送方**建議**送回每個項目的 `_id`。傳送方如略去它們，並從清單中間移除項目，**必須**傳送其後所有項目的每個欄位。遺漏的欄位會保留原本位於該索引的項目的值。傳送方**可以**自行為新項目選定 `_id`（新的隨機值）。

附錄 A 載有輸入及預期結果。

被遮蔽的值在合併前處理，見插件協定[第 8.5 節](plugin-protocol.md#85-已遮蔽的值)。

## 8. 內容類型

CMS 有一組「有效」（effective）的內容類型：

| 部分 | 形態 | 意思 |
| --- | --- | --- |
| 頁面類型 | `{ [slug]: entries }` | 每個頁面類型的 blueprint |
| 區塊類型 | `{ [slug]: entries }` | 每個區塊類型的 blueprint |
| 區塊清單 | `{ [page type]: slugs }` | 編輯者可加入頁面的區塊 |
| 分類 | `{ [slug]: name }` | 見第 9 節 |
| 分類清單 | `{ [page type]: slugs }` | 編輯者可在頁面使用的分類 |

### 8.1 來源

這組類型依次由以下來源組成：

1. CMS 內建的類型；
2. 來自插件並經管理員批准的類型，見插件協定[第 5.7 節](plugin-protocol.md#57-內容類型)；
3. 管理員定義的類型（如 CMS 支援）。

較後的來源會以整體取代 slug 相同的條目，blueprint 之間永不合併。CMS **不得**讓插件或管理員取代內建類型。

CMS **可以**讓管理員在其他來源的類型的清單中加入區塊及分類。這些新增項目最後才套用，只能增加，不能移除。

變更**必須**在短時間內傳到 CMS 的每個部分。**推薦**以一分鐘為上限。

### 8.2 清單

沒有區塊清單的頁面類型，會提供所有區塊類型；沒有分類清單的，會提供所有分類。清單的作用是引導編輯者。頁面上已有但不在清單內的區塊及標籤，CMS **必須**保留。

### 8.3 名稱

頁面類型及區塊類型的 slug **必須**符合 `^[a-z][a-z0-9_-]{0,63}$`，並且**不得**為 `prototype` 或 `constructor`。`*` 在插件協定中是範圍（scope），永遠不是頁面類型。

CMS **必須**有名為 `default` 的頁面類型及區塊類型。

### 8.4 類型消失時

移除類型，或移除宣告該類型的插件，**不得**刪除或改變其頁面。這些頁面保留原有的 `page_type` 及 lect，並以 `default` blueprint 編輯，直至該類型恢復。

## 9. 標籤與分類

分類有 `name` 及 `slug`，兩者均為唯一。分類及標籤的 slug 遵從頁面 slug 的格式及長度（第 4.1 節）。

| 標籤欄位 | 意思 |
| --- | --- |
| `id` | 正整數。只在此 CMS 自己的資料庫內使用，見第 4.4 節 |
| `uuid` | 在其他所有地方識別該標籤。在 CMS 及已發佈副本之間保持不變 |
| `name` | 向編輯者顯示的名稱。**需要** |
| `slug` | 在所有分類的全部標籤中唯一 |
| `weight` | 數字，預設為 5。用作排序，較小者在前，其次按名稱 |
| `taxonomy_slug` | 所屬分類，或 null |
| `parent_id` | 上層標籤的 `id`，或 null |
| `parent_uuid` | 上層標籤的 `uuid`，或 null |
| `lect` | 結構化內容。`name` 載有已翻譯的名稱 |

- 在資料庫內，頁面以 `id` 引用標籤。在外部，標籤以 `uuid` 識別（第 4.4 節）。
- 標籤以 slug 引用所屬分類。
- `parent_id` 及 `parent_uuid` 的運作方式與頁面的上層頁面相同（第 4.3 節）。
- 會造成循環的上層標籤，CMS **必須**拒絕。
- 更改分類的 slug 時，其標籤**必須**一併遷移。
- 刪除分類時，**必須**保留其標籤，並把它們的 `taxonomy_slug` 設為 null。
- 刪除標籤時，**必須**從草稿及回收筒的所有頁面移除該標籤，並把其下層標籤的 `parent_id` 及 `parent_uuid` 設為 null。
- 頁面的標籤不屬於其 lect。

## 10. 語言

CMS 有一份內容語言清單，以及一個預設內容語言，後者**必須**在清單上。

- 語言代碼是符合 `^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$` 的小寫語言標籤，例如 `en` 或 `zh-hant`。CMS **必須**接受其他寫法的輸入，例如 `zh_Hant`，並以小寫形式儲存。
- CMS **必須**支援代碼 `mis`，意思是沒有指明語言。即使它不在清單上，CMS 亦**必須**接受並保留其下的內容。`mis` **建議**為預設語言。現有插件會直接寫入 `mis`，不會查問啟用了哪些語言；如預設語言是其他語言，讀取端便不會退回使用它（第 5.3 節）。
- 從清單移除語言，**不得**刪除以該語言儲存的內容。
- 更改預設語言不會搬移內容。值仍留在寫入時所用的代碼之下。

後台介面的語言是另一項獨立選擇，**不得**影響讀取或寫入哪些內容。

## 11. 使用者、角色與權限

### 11.1 使用者

使用者有固定的 `id`、名稱、電郵地址，以及一個或多個角色。只有 `id` 能識別使用者。多個使用者可以共用一個電郵地址，而地址亦可更改。

CMS **必須**在每次請求時檢查使用者是否仍獲准登入，以及目前擁有哪些角色。

### 11.2 角色

使用者的角色寫成一個字串，以逗號分隔各名稱，例如 `editor,moderator`。名稱為小寫，並符合 `^[a-z0-9]+(?:-[a-z0-9]+)*$`。使用者擁有其所有角色的權限總和。

CMS **必須**有以下四個角色，並採用這些名稱，因為插件會據此決定誰能看到甚麼：

| 角色 | 對象 | 預設內容權限 |
| --- | --- | --- |
| `admin` | 完全控制 | 所有權限，包括插件的權限 |
| `editor` | 撰寫內容的人 | `content:read`、`content:write`、`content:publish`、`content:delete`、`content:import`、`trash:restore`、`tag:write`、`taxonomy:write`、`media:upload` |
| `moderator` | 審閱內容的人 | `content:read`、`content:publish`、`content:delete`、`trash:restore` |
| `viewer` | 只有帳戶的人 | 無 |

- `admin` **必須**永遠擁有所有權限。CMS **不得**讓任何人削減它的權限，亦**不得**讓最後一名管理員失去此角色。
- 沒有指明角色的新使用者**必須**為 `viewer`。
- 其餘三個角色的權限只是預設值，管理員**可以**更改。
- 使用者**不得**授予自己沒有的權限，包括透過角色或匯入授權。
- 如某使用者擁有自己沒有的權限，使用者**不得**移除該人，亦**不得**更改其角色、電郵地址或登入方式。
- CMS **可以**讓管理員定義更多角色。

### 11.3 權限

權限是形式為 `<area>:<action>` 的名稱。下表涵蓋本文件的各部分。CMS **建議**採用這些名稱，因為插件的導覽可以引用它們：

| 權限 | 允許 |
| --- | --- |
| `content:read` | 讀取草稿 |
| `content:write` | 建立及修改頁面 |
| `content:publish` | 發佈及撤回頁面，以及更改其發佈時段 |
| `content:delete` | 把頁面移至回收筒 |
| `content:import` | 從檔案建立頁面 |
| `trash:restore`、`trash:purge` | 從回收筒還原頁面，以及永久刪除頁面 |
| `tag:write`、`taxonomy:write` | 更改標籤，以及更改分類 |
| `pagetype:write`、`blocktype:write` | 更改管理員定義的類型 |
| `users:manage`、`roles:manage` | 更改使用者及其角色，以及更改角色 |
| `plugin:manage` | 註冊及設定插件 |
| `menu:manage` | 更改系統設定 |
| `pii:reveal` | 查看一般個人資料（`pii`） |
| `spi:reveal` | 查看敏感個人資料（`spi`） |
| `phi:reveal` | 查看受保護的健康資料（`phi`） |

查看回收筒需要 `content:read`、`trash:restore` 或 `trash:purge`。

每種類別需要獨立權限，任何一項均不包含另一項。按[插件協定第 8.8 節](plugin-protocol.md#88-看到真實的聯絡資料)核對相應的插件批准及當前的使用者或服務授權。披露權限本身不授予寫入、發佈或複寫權。CMS 若缺少所需的類別權限，**必須**拒絕披露。

更改發佈時段除需編輯權限外，亦須有 `content:publish`。一般儲存**不得**重新發佈，除非符合[發佈協定第 5 節](cms-publish-protocol.md#5-發佈)的條件。主機**必須**在執行前再次檢查權限，延後工作亦然。

CMS **可以**加入更多權限。插件自己的權限以其 id 開頭，見插件協定[第 5.5 節](plugin-protocol.md#55-權限)。如插件權限的名稱與 CMS 自己的權限相同，CMS **必須**忽略該插件權限，否則管理員把它授予某角色時，實際授予的會與其標籤所說的不同。

### 11.4 頁面存取

CMS **可以**把個別頁面限於某些人存取。如有此功能：

- 限制**必須**與 lect 分開儲存。否則任何能編輯內容的人都能更改它，而還原舊版本亦會恢復已被收回的存取權。
- 限制**必須**適用於讀取或修改頁面的所有途徑：列表、搜尋、計數、批量操作、匯出及插件。
- 限制在頁面移入回收筒及還原後**必須**仍然有效。
- 限制**不得**送往發佈目標。
- `admin` 對所有頁面保留存取權。

受限頁面的哪些事件會送達插件，載於插件協定[第 11 節](plugin-protocol.md#11-生命週期-hook)。

## 12. 頁面生命週期

```
             create                 delete               purge
  (nothing) --------> DRAFT ------------------> TRASH ----------> (gone)
                       ^  |                       |
                  save |  |                       |
                       +--+ <---------------------+
                                  restore
```

發佈會把草稿複製到一個或多個目標。它不會改變草稿，其後的儲存只有在符合已批准的自動發佈規則時，才會改變已發佈副本。規則載於[發佈協定](cms-publish-protocol.md)。

### 12.1 建立

CMS 按以下次序建立頁面：初始化 lect（第 6.2 節）、合併所給的值（第 7 節）、確保 slug 唯一（第 4.1 節），然後一併儲存頁面及其標籤。如 CMS 保留版本歷史（第 12.3 節），須在同一交易中儲存第一個版本。如其中一項失敗，CMS **必須**全部不保留。

### 12.2 儲存

儲存時會合併 lect，並取代所收到的頁面欄位。CMS **必須**一併儲存頁面及其標籤。如保留版本歷史，須在同一交易中儲存新版本。

CMS **建議**偵測同時進行的修改。一般插件提供 `If-Match` 時，即使沒有版本歷史，CMS 亦**必須**在同一原子操作中將其與涵蓋整份獲授權頁面內容的當前強 ETag 比對並套用更新。重試規則見[插件協定第 9.7 節](plugin-protocol.md#97-更新)及第 15.3 節。

對等更新時，主機**必須**按插件協定第 10.8 節，在同一原子操作中比對強驗證器，並儲存變更、遞增後的修訂號及操作回執。拒絕修改時，來源**必須**維持原狀。

### 12.3 版本

本節只適用於保留版本歷史的 CMS。

- 每次儲存都會新增一個版本，載有儲存後的完整 lect、時間及簡短的動作標籤。
- 版本只載有 lect，不包括名稱、slug、發佈時段、標籤或頁面存取限制。
- 頁面本身的 lect 才是目前內容，最新版本是它的副本，因此刪除歷史永遠不會改變頁面。
- 還原版本即是以該版本的 lect 作一次正常儲存。它會新增一個版本，頁面的其他欄位則維持不變。
- 對某人而言在頁面中已遮蔽的值，在其各版本中亦**必須**對該人遮蔽。

### 12.4 回收筒

刪除頁面會把它連同版本及標籤連結移至回收筒。回收筒內的頁面**不得**出現在草稿的列表、查找或搜尋中。

- 單一、批量及下層頁面刪除操作一律**必須**撤回已發佈副本。見[插件協定第 9.9 節](plugin-protocol.md#99-刪除)。
- 聯絡目標前，先一併記錄移入回收筒的結果及待撤回事項。撤回失敗**不得**取消移動。CMS **必須**回報並按[發佈協定第 6 節](cms-publish-protocol.md#6-撤回)重試。
- 下層頁面留在原處，其 `parent_id` 此後不對應任何頁面（第 4.3 節）。

### 12.5 還原

還原會把頁面移回草稿。

- 頁面**必須**保留其 `uuid`、版本及標籤連結，並**必須**取回原來的 `id`，令資料庫內的連結恢復有效。
- 如上層頁面當時不是草稿，`parent_id` 變為 null，`parent_uuid` 則保留。
- 如期間有另一份草稿佔用了它的 slug，頁面會按第 4.1 節的規則取得新的 slug，而 CMS **建議**告知使用者。
- 頁面不會重新發佈。

### 12.6 清除

清除（purge）會永久刪除回收筒內的頁面，連同其版本、標籤連結及頁面存取限制，並刪除其下同在回收筒的頁面。它**不得**觸及不在回收筒的頁面。清除時**必須**保留尚未完成的撤回記錄。

### 12.7 事件

CMS 按插件協定[第 11 節](plugin-protocol.md#11-生命週期-hook)向插件通報變更：

| 變更 | 事件 |
| --- | --- |
| 建立 | `create` |
| 儲存、更改權重 | `update` |
| 發佈、撤回 | `publish`、`unpublish` |
| 移至回收筒 | `delete` |
| 從回收筒還原 | `restore` |
| 清除 | `purge` |
| 建立、更改或刪除標籤 | `tag` |

- **必須**在變更已儲存後才傳送事件。
- 按發佈協定第 5.2 節，在首個目標確認接收時通報 `publish`。一般儲存如同時重新發佈已上線的頁面並已獲確認，CMS **可以**只通報 `publish`。否則須為已儲存的草稿通報 `update`。
- 還原版本屬於儲存，因此**必須**通報 `update`。
- 按插件協定第 11 節，在授權有效時重試 `purge`，撤銷後仍須追蹤清理進度。其他事件均可能遺失，因此自行保存頁面副本的插件，**建議**不時與 CMS 比對，見插件協定[第 9.1 節](plugin-protocol.md#91-get-pages)。

## 13. 版本與擴充

本文件為版本 1。第 4.5 節適用於實作可選複寫模組的系統。與現有實作相容的規則見[插件協定第 16 節](plugin-protocol.md#16-版本與擴充)。

- 同一版本內**可以**加入新的可選欄位、保留鍵、權限及欄位類型。讀取端**必須**忽略不認識的內容，而 CMS 儲存頁面時**必須**保留 lect 中的未知欄位。
- 移除本文件任何內容，或改變其意思，均需要新版本。版本 1 仍屬草案期間，只需新的草案修訂號，見[插件協定第 16 節](plugin-protocol.md#16-版本與擴充)。

## 14. 安全考慮

- **物件鍵**：lect 及 blueprint 來自外界。第 5.1 節所列的鍵可改變 JavaScript 程式的行為，而內容會在系統之間流動，因此每個 CMS 都要移除它們。
- **輸出**：lect 並非安全的 HTML。顯示它的一方**必須**加以轉義（escape），容許 rich text 之處則要消毒（sanitize）。
- **網址**：lect 內的網址可以載有指令碼，例如 `javascript:`。以它製作連結或來源的一方，**必須**只接受已知安全的 scheme，例如 `http`、`https`、`mailto` 及 `tel`，以及沒有 scheme 的網址。
- **指標與上層頁面**：lect 內的 id 或 uuid 不能證明甚麼。CMS 顯示其背後頁面的名稱之前，**必須**檢查使用者是否可讀取該頁面。
- **角色**：角色名稱只是供導覽及預設值使用的標籤。CMS **必須**在每次請求時檢查權限，而**不得**依賴隱藏的選單項目。
- **歷史**：版本及回收筒仍保存着編輯者已移除的內容。刪除個人資料的要求亦須涵蓋它們，以及保存副本的插件，後者經 `purge` 得知。
- **大小**：CMS **必須**限制 lect 的大小及巢狀深度，見安全協定[第 8 節](cms-security-protocol.md#8-限制與記錄)。超出時以錯誤回應，而非截短內容。

## 附錄 A：測試向量

以下內容屬協定的一部分。預設內容語言為 `mis`。

初始化頁面內容（第 6.2 節）。頁面類型 `event` 的 blueprint：

```json
["@date:date", "*venue:page/venue", "name", "link__label", "@link__url", "*link__page", { "speakers": ["@email", "name", "*photo", { "talks": ["title"] }] }]
```

得出以下 lect：

```json
{
  "_type": "event",
  "date": "",
  "_pointers": { "venue": "", "link__page": "" },
  "name": { "mis": "" },
  "link__label": { "mis": "" },
  "link__url": "",
  "speakers": []
}
```

合併（第 7 節）。每個案例把 `incoming` 合併到 `stored`。`result` 略去 CMS 為沒有 `_id` 的項目所加的 `_id`：

```json
[
  {
    "case": "An absent key keeps its value",
    "stored": { "date": "2026-05-01", "place": "Hall" },
    "incoming": { "place": "Garden" },
    "result": { "date": "2026-05-01", "place": "Garden" }
  },
  {
    "case": "Languages merge",
    "stored": { "title": { "en": "Gala" } },
    "incoming": { "title": { "fr": "Fête" } },
    "result": { "title": { "en": "Gala", "fr": "Fête" } }
  },
  {
    "case": "Pointers merge",
    "stored": { "_pointers": { "venue": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11", "host": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d" } },
    "incoming": { "_pointers": { "venue": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69" } },
    "result": { "_pointers": { "venue": "3f0a6a52-0d5e-4b5e-8f0a-2f1d3c4b5a69", "host": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d" } }
  },
  {
    "case": "An array takes the incoming length, and items without an _id merge by index",
    "stored": { "speakers": [{ "name": "A", "email": "a@example.com" }, { "name": "B" }] },
    "incoming": { "speakers": [{ "name": "C" }] },
    "result": { "speakers": [{ "name": "C", "email": "a@example.com" }] }
  },
  {
    "case": "Items with an _id find their stored item after another one is removed",
    "stored": { "speakers": [{ "_id": "a", "name": "A", "email": "a@example.com" }, { "_id": "b", "name": "B", "email": "b@example.com" }] },
    "incoming": { "speakers": [{ "_id": "b", "name": "B2" }] },
    "result": { "speakers": [{ "_id": "b", "name": "B2", "email": "b@example.com" }] }
  },
  {
    "case": "The incoming order wins, and an item without an _id is new beside items that have one",
    "stored": { "speakers": [{ "_id": "a", "name": "A", "email": "a@example.com" }, { "_id": "b", "name": "B" }] },
    "incoming": { "speakers": [{ "_id": "b" }, { "name": "C" }, { "_id": "a" }] },
    "result": { "speakers": [{ "_id": "b", "name": "B" }, { "name": "C" }, { "_id": "a", "name": "A", "email": "a@example.com" }] }
  },
  {
    "case": "An unknown _id is a new item, and so is the second use of one",
    "stored": { "speakers": [{ "_id": "a", "name": "A", "email": "a@example.com" }] },
    "incoming": { "speakers": [{ "_id": "x", "name": "X" }, { "_id": "a" }, { "_id": "a", "name": "D" }] },
    "result": { "speakers": [{ "_id": "x", "name": "X" }, { "_id": "a", "name": "A", "email": "a@example.com" }, { "name": "D" }] }
  },
  {
    "case": "A block of another type replaces the stored block completely",
    "stored": { "_blocks": [{ "_id": "a", "_type": "quote", "author": "Ada", "text": { "en": "Hi" } }] },
    "incoming": { "_blocks": [{ "_type": "image", "src": "/media/a.jpg" }] },
    "result": { "_blocks": [{ "_type": "image", "src": "/media/a.jpg" }] }
  },
  {
    "case": "A block that names no type keeps its type",
    "stored": { "_blocks": [{ "_id": "a", "_type": "quote", "author": "Ada", "text": { "en": "Hi" } }] },
    "incoming": { "_blocks": [{ "_id": "a", "author": "Eve" }] },
    "result": { "_blocks": [{ "_id": "a", "_type": "quote", "author": "Eve", "text": { "en": "Hi" } }] }
  },
  {
    "case": "An empty array removes every item",
    "stored": { "speakers": [{ "name": "A" }] },
    "incoming": { "speakers": [] },
    "result": { "speakers": [] }
  },
  {
    "case": "An empty _blocks removes every block",
    "stored": { "date": "2026-05-01", "_blocks": [{ "_type": "text" }] },
    "incoming": { "_blocks": [] },
    "result": { "date": "2026-05-01" }
  },
  {
    "case": "A lect without _blocks keeps the blocks",
    "stored": { "_blocks": [{ "_type": "text", "_name": "", "_weight": 0 }] },
    "incoming": { "date": "2026-05-01" },
    "result": { "date": "2026-05-01", "_blocks": [{ "_type": "text", "_name": "", "_weight": 0 }] }
  },
  {
    "case": "Null replaces",
    "stored": { "date": "2026-05-01", "title": { "en": "Gala" } },
    "incoming": { "date": null, "title": null },
    "result": { "date": null, "title": null }
  },
  {
    "case": "A scalar replaces an object",
    "stored": { "title": { "en": "Gala" } },
    "incoming": { "title": "Gala" },
    "result": { "title": "Gala" }
  },
  {
    "case": "An object replaces a scalar",
    "stored": { "title": "Gala" },
    "incoming": { "title": { "en": "Gala" } },
    "result": { "title": { "en": "Gala" } }
  },
  {
    "case": "Scalar array members are dropped",
    "stored": {},
    "incoming": { "photos": ["a", 1, { "name": "b" }, null] },
    "result": { "photos": [{ "name": "b" }] }
  },
  {
    "case": "Unsafe keys are dropped at every level",
    "stored": {},
    "incoming": { "constructor": "x", "link": { "prototype": "y", "url": "/" } },
    "result": { "link": { "url": "/" } }
  }
]
```

## 附錄 B：實作檢查清單

**CMS**

- [ ] 為每個頁面提供整數 id 及永不改變的 uuid（4）
- [ ] 在自己的資料庫以外，以 uuid 識別頁面及標籤（4.4）
- [ ] 把頁面連結到較後才送達的上層頁面（4.3）
- [ ] 以 uuid 寫入指標（5.1）
- [ ] slug 被佔用時改為唯一，而非拒絕（4.1）
- [ ] 拒絕無效時段，並計算有效時段的狀態（4.2）
- [ ] 移除不安全的鍵及純量陣列成員，並保留未知欄位（5.1）
- [ ] 初始化及合併的結果與測試向量相同（6.2, 7）
- [ ] 為每個區塊及項目加上 `_id`，並按它合併（5.2, 7）
- [ ] 自行設定 `_type` 及自己的記錄用鍵（7）
- [ ] 按所述次序組成有效類型（8.1）
- [ ] 類型消失時保留其頁面（8.4）
- [ ] 拒絕頁面及標籤的循環，並在刪除標籤時清理連結（4.3, 9）
- [ ] 接受並保留語言 `mis` 之下的內容（10）
- [ ] 具有 `admin`、`editor`、`moderator` 及 `viewer` 角色（11.2）
- [ ] 任何時候都有至少一名管理員（11.2）
- [ ] 保護使用者免受權限較少者更改（11.2）
- [ ] 忽略與自身權限同名的插件權限（11.3）
- [ ] 如有頁面存取功能，把限制存於 lect 之外，並在所有地方執行（11.4）
- [ ] 一併儲存頁面及其標籤，啟用版本歷史時亦一併儲存版本（12.1, 12.2）
- [ ] 追蹤單一、批量及下層頁面刪除操作的撤回狀態（12.4）
- [ ] 以原來的 id 還原頁面（12.5）

**讀取端**

- [ ] 按 `_weight` 排序項目及區塊（5.3）
- [ ] 只在鍵不存在時才退回預設語言（5.3）
- [ ] 忽略舊內容中的空白項目（6.2）
- [ ] 接受不指向任何頁面的指標及上層頁面（4.3）
- [ ] 每次讀取時檢查發佈時段（4.2）
- [ ] 輸出時轉義內容，並檢查網址的 scheme（14）

## 附錄 C：參考 CMS 說明

*僅供參考。* 以下描述 Worker CMS，並非要求。

- 內容規則在 `src/core/pages/lect`，類型在 `src/core/content-types`，角色在 `src/core/auth/access`，資料表在 `src/core/schema.sql`。測試向量在 `test/cms-core-protocol.test.ts` 對它執行。這些向量取自其 `docs` 資料夾內的本文件副本，該副本可能較舊。
- 它把有效類型快取 60 秒。
- 每次從編輯器儲存，以及每次帶有 lect 的插件更新，它都會再次填充初始內容。
- 它的頁面存取功能（第 11.4 節）載於 [page-access.md](https://github.com/LionRockJS/worker-cms/blob/main/docs/page-access.md)。已登入使用者建立的頁面，一開始只供該使用者存取。
- 它的權限多於第 11.3 節所列，用於點數、審計及受規管資料等功能，載於 `src/types.ts`。
- 受記錄保留（record hold）約束的頁面不能清除。
- 它亦會讀取舊有的內容形態，其鍵為 `attributes`、`pointers`、`values`、`items`、`blocks` 及 `tags`，並加以轉換。當 lect 沒有其他鍵，並且除 `items` 外至少有其中一個鍵時，便視為該形態。

它尚未遵從以下各點：

- 它仍會在每個新的可重複欄位中加入一個空白項目（第 6.2 節）。
- 它仍把頁面的 `parent_id` 命名為 `page_id`（第 4.3 節），並把標籤的 `parent_id` 命名為 `parent_tag`（第 9 節）。
- 其編輯器在指標寫入 id（第 5.1 節）。這些 id 其後會改為 uuid，見插件協定的[附錄 C](plugin-protocol.md#附錄-c參考主機說明)。
- 其編輯器把所有屬性儲存為文字，因此 `29.99` 會變成 `"29.99"`（第 5.1 節）。
- 它不會拒絕令頁面形成循環的上層頁面（第 4.3 節）。
- 它會採用插件在 lect 中傳送的 `_type`（第 7 節）。
- 它不限制 slug 的長度（第 4.1 節）。
- 它只按索引合併陣列，只為區塊而不為項目加上 `_id`（第 5.2 節），並在區塊被另一類型取代時保留原有欄位。傳送時沒有類型的區塊會變成 `default`（第 7 節）。
- 更改權重時，它不會設定 `updated_at`（第 4 節），亦不會通報此項變更、還原、清除或標籤的更改（第 12.7 節）。
- 它接受無效的發佈時段（第 4.2 節），見發佈協定的[附錄 C](cms-publish-protocol.md#附錄-c參考-cms-說明)。
