# CMS 插件協定

<!-- {% raw %} Keeps Jekyll from running the template code shown in this file. -->

**版本：** 1（草案）
**草案修訂號：** 1（[變更記錄](changelog.md)）
**狀態：** 草案修訂號 1 已定稿
**原文：** [英文版](../en/plugin-protocol.md)。如兩個版本有歧異，以英文版為準。
**參考主機：** [Worker CMS](https://github.com/LionRockJS/worker-cms)
**參考插件 SDK：** `@lionrockjs/worker-cms-plugin`
**相關文件：** [CMS 核心協定](cms-core-protocol.md)、[CMS 功能協定](cms-features-protocol.md)、[CMS 發佈協定](cms-publish-protocol.md)、[CMS 安全協定](cms-security-protocol.md)、[CMS 符合性協定](cms-conformance-protocol.md)

本文件規定內容管理系統（稱為「主機」）與獨立部署的擴充程式（稱為「插件」）如何經 HTTPS 互相發現、驗證身分及呼叫。本文件的寫法，讓開發者毋須閱讀參考實作，也能建立任何一方：可執行現有插件的新 CMS，或可在任何符合規定的 CMS 上執行的新插件。雙方共用的內容模型載於配套文件 [CMS 核心協定](cms-core-protocol.md)。媒體、搜尋、點數及其他可選功能載於 [CMS 功能協定](cms-features-protocol.md)。

## 目錄

1. [慣例](#1-慣例)
2. [架構](#2-架構)
3. [符合性](#3-符合性)
4. [傳輸與身分驗證](#4-傳輸與身分驗證)
5. [Manifest](#5-manifest)
6. [註冊、身分與批准](#6-註冊身分與批准)
7. [租戶登記](#7-租戶登記)
8. [內容模型](#8-內容模型)
9. [主機 API：核心](#9-主機-api核心)
10. [主機 API：可選模組](#10-主機-api可選模組)
    - [CMS 對等複寫](#108-cms-對等複寫)
11. [生命週期 hook](#11-生命週期-hook)
12. [發佈目標](#12-發佈目標)
13. [後台介面](#13-後台介面)
14. [編輯、建立及閱讀檢視](#14-編輯建立及閱讀檢視)
15. [錯誤、限制及重試](#15-錯誤限制及重試)
16. [版本與擴充](#16-版本與擴充)
17. [安全考慮](#17-安全考慮)
18. [附錄 A：最小插件](#附錄-a最小插件)
19. [附錄 B：實作檢查清單](#附錄-b實作檢查清單)
20. [附錄 C：參考主機說明](#附錄-c參考主機說明)

---

## 1. 慣例

本文件以粗體標示規範用語：**必須**（MUST）、**不得**（MUST NOT）、**需要**（REQUIRED）、**建議**（SHOULD）、**不建議**（SHOULD NOT）、**推薦**（RECOMMENDED）、**可以**（MAY）及**可選**（OPTIONAL）。只有以粗體出現時，這些用語才按 RFC 2119 及 RFC 8174 對相應英文大寫用語的定義解釋。

規則中的指示即使沒有採用這些用語，例如「須提供理由」或「切勿儲存 token」，亦與**必須**或**不得**具同等約束力。標明僅供參考的部分除外。

- JSON 主體採用 UTF-8，並以 `content-type: application/json` 傳送。
- 正規表達式採用 ECMAScript 語法。
- 標頭名稱不分大小寫，本文以小寫表示。
- `KiB` 及 `MiB` 是 1024 的次方。
- 結構中欄位名稱後的 `?` 表示該欄位為可選。
- 除非有章節訂明格式，否則回應中的時間戳是不透明的文字，在同一主機內按時間先後排序。接收方**不建議**假設它們採用某一種確切格式。

| 用語 | 意思 |
| --- | --- |
| 主機（host） | 即 CMS。擁有內容、使用者、權限及批准。 |
| 插件（plugin） | 擴充主機功能的獨立 HTTPS 服務。 |
| 租戶（tenant） | 為多個主機服務的插件眼中的其中一個主機。 |
| 租戶 id | 主機的正規 origin，例如 `https://cms.example.com`。 |
| 配對密鑰（pairwise secret） | 只屬於某一對（主機、插件）的共用密鑰。 |
| 頁面（page） | 內容的單位。每個頁面都有「頁面類型」。 |
| Lect | 頁面的結構化內容，是一個 JSON 物件，見 8.2。 |
| 藍圖（blueprint） | 頁面類型的欄位宣告。 |
| 自有類型（owned type） | 在插件自己的藍圖中宣告的頁面類型。 |
| 委託類型（delegated type） | 屬於他方，而插件要求讀取或寫入的頁面類型。 |
| 管理員（admin） | 可在主機上管理插件的人。 |

## 2. 架構

```
              GET  /__plugin/manifest            (public)
              POST /__plugin/hooks/*             (secret)
  +--------+  POST /__plugin/publish/*           (secret)   +----------+
  |        |  ANY  /__plugin/admin/*             (secret)   |          |
  |  HOST  | ------------------------------------------->   |  PLUGIN  |
  |        |                                                |          |
  |        | <-------------------------------------------   |          |
  +--------+  ANY  /__cms/*                      (secret)   +----------+
```

- 主機在保留的路徑前綴 `/__plugin` 之下呼叫插件。
- 插件在保留的路徑前綴 `/__cms` 之下呼叫主機。
- 插件的靜態資源由插件的 `/assets/` 提供。
- 瀏覽器只與主機溝通。主機代理插件的頁面，因此插件永遠不會收到主機的 cookie。

插件的 manifest 是對存取權的**請求**。批准甚麼由主機的管理員決定。宣告某項目永遠不等於獲得批准。

## 3. 符合性

各參與方**必須**按自身角色及已啟用的功能遵守 [CMS 安全協定](cms-security-protocol.md)。請依照 [CMS 符合性協定](cms-conformance-protocol.md)測試並報告已實作的部分。可選模組仍屬可選。

一個實作符合 **Core**，以及任意一組可選模組。

| 模組 | 主機提供 | 插件提供 | 章節 |
| --- | --- | --- | --- |
| **Core** | 註冊、批准、身分驗證、頁面及標籤 API | Manifest、密鑰檢查 | 4, 5, 6, 8, 9, 15 |
| Enrollment | 發出票據及領取端點 | 登記及撤銷端點 | 7 |
| Hooks | 事件傳送 | Hook 端點 | 11 |
| Replication | 限定範圍的讀取及有條件的更新 | 私有複本及排隊回傳 | 10.8 |
| Publishing | 向各目標發佈、發佈 API | 發佈端點 | 12, 10.1 |
| Admin UI | 後台代理、導覽、消毒、共用頁面及資源 | 後台路由及範本 | 13 |
| Editor views | 委託的編輯、建立及閱讀檢視 | 檢視端點 | 14 |
| State | 鍵值 API | 無 | 10.2 |
| Sequences | 計數器 API | 無 | 10.3 |
| Files | 檔案 API | 無 | 10.4 |
| Limits | 配額執行及 API | 無 | 10.5 |
| Credits | 定價、收費及 API | 無 | 10.6 |
| Audit and holds | 審計及保留 API | 無 | 10.7 |

規則：

- 沒有某個可選模組的主機，**必須**以 `404` 回應該模組的路由。它仍**必須**接受宣告了該模組欄位的 manifest，並忽略這些欄位。明確列出的 `requiresSecurity` 要求仍然適用（5.2）。複寫沿用現有路由。主機如不支援第 10.8 節，**必須**讓要求對等複寫的註冊維持停用，不能當作一般插件啟用。
- 插件**必須**把可選模組集合路由的 `404` 視為「不支援」，並降級運作，或清楚回報缺少的模組。
- 插件**必須**只宣告它已實作的功能。
- 主機在 `GET /__cms/protocol` 說明它有哪些模組，見 16.2。

## 4. 傳輸與身分驗證

### 4.1 網址

- 所有呼叫**必須**使用 HTTPS。主機**可以**容許以 `http://localhost` 作開發之用。
- 插件的基本網址由管理員註冊。主機**必須**拒絕解析至 loopback、私有、link-local 或其他內部位址的網址，除非其營運者已明確容許該網址。它**必須**在註冊時檢查，並按[安全協定第 3 節](cms-security-protocol.md#3-連線與租戶)在每次建立連線時再次檢查。
- 主機呼叫插件時**不得**跟隨重新導向，插件呼叫主機時亦**不得**跟隨重新導向。重新導向會把請求，連同其 token 及資料，交給另一個 origin。
- 主機**必須**為插件呼叫設定逾時。**推薦**為 15 秒。
- 插件**必須**以主機的正規 origin 呼叫主機。對任何其他 origin 上的請求，主機**可以**回應 `308`（GET、HEAD）或 `404`（所有其他方法）。

### 4.2 配對密鑰

每一對（主機、插件）都有自己的密鑰。雙方以由它衍生的金鑰簽署請求（4.7）。密鑰本身只會在登記的領取步驟中傳送一次（7.3）。

- 密鑰**必須**至少有 32 個字元，並來自密碼學安全的來源。
- 使用配對密鑰的呼叫，雙方**必須**先檢查簽署，才解析任何其他受信任標頭或執行任何工作。
- 任何一方都不可把密鑰寫入日誌、放入網址，或在請求或回應中送出，唯一例外是登記時的領取步驟。
- 密鑰**不得**再用於簽署公開連結或 token。這些用途應使用另一條金鑰。

### 4.3 主機對插件的請求

| 標頭 | 傳送於 | 值 |
| --- | --- | --- |
| `x-cms-signature`、`x-cms-timestamp`、`x-cms-request-id` | 每次使用配對密鑰的呼叫 | 發送方的證明，見 4.7 |
| `x-cms-tenant` | 每次使用配對密鑰的呼叫 | 租戶 id。只有主機沒有設定正規 origin 時才會略去 |
| `x-cms-user` | 後台及檢視呼叫 | JSON，見 4.4 |
| `x-cms-ui-locale` | 後台呼叫 | 後台介面的語系代碼 |
| `x-cms-operation-id` | Hook、發佈呼叫及重新送出的工作 | 冪等鍵。同一操作重試時保持相同的 id |
| `x-cms-page-revision` | 發佈及移除頁面 | 該目標上此頁面遞增的修訂號（12） |
| `x-cms-background-job` | 重新送出的後台工作 | 沒有人在等待回應時為 `1` |

插件**必須**從**同一份**已儲存的記錄得出租戶及密鑰：先查找 `x-cms-tenant`，再以該記錄的密鑰檢查簽署。它**必須**從該記錄取得主機的網址，**不得**接受請求輸入中的主機網址。

如沒有 `x-cms-tenant`，插件只有在恰好設定了一個租戶時才**可以**接受該呼叫。

檢查失敗**必須**回應 `403`。沒有設定任何租戶的插件**建議**回應 `500`。

以下插件路由是公開的，**不得**要求簽署：

- `GET /__plugin/manifest`
- `GET /__plugin/views/*`
- `GET /assets/*`
- `POST /__plugin/tenants/enroll`（以其票據驗證）

所有其他 `/__plugin/*` 路由**必須**要求簽署。

### 4.4 `x-cms-user` 物件

```json
{
  "id": 42,
  "email": "***",
  "name": "***",
  "role": "editor,moderator",
  "permissions": ["events:edit"],
  "pii_reveal": false,
  "acting_token": "opaque-string"
}
```

| 欄位 | 意思 |
| --- | --- |
| `id` | 固定不變的使用者 id，為數字或文字。以它識別身分 |
| `email`、`name` | 顯示用的值。主機**可以**把它們遮蔽為 `***`，因此插件**不得**依賴它們。需要電郵地址的插件要另行請求，見 8.9 |
| `role` | 以逗號分隔的角色名稱。每個主機都有 `admin`、`editor`、`moderator` 及 `viewer`，見核心協定[第 11.2 節](cms-core-protocol.md#112-角色) |
| `permissions` | 只包括**此插件**所宣告而該使用者擁有的權限 |
| `pii_reveal` | 使用者可否在主機上看到受保護的欄位。它本身不給予插件任何權利，見 8.8 |
| `acting_token` | 已登入的後台及檢視呼叫**需要**的證明，見 4.6 |

插件**必須**在檢查簽署之後才信任此標頭，並**必須**根據 `permissions` 執行自己的權限檢查。主機授權的是進入插件，而非插件內的每個動作。

### 4.5 插件對主機的請求

未經簽署的登記領取請求按第 7.3 節處理，不適用下表。

| 標頭 | 是否必要 | 值 |
| --- | --- | --- |
| `x-plugin-id` | 是 | Manifest 的 `id` |
| `x-cms-signature`、`x-cms-timestamp`、`x-cms-request-id` | 是 | 發送方的證明，見 4.7 |
| `x-acting-user-token` | 代使用者操作時需要 | 正在處理的請求中的 `acting_token` |
| `x-cms-service-token` | 無人值守的操作按規定提供 | 由主機簽發且限定範圍的服務憑證（安全協定第 5 節及本協定 8.8、10.8） |
| `If-Match` | 一般單頁 PUT 及 PATCH 可選，對等端 PATCH 必須提供 | 原樣傳送單頁 GET 的 ETag（9.4、10.8） |
| `x-cms-operation-id` | 對等端 PATCH、`POST /pages/unpublish`、`DELETE /files` 需要 | 每個操作的唯一 UUID，重試時不變（10.8、15.3） |
| `x-acting-user-id` | 否 | 使用者 id。未經核實的聲稱，見 4.6 |
| `x-mask-style` | 否 | `partial` 要求以部分遮蔽取代 `***`，見 8.5 |

身分驗證失敗：

| 狀態碼 | `error` | 原因 |
| --- | --- | --- |
| 400 | `missing_plugin_id` | 沒有 `x-plugin-id` |
| 403 | `unknown_plugin` | 未註冊、已停用或無法使用 |
| 403 | `forbidden` | 沒有簽署或簽署錯誤 |
| 403 | `request_expired` | 簽署時間太久以前，或太遠的將來（4.7） |
| 409 | `request_replayed` | 該請求 id 曾經使用（4.7） |
| 503 | `plugin_api_unavailable` | 主機沒有此插件的密鑰 |

主機 API 的路由**不得**使用 cookie。

### 4.6 代使用者行事

當插件因已登入使用者的要求而呼叫主機時，**必須**把該使用者的 `acting_token` 以 `x-acting-user-token` 送回。主機因此可以有憑據地把變更歸於某人、決定搜尋可配對甚麼（8.6），以及向該使用者收費（10.6）。

- 該 token 是不透明的。插件**不得**解析、儲存或把它寫入日誌。
- 主機**必須**把 token 與租戶、插件、使用者及短暫的有效期綁定。**推薦**為 15 分鐘。互動操作**必須**綁定有效的工作階段。執行時重新檢查當前角色、使用者狀態及相關頁面的存取權。主機重播見[功能協定第 8.2 節](cms-features-protocol.md#82-插件的動作)。
- 使用者呼叫適用[安全協定第 4 節](cms-security-protocol.md#4-代使用者操作)。無人值守的建立、複製、更新、刪除、發佈、上載、用量回報及加上保留須按[安全協定第 5 節](cms-security-protocol.md#5-服務操作)另行授權。不得以服務 token 代替所需要的使用者證明。定時讀取及獨立的披露檢查見 8.8 及 10.8。
- 單獨的 `x-acting-user-id` 只是插件自己的聲稱。主機**必須**把它記錄為未經核實，並**可以**拒絕它。主機**不得**憑此聲稱向任何人收費。
- 插件交給自己的佇列或背景工作、但在 token 有效期內完成的工作，可以附上該 token。**不得**把它儲存留待日後使用。
- 排程及公開流程沒有行事使用者。插件**不得**虛構一個。

| 狀態碼 | `error` | 原因 |
| --- | --- | --- |
| 401 | `invalid_acting_token` | 已過期、格式錯誤，或與其他對象綁定 |
| 400 | `acting_user_conflict` | Token 與 `x-acting-user-id` 不一致 |
| 401 | `acting_token_required` | 缺少所需要的證明 |
| 400 | `acting_context_conflict` | 同時提供服務及使用者的憑證或聲稱 |
| 401 | `invalid_service_token` | 服務證明無效、過期、已撤銷或不相符 |
| 403 | `forbidden_service_action`、`forbidden_user_action` | 呼叫方無權執行此操作 |

### 4.7 已簽署的請求

雙方使用配對密鑰的呼叫均須簽署。插件公開路由（4.3）及領取票據的請求（7.3）除外。其餘呼叫如缺少簽署或簽署無效，接收方**必須**拒絕。發送方**不得**傳送密鑰本身，例如放在 `x-plugin-secret`，接收方亦**不得**接受它以代替簽署。

| 標頭 | 值 |
| --- | --- |
| `x-cms-timestamp` | 簽署時間，為自 1970 年起的整數秒（UTC） |
| `x-cms-request-id` | 每次請求的新隨機 UUID，重試亦然 |
| `x-cms-signature` | `v1=`，後接不帶填充字元的 base64url 簽署 |

被簽署的文字為 UTF-8，由以下各行組成，行與行之間有一個換行字元（line feed），結尾則沒有：

1. `0xcms/request/v1`；
2. 大寫的方法；
3. 路徑及查詢，與所傳送的完全相同；
4. 所傳送主體的 SHA-256，以小寫十六進制表示。沒有主體的請求採用零位元組的雜湊值；
5. 每個受簽署標頭一行，寫成 `name:value`，按名稱排序。名稱為小寫，值的前後沒有空格。

受簽署標頭為 `content-type`、`if-match`、`x-mask-style`，以及名稱以 `x-cms-`、`x-acting-` 或 `x-plugin-` 開頭的所有標頭，`x-cms-signature` 除外。接收方從送達的請求取得它們。因此，途中新增、更改或移除標頭都會令簽署錯誤。

簽署是該文字的 HMAC-SHA-256。每個方向各有一條 32 位元組的金鑰，以採用 SHA-256 的 HKDF 從配對密鑰的 UTF-8 位元組衍生，salt 為空。info 文字為 `0xcms/request-signing/v1/host-to-plugin` 或 `0xcms/request-signing/v1/plugin-to-host`。

- 接收方**必須**以固定時間比較簽署，並**必須**拒絕受簽署標頭重複出現的請求。
- 其後，如時間與自己的時鐘相差超過五分鐘，**必須**拒絕。
- 其後，如曾接受同一發送方的相同請求 id，**必須**拒絕。它**必須**在其所有執行個體共用的地方記住 id 至少十分鐘。對 `GET` 及 `HEAD`，它**可以**略去此檢查。
- 重試是新的請求，有自己的時間、id 及簽署。`x-cms-operation-id` 保持不變，讓接收方知道是同一工作。
- 受簽署標頭的值**必須**為 ASCII。在載有 JSON 的標頭中，其他字元寫成 `\u` 及四個十六進制數字。
- 回應沒有簽署。HTTPS 可證明由誰發送。

例子：

```json
{
  "secret": "test-secret-0123456789-abcdefghij",
  "requests": [
    {
      "direction": "host-to-plugin",
      "method": "POST",
      "target": "/__plugin/hooks/create?x=a%20b",
      "headers": {
        "content-type": "application/json",
        "user-agent": "cms",
        "x-cms-operation-id": "op-1",
        "x-cms-request-id": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11",
        "x-cms-tenant": "https://cms.example.com",
        "x-cms-timestamp": "1775039400"
      },
      "body": "{\"page\":{\"id\":7,\"page_type\":\"event\"}}",
      "signed_text": "0xcms/request/v1\nPOST\n/__plugin/hooks/create?x=a%20b\ndaa8de76fa5b175ee7efa5139f24c5c113101a8aa33539b3d5f5c8ae5eb77d29\ncontent-type:application/json\nx-cms-operation-id:op-1\nx-cms-request-id:5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11\nx-cms-tenant:https://cms.example.com\nx-cms-timestamp:1775039400",
      "signature": "v1=bumOXpNui8I28Iqg6HLrnU-lkF_W2_DN21uxy40fClk"
    },
    {
      "direction": "plugin-to-host",
      "method": "GET",
      "target": "/__cms/protocol",
      "headers": {
        "x-cms-request-id": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d",
        "x-cms-timestamp": "1775039401",
        "x-plugin-id": "labeler"
      },
      "body": "",
      "signed_text": "0xcms/request/v1\nGET\n/__cms/protocol\ne3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\nx-cms-request-id:0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d\nx-cms-timestamp:1775039401\nx-plugin-id:labeler",
      "signature": "v1=4k7MQ3YYvDZ1Ku0syO3YXoI2ucmbLkXpDJXlLn7mzOs"
    }
  ]
}
```

### 4.8 各路由的要求

下表每條路由均需要有效的簽署（4.7）。未經簽署的登記領取請求按第 7.3 節處理。需要使用者或服務授權的路由，在兩者皆無時回應 `401 acting_token_required`。收到使用者 token 時，除查找（8.7）及以插件權限代替的情況（8.10）外，主機亦會檢查使用者本身的權限（[安全協定第 4 節](cms-security-protocol.md#4-代使用者操作)）。

沒有使用者時，任何路由均不會讀取、尋找或更改受限頁面。該頁面視為找不到，即使下表列明不需要使用者亦然（核心協定[第 11.4 節](cms-core-protocol.md#114-頁面存取)）。

| `/__cms` 下的路由 | 範圍或批准 | 使用者或服務授權 |
| --- | --- | --- |
| `GET /protocol`、`/content-meta`、`/limits` | 無 | 不需要 |
| `GET /pages`、`GET /pages/:id`、`POST /pages/list-batch`、`/pages/search` | 讀取範圍 | 已遮蔽的值不需要。真實值及對已標示欄位的搜尋，按 8.6 及 8.8 |
| `POST /pages/lookup` | 讀取範圍及 `lookup:<type>` | 不需要（8.7） |
| `POST /pages`、`/pages/batch`、`/pages/duplicate` | 寫入範圍 | 使用者，或在沒有任何正數費用時使用 `page-create`（10.6） |
| `PUT`、`PATCH /pages/:id`、`PATCH /pages/batch` | 寫入範圍 | 使用者，或 `page-update`。服務如更改發佈時段或觸發自動重新發佈，另須 `page-publish`（[安全協定第 5 節](cms-security-protocol.md#5-服務操作)） |
| 所有刪除頁面的路由（9.9） | 寫入範圍 | 使用者，或 `page-delete` |
| `POST /pages/publish`、`/pages/unpublish` | 寫入範圍及 `publish:trigger` | 使用者，或 `page-publish` |
| `POST /tags/ensure` | 插件可使用的分類（9.11） | 不需要 |
| `POST /taxonomies/ensure` | `taxonomy:create` | 不需要 |
| `POST /ingest/submissions` | `submission` hook | 不需要 |
| `/state` 及 `/sequences` 的所有路由 | 無 | 不需要 |
| `GET`、`HEAD /files` | 已批准的前綴 | 不需要 |
| `PUT /files` | 已批准的前綴 | 使用者，或 `file-upload` |
| `DELETE /files` | 已批准的前綴 | 使用者，或 `file-delete` |
| `GET /credits`、`/credits/quote`、`/credits/subscriptions` | 無 | 不需要 |
| `POST /credits/charge` | 無 | 只限使用者 |
| `POST /credits/usage` | 無 | 使用者，或 `usage-report` |
| `POST /credits/refund`、`/credits/plugin-grant` | 無 | 不需要 |
| `POST /audit/events` | 讀取範圍 | 不需要 |
| `GET /audit/events` | 讀取範圍及 `audit:read` | 只限使用者 |
| `POST /holds` | 寫入範圍及 `holds:place` | 使用者，或 `place-hold` |

對等註冊可使用的路由較少，並須具備 10.8 所述的證明。

## 5. Manifest

`GET /__plugin/manifest` 回傳一個 JSON 物件。它**必須**公開，**必須**不含任何密鑰，並且**必須**不超過 256 KiB。主機**建議**短暫快取它（**推薦**為 60 秒）。

```json
{
  "id": "events",
  "name": "Events",
  "version": "1.4.0",
  "protocolVersion": 1,
  "requiresSecurity": ["tenant-isolation", "acting-user-required"],
  "trustLevel": "trusted-ui",
  "autoTenant": true,
  "hooks": ["publish", "delete"],
  "nav": [{ "label": "Events", "href": "list", "permissions": ["events:view"] }],
  "permissions": [
    { "value": "events:view", "label": "View events" },
    { "value": "events:edit", "label": "Edit events" }
  ],
  "contentTypes": {
    "blueprint": {
      "event": ["name", "@date", "*venue", { "speakers": ["@email", "name"] }]
    },
    "sensitiveFields": {
      "event": { "fields": { "speakers[*].email": { "class": "pii", "kind": "email" } } }
    },
    "readTypes": ["contact"]
  }
}
```

主機**必須**忽略它不認識的欄位。已知的 `requiresSecurity` 陣列中的未知要求按安全協定第 2 節處理。

### 5.1 身分欄位

| 欄位 | 類型 | 規則 |
| --- | --- | --- |
| `id` | string | **需要**。`^[a-z][a-z0-9-]{0,63}$`。永久不變 |
| `name` | string | **需要**。1 至 200 個字元 |
| `version` | string | **需要**。1 至 100 個字元。**推薦**採用 SemVer |
| `protocolVersion` | integer | **可選**，但**推薦**提供。插件所用的協定版本，預設為 1，見 16.1 |
| `protocolDraft` | integer | **可選**，版本 1 仍屬草案期間**推薦**提供。插件所依據的草案修訂號，見 16.1 |
| `workerVersion` | string 或 `{ id, tag?, timestamp? }` | **可選**的部署修訂版本，用以更新已快取的檢視及資源。沒有時採用 `version` |

### 5.2 行為欄位

除 `trustLevel` 外，全部為**可選**。

| 欄位 | 類型 | 意思 |
| --- | --- | --- |
| `requiresSecurity` | string[] | 主機必須支援的安全控制。未能滿足要求時不可啟用，見[安全協定第 2 節](cms-security-protocol.md#2-安全要求) |
| `trustLevel` | string | **需要**。`server-only`、`sandboxed-ui` 或 `trusted-ui`，見 5.3 |
| `capabilities` | string[] | 需要另行批准的額外能力。已定義的有 `taxonomy:create`、`publish:trigger`、`audit:read`、`holds:place`（10.7）、`identity:email`（8.9）、`permit:own-pages` 及 `permit:approved-reads`（8.10），以及後接頁面類型的 `lookup:`（8.7）、`reveal:`、`reveal-spi:`、`reveal-phi:`（8.8）及 `replicate:`（10.8）。只有 `reveal:*` 可一次提交多個類型供審批 |
| `hooks` | string[] | `create`、`submission`、`update`、`publish`、`unpublish`、`delete`、`restore`、`purge`、`tag` 中的任何一個，見第 11 節。主機會忽略不認識的名稱 |
| `replication` | boolean | 請求以對等 CMS 身分註冊（10.8）。預設為 false，本身不授予權限 |
| `publishTarget` | boolean | 接收發佈內容，見第 12 節 |
| `pageRevisions` | boolean | 支援第 12 節有次序的發佈及移除。傳送新頁面時需要 |
| `staleRevisionErrors` | boolean | 按第 12 節回應 `409` 及 `latest`。傳送新頁面時需要 |
| `autoPublishTypes` | string[] | 建議一經發佈便在儲存時重新發佈的自有類型。須逐一按類型批准（6.3） |
| `autoTenant` | boolean | 支援登記，見第 7 節 |
| `tenantVars` | string[] | 管理員可按租戶設定的插件設定名稱，見 5.8 |
| `serviceJobs` | object[] | 管理員可准許的無人值守工作，見 5.11 |
| `nav` | object[] | 後台導覽，見 5.4 |
| `permissions` | object[] | 插件權限，見 5.5 |
| `assets` | object[] | 瀏覽器的指令碼及樣式，見 5.6 |
| `fieldTypes` | `{ type }[]` | 編輯器的欄位顯示方式，見 13.6 |
| `editViews`、`newViews`、`readViews` | string[] | 由插件顯示其檢視的頁面類型，見第 14 節 |
| `i18n` | boolean | 插件連同其檢視提供 `locales/<code>.json` |
| `uuids` | boolean | 插件接受載有 `uuid` 的指標，見 9.12 |
| `contentTypes` | object | 內容宣告，見 5.7 |
| `filePrefixes` | string[] | 檔案儲存範圍，見 5.9 |
| `limits` | object[] | 配額，見 10.5 |
| `credits` | object[] | 價格，見 10.6 |
| `portableConfigFields` | string[] | 可安全放入設定匯出檔的插件設定欄位名稱 |

### 5.3 信任級別

| 級別 | 意思 | **不得**宣告 |
| --- | --- | --- |
| `server-only` | 完全沒有介面 | `nav`、`assets`、`editViews`、`newViews`、`readViews` |
| `sandboxed-ui` | 頁面在隔離的、origin 不透明的框架內執行。頂層請求只限 `GET` 及 `HEAD` | `editViews`、`newViews`、`readViews` |
| `trusted-ui` | 頁面在後台介面之內顯示 | 無 |

`trusted-ui` **必須**經管理員明確授予。在授予之前，主機**必須**把插件當作 `sandboxed-ui`，並忽略 `fieldTypes`、`editViews`、`newViews` 及 `readViews`。沒有 `trustLevel` 的 manifest 無效（5.10）。

### 5.4 導覽

```ts
{ label: string, href: string, roles?: string[], permissions?: string[], group?: "settings" }
```

`href` 相對於插件的後台根路徑。`"list"` 會開啟 `/admin/plugins/<id>/list`。如有指明角色或權限，則只向擁有其中之一的使用者顯示該項目。隱藏項目並不是存取控制；插件仍**必須**在路由上檢查權限。

### 5.5 權限

```ts
{ value: string, label: string }
```

`value` **必須**為 `<id>:<suffix>`，其中 `<id>` 是插件的 id，而 `<suffix>` 符合 `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`。主機**必須**捨棄不屬於該插件命名空間的條目，並**必須**至少接受首 32 個條目。管理員在主機上把這些權限分配給角色。

### 5.6 資源

```ts
{ path: string, label?: string, editorTypes?: string[] }
```

`path` 位於插件的 origin，例如 `/assets/editor.js`。它**必須**以 `/assets/` 開頭，並且**不得**包含 `..`、查詢或片段。`editorTypes` 要求在主機原生編輯器中，為這些頁面類型載入該資源。

資源在管理員批准之前**不得**在瀏覽器中執行。批准時，主機記錄其位元組的 SHA-384 雜湊值。如其後位元組有所不同，主機**必須**拒絕提供該資源（`409`），直至再次獲批准。

### 5.7 內容類型

| 欄位 | 類型 | 意思 |
| --- | --- | --- |
| `blueprint` | `{ [type]: Entry[] }` | 此插件擁有的頁面類型，見 8.3 |
| `blocks` | `{ [name]: Entry[] }` | 區塊類型 |
| `blockLists` | `{ [type]: string[] }` | 某頁面類型可用的區塊 |
| `taxonomies` | `{ [slug]: name }` | 標籤組別 |
| `taxonomyLists` | `{ [type]: string[] }` | 某頁面類型可用的分類 |
| `readTypes` | string[] | 要讀取的委託類型。`"*"` 要求全部 |
| `writeTypes` | string[] | 要讀取及寫入的委託類型。`"*"` 要求全部 |
| `publishLect` | `{ [type]: { keep?: string[], drop?: string[] } }` | 要發佈或扣起的欄位 |
| `submissionTypes` | string[] | 由公開網站寫入的自有類型，見下文 |
| `sensitiveFields` | object | 儲存時要保護的欄位，見下文 |

頁面類型的 slug **必須**符合 `^[a-z][a-z0-9_-]{0,63}$`，並且**不得**為 `__proto__`、`prototype` 或 `constructor`。`"*"` 只是一個範圍。它**不得**在請求中用作頁面類型。

`publishLect` 只適用於自有類型。如兩份清單都有，以 `keep` 為準。使用 `keep` 時，`_type` 及 `_pointers` 亦會保留。其他鍵則不會，因此要發佈區塊的類型**必須**列出 `_blocks`。

`submissionTypes` 列出由公開網站直接寫入發佈庫的自有類型，例如表格答案。主機會匯入這些記錄（10.1），並且永不發佈該類型的頁面，見發佈協定[第 11 節](cms-publish-protocol.md#11-提交內容)。該類型會一直是提交內容類型，直至管理員更改為止，即使插件不再宣告它亦然。

`sensitiveFields` 宣告自有類型中的個人、敏感個人或健康資料：

```json
{
  "guest": {
    "publish": "strip",
    "fields": {
      "email": { "class": "pii", "search": "exact", "kind": "email" },
      "id_no": { "class": "spi", "search": "exact", "kind": "id" },
      "visits[*].note": { "class": "phi" }
    }
  }
}
```

| 鍵 | 值 |
| --- | --- |
| `publish` | **可選**。一律為 `strip`：不發佈這些欄位 |
| `fields` | 1 至 64 個 lect 路徑，最多四段，其中 `[*]` 表示可重複欄位。有 `pageName` 時**可以**略去 |
| `pageName` | **可選**。`{ "class": "pii" }` 或其他類別，用於頁面 `name` 本身屬個人資料的情況，例如賓客的姓名，見下文 |
| `class` | `pii`：個人資料，例如電郵地址。`spi`：敏感個人資料，例如身分證明文件號碼、宗教或銀行帳戶。`phi`：健康資料 |
| `search` | `none`（預設）、`exact`、`ngram` 或 `exact+ngram`。`spi` 及 `phi` 只容許 `none` 及 `exact` |
| `kind` | `text`、`name`、`email`、`phone` 或 `id` |

插件**必須**宣告其類型中所有用來存放個人資料的欄位。除非管理員批准某個 `pii` 欄位公開，否則個人資料不會發佈，見發佈協定[第 12 節](cms-publish-protocol.md#12-獲准公開的個人資料)。

支援儲存保護的主機**必須**加密這些欄位，**必須**在 API 讀取時遮蔽它們，並且**必須**永不發佈 `spi` 或 `phi`。不支援的主機**必須**拒絕該 manifest 或警告管理員。它**不得**不作聲地忽略該宣告。

插件**必須**宣告正確的類別，**不得**為配合舊主機而以 `phi` 代替 `spi`。主機如不認識某個類別，**必須**拒絕該 manifest。重新整理時**必須**暫停受影響的啟用項目，並保留原有保護。

**屬個人資料的頁面名稱。** 本節有關已標示欄位的一切，亦適用於以 `pageName` 標示的 `name`，但有以下分別：

- 主機**必須**遮蔽該名稱（8.5），並把它排除於搜尋、篩選及排序之外（8.6）。對等端收到的名稱一律已遮蔽（10.8）。加密該名稱只屬**推薦**。
- 主機**不得**由名稱產生 slug。它為新頁面給予含至少 64 個隨機位元的隨機 slug。匯入及還原時亦須遵守此規則。插件**不得**在要求的 slug 中放入個人資料。
- 加上標示時，除非主機能核實現有 slug 已按此規則隨機產生，否則須更換。完成前，讀取、搜尋及複寫均不得提供舊 slug，亦不得發佈。按發佈協定第 4.1 節取代或撤回受影響的上線副本，並使舊網址及快取失效。
- 除非發佈協定第 12 節准許公開名稱，否則快照以頁面類型代替名稱。批准公開名稱亦不准許 slug 含有個人資料。

宣告 `pageName` 的插件**必須**在 `requiresSecurity` 列出 `personal-page-names`，並在傳送個人姓名前核實經驗證的能力清單（安全協定第 2 節）。缺少此要求或主機不支援時，主機**必須**維持註冊停用。失去支援時仍須保留現有保護。

主機**必須**按租戶及自有類型保存最近接納的 `publishLect` 和 `sensitiveFields`，與主機規則分開儲存。插件停用、無法連接或不再宣告該類型時，仍使用此副本。如無法確定適用政策，拒絕發佈及複寫，並隱藏受影響的值。缺少副本不等於空白宣告。

**合併規則。** 主機**必須**同時執行主機強制政策、已接納的插件規則及主機管理員的限制。管理員**可以**隨時增加受保護路徑或收緊規則。更新 manifest **不得**覆蓋主機限制。對每個欄位（包括可重複路徑）：

- 保護任何來源涵蓋的所有路徑。各來源容許的搜尋模式及發佈欄位分別取交集。同一規則中兩份清單並存時，`keep` 優先，但 `keep` 不能恢復另一規則排除的欄位。
- 按 `pii`、`spi`、`phi` 的次序判斷是否降低保護級別。切勿以此順序授權披露。類別有衝突時，執行所有適用限制，並要求具備第 8.8 節所有相應授權。如無法安全執行或表達合併政策，隱藏該值。變更類別令更多人可讀取資料時，亦須取得降級批准。
- 新增及收緊的限制立即生效，包括同時有放寬及收緊的變更中較嚴格的部分。移除標示、降低類別或新增可用搜尋模式，在按 6.3 批准前均維持原有保護。任何擴大發佈範圍的變更，另按[發佈協定第 4.1 節](cms-publish-protocol.md#41-縮減-lect)審批。

例如，插件把 `guest.email` 標示為可作完全相符搜尋的個人資料，主機仍可停用搜尋。資料仍在時，解除這項主機限制須經審批，亦不能移除插件的標示。

### 5.8 租戶變數

`tenantVars` 列出最多 64 個不重複的名稱，須符合 `^[A-Z][A-Z0-9_]{0,127}$`。管理員可經 7.4 的路由為每個名稱設定值。沒有值的設定採用插件自己的值。

插件**不得**把自己的值複製到租戶的記錄，亦**不得**把任何值送回主機。這些值往往是憑證，而進行登記的人將能讀取它們。

以下名稱為保留名稱：`CMS_URL`、`PLUGIN_SECRET`、`SIGN_KEY`、`PUBLIC_BASE_URL`、`CMS_TENANT_ID`、`CMS_TENANT_REF`、`CMS_TENANT_LEGACY`、`TENANTS`。

### 5.9 檔案前綴

最多 32 個不重複的文字，每個最長 1024 位元組，並以 `/` 結尾。每一段**必須**符合 `^[A-Za-z0-9][A-Za-z0-9._-]*$`。

### 5.10 驗證

身分欄位、協定版本、`requiresSecurity` 陣列、`replication` 旗標、信任級別、藍圖鍵、敏感欄位、租戶變數、服務工作或檔案前綴無效，或所宣告的集合屬錯誤的 JSON 類型，都會令整份 manifest 無效。主機**不得**執行 manifest 無效的插件。`permissions`、`limits` 及 `credits` 內格式錯誤的條目會逐一捨棄。

### 5.11 服務工作

`serviceJobs` 為**可選**。它列出最多 32 項無人值守的工作（[安全協定第 5 節](cms-security-protocol.md#5-服務操作)），供管理員在主機本身的畫面准許。宣告此欄位的插件**必須**同時要求 `scoped-service-identity`。宣告本身不授予任何權限。

```json
{
  "job": "links",
  "label": "Approval links",
  "token": "SERVICE_TOKEN_LINKS",
  "actions": ["page-read", "page-update", "file-upload"],
  "types": ["event"],
  "prefixes": ["events/"],
  "reveal": ["event"],
  "destination": "Anyone holding a signed link"
}
```

- `job` 不得重複，並須符合 `^[a-z0-9][a-z0-9._-]{0,79}$`。`label` 供管理員閱讀。
- `token` 是接收該工作 token 的設定名稱，不得重複。它須符合 5.8、不在 `tenantVars` 之內，並獲 `PUT /__plugin/tenants/config` 接受（7.4）。
- `actions` 列出 `usage-report` 以外的服務操作。只有當中包含頁面操作時才附上 `types`，只有當中包含檔案操作時才附上 `prefixes`。工作可存取其類型的所有頁面。不得使用 `*`。
- 只有 `actions` 包含 `page-read` 時才附上 `reveal` 及 `destination`。`reveal` 列出 `types` 中由工作讀取一般個人資料的類型，`destination` 說明誰會收到這些資料（8.8）。

管理員准許工作時，主機：

1. **必須**顯示操作、類型、前綴、`reveal` 及 `destination`，並只批准所顯示的內容。如 manifest 其間已更改，**必須**拒絕。
2. 建立 token，儲存其摘要及獲批准的範圍，並以 `PUT /__plugin/tenants/config` 把 token 傳送給插件。**不得**顯示、記錄或保留 token。
3. 只有回應的 `configured` 列出該名稱時才回報成功。如未能收到回應，新 token 及先前的 token 均維持有效，直至其後的傳送獲確認，因為插件可能持有其中任何一個。

範圍不變的續期會更換 token。先前的 token **必須**在傳送獲確認後十分鐘內失效。如授權已獲確認、未到期亦未撤銷，而工作的範圍、插件的登記、`id` 及網址，以及主機的 origin 均沒有改變，主機**可以**在沒有管理員參與下續期。主機**必須**在管理員准許工作前說明此事，並**必須**把每次續期記錄為主機本身而非管理員的操作。範圍有變則須重新批准，在此之前，原有授權維持原有範圍及期限。撤銷**必須**立即終止該工作的所有 token，即使未能連接插件。


## 6. 註冊、身分與批准

### 6.1 註冊

管理員以基本網址註冊插件。主機取得 manifest，向管理員顯示它所請求的內容，建立配對密鑰，並儲存該註冊。新註冊**必須**以停用狀態開始。啟用前及每次更新 manifest 時，**必須**按[安全協定第 2 節](cms-security-protocol.md#2-安全要求)檢查 `requiresSecurity`。未知要求會阻止啟用。設定、探索及經驗證的清理仍可進行。

### 6.2 身分

Manifest 的 `id` 只是提供該網址的一方的聲稱。主機**必須**：

1. 在首次解析時把該 `id` 與註冊綁定。
2. 只容許每個 `id` 屬於一個註冊。
3. 如插件其後提供不同的 `id`，便把它下線，直至管理員重新批准。重新批准**必須**撤銷先前身分的批准。

### 6.3 批准

以下每一項都是管理員的獨立決定。主機**不得**由其中一項推斷另一項。

| 請求 | 給予 |
| --- | --- |
| `blueprint` 中的自有類型 | 定義、讀取及寫入該類型 |
| `readTypes` 條目 | 讀取該類型 |
| `writeTypes` 條目 | 讀取及寫入該類型 |
| `assets` 條目 | 向瀏覽器提供完全相同的該等位元組 |
| `filePrefixes` 條目 | 獨家使用該前綴及其下的一切 |
| `capabilities` 條目 | 該項能力 |
| `autoPublishTypes` 條目 | 按發佈協定第 5 節自動重新發佈此自有類型 |
| 服務授權 | 僅限安全協定第 5 節批准的操作、記錄及有效期 |
| CMS 對等配對 | 將經核實的 CMS 綁定至其專用註冊（10.8）。配對本身不授予資料存取權 |
| `replicate:<type>` | 保留此類型獲批記錄的私有複本。須已配對並有讀取權 |
| 每個披露類別及類型 | 僅限 8.8 指明的類別。複寫不會自動授權披露 |
| `publishTarget`，就一個或所有頁面類型 | 接收該類型的已發佈頁面，見 12.1 |
| `publishTarget`，就聯絡資料 | 接收未遮蔽的電郵地址及電話號碼，見 12.1 |
| `trusted-ui` | 在後台介面之內顯示 |
| 放寬某類型的欄位保護 | 僅限按 5.7 及安全協定 6.1 審批的政策變更 |
| 擴大某類型的發佈範圍 | 僅限按發佈協定 4.1 審批的欄位及目的地 |

- 有效的寫入範圍，是已批准的自有類型加上已批准的 `writeTypes`。有效的讀取範圍再加上已批准的 `readTypes`。
- 批准或宣告任何一項被移除時，存取**必須**停止。
- 批准存取個人資料的人，**必須**擁有所涉每個類別的權限：`pii:reveal`、`spi:reveal` 或 `phi:reveal`（8.8）。這涵蓋披露能力、定時讀取、複寫，以及向發佈目標提供未遮蔽的聯絡資料。單憑 `plugin:manage` 並不足夠。
- 插件**不得**重新定義屬於主機或另一插件的類型。
- 兩個插件**不得**持有相同或互相包含的檔案前綴。
- 取消註冊插件時，**必須**撤銷其存取權及批准，移除憑證及插件擁有的狀態。主機繼續管理按 5.7 生效的規則，保留提交內容類型、決定歷史及待處理的清理工作。如無法核實政策，暫停相關複寫。
- 預設保留記錄及規則。取消註冊後，管理員**可以**保留資料，並按[安全協定第 6.1 節](cms-security-protocol.md#61-管理私隱規則)修改或清除留下的插件規則。清除規則**不得**移除強制或獨立設定的主機規則、變更提交內容類型的狀態、刪除資料或授權擴大發佈範圍。停用插件或與其失去聯絡不適用此程序。
- 管理員**可以**另按一般的刪除、保留及撤回規則要求刪除資料。須取得相應權限及確認。維持保護，直至核實清理完成後才可使用空白類型程序。單憑取消註冊並不授權任何一項操作。
- 重新安裝或轉移類型時，**必須**重新核實擁有者並取得新批准。id 或類型名稱相符並不授予存取權。啟用存取前，須核對 manifest、保留的規則及主機規則。任何放寬均適用安全協定第 6.1 節。manifest 已變更時拒絕批准。
- 插件**不得**能夠自行提交決定。它的頁面與主機共用 origin，因此其 HTML 中的表單會帶著管理員的工作階段到達，並通過同源檢查。主機**必須**要求證明請求來自它自己的批准頁面，例如與工作階段綁定的 token，並且**不得**把該 token 放在任何顯示插件 HTML 的頁面上。這適用於所有註冊、批准或設定插件的路由。按[安全協定第 6 節](cms-security-protocol.md#6-後台操作)執行確認要求。

超出已批准範圍的請求**必須**回應 `403`：

```json
{ "error": "forbidden_page_type", "page_type": "contact", "message": "..." }
```

插件**建議**向管理員顯示 `message`，因為解決方法是給予批准，而非更改插件的設定。

## 7. 租戶登記

*模組：Enrollment。* 插件**可以**以一次部署為多個主機服務。登記程序把配對密鑰交給插件，毋須由營運者抄寫。沒有此模組的主機及插件則以人手設定。

### 7.1 次序

```
Admin        Host                                  Plugin
  | Connect   |                                      |
  |---------->| create ticket, store only its hash   |
  |           | POST /__plugin/tenants/enroll ------>|
  |           |      { tenant, plugin_id, ticket }   |
  |           |                                      | validate the tenant origin
  |           |<------ POST /__cms/tenant/claim -----|
  |           |        { ticket, plugin_id }         |
  |           | consume ticket                       |
  |           |------- { tenant, cms_url, secret } ->|
  |           |                                      | verify, then store
  |           |<------ 200 { ok: true, ... } --------|
```

插件會自行聯絡所聲稱的 origin，因此謊報自己是哪個主機的呼叫方不會得到任何好處。

### 7.2 `POST /__plugin/tenants/enroll`

不帶簽署。

```json
{
  "tenant": "https://cms.example.com",
  "plugin_id": "events",
  "ticket": "64 lower-case hex characters"
}
```

票據**必須**有 256 位元的熵、只可使用一次、在五分鐘內到期、只以雜湊值形式儲存，並與插件 id 及已註冊的網址綁定。

插件**必須**驗證 `tenant` 是公開的 HTTPS origin，並且**必須**只在其營運者已列出該 origin 時才登記新租戶。如沒有清單，則只有它已持有的租戶可再次登記。它**必須**限制請求頻率。如 `plugin_id` 不是它自己的 id，或票據不符合上述形式，它**必須**在不呼叫主機的情況下回應 `400`。它**必須**忽略不認識的成員，包括 `tenant_vars`。成功時它回應：

```json
{ "ok": true, "tenant": "https://cms.example.com", "ref": "690b73ccdd458ea3", "rotated": false }
```

`ref` 是租戶 origin（不含結尾斜線）的 UTF-8 位元組經 SHA-256 計算後所得的首 16 個小寫十六進制字元。它可在插件的公開網址中識別租戶，而不透露其 origin。它不是密鑰，亦不授予任何權利。

| 狀態碼 | `error` |
| --- | --- |
| 400 | `bad_request` |
| 403 | `enrollment_rejected` |
| 405 | `method_not_allowed` |
| 409 | `rotation_not_allowed`、`new_tenants_not_allowed`、`tenant_limit_reached` |
| 429 | `rate_limited` |
| 501 | `enrollment_unavailable` |

本節的插件錯誤採用 `{ "ok": false, "error": "..." }` 的形式。

### 7.3 `POST /__cms/tenant/claim`

傳送時附有 `x-plugin-id`，但不帶簽署。主體最大為 4 KiB。

```json
{ "ticket": "...", "plugin_id": "events" }
```

回應為 `200`，並附有 `cache-control: no-store`：

```json
{
  "tenant": "https://cms.example.com",
  "cms_url": "https://cms.example.com",
  "plugin_id": "events",
  "secret": "..."
}
```

| 狀態碼 | `error` |
| --- | --- |
| 400 | `bad_request` |
| 403 | `unknown_plugin`、`invalid_ticket` |
| 503 | `enrollment_unavailable`、`audit_unavailable` |

主機**必須**以不可分割的方式使用票據，令兩個同時進行的領取不會同時成功。插件在儲存結果之前，**必須**檢查 `tenant` 及 `plugin_id` 與其請求相符、`cms_url` 位於該租戶的 origin，以及 `secret` 至少有 32 個字元。

### 7.4 輪換、撤銷及設定

再次登記會輪換密鑰。插件**必須**保留該租戶的簽署金鑰、公開網址及變數。快取租戶記錄的插件，**不得**把記錄保存在快取中超過五分鐘，並**必須**在處理輪換或撤銷時移除自己的副本。

更換密鑰時，可能有呼叫仍在途中，而插件的其他執行個體亦可能仍在快取中持有舊密鑰：

- 插件儲存新密鑰後即以它簽署，主機則在插件確認登記後以它簽署。
- 領取後最多十分鐘內，雙方**建議**亦接受以先前密鑰簽署的呼叫，但**不得**超過此時限。管理員可以立即終止此安排，例如舊密鑰已外洩時。
- 簽署與快取的記錄不符時，插件**必須**先讀取已儲存的記錄並再次檢查，才可拒絕該呼叫。**建議**每個租戶每十秒最多一次，以免虛假呼叫引致大量讀取。
- 撤銷或 origin 有變時，兩個密鑰立即失效。
- 即使快取命中，雙方每個執行個體在接受呼叫前，亦**必須**透過具強一致性的共用狀態核實目前的憑證代次及撤銷狀態，或採用等效的同步失效機制。無法確認狀態是否最新時須拒絕呼叫。快取期限不得延長寬限期。

`POST /__plugin/tenants/revoke` 需經驗證。它刪除租戶記錄並回應 `{ "ok": true, "tenant": "..." }`；如租戶固定寫在插件自己的設定中，則回應 `409 legacy_tenant`。

`GET` 及 `PUT /__plugin/tenants/config` 為**可選**，並需經驗證。它們讓管理員管理該租戶的變數。變數只可寫入：插件**不得**回傳任何值，主機亦**不得**顯示任何值。

- `GET` 回應 `{ "ok": true, "tenant": "...", "vars": { "NAME": "" }, "configured": ["NAME"] }`。`configured` 列出此租戶已有值的名稱。`vars` 內的每個值均為空白。
- `PUT` 接收 `{ "vars": { "NAME": "value" }, "clear": ["OTHER"] }`。它設定 `vars` 中有值的名稱，並移除 `clear` 中的名稱。空白或 `null` 值不作任何改變，因此儲存表單時毋須重新輸入密鑰。
- 錯誤：400 `invalid_vars`、`invalid_variable`、`invalid_value`；404 `tenant_not_found`；409 或 501 `tenant_config_unavailable`；413 `value_too_large`。

## 8. 內容模型

第 8.1 至 8.4 節由 [CMS 核心協定](cms-core-protocol.md)版本 1 定義。主機**必須**遵從該文件。插件**必須**遵從該文件對頁面、lect、藍圖及合併的規定。本節其餘部分關於兩者之間的呼叫。

### 8.1 頁面

本文件中的 `Page` 即核心協定[第 4 節](cms-core-protocol.md#4-頁面)的物件。該節亦涵蓋 slug、發佈時段及上層頁面。呼叫如何識別頁面或標籤，載於 9.12。

### 8.2 Lect

頁面的 `lect` 由核心協定[第 5 節](cms-core-protocol.md#5-lect)定義：屬性、多語欄位、指標、可重複欄位及區塊。

插件可能在得知主機使用哪些語言之前便寫入內容。這時它**建議**使用每個主機都支援的語言代碼 `mis`。`GET /content-meta`（9.10）會列出各語言。

### 8.3 藍圖條目

核心協定[第 6 節](cms-core-protocol.md#6-藍圖)定義藍圖的條目，[第 6.2 節](cms-core-protocol.md#62-初始化頁面內容)示範主機如何初始化頁面內容。每個可重複欄位的初始值均為 `[]`。更新時，略去欄位會保留原有項目，傳送 `[]` 則移除所有項目。插件**必須**忽略舊內容中的空白項目。

### 8.4 合併規則

主機按核心協定[第 7 節](cms-core-protocol.md#7-合併)把部分 lect 合併到已儲存的 lect。要加入、移除或移動陣列中的項目，插件**必須**傳送完整的陣列，並**建議**傳送每個項目的 `_id`，讓主機知道哪個項目是哪個。加入或移動項目時，除非陣列中所有項目均沒有 `_weight`，否則插件亦**必須**傳送能得出所需次序的 `_weight` 值。讀取端按 `_weight` 而非陣列次序排序（核心協定[第 5.3 節](cms-core-protocol.md#53-讀取)）。

### 8.5 已遮蔽的值

主機**必須**預設在頁面 API 的回應中遮蔽個人資料。預設遮罩為 `***`。只可按 8.8 披露真實值。檢查範圍包括 `name` 及 `slug` 中的個人資料。公開快照另按第 12 節處理。

向人顯示記錄的插件，可傳送 `x-mask-style: partial` 以便分辨各記錄。不支援部分遮蔽的主機會忽略該標頭，並傳送 `***`。支援的主機**必須**使用以下格式：

| 值 | 部分遮蔽 |
| --- | --- |
| 電郵地址 | `@` 之前的部分，以及網域的第一段，各自作為一個單元遮蔽。網域其餘部分保留 |
| 姓名 | 每個字詞作為一個單元遮蔽。字詞之間的空格及 `·` 保留 |
| 電話號碼 | 先移除空格，然後把整個號碼作為一個單元遮蔽 |
| 頁面的 `slug` | `***` |
| 受保護欄位，見 5.7 | `***` |
| 任何其他已遮蔽的值 | `***` |

單元按其長度及內容遮蔽：

| 單元 | 遮蔽方式 | 例子 |
| --- | --- | --- |
| 1 至 4 個字元 | 第一個字元，然後 `***` | `jane` 變為 `j***` |
| 5 個或以上，並有 `A` 至 `Z` 的字母（不論大小寫） | 首兩個字元、`***`、最後一個字元 | `alice` 變為 `al***e` |
| 5 個或以上，並沒有字母 | 第一個字元、`***`、最後一個字元 | `55550123` 變為 `5***3` |

因此 `jane@example.com` 變為 `j***@ex***e.com`，而 `Jane Example` 變為 `J*** Ex***e`。載有多個地址的欄位並不是一個地址，因此變為 `***`。

- 原封不動送回的遮蔽值，不論採用哪種方式，都**必須**讓已儲存的值保持原狀，令「讀取、修改、寫回」是安全的。
- 陣列的項目在讀取與寫入之間，可能被移除、新增或移動。主機**必須**從遮罩原本所屬的已儲存項目還原其值，永不從現時位於相同索引的另一項目還原。`_id` 可說明是哪個項目。如主機無法分辨，**必須**以 `400 invalid_lect` 拒絕更新。
- 插件**必須**在讀取及寫入時傳送相同的 `x-mask-style`。
- 插件**不得**把已遮蔽的值當作資料，例如當作電郵地址或查找用的鍵。部分遮蔽的值可能看似真實的地址。
- 部分遮蔽仍會透露值的一部分，而常見的網域很容易猜到。插件**建議**只在有人需要分辨記錄之處才要求使用。

### 8.6 搜尋已標示的欄位

搜尋回傳哪些頁面，會透露這些頁面的某些資料。如插件可以搜尋一個顯示為 `***` 的值，便可逐個字元推算出該值。因此對已遮蔽的值作篩選或搜尋，本身就是一種披露。

「已標示欄位」指該頁面類型按 `sensitiveFields`（5.7）生效的欄位，包括主機設定及保留的規則。標示依循所宣告的路徑。沒有標示的 `email` 仍受遮蔽及搜尋規則保護。`GET /content-meta` 以 `sensitive_fields` 列出每個類型的已標示欄位。

支援 `sensitiveFields` 的主機**必須**採用以下規則：

| 請求 | 是否容許 |
| --- | --- |
| 對已標示欄位使用 `range_key` | 永不 |
| 對已標示欄位使用 `field_key`，或在搜尋中使用 `path` | 只限獲准使用者 |
| 自由文字，或已標示欄位的上層路徑 | 容許，但除非有獲准使用者，否則會略去已標示欄位 |
| 對已標示欄位使用 `sort` | 忽略，與未知的值一樣 |

「獲准使用者」是指主機已從 `x-acting-user-token` 確認、其工作階段仍然有效，而且本身角色及插件授權均容許按 8.8 讀取相應類別及頁面的使用者。主機**不得**以 `x-acting-user-id`、插件的陳述或背景工作的 token 代替。擁有該頁面類型亦非例外。

- 拒絕直接篩選或搜尋時回應 `403 { "error": "masked_field", "field": "email" }`。跨越多個類型的搜尋，只要其中任何一個類型不容許，便會被拒絕。
- 結果的遮蔽方式與任何其他讀取相同（8.5, 8.8）。
- 主機**建議**限制一個使用者可經一個插件進行多少次這類搜尋，超出時回應 `429 sensitive_search_limited`。它**建議**記錄每次搜尋，但不記錄搜尋文字。

即使沒有標示，已遮蔽的欄位仍適用以上規則。直接篩選或搜尋被遮蔽的電郵地址**必須**回應 `403 masked_field`。自由文字搜尋、上層路徑、排序及總數均須排除被遮蔽的值。批次請求亦須作相同檢查。知道某地址（包括透過 `identity:email` 得知）並不授權配對。要配對呼叫方無權讀取的地址，唯一例外是按 8.7 另行批准的查找。

已標示欄位亦須檢查有效的搜尋模式（5.7）。獲准使用者仍須有 `exact` 才可作完全相符配對，或有 `ngram` 才可作子字串配對。`exact+ngram` 兩者皆可。`none` 表示從一般搜尋排除該值，並拒絕直接篩選或搜尋。檢查所有適用類別。擁有者在啟用複寫前**必須**為個人資料欄位分類。政策不明時封鎖受影響的類型。

### 8.7 查找電郵地址

此路由為**可選**。沒有此路由的主機回應 `404`。

插件有時需要憑所得的地址認出某人，例如在沒有使用者登入的公開表單上。`POST /pages/lookup` 只回答這個問題，別無其他。它不是搜尋：第 8.6 節照舊適用於所有清單及搜尋。

```json
{ "page_type": "contact", "fields": ["email[*].email"], "value": "jane@example.com" }
```

按本地 id 由小至大回傳最多 100 個相符頁面。模組清單沒有列出 `uuids` 的主機只回傳 `ids`：

```json
{ "ids": [42] }
```

列出 `uuids` 的主機亦**必須**按相同次序為每個 id 回傳一個 UUID（第 9.12 節）。插件只使用 UUID。沒有相符頁面時，兩種主機分別回傳 `{"ids":[]}` 或 `{"ids":[],"uuids":[]}`。

```json
{ "ids": [42], "uuids": ["0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d"] }
```

- 插件需要該類型的讀取範圍，**以及**已批准的能力 `lookup:contact`（以頁面類型命名）。主機**不得**由讀取或寫入權推斷出這項能力。
- 已獲批准的插件，不論由誰使用都會得到回應：沒有使用者，或使用者不可看到該欄位，均是如此。這是刻意與第 8.6 節不同的。
- 受限頁面屬例外。除非已核實的使用者有權存取該等頁面，否則主機**必須**把它們略去（核心協定[第 11.4 節](cms-core-protocol.md#114-頁面存取)）。因此，沒有相符結果並不證明沒有頁面載有該地址。
- 主機**必須**配對整個地址，不分大小寫。它**不得**接受地址的一部分、模式、範圍或多個值。
- 主機亦**必須**配對在欄位標示之前已儲存的地址，否則在能夠做到之前須拒絕查找。
- `fields` 列出 1 至 8 個種類為 `email` 的已標示欄位，唯一有效類別須為 `pii`，有效搜尋模式須容許完全相符配對。任何路徑不合資格，包括未標示的電郵地址或同時受 `spi` 或 `phi` 保護的路徑，均以 `400 invalid_fields` 拒絕整個請求。
- 主機**必須**只回傳上述識別碼，不得說明哪個欄位相符。以任一識別碼讀取的頁面仍然遮蔽。多個頁面可能載有同一地址，而最小的 id 不一定是最舊的頁面。使用哪個頁面由插件選擇。
- 主機**必須**限制一個插件可進行多少次查找。它**建議**給予每個經 `x-acting-user-token` 確認的使用者獨立的額度，使公開頁面的流量不會用盡他們的額度。它**必須**記錄每次查找，但不記錄地址。

該回應仍會透露一些資料：獲批准的插件可檢查某地址是否有記錄，並可在限額內猜測地址。主機**建議**在管理員批准之處說明這一點。插件**不得**向身分不明的訪客顯示結果。

錯誤表示「不知道」，而非「沒有此人」。插件**不得**因查找失敗而建立記錄。

錯誤：400 `invalid_body`、`page_type_required`、`invalid_fields`、`invalid_value`；403 `forbidden_page_type`、`forbidden_capability`；429 `lookup_limited`。

### 8.8 看到真實的聯絡資料

主機**必須**按頁面類型及類別分別決定是否披露。須具備讀取範圍、當前頁面存取權、管理員明確批准的相應能力及操作者的相應權限。以 `guest` 為例：

| 欄位 | 插件能力 | 工作階段有效的使用者權限 |
| --- | --- | --- |
| 一般個人資料，包括姓名、電郵地址及電話號碼 | `reveal:guest` | `pii:reveal` |
| 敏感個人資料 | `reveal-spi:guest` | `spi:reveal` |
| 受保護的健康資料 | `reveal-phi:guest` | `phi:reveal` |

- 以確切頁面類型代替 `guest`。`reveal:*` 請求逐項審批一般 PII，切勿批出萬用字元授權。即使插件擁有該類型，批准一個類別也不會涵蓋其他類別。明確的 SPI 或 PHI 標示優先於一般聯絡資料的處理方式。
- 按 4.6 核實互動使用者的工作階段仍然有效。除下文所述的簽署連結外，公開請求、聲稱的使用者 id、缺少證明或主機重播均不得披露受保護值。按 8.5 遮蔽每個未獲授權的值。部分遮蔽不代表獲授權。已登入使用者本人的地址按 8.9 處理。
- 無人值守的工作須按[安全協定第 5 節](cms-security-protocol.md#5-服務操作)使用獨立且設有期限的服務身分。定時讀取頁面的真實值使用 `page-read` 操作。須有該路由的操作權、管理員就該工作、目的地、類型及每個類別另行批准的披露決定，以及相應的插件授權。服務 token 本身不授權披露。無人值守的 SPI 及 PHI 存取只限 10.8 的配對複寫。切勿把被拒絕的使用者請求改為定時工作。
- 插件**可以**向簽署連結的持有人顯示一般個人資料，例如沒有帳戶的批核人。這須有專用的服務授權，包含 `page-read`，並與定時工作的授權分開。其 `destination` **必須**指明連結持有人。批准前**必須**告知管理員，任何持有連結的人都會看到這些值。SPI 及 PHI 一律不得以此方式顯示。
  - 連結**必須**只指明一個頁面及一項用途，帶有簽署並設有期限。插件**必須**能撤回連結。
  - 每次收到請求時，插件**必須**先核實簽署及期限，才可讀取真實值，並**必須**確認連結未被撤回，才可顯示任何真實值。沒有有效連結的請求只會得到已遮蔽的值，或不獲任何值。
  - 插件**必須**只顯示連結所指頁面的值。它**可以**使用其他記錄的值完成所請求的操作，例如向下一位批核人發送電郵，但**不得**顯示這些值。
  - 傳送頁面時附上 `Cache-Control: no-store` 及 `Referrer-Policy: no-referrer`。記錄每次開啟連結，但不包括欄位值、地址或連結本身。
- 主機如無法保護所請求的類型或為其分類，**必須**隱藏受保護值並拒絕複寫該類型。巢狀物件、清單結果、hook 內容及變更回應均須通過相同檢查才可傳回受保護原值。遵守個別路由較嚴格的規則。
- 記錄授權、拒絕及每次披露，包括租戶、註冊、操作者或工作、類型、類別、頁面 UUID 及結果。排除欄位值及密鑰。執行時再次檢查當前授權。插件**必須**能處理撤銷，並**不得**以配對遮蔽值識別個人。
- 獲准為指定工作處理資料不代表可保留同步的 CMS 複本。後者須符合 10.8。

### 8.9 得知誰已登入

`x-cms-user` 中的 `id` 識別使用者，插件**建議**以它作自己的記錄。有些插件必須把使用者與某人輸入的電郵地址配對，例如規則中指明的批准人。這類插件在 `capabilities` 中請求 `identity:email`。

- 沒有批准時，主機以 `***` 作為 `email`。獲批准後，它在 `x-cms-user` 標頭中傳送已登入使用者自己的地址。`name` 可保持遮蔽。
- 主機**不得**傳送由多個使用者共用的地址，因為它無法說明是哪一位登入了。這時它傳送 `***`。
- 該批准只涵蓋已登入的使用者。它不給予對其他使用者地址或頁面內地址的存取權。
- 插件**必須**把已遮蔽的電郵地址或姓名當作不屬於任何人。它**不得**把 `***` 與 `***` 比較，亦**不得**把它儲存為擁有人、批准人或收件人。
- 如某規則取決於某人是誰，而任何一方已被遮蔽，插件**必須**拒絕該動作。例如「任何人不可批准自己的申請」這條規則。
- 已登入使用者本人的電郵地址在頁面中仍可能被遮蔽。插件要按該地址尋找頁面，**必須**使用[第 8.7 節](#87-查找電郵地址)的查找功能，具有讀取權及另行批准的 `lookup:<type>`。如不支援查找、請求被拒絕或操作失敗，結果為未知。插件**不得**改用清單篩選、搜尋或其他欄位。

### 8.10 毋須內容權限使用插件

有些插件供不編輯內容的人使用，例如提交及批准表格的員工。如給予他們 `content:read` 及 `content:write`，他們便可繞過插件本身的規則，在 CMS 內開啟及更改所有草稿。這類插件可改為請求以插件自己的權限（5.5）代替。主機**可以**提供此功能：

| 能力 | 插件權限可代替 |
| --- | --- |
| `permit:own-pages` | 對其 `blueprint` 中已獲批准寫入的類型的 `content:read`、`content:write` 及 `content:delete`，以及對其獲批准檔案前綴的主機上載權限 |
| `permit:approved-reads` | 對其他獲批准讀取的類型的 `content:read`。沒有 `permit:own-pages` 時無效 |

- 只適用於按 4.6 證明身分、可進入該插件，而且當前至少持有該插件一項權限的使用者。它永不適用於服務授權。
- 它不可代替其他權限。發佈、發佈時段、標籤、分類、保留及查看被遮蔽的值，仍須使用者本身的權限。頁面存取（核心協定 [11.4](cms-core-protocol.md#114-頁面存取)）仍然適用。
- 它**不得**開放此插件的呼叫以外的任何途徑，例如主機本身的頁面畫面。
- 對 `"*"` 讀取或寫入類型的批准並不計算在內。必須逐一指明類型。
- 請求只要有一項權限依賴此功能，主機便**必須**把整個請求限於上述類型。對插件獲批准的其他類型，回應 `403 forbidden_user_action`。批次中的項目則沿用 `forbidden_page_type`。
- 寫入時，主機**必須**在提交時再次檢查該批准及使用者的權限。
- 主機無法得知插件的哪項權限對應哪項操作。每次呼叫前，插件**必須**檢查該使用者可否對該頁面執行該操作，並**不得**向無權查看的使用者顯示主機傳回的頁面。沒有這樣做的插件**不得**請求這些能力。主機**建議**在批准前向管理員說明這一點。

## 9. 主機 API：核心

所有路徑都在 `/__cms` 之下，並需要 4.5 的標頭。讀取需要該頁面類型的讀取範圍，寫入則需要寫入範圍。呼叫中凡有頁面或標籤的 id，都可改用其 `uuid`，見 9.12。

| 方法及路徑 | 用途 |
| --- | --- |
| `GET /protocol` | 版本及模組，見 16.2 |
| `GET /pages` | 列出一個類型的頁面 |
| `POST /pages/list-batch` | 以一次呼叫取得多份清單 |
| `POST /pages/search` | 跨類型搜尋 |
| `POST /pages/lookup` | **可選**。以完全相符的電郵地址尋找頁面，見 8.7 |
| `GET /pages/:id` | 讀取一個頁面 |
| `POST /pages` | 建立 |
| `POST /pages/batch` | 建立多個 |
| `PUT` 或 `PATCH /pages/:id` | 部分更新 |
| `PATCH /pages/batch` | 更新多個 |
| `POST /pages/duplicate` | 複製下層或相連的頁面 |
| `DELETE /pages/:id` | 移到回收筒 |
| `DELETE /pages/batch` | 把多個移到回收筒 |
| `DELETE /pages/children` | 把下層或相連的頁面移到回收筒 |
| `POST /pages/delete-batch`、`/pages/delete-children` | 上述兩項刪除操作，見 9.9 |
| `GET /content-meta` | 類型、語言、分類、路徑 |
| `POST /tags/ensure` | 尋找或建立標籤 |
| `POST /taxonomies/ensure` | 尋找或建立分類 |

對等註冊的整個請求，包括選取範圍及回應，均適用[第 10.8 節](#108-cms-對等複寫)。該節收窄以下路由及寫入範圍。省略請求標頭不能繞過這些限制。

### 9.1 `GET /pages`

| 參數 | 意思 |
| --- | --- |
| `page_type` | **需要** |
| `limit` | 1 至 500，預設 50 |
| `offset` | 預設 0 |
| `cursor` | 留空表示開始分步讀取整份清單，其後為 `next_cursor`，見下文 |
| `updated_since` | `updated_at` 等於或晚於此值的頁面，見下文 |
| `q` | 自由文字 |
| `parent_id` | 上層頁面 |
| `fields` | 要回傳的頁面欄，以逗號分隔 |
| `ids`、`slugs` | 各最多 500 個，符合任何一個即可 |
| `pointer_key` 連同 `pointer_value` 或 `pointer_values` | 其指標等於最多 500 個值之一的頁面 |
| `field_key` 連同 `field_value` 或 `field_values` | 其頂層屬性等於最多 50 個值之一的頁面 |
| `range_key` 連同 `range_from`、`range_to` | 包含上下限。上下限為數字時以數字比較 |
| `include_tags=1` | 加入標籤物件 |
| `include_live_status=1` | 加入 `isPublished` |
| `count=0` | 略過計數。此時 `total` 為 `-1` |

**清單參數。** `ids`、`slugs`、`pointer_values` 及 `field_values` 各以一個逗號分隔的字串傳送一次，例如 `ids=7,12&slugs=spring,autumn`。省略不用的篩選條件。驗證原始請求（第 4.7 節）後，以 UTF-8 表單格式解碼查詢一次，再按逗號分割。因此 `%2C` 亦是分隔符號。先去除各項首尾的空白字元、捨棄空項目並移除重複項目，再套用上限。如重複傳送同一清單參數，或所提供的清單處理後沒有任何項目，回應 `400 invalid_query`。JSON 陣列語法在此沒有特殊意義。

如單一值含有逗號，使用 `field_value` 或 `pointer_value`，例如 `field_value=Lee%2CAnn`。去除單一值首尾的空白字元，不作分割，並與對應清單合併，符合其中一項即可。空的單一值視為未提供。識別碼遵從第 9.12 節。

```json
{ "pages": [], "total": 0, "limit": 50, "offset": 0, "as_of": "2026-04-02 10:30:00" }
```

結果按 `updated_at` 然後 `id` 排序，兩者均為由大至小。使用 `include_tags` 時，`tags` 是由 `{ id, name, taxonomy, taxonomy_slug }` 組成的清單。對已標示欄位作相等篩選，需要獲准使用者；沒有獲准使用者時，`q` 會略去已標示欄位（8.6）。

**讀取整份清單。** 其他頁面儲存時，頁面在此次序中的位置會改變，因此 `offset` 可能遺漏部分頁面。使用 `cursor` 時，主機按 `id` 排序，忽略 `offset`，並加入 `next_cursor`，到結尾時為 null。一直符合條件的頁面**必須**恰好出現一次。cursor 是不透明的，只適用於其他部分相同的請求。

每個 cursor 自發出起 15 分鐘後失效。須綁定租戶、註冊、操作者、有效存取範圍及除 `cursor`、`offset` 外的查詢參數。每次呼叫均重新檢查權限。未獲授權時按正常規則拒絕。其餘情況如遇過期、篡改或綁定資料改變，回應 `400 invalid_cursor`。捨棄未完成的掃描，以空 cursor 重新開始。範圍或篩選條件改變後須重新讀取整份清單，不沿用上次的時間界線。

本路由的 `as_of`、`updated_since` 及 `updated_at` 均採用 UTC，精確至秒（`YYYY-MM-DD HH:mm:ss`）。格式錯誤或不存在的時間回應 `400 invalid_updated_since`。比較時包含界線本身及同一秒內的寫入。

**讀取變更。** 掃描開始時固定 `as_of`，每一步均回傳同一值。其後提交的變更，其 `updated_at` **必須**不早於該值，即使時鐘經過校正亦然。成功處理最後一步後，才可將 `updated_since` 推進至該值。按 UUID 去重（只支援 id 的主機則用本地 id）。已刪除的頁面不再出現，因此亦須使用 hook 並定期比對整份清單。

`pointer_value` 及 `field_value` 以文字比較，因此只配對以文字儲存的值。數字範圍只配對以數字儲存的值。要作篩選的屬性，請以該篩選所需的形式儲存。

錯誤（400）：`page_type_required`、`invalid_fields`、`invalid_ids`、`invalid_cursor`、`invalid_updated_since`、`invalid_query`、`too_many_lookup_values`、`pointer_key_and_value_required_together`、`invalid_pointer_key`、`too_many_pointer_values`、`field_key_and_value_required_together`、`invalid_field_key`、`too_many_field_values`、`range_key_and_bound_required_together`、`invalid_range_key`。來自 8.6：403 `masked_field`、429 `sensitive_search_limited`。使用 `include_live_status` 時：403 `forbidden_live_source`、503 `live_source_unavailable`。

### 9.2 `POST /pages/list-batch`

```json
{
  "queries": [
    {
      "key": "sessions",
      "page_type": "session",
      "limit": 100,
      "sort": "weight",
      "order": "asc",
      "group_by": { "tag_taxonomy": "track", "include_untagged": true }
    }
  ]
}
```

- 最多 20 項查詢，其 limit 合計**必須**不超過 500。
- `sort` 為 `weight`、`name`、`created_at`、`updated_at` 或 `published_at`。最後一項按頁面的 `start` 排序；沒有 `start` 時採用 `created_at`。
- 每項查詢**可以**使用 `field_*`、`range_*` 及 `ids` 篩選。
- 批次查詢中的 `ids` 使用 JSON 識別碼陣列（第 9.12 節），`field_values` 使用 JSON 字串陣列並配合 `field_key`。前者為 1 至 500 個識別碼，後者為 1 至 50 個字串。原樣保留每個字串，包括逗號及空字串。空陣列、元素類型錯誤或非陣列值均回應 `400 invalid_query`。

```json
{
  "pages_by_type": {
    "sessions": { "pages": [], "groups": [{ "tag": null, "pages": [] }] }
  }
}
```

錯誤：400 `invalid_query`、`duplicate_key`；403 `masked_field` 及 429 `sensitive_search_limited`（8.6）；413 `batch_too_large`，並附 `max`。

### 9.3 `POST /pages/search`

```json
{
  "page_types": ["event"],
  "criteria": [{ "term": "gala", "path": "title" }, { "tags": [4, 9] }],
  "operator": "AND",
  "limit": 20,
  "page": 1,
  "sort": "updated_at",
  "order": "desc",
  "include_tags": false
}
```

- `page_types` 或 `page_type` 指明類型。如沒有提供或為 `"all"`，搜尋涵蓋呼叫方讀取範圍內的所有類型。
- 沒有 `path` 的 `term` 會配對頁面名稱及內容。`path` 是來自 `path_specs`（9.10）的 lect 路徑，其中 `[*]` 配對任何項目。
- 同一條件中的 `tags` **必須**全部存在於頁面。
- `operator` 為 `AND`（預設）、`OR` 或 `NOT`。
- 空的 `criteria` 清單會配對所選類型的每個頁面。
- `limit` 為 1 至 500，預設 20。`page` 由 1 開始。
- `sort` 為 `id`、`name`、`slug`、`weight`、`created_at`、`updated_at`，或未加密的藍圖路徑。未知的值會改用 `updated_at`。

```json
{
  "pages": [], "total": 0, "limit": 20, "offset": 0,
  "pagination": { "total": 0, "totalPages": 1, "currentPage": 1, "limit": 20 },
  "page_types": ["event"],
  "sealed": false
}
```

回應中的 `sealed` 說明是否已搜尋已標示欄位，這需要獲准使用者（8.6）。呼叫方**不得**能夠藉提出要求而啟用它。呼叫方**可以**傳送 `"sealed": false` 以略去這些欄位。

錯誤：400 `invalid_body`、`invalid_criteria`、`page_type_required`；403 `masked_field` 及 429 `sensitive_search_limited`（8.6）。

### 9.4 `GET /pages/:id`

回應 `{ "page": Page }`。此處的 `tags` 是標籤 **id** 的清單。接受 `include_live_status=1`。錯誤：400 `invalid_id`、404 `not_found`。如無法讀取要求的上線狀態，GET 及附帶條件的更新**必須**按 9.1 回應 `403 forbidden_live_source` 或 `503 live_source_unavailable`，主機**不得**套用更新。

一般單頁 GET 成功時，主機**必須**傳回 `Cache-Control: no-store` 及涵蓋整份獲授權回應內容的強 `ETag`。產生方式由主機決定。插件**必須**將帶雙引號的值視為不透明。例如：

```http
ETag: "p7-vB2"
```

重複讀取同一版本的同一種呈現方式時，內容未變，ETag 亦**必須**保持不變。只要呈現內容的位元組不同，即使在同一秒內變更，ETag 亦**必須**不同。這包括可見的 lect、名稱、slug、權重、標籤、發佈時段、遮蔽結果或要求傳回的上線狀態的變更。只有在符合上述保證時，才可單用時間戳。用戶端**不得**用此 ETag 重新驗證快取頁面。對等端 GET 依照 10.8 的驗證器規則，另傳回 `replica` 成員。

### 9.5 `POST /pages`

```ts
{
  page_type: string,
  uuid?: string, id?: number, name?: string, slug?: string, lect?: object,
  weight?: number, start?: string, end?: string, timezone?: string,
  parent_id?: string | number, tags?: (string | number)[]   // uuids or ids, see 9.12
}
```

回應 `201 { "page": Page }`。`weight` 預設為 5，`name` 預設為 `Untitled <type>`。插件**可以**自行選定 `uuid`（新的隨機值），讓相關頁面在建立之前便可互相引用。在只認識 id 的主機上（9.12），它改為選定一個數字作為 `id`。

| 狀態碼 | `error` |
| --- | --- |
| 400 | `invalid_body`、`page_type_required`、`invalid_id`、`invalid_tags`、`invalid_parent_id`、`parent_not_found`、`unknown_acting_user`、`invalid_uuid`、`invalid_publication_window` |
| 401 | `acting_token_required`（未核實使用者身分，且缺少服務授權或有正數費用，見 10.6） |
| 402 | `insufficient_credits` |
| 403 | `forbidden_page_type` |
| 409 | `id_conflict`、`uuid_conflict`、`limit_exceeded` |

`insufficient_credits` 包含 10.6 所述的 `credit` 物件。`limit_exceeded` 包含 `violation` 物件：`{ plugin_id, key, label, page_type, scope, limit, current, attempted }`。

### 9.6 `POST /pages/batch`

`{ "pages": [...] }`，最多 100 個條目，形式與 9.5 相同。

```json
{ "created": [], "errors": [{ "index": 3, "error": "parent_not_found" }], "count": 0 }
```

配額及點數檢查適用於整批：要麼全部符合，要麼一個也不建立。其他問題按項目回報，因此 `200` 回應可能載有錯誤。呼叫方**必須**查看 `errors`。條目**可以**以同一批中另一條目所要求的 `uuid` 或 `id` 作為其 `parent_id`。

### 9.7 更新

`PUT` 及 `PATCH /pages/:id` 是相同的部分更新。主體接受 9.5 中除 `id`、`uuid` 及 `page_type` 以外的任何欄位，另加：

| 欄位 | 意思 |
| --- | --- |
| `lect` | 按 8.4 的規則合併 |
| `tags` | 取代頁面的標籤 |
| `version_action` | 此版本的標籤文字，最多 120 個字元 |

回應 `{ "page": Page }`。在保存歷史的主機上，每次更新都**必須**建立新版本。在 `start`、`end`、`timezone` 及 `parent_id` 中，null 會清除該值。

一般單頁 PUT 及 PATCH 可選用 `If-Match`。如變更取決於先前讀取的內容，**推薦**使用此標頭。原樣傳送 9.4 的 ETag，保留雙引號。使用相同的遮蔽方式。如 GET 使用了 `include_live_status=1`，更新時亦須帶上此參數。省略標頭時，主機略過此檢查。

- 只接受一個強驗證器。弱驗證器、萬用字元、多個驗證器或格式錯誤的值均回應 `400 invalid_precondition`。
- 授權後，主機**必須**在同一原子操作中，按 9.4 比對此呼叫方及所選 GET 呈現方式下的當前 ETag 並套用更新。不符時回應 `412 precondition_failed`，不作變更。重試前重新讀取及核對（15.3）。
- PATCH 成功時**必須**傳回對應 GET 在更新後的 ETag。PUT 後以 GET 取得當前 ETag。

`PATCH /pages/batch` 如收到 `If-Match`，**必須**在處理任何項目前以 `400 invalid_precondition` 拒絕整個請求。

其他錯誤包括 9.5 中適用的錯誤、`400 invalid_lect`（8.5）及 `404 not_found`。

`PATCH /pages/batch` 接收 `{ "pages": [{ id, lect, version_action? }] }`，最多 100 個條目，並回應 `{ updated, errors, count }`。項目錯誤：`invalid_item`、`invalid_id`、`duplicate_id`、`invalid_lect`、`not_found`、`forbidden_page_type`。

對等端更新**必須**按 10.8 使用附有 `If-Match` 的單頁 PATCH。對等端**不得**改用無條件更新。

### 9.8 `POST /pages/duplicate`

複製某一類型中具有相同上層頁面或相同指標的所有頁面。

```ts
{
  source_page_type: string,
  source_page_id?: string | number,   // uuid or id, see 9.12. Exactly one selector
  source_pointer_key?: string, source_pointer_value?: string,
  target_page_id?: string | number,
  lect?: object,                      // merged into every copy
  drop_lect?: string[],               // top-level keys to remove first
  cursor?: string | number            // next_cursor, exactly as received
}
```

```json
{ "count": 1000, "next_cursor": 5120, "done": false }
```

首次呼叫省略 `cursor`。主機**必須**在建立任何副本前，固定符合條件且已獲授權的來源頁面識別碼集合。即使符合選取條件，本次操作亦**必須**排除自身產生的副本及其後新增的頁面。每個原始頁面最多處理一次。略過已刪除或不再符合條件的原始頁面。每次呼叫最多複製 1000 個頁面。

- 尚有來源頁面待處理時，傳回 `done: false` 及非 null 的不透明 `next_cursor`。以該值作為 `cursor` 重複相同請求。插件**不得**從中讀取頁面 id。完成時傳回 `done: true` 及 `next_cursor: null`。`count` 為本次呼叫建立的副本數目。
- cursor 須綁定本次操作、租戶、註冊、使用者或服務工作、有效存取範圍及其餘所有請求欄位。每次呼叫均須重新核實當前權限，包括每筆選定記錄的存取權。未獲授權時按正常規則拒絕。其餘情況如遇無效、不相符或已使用的 cursor，須在複製或收費前回應 `400 invalid_cursor`。進度須與副本及收費一併提交，以免同時使用同一 cursor 時重複執行同一步驟（15.3）。

標籤不會複製。錯誤（400）：`source_page_type_required`、`selector_required`、`ambiguous_selector`、`pointer_key_and_value_required_together`、`invalid_page_id`、`invalid_cursor`。副本的收費與新頁面相同，並有相同的 `401` 及 `402` 回應（9.5）。

### 9.9 刪除

停用回收筒時（核心協定第 12.4 節），以下所有路由（包括 POST 別名）**必須**以 `503 service_mutation_unavailable` 拒絕其餘條件均有效且已獲授權的請求。不得移動頁面或啟動撤回。以下成功回應適用於已啟用回收筒的情況。

刪除會把頁面移到回收筒，管理員可從那裏還原。

- `DELETE /pages/:id` 回應 `{ "ok": true, "id": 1201, "withdrawal": "complete" }`。此例已確認撤回已發佈副本。
- `DELETE /pages/batch` 接收 `{ "ids": [...] }`，最多 100 個，並回應 `{ "ok": true, "trashed": 2, "withdrawal": "complete" }`。
- `DELETE /pages/children` 接收 `page_type`，連同 `parent_id`，或連同 `pointer_key` 及 `pointer_value`（兩者均為文字）。它回應 `{ "trashed": 1000, "done": false, "withdrawal": "pending" }`，每次呼叫最多處理 1000 個頁面。重複相同的請求，直至 `done`。每頁亦會撤回已發佈副本。選擇條件的錯誤與 9.8 相同。

部分 HTTP 用戶端及代理伺服器會捨棄 `DELETE` 的主體。因此 `POST /pages/delete-batch` 及 `POST /pages/delete-children` 接收與後兩條路由相同的主體，並給予相同的回應。主機**必須**接受兩種形式。插件**建議**使用 `POST`。

以上所有路由在移入回收筒時均**必須**一併記錄尚未完成的撤回（[發佈協定第 6 節](cms-publish-protocol.md#6-撤回)）。操作成功但本次仍有任何必要的移除尚未確認時，傳回 `"withdrawal": "pending"`，否則傳回 `"withdrawal": "complete"`。`done` 只表示選取進度。切勿以重複刪除來重試撤回。

### 9.10 `GET /content-meta`

`types` 及 `tags` 為**可選**，是以逗號分隔的頁面類型及分類 slug 清單，用以縮窄回應。

```json
{
  "page_types": ["event"],
  "languages": ["en", "fr"],
  "default_language": "en",
  "taxonomies": [{ "name": "Track", "slug": "track" }],
  "path_specs": {
    "event": [
      { "path": "date", "kind": "scalar" },
      { "path": "title", "kind": "localized" },
      { "path": "_pointers.venue", "kind": "pointer" },
      { "path": "speakers[*].name", "kind": "localized" }
    ]
  },
  "sensitive_fields": { "event": ["speakers[*].email"] },
  "tags": [{ "id": 4, "name": "Design", "taxonomy_slug": "track" }]
}
```

`page_types` 永遠列出呼叫方的整個讀取範圍。在 `types` 中指明該範圍以外的類型，會得到 `403 forbidden_page_type`。`sensitive_fields` 只列出有已標示欄位的類型，而 `tags` 只在要求時出現。

### 9.11 標籤與分類

`POST /tags/ensure` 接收 `{ "tags": [{ "taxonomy": "track", "name": "Design" }] }`，最多 200 個條目。`taxonomy` 是 slug。它回應 `{ "tags": [{ taxonomy, name, id }], "errors": [] }`，項目錯誤為 `name_required`、`unknown_taxonomy` 及 `forbidden_taxonomy`。插件只能把標籤加入其可寫入的頁面類型所用的分類，或它以 `POST /taxonomies/ensure` 建立的分類。對任何其他分類，主機**必須**回應 `forbidden_taxonomy`。

`POST /taxonomies/ensure` 接收 `{ "names": ["Track"] }`，最多 100 個名稱，每個最長 200 個字元（`400 invalid_taxonomy_name`）。它回應 `{ "taxonomies": [{ name, slug }] }`。它需要已批准的能力 `taxonomy:create`；否則主機回應 `403 { "error": "forbidden_capability", "capability": "taxonomy:create" }`。

### 9.12 Id 與 uuid

頁面或標籤的 `id` 只屬於主機的資料庫內部，見核心協定[第 4.4 節](cms-core-protocol.md#44-id-與-uuid)。插件以 `uuid` 識別頁面及標籤。由於先有 id，一般註冊兩者都支援，而本文件的例子仍顯示 id。

複寫**需要**支援 UUID，其他情況亦**推薦**支援。遵從本節的主機在 `/protocol`（16.2）列出 `uuids`。在其他主機上，只有 id 有效。下列請求及回應規則適用於列出 `uuids` 的主機。兩種主機的查找回應見第 8.7 節。

**請求。** 凡路徑、查詢、標頭或主體中需要頁面或標籤的 id，主機**必須**同樣接受其 `uuid`。在 JSON 中，uuid 是文字，id 是數字。同一清單**可以**兩者兼有。這涵蓋 `:id`、`ids`、`page_id`、`parent_id`、`source_page_id`、`target_page_id`、`tags` 及 `tag_ids`，以及 13.7 及 13.9 的主機路徑。錯誤維持不變，例如 `invalid_id`。

**回應。** 在回應、hook、快照及檢視請求中，凡有已存在的頁面或標籤的 id，主機**必須**在旁邊提供 uuid：

| Id | Uuid |
| --- | --- |
| 頁面或標籤的 `id` | `uuid` |
| 頁面或標籤的 `parent_id` | `parent_uuid` |
| `page_id` | `page_uuid` |
| `tag_id` | `tag_uuid` |
| `ids`（8.7） | `uuids`，次序相同 |
| `tags`，當它是 id 清單時（9.4） | `tag_uuids`，次序相同 |
| `published`、`unpublished`（10.1） | `published_uuids`、`unpublished_uuids`，次序相同 |

**指標。** 指標可能載有 `id`（以字串表示），例如由 manifest 中沒有 `uuids: true`（5.2）的插件寫入。因此：

- 如 `pointer_value` 是某頁面的 `id` 或 `uuid`，**必須**找出兩種形式的指標。這同樣適用於範圍為 `per_pointer` 的配額（10.5）。
- id 只有數字，uuid 則帶有連字號。讀取指標的插件**建議**兩者都接受。
- 當擁有、讀取或寫入某頁面類型的每個插件都有 `uuids: true` 時，主機**建議**把該類型 `_pointers` 內的 id 換成 uuid。找不到對應頁面的 id 維持不變。
- 主機所發佈的內容在任何情況下都載有 uuid，見發佈協定[第 4 節](cms-publish-protocol.md#4-快照)。

**插件。** 在列出 `uuids` 的主機上：

- 插件**必須**只使用 uuid，並忽略所收到的 id。
- 簽署連結**建議**以 `uuid` 識別頁面。

`uuid` 不能證明傳送者是誰。權限檢查及簽署維持不變。

## 10. 主機 API：可選模組

### 10.1 發佈

`POST /pages/publish` 會把草稿公開，因此除每個頁面的寫入範圍外，亦需要已批准的能力 `publish:trigger`。沒有時，主機回應 `403 { "error": "forbidden_capability", "capability": "publish:trigger" }`。它接收 `{ "ids": [...] }`，最多 100 個：

```json
{
  "published": [1201],
  "errors": [{ "index": 1, "id": 1202, "error": "publish_failed", "failed_targets": ["plugin:search"] }],
  "count": 1
}
```

項目錯誤：`invalid_id`、`duplicate_id`、`not_found`、`forbidden_page_type`、`no_publish_targets`、`publish_failed`、`submission_publish_refused`、`regulated_publish_refused`、`invalid_publication_window`、`personal_slug_not_random`（發佈協定第 5.1 節）、`publish_rules_unavailable`。最後一項表示擁有該類型的插件不在線，而其規則不明（5.7），因此稍後可能成功。只要有合資格的目的地尚未確認，便回報 `publish_failed`，並在 `failed_targets` 列出這些目的地。`published` 及 `count` 只計入所有合資格目的地均已確認的頁面。部分成功仍按發佈協定第 5.2 節觸發一次 `publish` 事件。

`POST /pages/unpublish` 撤回已發佈副本，草稿維持不變（[發佈協定第 6 節](cms-publish-protocol.md#6-撤回)）。它接收的主體，以及所需的範圍、能力及授權，均與 `POST /pages/publish` 相同：

```json
{
  "unpublished": [1201],
  "errors": [{ "index": 1, "id": 1202, "error": "not_published" }],
  "count": 1,
  "withdrawal": "complete"
}
```

`withdrawal` 的意思與 9.9 相同。項目錯誤：`invalid_id`、`duplicate_id`、`not_found`、`forbidden_page_type`、`not_published`、`submission_unpublish_refused`。須使用 15.3 的操作 id。以新 id 發出新請求時，撤回仍待處理的頁面會再次列於 `unpublished`，而不會開始另一次撤回。

`POST /ingest/submissions` 要求主機匯入公開網站直接寫入發佈庫、屬於提交內容類型（5.7）的記錄。它需要 `submission` hook，否則主機回應 `403 submission_hook_required`。它回應 `{ "ok": true, "scanned": 40, "created": 8, "more": true }`。每次呼叫只做有限的工作。當 `more` 為 true 時請重複呼叫。

### 10.2 狀態

小型 JSON 記錄，描述此插件與此主機的關係，例如已連接的帳戶。

| 請求 | 回應 |
| --- | --- |
| `GET /state?prefix=` | `{ "state": [{ key, value, updated_at }] }` |
| `GET /state/:key` | `{ key, value, updated_at }` 或 `404` |
| `PUT /state/:key` 連同 `{ "value": ... }` | `{ "ok": true, "key": "..." }` |
| `DELETE /state/:key` | `{ "ok": true, "key": "..." }` |

在 `GET` 的回應中，`value` **必須**是字串，以 JSON 文字載有該值。例如以 `{ "value": { "a": 1 } }` 作 `PUT` 後，`GET` 回應 `"value": "{\"a\":1}"`，由插件解碼。

鍵須符合 `^[a-z0-9._-]{1,64}$`。主機**必須**支援至少 64 KiB 的值，以及每個插件至少 100 個鍵。錯誤：400 `invalid_key`、`invalid_prefix`、`missing_value`、`unserializable_value`；409 `too_many_keys`，並附 `max_keys`；413 `value_too_large`，並附 `max_bytes`。

狀態**並非**密鑰庫。插件**必須**只把 `404` 視為不存在。任何其他失敗都表示狀態不明。

### 10.3 序號

用於編號的原子計數器。

鍵的格式與狀態的鍵相同。

- `GET /sequences/:key` 回應 `{ "key": "invoice", "value": 0 }`。未使用過的序號讀作 0。
- `POST /sequences/:key/next` 把數值加一，並回應新的值。

同時進行的呼叫**必須**得到不同的值。容許有空缺，因為呼叫方取得號碼後可能失敗。序號**建議**在插件移除後仍然保留。主機**可以**限制數目，超出時回應 `409 too_many_sequences`。

### 10.4 檔案

檔案存放在主機的儲存空間，位於已批准的前綴之下。

| 請求 | 回應 |
| --- | --- |
| `GET /files?prefix=&delimiter=/&limit=&cursor=` | 清單 |
| `GET /files?key=` | 位元組 |
| `HEAD /files?key=` | 中繼資料標頭 |
| `PUT /files?key=` 連同原始主體 | `{ "ok": true, "key": "...", "size": 1024 }` |
| `DELETE /files?key=` | `{ "ok": true, "key": "..." }`，檔案不存在時亦然 |

刪除時須使用 15.3 的操作 id。以下為清單回應例子。

```json
{
  "objects": [{
    "key": "reports/a.csv", "size": 1024, "etag": "...", "http_etag": "\"...\"",
    "uploaded": "2026-04-01T09:00:00.000Z", "content_type": "text/csv"
  }],
  "delimited_prefixes": [],
  "truncated": false, "cursor": null
}
```

`limit` 為 1 至 1000。首次請求省略 `cursor`。主機每次列出檔案均**必須**傳回 `cursor`。如 `truncated` 為 true，`cursor` **必須**為非空的不透明字串。沿用相同的前綴、分隔符及上限，原樣傳回該字串。如 `truncated` 為 false，`cursor` **必須**為 `null`，掃描結束。每次請求均須重新檢查權限。cursor 須綁定租戶、註冊、有效存取範圍及清單參數。無效或不相符的 cursor 回應 `400 invalid_cursor`。

上載需要經證明的使用者，或 `file-upload` 的服務授權，刪除則需要經證明的使用者，或 `file-delete` 的服務授權（安全協定第 5 節）。刪除後不能復原。以檔案保存個人資料的插件，在該等資料被刪除時**必須**刪除檔案。

| 狀態碼 | `error` |
| --- | --- |
| 400 | `invalid_key`、`invalid_prefix`、`invalid_delimiter`、`invalid_limit`、`conflicting_query`、`invalid_cursor`、`invalid_operation` |
| 401 | `acting_token_required`（上載及刪除） |
| 403 | `file_storage_not_enabled`（未宣告）、`file_storage_not_approved` |
| 409 | `file_upload_policy_changed`、`operation_conflict` |
| 413 | `file_too_large`，並附 `max_bytes` |
| 422 | `file_scan_rejected` |
| 501 | `file_storage_unavailable` |
| 503 | `file_scan_unavailable`、`file_upload_unconfirmed`，後者並附 `operation_id` |

收到 `file_upload_unconfirmed` 後，插件**建議**先以 `HEAD` 檢查，才再次上載。

### 10.5 限額

插件宣告配額。主機讓管理員設定它們，並在建立頁面的每種途徑上執行，包括主機自己的編輯器。

```ts
{
  key: string,                 // ^[a-z0-9_]{1,64}$
  label?: string, description?: string,
  page_type?: string,          // required except for per_second
  scope: "total" | "per_parent" | "per_pointer" | "per_second",
  pointer_key?: string,        // required for per_pointer
  default?: number
}
```

最多接受 20 項。`per_second` 只供插件為自己的工作調節速度作參考。主機會回報它，但不會執行。

`GET /limits?parent_id=&pointer_value=` 回應：

```json
{
  "limits": [{
    "key": "guests_per_event", "label": "Guests per event", "description": "",
    "page_type": "guest", "scope": "per_parent", "pointer_key": null,
    "value": 500, "configured": true, "usage": 120
  }]
}
```

沒有限制時 `value` 為 null。如請求沒有指明計數所需的上層頁面或指標，`usage` 為 null。

### 10.6 點數

插件動作的價格，由主機管理的結餘支付。由哪個錢包支付，以及經常性費用何時到期，載於功能協定[第 7 節](cms-features-protocol.md#7-點數)。

```ts
{
  key: string,                 // ^[a-z0-9_]{1,64}$
  label?: string, description?: string, unit?: string,
  charge: "page_create" | "metered" | "recurring",
  currency?: string,           // default "credit"
  page_type?: string,          // required for page_create
  default?: number,
  per?: number, period?: "month", billing?: "advance" | "arrears",   // recurring
  plugin_only?: boolean        // pay only from the plugin's own wallet
}
```

`default` 及設定的價格**必須**為非負整數。如有 `per`，其值**必須**為正整數。依 5.10 捨棄無效條目。最多接受 40 項。貨幣不明的條目**必須**捨棄，永不以另一種貨幣收費。主機自行收取 `page_create`。插件收取 `metered` 費用，並就 `recurring` 費用回報用量。

使用者只有在 `x-acting-user-token` 證明其身分時才付費（4.6）。如請求只以 `x-acting-user-id` 指明使用者，主機**不得**為此從任何錢包扣取點數：

- `POST /credits/charge` 回應 `401 acting_token_required`。
- 如沒有有效的使用者或服務證明，即使建立或複製免費頁面亦回應 `401 acting_token_required`。
- `POST /credits/usage` 亦得到相同回應。排程回報以 `usage-report` 的服務授權代替使用者。它只能更新使用者已有的訂閱。如會開始或重新開始一項訂閱，主機同樣回應 `401`。

建立或複製頁面時，寫入或扣款前須檢查所有適用的 `page_create` 費用（功能協定第 7.4 節）。如有任何費用大於零，即使插件錢包足以付款，亦**必須**核實使用者身分。只有服務授權時，整個請求（包括混合批次）回應 `401 acting_token_required`，不得建立頁面或扣款。如所有費用均為零或未設定，則可憑 `page-create` 授權在其範圍內執行無人值守的工作（安全協定第 5 節）。

**`GET /credits`** 回應 `{ balance, shared_balance, balances, shared_balances, plugin_balances, credits: [...] }`。複數形式的欄位以貨幣為鍵。每項點數有 `key`、`label`、`description`、`charge`、`currency`、`page_type`、`unit`、`value`、`configured`、`plugin_only`，經常性費用另有 `per` 及 `billing`。

**`GET /credits/quote?key=&quantity=`** 回應 `{ key, currency, unit_cost, quantity, total, balance, shared_balance, plugin_balance, plugin_only, affordable }`。

報價、收費及退款如有提供 `quantity`，其值**必須**為正整數。用量接受非負整數。數量無效時回應 `400 invalid_quantity`，不更改結餘或用量。

**`POST /credits/charge`** 接收 `{ key, quantity, charge_id, entity_type?, entity_id?, note? }`，並需要經證明的行事使用者。它回應 `{ ok, charged, currency, balance, source? }`。

- `quantity` 為 1 至 1,000,000。
- `charge_id` 須符合 `^[A-Za-z0-9._:-]{1,128}$`，並令收費具冪等性。插件**必須**提供並保留此 id，供重試及退款使用。缺少 id 或格式錯誤時，須在扣款前回應 `400 invalid_charge_id`。id 的範圍限於該租戶及註冊。同一付款人重試完全相同的請求時，回傳原有結果，不再扣款。另一使用者沿用該 id，或以該 id 更改收費內容，均回應 `409 charge_id_conflict`。
- 收費**必須**由一個錢包全數支付，否則完全不支付。

不足時回應 `402`：

```json
{
  "error": "insufficient_credits",
  "credit": {
    "currency": "credit", "required": 50, "balance": 10,
    "shared_balance": 0, "plugin_balance": 0
  }
}
```

錯誤（400）：`key_required`、`invalid_quantity`、`invalid_charge_id`、`unknown_acting_user`、`unknown_credit_key`、`not_metered`。錯誤（401）：`acting_token_required`。

**`POST /credits/refund`** 在插件已收費的工作失敗後退回點數。它接收 `{ charge_id, refund_id, quantity?, note? }`，並回應 `{ ok, duplicate, refunded, currency }`，其中 `refunded` 是點數數目。

- `charge_id` 指明此插件所作的一項收費。沒有 `quantity` 時，退還該項收費餘下的全部點數。
- 點數按收費時的價格，退回原先付款的錢包。同一項收費的退款合計**不得**超過該項收費。
- `refund_id` 的格式與 `charge_id` 相同，並令退款具冪等性。重複相同的請求，會得到首次的結果及 `duplicate: true`。
- 由於只能退回已收取的點數，因此不需要使用者。主機**必須**在收費後至少 30 天內接受退款。其後**可以**回應 `unknown_charge`。
- 錯誤：400 `invalid_charge_id`、`invalid_refund_id`、`invalid_quantity`；404 `unknown_charge`；409 `refund_id_conflict`、`refund_exceeds_charge`，以及錢包已不存在時的 `wallet_unavailable`。

**`POST /credits/plugin-grant`** 調整插件自己的錢包。該錢包只支付此插件所宣告的價格，因此插件為它充值，只是豁免自己的收費。它接收 `{ amount, currency?, grant_id, note? }`，其中 `amount` 是非零整數，而 `grant_id` 須符合 `^[A-Za-z0-9._:-]{1,100}$`。它回應 `{ ok, duplicate, currency, amount, plugin_balance }`。

- 插件每次作新調整時都**必須**提供新的 `grant_id`，重試時沿用同一 id。缺少 id 或格式錯誤時，須在更改結餘前回應 `400 invalid_grant_id`。id 的範圍限於該租戶及註冊。
- 以原子方式一併提交錢包調整及其結果。首次成功時回應 `duplicate: false`。重試完全相同的請求時，回傳首次的結果，包括原來的 `plugin_balance`，並回應 `duplicate: true`。即使同時收到多個請求或重新啟動後再收到請求，亦只調整一次。
- 沿用已提交的調整所用的 id，但更改 `amount`、`currency` 或 `note` 時，回應 `409 grant_conflict`，不更改錢包。檢查目前結餘前，先判斷請求是否屬於重試或有衝突。

如新的調整會令結餘低於零，主機回應 `402 { "error": "insufficient_credits", "balance": 10, "required": 50 }`。錯誤（400）：`invalid_amount`、`invalid_grant_id`、`unknown_currency`。

**`POST /credits/usage`** 接收 `{ key, quantity, user_id? }`，數量為經常性費用目前的總數，而非增減量。`quantity` 為 0 至 1,000,000,000。沒有 `user_id` 時適用於行事使用者，而經證明的行事使用者不可為他人回報。它回應 `{ ok, currency, subscription }`。錯誤（400）：`key_required`、`invalid_quantity`、`unknown_credit_key`、`not_recurring`、`user_required`、`unknown_user`、`acting_user_conflict`。錯誤（401）：`acting_token_required`。

**`GET /credits/subscriptions?user_id=`** 回應 `{ subscriptions: [{ key, user_id, quantity, peak_quantity, status, next_charge_at, last_charged_at }] }` 或 `400 invalid_user_id`。

### 10.7 審計與保留

**`POST /audit/events`** 記錄插件經自己的介面顯示或匯出了內容。

```json
{
  "events": [{
    "action": "report.viewed", "page_id": 1201,
    "event_class": "read", "detail": { "rows": 40 }
  }]
}
```

- 1 至 100 個事件。`action` 須符合 `^[a-z][a-z0-9_.-]{0,63}$`。`event_class` 為 `read`（預設）或 `export`。
- `detail` 不可巢狀：最多 20 個符合 `^[a-z][a-z0-9_]{0,39}$` 的鍵，文字最長 200 個字元，JSON 合計 2000 個字元。它**不得**載有電郵地址或其他個人資料。
- 驗證錯誤為 `400 { error, index }`：`invalid_event`、`invalid_action`、`invalid_page_id`、`invalid_event_class`、`invalid_detail`、`detail_contains_email`。

回應為 `{ recorded, errors }`。項目錯誤包括 `not_found` 及 `forbidden_page_type`。

**`GET /audit/events?page_id=&limit=&before=`** 須有插件獲批的 `audit:read` 能力及頁面讀取權，並須有已核實、具 `audit:read` 及頁面存取權的使用者。主機**必須**記錄此次讀取（功能協定第 10 節）。回應 `{ events: [...], next }`，由新至舊排列，每次最多 200 個。每個事件有 `seq`、`event_id`、`occurred_at`、`action`、`event_class`、`outcome`、`actor_user_id`、`actor_name`、`actor_email` 及 `detail`。兩個用於顯示使用者的欄位**可以**一直為 null。

**`POST /holds`** 令頁面在某日期之前不會被永久刪除。須另行批准 `holds:place`，並對每頁有寫入權。須由已核實且具主機保留管理權限的使用者（未定義時只限管理員）或獲授權的 `place-hold` 服務執行。兩條路由在缺少插件批准時均回應 `403 forbidden_capability`。

```json
{ "holds": [{ "page_id": 1201, "keep_until": "2033-12-31", "reason": "Tax record" }] }
```

最多 100 個不同的頁面，`reason` 為 1 至 500 個字元。回應為 `{ holds: [{ page_id, status, keep_until? }] }`，其中 `status` 為 `placed`、`extended`、`unchanged`、`held_by_other`、`not_found` 或 `forbidden_page_type`。插件可以延長保留，但**不得**能夠縮短保留。

### 10.8 CMS 對等複寫

*可選模組：`replication`，插件協定版本 1。* CMS A 提供主機 API，擁有原始記錄。CMS B 經插件介面註冊為對等端。A 發出通知，B 讀取獲授權的草稿、儲存私有複本，並將本地修改推送至 A。A 不會輪詢 B。毋須反向註冊、直接存取資料庫或增設 HTTP 路由。

#### 配對與探索

**對等 CMS** 是雙方營運者均已明確配對的註冊。一般插件不能透過更改 manifest、`trusted-ui`、登記或成功呼叫探索端點取得這個身分。

1. 管理員經獨立可信的渠道核實對方營運者、正規 HTTPS origin、租戶、註冊 id、記錄選取範圍、用途及保留條款。雙方均**必須**記錄批准。按第 4 節設定專用配對密鑰，與其他註冊分開。可使用現有登記機制，或由營運者安全配置。啟用內容交換前，B **必須**核實指定主機，A **必須**核實指定接收方。
2. A 在本地記錄對等身分。須明列類型，每個類型均須有讀取權及 `replicate:<type>`。`contentTypes.writeTypes` 包含讀取權，只容許回寫已批准的選取範圍。複寫不得使用萬用字元授權。須有 `replication: true`、`uuids: true`、`trustLevel: "server-only"`，並訂閱第 11 節所有與頁面有關的 hook。拒絕向一般插件授權。任何先決條件不再成立時暫停同步。身分、origin 或管理營運者變更時，暫停配對關係，直至雙方重新核實。
3. 雙方**必須**支援版本 1、`uuids`、`hooks` 及 `replication`。B **必須**從 A 經驗證的 `GET /__cms/protocol`（16.2）核實以下六項控制。A **必須**核實 B 在 `requiresSecurity` 中明確要求 `replica-class-sets`，即使 B 漏列其他要求，A 仍**必須**執行全部六項控制。更新時重新檢查。任何一方不支援時，在交換資料前暫停複寫。切勿退回單一類別、公開快照或共用儲存方式。

B 的 manifest 例子。此例請求可編輯且含一般 PII 的賓客複本，並未授予 SPI 或 PHI 存取權。

```json
{
  "id": "cms-b",
  "name": "Event operations",
  "version": "1.0.0",
  "protocolVersion": 1,
  "trustLevel": "server-only",
  "replication": true,
  "uuids": true,
  "requiresSecurity": [
    "tenant-isolation", "acting-user-required", "scoped-service-identity",
    "field-level-protection", "audit-log", "replica-class-sets"
  ],
  "hooks": ["create", "submission", "update", "publish", "unpublish", "delete", "restore", "purge"],
  "contentTypes": { "writeTypes": ["guest"] },
  "capabilities": ["replicate:guest", "reveal:guest"]
}
```

#### 範圍與授權

每次呼叫均適用 4.5。對等憑證只容許探索、`GET /__cms/content-meta`、`GET /__cms/pages`、`GET /__cms/pages/:uuid` 及 `PATCH /__cms/pages/:uuid`。清單、計數、中繼資料、通知、讀取及寫入均限於獲批租戶、類型、頁面存取權及選取範圍。對等授權不包括建立、刪除、批次變更、發佈或轉交其他系統複寫。其他角色須另行註冊。

互動操作如代表 A 的使用者，須按 4.6 取得 A 有效的工作階段證明及權限。B 的使用者 token 不能代替 A 的 token。獨立獲授權的同步工作須按[安全協定第 5 節](cms-security-protocol.md#5-服務操作)提供有效的 `x-cms-service-token`。讀取資料須有 `page-read`（8.8），PATCH 須有 `page-update`。寫入後傳回同步複本時兩者均須具備。B **必須**在接納修改及推送前檢查本地編輯者的權限。B 記錄本地操作者，A 記錄經驗證的工作。切勿將 token 放進佇列，或以工作重試被拒絕的互動操作。

傳回資料或提交修改前，A **必須**檢查當前配對、複寫批准、記錄存取權、類型範圍、類別批准及操作者權限。B **必須**為複本提供同等保護。雙方授權取交集，保留來源的類別標示。路徑涵蓋多個類別時，下表所有適用條件均**必須**通過。如缺少任何必要授權，讀取時遮蔽該值，並拒絕修改。B **必須**合併來源與本地限制，保留雙方的所有限制。管理員毋須維護可編輯欄位清單。

| 複寫 lect 的變更 | 除有效複寫及操作者授權範圍外的要求 |
| --- | --- |
| 一般可編輯值 | 已批准此類型的 `writeTypes` |
| 個人資料 | 寫入權、`reveal:<type>` 及 8.8 的 PII 權限 |
| 敏感個人資料 | 寫入權、`reveal-spi:<type>` 及 8.8 的 SPI 權限 |
| 健康資料 | 寫入權、`reveal-phi:<type>` 及 8.8 的 PHI 權限 |
| 身分、政策、系統中繼資料或發佈狀態 | 一律不可透過複寫寫入 |

本模組首版只支援局部修改 `lect`。除 `version_action` 外，拒絕請求主體中的其他鍵。按 8.4 合併後驗證實際變更，包括刪除、null、陣列、各語言的值及取代上層物件。如未經授權變更受保護路徑、變更系統欄位或包含約定結構以外的未知欄位，以 `403 forbidden_field` 拒絕整項修改。未改動的遮罩會保留原值（8.5）。切勿以遮罩取代原值。B 如無法安全合併只顯示部分內容的集合，**必須**保持原狀。任何操作如可能因重編部分可見陣列的索引而將受保護值移至另一項目，A **必須**拒絕。即使同一索引的值維持不變，亦須檢查每條受影響路徑。

#### 首次複製與其後讀取

1. B 以 `GET /__cms/pages?page_type=guest&fields=uuid` 列出獲批的 UUID，並以 `cursor` 讀取整份清單（9.1）。對等清單只容許 `page_type`、`fields=uuid`、`limit`、`offset` 及 `cursor`，只傳回 UUID 及分頁資料。跨系統一律使用 UUID，切勿使用本地 id。A **必須**在計數或分頁前套用選取條件。
2. B 以 `GET /__cms/pages/:uuid` 逐一取得來源。A 傳回獲授權的 `page` 及其[草稿修訂號](cms-core-protocol.md#45-可編輯的複本)、強 `ETag` 標頭及與 `page` 同層的 `replica` 物件。對等端單頁 GET 及 PATCH 的成功回應均**需要**包含以下兩個成員。

   - `classes` 將每條受保護的 lect 路徑（5.7 語法）對應至非空且類別名稱不重複的陣列，亦包括隱藏的路徑。取所有適用來源類別的聯集，按 `pii`、`spi`、`phi` 排列。單一類別仍使用陣列。沒有受保護路徑時使用 `{}`。此格式只適用於複本的有效政策。5.7 中單項 manifest 宣告的 `class` 仍用純量。
   - `masked` 列出隱藏的 lect 路徑，每條均須存在於 `classes`。沒有隱藏值時使用 `[]`。遮蔽可重複路徑時，涵蓋每個相符項目。只可使用完整遮罩。B **必須**維持隱藏值不可用，包括按 8.8 遮蔽的頂層聯絡資料。隱藏值不能成為可編輯的預設值。

   A 如無法提供完整政策，**必須**拒絕相關傳送。B **必須**拒絕缺少或格式錯誤的對應表、未知類別、已發現的遺漏或無法執行的政策。暫停使用及回寫該記錄，直至重新讀取有效資料。切勿以被拒絕的回應取代有效基準。A 在兩條路由均**必須**傳回 `Cache-Control: private, no-store`。B 按約定保留政策保存獲授權的應用程式複本。
3. 來源修訂號、傳回的表示形式、適用政策或遮蔽集合有變時，驗證器**必須**隨之變更。B **必須**原樣儲存驗證器及獲授權的基準。B **不得**從欄位名稱推斷類別、將政策不明的資料當作公開資料複製，或使用發佈標頭 `x-cms-page-revision`。政策無法確定時，停止相關同步並限制本地存取，直至問題解決。
4. hook 的每個項目均適用第 11 節。A 只傳送獲批範圍內的識別碼，並向對等端傳送 `user: null` 以省略使用者詳情。每個 hook 只提示重新讀取當前狀態。儲存時可能只發送 `publish`。單純撤回不會刪除草稿。更新資料時切勿覆蓋待處理修改，亦不可因此產生新的外送修改。

以下賓客回應中，B 可讀取電郵地址。身分證明號碼另須 SPI 批准，醫療備註則須同時取得 SPI 及 PHI 批准。

```json
{
  "classes": {
    "email": ["pii"],
    "id_no": ["pii", "spi"],
    "visits[*].note": ["spi", "phi"]
  },
  "masked": ["id_no", "visits[*].note"]
}
```

#### 推送修改

B **必須**先將待處理修改及其基準驗證器持久儲存，才可報告已加入佇列。按 8.4 只傳送已修改的值。以下請求例子省略驗證標頭：

```http
PATCH /__cms/pages/0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d HTTP/1.1
Host: a.example.test
Content-Type: application/json
If-Match: "guest-15-v3"
x-cms-operation-id: 4ba311cd-a391-4dbf-a5ed-8d2c438ce41f

{"lect":{"attendance":true,"checkin_at":"2026-12-28T08:30:00Z"}}
```

- 每次邏輯修改使用新的 UUID。須提供一個強 [If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1) 值。缺少前置條件時回應 `428 precondition_required`。以 `400 invalid_precondition` 拒絕弱驗證器、萬用字元、多個驗證器或格式錯誤的驗證器，操作 id 缺少或格式錯誤時回應 `400 invalid_operation`。
- 查閱操作回執前先驗證身分並重新檢查當前範圍。將回執綁定至租戶、註冊及操作 id。安全記錄來源 UUID、操作者或工作、基準驗證器及可準確識別請求的資料。重用時有衝突則回應 `409 operation_conflict`。獲授權重試已提交且完全相同的修改時，略過變更，傳回當前獲授權的表示形式。切勿重播已儲存的敏感回應主體。
- 新操作按核心協定 12.2 以原子方式比較及寫入。驗證器過時則回應 `412 precondition_failed`，不作變更。成功時一併提交草稿、修訂號、回執及審計事件。回應 `200`，使用與 GET 相同的獲授權結構及最新驗證器。驗證器須對應當前獲授權的 GET 表示形式。勿將回應放入共用快取。切勿自動重新發佈。B 更新基準，只確認本次修改，並保留其後待處理的修改。
- 逾時或暫時失敗時按 15.3 採用有上限的退避重試。沿用同一 id、基準及請求主體。回執至少保留至約定重試期結束。其後須先讀取並核對，才可再次傳送。每筆來源記錄的寫入須依次執行。重複的 hook 或成功更新資料**不得**觸發另一次 PATCH。

#### 衝突、核對與終止

收到 `412` 時，取得當前獲授權的複本，與已儲存的基準及本地修改比較。保留本地未改動路徑的遠端變更。結果相同便毋須寫入。修改互不重疊時，只在相關路徑的基準完整且權限不變的情況下，才可用新驗證器及新操作 id 重試。重疊修改、項目沒有穩定識別碼的陣列、隱藏的相依關係及不兼容的結構變更均視為須審查的衝突。切勿以系統時鐘決定取捨。

定期核對整個獲授權範圍，亦須在重新啟動或斷線後核對。掃描結果不穩定時重掃，並逐一核實清單中缺少的 UUID。切勿因未收到 hook 或單頁清單未列出記錄便推斷已刪除。收到刪除提示時暫停寫入，直至核實。確認刪除、失去存取權或來源無法存取時，封鎖本地使用及外送寫入。切勿重建缺失的來源。區分暫時失敗與已核實的清除。

授權撤銷後，A **必須**立即拒絕相關操作。B 收到通知或失去有效授權時，**必須**停止相關工作並隔離無權存取的資料。離線使用限於約定期限內。到期後須重新授權才可使用。按約定保留時間表移除未獲授權的複本、待處理值、歷史及衍生資料，另行隔離須依法或依令保留的資料。重新配對不會恢復舊佇列的寫入。撤回發佈另按發佈協定第 6 節處理。進一步分發須另獲來源及本地雙方批准。

雙方**必須**審計配對、授權、存取、推送、衝突、重試、撤銷及處置，記錄租戶、註冊、適用時的 UUID、操作者或工作、適用時的操作 id 及結果。日誌不得包含欄位值、請求主體或憑證。A 可撤銷日後的存取權，但無法從遠端保證 B 已刪除收到的複本。

## 11. 生命週期 hook

*模組：Hooks。* 對每個已訂閱的事件，主機傳送 `POST /__plugin/hooks/<event>`：

```json
{
  "event": "update",
  "page": { "id": 1201, "uuid": "...", "page_type": "event" },
  "pages": [{ "id": 1201, "uuid": "...", "page_type": "event" }],
  "user": { "id": 42, "email": "***", "name": "***", "role": "editor" }
}
```

| 事件 | 時間 |
| --- | --- |
| `create` | 已建立頁面 |
| `submission` | 已匯入來自公開網站的記錄 |
| `update` | 已儲存頁面 |
| `publish` | 每個頁面在每次操作中首次獲確認接收（發佈協定第 5.2 節） |
| `unpublish` | 按發佈協定第 6 節撤回 |
| `delete` | 頁面已移到回收筒 |
| `restore` | 頁面已從回收筒還原為草稿 |
| `purge` | 頁面已永久刪除 |
| `tag` | 已建立、更改或刪除標籤 |

- `pages` 載有最多 100 個條目。`page` 永遠是當中的第一個。如有 `pages`，插件**必須**處理它。
- 背景工作的 `user` 為 null。
- Hook 是通知。傳送是非同步的，會盡力而為，但不保證次序，而 `purge` 則會重複傳送，見下文。失敗**不得**撤銷有關變更。
- 通知不載有內容。需要該頁面的插件以 `GET /pages/:id` 讀取，這會套用其已批准的範圍。如屬受限頁面，該呼叫須有使用者（核心協定[第 11.4 節](cms-core-protocol.md#114-頁面存取)）。
- 如插件的已批准範圍不涵蓋受存取限制頁面的類型，主機**必須**不向它提供該等頁面。
- 插件**必須**按 `x-cms-operation-id` 保持冪等，**建議**盡快回應任何 `2xx`，並**建議**把較慢的工作放入佇列。
- 在 hook 中寫入主機可能觸發另一個 hook。插件**必須**防止循環。

**清除。** 保存頁面內容的插件**必須**訂閱 `purge`。頁面被清除時，插件**必須**刪除所保存的該頁面資料，包括其狀態記錄（10.2）及檔案（10.4），法律要求保留者除外。對等端的複本按 10.8 處理。

- 清除時，須為每個曾接收或可能保留該頁面的現有或以往註冊，分別持久記錄清理責任。重新啟動或取消註冊後仍須保留原租戶、註冊、頁面 UUID 及操作 id。
- 原接收方的身分仍可驗證且通知仍獲授權時，按 4.7 沿用操作 id，逐漸延長重試間隔。只傳送受影響的識別資料及 `user: null`。插件只有在完成刪除後才以 `2xx` 確認。持久儲存的工作可稍後完成，完成前回應 `503`。須記錄完成狀態，以便回應遺失後再次確認。
- 插件刪除檔案時須使用已獲授權的 `file-delete` 授權。插件失去存取權或缺少授權時，主機**必須**安排經授權的清理工作，核實擁有權及物件版本後，清理受影響的主機狀態及檔案。不得擴大存取權。須分開追蹤主機清理進度及插件回應。
- 撤銷立即生效。身分驗證或授權失效時停止傳送。切勿重用已撤銷的憑證，亦不得把通知轉交插件 id 相同的新註冊。只有在核實原接收方並重新取得授權後，才可恢復傳送。如永久中斷連接，須由管理員核實獨立的刪除證據並記入審計記錄。
- 向管理員顯示待處理責任及法律保留。受保留限制的刪除暫停至限制解除。中斷連接、時間流逝或法律保留均不視為確認。只有在核實插件及主機均完成清理後，才可結案。

**標籤。** `tag` 通知以 `tags` 代替 `page` 及 `pages`，最多 100 個條目：

```json
{
  "event": "tag",
  "tags": [{ "id": 4, "uuid": "...", "taxonomy_slug": "track", "deleted": false }],
  "user": null
}
```

主機只向插件傳送其讀取範圍內的頁面類型所用分類的標籤。插件以 `GET /content-meta?tags=track`（9.10）讀取新名稱。更改頁面帶有哪些標籤，屬於該頁面的 `update`。

## 12. 發佈目標

*模組：Publishing。* 有 `publishTarget: true` 的插件，經管理員批准後可接收已發佈的內容（12.1）。主機會**等候**這些呼叫完成。非 2xx 的回應會向編輯者回報為失敗的目標。快照載有甚麼，以及頁面何時發佈或撤回，載於 [CMS 發佈協定](cms-publish-protocol.md)。

| 請求 | 主體 | 是否必要 |
| --- | --- | --- |
| `POST /__plugin/publish/page` | 快照 | 是 |
| `POST /__plugin/publish/remove` | `{ "uuid": "..." }` | 是 |
| `POST /__plugin/publish/tags` | `{ "tags": Tag[] }` | 否，`404` 會被忽略 |
| `POST /__plugin/publish/remove-tag` | `{ "id": 4, "uuid": "..." }` | 否，忽略 `404`，下述受限標籤清理除外 |

快照及單獨傳送的標籤均須遵從[發佈協定第 7 節](cms-publish-protocol.md#7-標籤)。清理受限標籤時，`publish/remove-tag` 回應 `404` 不能確認移除成功。須核實標籤已不在獨立目錄中。

```json
{
  "page": { "id": 1201, "uuid": "...", "parent_uuid": null, "page_type": "event", "lect": "{\"date\":\"2026-05-01\"}" },
  "tags": [{ "uuid": "link-uuid", "tag_id": 4, "tag_uuid": "tag-uuid", "weight": 0, "slug": "design", "name": "Design" }],
  "tagCatalogue": [{
    "id": 4, "uuid": "tag-uuid", "name": "Design", "slug": "design", "weight": 0,
    "taxonomy_slug": "track", "parent_id": null, "parent_uuid": null, "lect": null
  }],
  "publishedAt": "2026-04-02T10:30:00.000Z"
}
```

- **此處的 `page.lect` 是以 JSON 編碼的文字或 null**，與主機 API 不同，後者是物件。標籤中的 `lect` 亦然。
- `tags` 是頁面的「連結」。其 `uuid` 識別該連結，`tag_uuid` 則識別標籤。`tagCatalogue` 載有「標籤」本身。
- 目標**必須**以 `uuid` 尋找及連結頁面與標籤。
- 主機**必須**按發佈協定第 4 節略去編輯中繼資料。目標讀取舊快照時**必須**忽略所有這類資料，包括草稿的 `revision`、`_modifier` 及 `_updated_at`。插件**不得**重新發佈這些欄位或不認識的欄。
- 主機傳送前**必須**套用第 5.7 節的有效規則及[發佈協定第 4.1 節](cms-publish-protocol.md#41-縮減-lect)的所有限制，取消註冊後亦然。
- 操作**必須**具冪等性。相同的 `x-cms-operation-id` 表示同一操作。`publish/page` 按 `uuid` 新增或更新，而移除未知的 `uuid` 亦視為成功。
- 另行儲存標籤的目標**建議**實作 `publish/tags`。否則改名後的標籤會一直過時，直至其頁面再次發佈。

符合協定的目標**必須**在 manifest 同時宣告 `pageRevisions: true` 及 `staleRevisionErrors: true`。主機在每次傳送頁面前（包括重試）**必須**核實兩者。如任一項缺少或並非 true，須報告目標暫不可接收頁面。對以往目標繼續執行經驗證的移除。如任一標記缺少或為 false，單憑成功狀態碼不能確認移除。按發佈協定第 6 節維持待處理狀態，直至主機獨立核實副本不存在，且已排除尚未完成的舊寫入。升級時停止舊傳送方，完成舊的待傳送工作，重新啟動後亦須保留最新修訂號。

`publish/page` 及 `publish/remove` 的主機**必須**以 `x-cms-page-revision` 傳送 1 至 9007199254740991 之間、不帶前置零的十進制整數。同一租戶、目標及頁面 UUID 的每個新操作均遞增，包括移除。重試沿用相同修訂號、操作 id 及內容。容許跳號。移入回收筒或還原時切勿重設計數器。

目標**必須**以原子方式更新頁面、最新修訂號及操作 id。移除後保留此回執。較高修訂號一律套用，即使首次收到的是移除操作。完全重複最新操作時，回應 `204`，不作變更。修訂號或操作 id 缺少或無效時回應 `400 invalid_operation`。以較高修訂號重用最新的操作 id 時亦然。目標**不得**讓較舊的發佈重新可見。遇到以下情況，目標**必須**以 `409` 拒絕，不作變更，並說明它已套用的最新修訂號：

| `error` | 原因 |
| --- | --- |
| `stale_revision` | 修訂號低於最新修訂號 |
| `revision_conflict` | 修訂號與最新修訂號相同，但操作 id 或主體不同 |

```json
{ "error": "stale_revision", "latest": 8 }
```

收到此回應後，主機把 `latest` 與它就該頁面向此目標發出的修訂號比較：

- 如主機曾發出高於被拒者的修訂號，表示該操作已被較後的操作取代。主機放棄該操作。
- 否則，主機的計數已不準確，例如曾從備份還原。它**必須**把計數器提高至不低於 `latest`，並告知管理員。撤回操作會以新的 id 及修訂號，作為新操作再次傳送。發佈操作則**不得**如此，因為該頁面可能在備份之後已被撤回，須另作一次獲授權的發佈。

### 12.1 目標接收甚麼

`publishTarget` 是一項請求。它沒有說明插件想要哪些頁面，因此由管理員決定，並與任何讀取權分開：

- **頁面類型**：除非管理員已為此目標批准某頁面的類型或所有類型，否則主機**不得**傳送該頁面。對沒有任何已批准類型的目標，主機**不得**傳送標籤目錄。
- **聯絡資料**：主機**必須**以 `***` 遮蔽 `lect` 內的電郵地址及電話號碼，包括頁面及標籤，除非管理員已為此目標批准。頁面本身的 `name` 及 `slug` 按快照所載傳送（發佈協定 4.1）。
- **移除**：`publish/remove` 及 `publish/remove-tag` **必須**一律傳送，即使目標沒有任何批准，令下架頁面在任何地方都有效。

沒有任何目標可接收的頁面，會回報為 `no_publish_targets`，而非已發佈。

## 13. 後台介面

*模組：Admin UI。*

### 13.1 路由

主機把 `/admin/plugins/<id>/<rest>?<query>` 對應至 `/__plugin/admin/<rest>?<query>`，方法及主體不變。

- 在主機代理任何內容之前，使用者**必須**已登入並獲准使用此插件。
- 主機**必須**只轉送以下請求標頭：`accept`、`accept-language`、`content-type`、`content-length`、`user-agent` 及 `x-requested-with`，另加 4.3 的標頭。它**不得**轉送 cookie 或授權標頭。
- 主機**必須**移除插件回應中的 `set-cookie`，套用自己的內容安全政策，並傳送 `cache-control: no-store`。
- 主機**必須**在每個載有插件位元組的回應中傳送 `x-content-type-options: nosniff`，包括已批准的資源。沒有它，瀏覽器可能執行以文字傳送的指令碼。
- 主機檢查內容類型時**必須**不分大小寫，並只傳送它所檢查的類型。載有多個類型的回應以第一個為準。

| 插件傳送 | 主機的處理 |
| --- | --- |
| `text/html` | 消毒（13.3）並以 UTF-8 傳送 |
| JSON、PDF、純文字、CSV、Office 檔案、壓縮檔、PNG、JPEG、GIF、WebP、音訊、影片 | 直接傳遞 |
| JavaScript | 以 `text/plain` 傳送。指令碼只可來自已批准的資源（5.6） |
| SVG、XHTML、XML、未知類型或沒有類型 | 連同阻擋指令碼的政策傳送，例如 `default-src 'none'; sandbox`。它仍可用作圖片或下載檔案 |

- 只接受解析後位於主機正規 origin 且在本插件 `/admin/plugins/<id>/` 下的瀏覽器重新導向，拒絕其他目的地。伺服器不跟隨重新導向（4.1）。

### 13.2 回應模式

| 模式 | 插件傳送 | 主機的處理 |
| --- | --- | --- |
| 文件 | HTML | 消毒並回傳 |
| 片段 | HTML 及 `x-cms-chrome: 1` | 消毒並放入後台版面 |
| 用戶端檢視 | JSON、`x-cms-client-view: 1` 及 `x-cms-view-path` | 在瀏覽器中以插件的範本顯示該 JSON |

| 回應標頭 | 意思 |
| --- | --- |
| `x-cms-title` | 頁面標題，為經百分號編碼的 UTF-8。主機**必須**加以轉義 |
| `x-cms-view-path` | 以 `/templates/` 或 `/sections/` 開頭，以 `.json` 或 `.liquid` 結尾，不含 `..` |
| `x-cms-frame` | `1` 容許同一 origin 以框架嵌入 |
| `x-cms-permissions` | `camera` 要求在此頁面使用鏡頭。主機**必須**忽略任何其他值 |
| `x-cms-editor-page-id` | 加入主機對該頁面的協作編輯。插件**必須**擁有其類型 |

### 13.3 消毒

主機**必須**從插件 HTML 中移除：並非指向已批准資源的 `<script>` 元素、內嵌指令碼的內容、`<base>`、`<object>`、`<embed>` 及 `<meta http-equiv>` 元素、`on*` 及 `srcdoc` 屬性，以及 `javascript:`、`vbscript:` 及非圖片的 `data:` 網址。**推薦**列明容許的內容，而非列明禁止的內容。其內容安全政策**必須**包含 `base-uri 'none'` 及 `object-src 'none'`。對已批准的指令碼及樣式表，它**必須**自行設定完整性雜湊值。

單是移除指令碼並不足夠。HTML 經解析、清理、寫出再解析後，可能把無害的文字變成新的 script 元素。因此：

- 用戶端檢視所產生的內容（13.4）亦是插件 HTML，包括 `| raw` 的輸出。主機**必須**先清理它，才把它加入頁面。
- 以 CSP nonce 容許指令碼的主機，**不得**把 nonce 交給插件範本、其資料或任何其他插件 HTML。
- 當主機把 HTML 加入頁面然後執行其指令碼時，**必須**按自己的已批准資源清單作決定，並在它所建立的元素上設定 nonce 及完整性雜湊值。它**不得**信任在 HTML 中找到的屬性。
- 如主機自己的指令碼，其標籤被插件未閉合的屬性所侵佔，主機亦**必須**拒絕它，如同瀏覽器對 nonce 的處理。

插件**不得**依賴內嵌指令碼、內嵌事件處理程式或內嵌樣式。主機的政策可以阻擋這三者。請把行為及樣式放在已批准的資源中。

### 13.4 範本

使用用戶端檢視的插件，**必須**在**兩個**路徑提供其範本：

| 路徑 | 由誰請求 |
| --- | --- |
| `/__plugin/admin/views/<path>` | 瀏覽器，經後台代理。需經驗證 |
| `/__plugin/views/<path>` | 主機。公開 |

JSON 範本按次序列出各 section：

```json
{
  "sections": {
    "main": { "type": "event-list", "settings": { "heading": "{{ title }}" } }
  },
  "order": ["main"]
}
```

每個 `type` 指明 `/sections/<type>.liquid`。範本採用 Liquid 語言：

- 輸出**必須**預設作 HTML 轉義。`| raw` 可免除轉義。明確使用 `| escape` 會轉義兩次。
- 回應的 JSON 就是範本的資料。在 section 內亦可使用 `section.id`、`section.settings` 及 `section.blocks`。
- 主機提供過濾器 `t`（翻譯某個鍵）、`l10n_number` 及 `l10n_date`，以及變數 `uiLocale` 及 `uiDirection`。它不提供其 CSP nonce（13.3）。如有 `nonce` 變數，其值為空。
- 使用 `i18n: true` 時，翻譯來自 `/locales/<code>.json`。鍵**建議**以插件 id 作前綴。

範本不含資料並會被快取，因此**不得**載有任何機密內容。

範本不像資源般需要批准，因此主機**必須**確保它們只能作為資料讀取。經後台代理時，它**必須**只提供 `.json` 及 `.liquid` 檔案，只限 `trusted-ui` 插件，以 `application/json` 或 `text/plain` 傳送，並且不傳遞插件的回應標頭。

### 13.5 表單

主機**可以**在表單加入隱藏的 `_cms_once` 欄位，以防止重複提交。以相同 token 再次提交時，對指令碼請求回應 `409`，或作重新導向。插件**必須**忽略不認識的表單欄位。在 `5xx` 之後**建議**釋放該 token，讓使用者可以再試。此欄位亦出現在插件頁面上，因此**不得**算作批准所需的證明（6.3）。

### 13.6 欄位類型

`fieldTypes: [{ "type": "map" }]` 為 `"location:map"` 之類的藍圖條目提供編輯器控制項。插件在 `/__plugin/views/snippets/pagefield/map/basic.liquid` 提供它。名稱**建議**以插件 id 作前綴，以免衝突。

### 13.7 主機頁面與動作

插件頁面會連結到主機自己的畫面，並提交至其動作。這些路徑屬於 *Admin UI* 模組。它們可在 `trusted-ui` 頁面使用，因為瀏覽器會在那裏傳送使用者的工作階段。`sandboxed-ui` 頁面的 origin 不透明，**不得**依賴它們。

**畫面**（`GET`）

| 路徑 | 顯示 | 查詢 |
| --- | --- | --- |
| `/admin` | 後台首頁 | 無 |
| `/admin/pages/list` | 所有頁面 | 無 |
| `/admin/pages/list/<type>` | 某一類型的頁面 | 無 |
| `/admin/pages/new` | 建立表單 | `page_type`、`return_to` |
| `/admin/pages/<id>/edit` | 編輯器。只可讀取的使用者會以相同查詢轉到閱讀檢視 | `return_to`、`language`、`native` |
| `/admin/pages/<id>/read` | 閱讀檢視 | `return_to`、`language`、`native` |
| `/admin/advanced-search` | 搜尋所有類型 | 見下文 |
| `/admin/advanced-search/<type>` | 在某一類型內搜尋 | 見下文 |

- 在插件已取代主機檢視之處，`native=1` 要求顯示主機自己的檢視（第 14 節）。
- 搜尋採用編號的條件：`search1` 是文字，`path1` 是 9.10 所述的欄位路徑（空白表示所有欄位），`tags1` 是以逗號分隔的標籤 id 清單。然後是 `search2`，如此類推。`operator` 為 `AND`、`OR` 或 `NOT`。`pagesize` 為 1 至 100，`page` 由 1 開始，`order` 為 `ASC` 或 `DESC`，而 `sort` 為 `id`、`name`、`slug`、`weight`、`created_at` 或 `updated_at`。未知的值會改用主機的預設值。

**動作**（`POST`）

| 路徑 | 輸入 | 成功時 |
| --- | --- | --- |
| `/admin/pages/<id>/publish` | 查詢中的 `return_to` | 重新導向至 `return_to` |
| `/admin/pages/<id>/unpublish` | 查詢中的 `return_to` | 重新導向至 `return_to` |
| `/admin/pages/<id>/delete` | 無 | 把頁面移到回收筒，撤回其已發佈副本，並重新導向至主機頁面 |
| `/admin/pages/batch-weight` | JSON `{ "updates": [{ "id": 1201, "weight": 5 }] }` | `{ "success": true }` |

- `batch-weight` 設定草稿的排序。主機**必須**在一次呼叫中接受至少 1000 項更新；如 id 重複或某值不是數字，則回應 `400`。它要麼套用全部，要麼一項也不套用。它亦會通報 `update`。
- 主機**必須**在每個動作檢查使用者本身的權限，沒有權限時回應 `403` 或 `404`。`x-cms-user` 只列出該插件的權限，因此插件無法預先得知使用者可否發佈。
- 主機**必須**拒絕並非來自自己 origin 的動作。插件表單或同源 `fetch` 可發起發佈、撤回或刪除。主機**必須**按[安全協定第 6 節](cms-security-protocol.md#6-後台操作)取得確認後才提交。成功欄描述確認後的結果。
- 這些動作以已登入使用者的身分進行，而非以插件的身分。插件自行進行的工作應使用主機 API（第 9 節）。
- 沒有發佈或搜尋功能的主機，以 `404` 回應該等路徑。

**`return_to`** 是主機上以 `/admin` 開頭、經百分號編碼的路徑，例如 `/admin/plugins/events/list`。主機**必須**忽略任何其他值，並改用其後台首頁。編輯器在每次儲存之間保留它，用作返回連結。

**通知**：主機可在返回的網址上加入自己的參數，例如 `flash`。除非主機能證明是自己寫的，否則**不得**把查詢中的文字當作自己的訊息顯示。因此插件不能以此方式設定主機訊息。

**內容類型**：讓管理員定義類型的主機，**建議**提供 `/admin/page_types` 及 `/admin/block_types` 表單。`GET` 列出各類型。`POST` 以表單欄位 `name`、`slug`、`blueprint`（JSON，見 8.3）及 `weight` 建立類型；頁面類型另有 `block_lists` 及 `taxonomy_lists`（兩者均可重複）。成功時為重新導向。被拒絕的表單會以 `200` 傳回，因此指令碼**必須**檢查 `response.redirected`。該清單是供人閱讀的頁面。需要得知自己類型的插件應讀取 `GET /content-meta`（9.10）。

### 13.8 共用資源與範本

**圖示**：主機在 `/assets/icons.svg` 提供 SVG sprite：

```html
<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
  <use href="{{ iconHrefPrefix }}#trash"></use>
</svg>
```

用戶端檢視從 `iconHrefPrefix` 取得 sprite 的網址；如主機使用快取鍵，亦會附上。主機**必須**至少定義以下符號，並按 24 乘 24 的 view box 繪製：`arrow-left`、`calendar`、`check-circle`、`chevron-down`、`chevron-right`、`cloud-upload`、`code`、`coins`、`document`、`download`、`duplicate`、`eye`、`eye-off`、`folder`、`list`、`mail-check`、`menu`、`pencil-square`、`plus`、`search`、`settings`、`tag`、`trash`、`trash-can`、`upload`、`user`、`user-group` 及 `users`。缺少的符號不會顯示任何內容，因此插件**不得**以圖示作為控制項的唯一標籤。

**範本**：用戶端檢視可按名稱顯示兩種主機範本。主機**必須**在向插件請求之前，先自行解析這些名稱。插件毋須提供或重新導向它們。

| 名稱 | 資料 |
| --- | --- |
| `color-tag-picker`，亦為 `snippets/color-tag-picker` | `value`、`label`、`action`、`returnTo` |
| `snippets/pagefield/<type>/basic` | `field`，連同 `id`、`inputName`、`label`、`value`、`placeholder` 及 `required` |

- `color-tag-picker` 顯示一個色點。有 `action` 時，它是一個選單，會把 `color`（以及如有提供的 `return_to`）提交至該網址。顏色為 `red`、`orange`、`yellow`、`green`、`blue`、`purple`、`gray`，空白則表示沒有顏色。
- `snippets/pagefield/<type>/basic` 是主機編輯器的控制項。`inputName` 是第 14 節所述的欄位名稱。主機**必須**提供 `picture`，並**建議**提供其編輯器支援的其他類型。插件經 13.6 加入的類型，其名稱形式相同。

**翻譯**：`GET /admin/i18n/catalog/<locale>` 回應一個扁平的 JSON 物件，載有訊息鍵及文字，包括各插件的文字。用戶端檢視經 `t` 使用它。指令碼**可以**取得它。未知或已停用的語系會得到 `en` 的目錄；如 `en` 亦已停用，則回應 `404`（功能協定[第 6.3 節](cms-features-protocol.md#63-文字目錄)）。

**媒體**：lect 內的媒體值可以是主機上的路徑，例如 `/media/2026/cover.jpg`。有媒體儲存的主機，**必須**在該處提供公開媒體，毋須登入。在另一網站上顯示它的插件，**必須**在前面加上主機的 origin。上載及提供檔案的規則載於功能協定[第 4 節](cms-features-protocol.md#4-媒體)。

**Liquid**：在採用後台版面的頁面上，以瀏覽器顯示 Liquid 的主機**建議**以 `window.liquidjs` 提供 LiquidJS。需要某個版本的插件，**必須**以已批准的資源自行提供。

**樣式**：採用後台版面的頁面亦會有主機的樣式表。此版本沒有定義任何 class 名稱，因此依賴主機 class 的插件，在另一主機上可能沒有樣式。可移植的插件會提供自己的已批准樣式表。

### 13.9 在線狀態與即時編輯

**可選**。主機**可以**顯示還有誰開啟了某頁面，以及他們在哪個欄位。這些路徑需要使用者對該頁面的權利。沒有它們，插件亦**必須**能夠運作，並且**必須**把任何錯誤視為「沒有其他人在此」。

| 請求 | 主體 | 回應 |
| --- | --- | --- |
| `GET /admin/api/presence/<id>` | 無 | 由 `{ user_id, user_name, user_avatar, last_seen, last_active }` 組成的陣列 |
| `POST /admin/api/presence/<id>` | `{ "lastActive": "2026-04-01T09:00:00.000Z" }` | `{ "ok": true }` |
| `DELETE /admin/api/presence/<id>` | 無 | `{ "ok": true }` |

用戶端在頁面開啟期間約每 30 秒提交一次，離開時刪除自己的條目。主機從工作階段得知使用者，永不從主體得知，並會移除沒有續期的條目。

`GET /admin/api/sync/<id>` 開啟 WebSocket。主機**必須**檢查其 `Origin`。傳回快照或轉送變更前，重新檢查當前頁面存取權。修改須有寫入權。撤銷後**必須**停止進一步存取。對某使用者已遮蔽的值（8.5），**必須**從傳給該使用者的每則訊息中略去。訊息為 JSON，`path` 是表單欄位的名稱，而接收方**必須**忽略不認識的類型：

| 方向 | 訊息 | 意思 |
| --- | --- | --- |
| 雙向 | `{ "type": "focus", "path" }` | 使用者進入了某欄位 |
| 雙向 | `{ "type": "blur", "path" }` | 使用者離開了它。如來自主機，沒有 `path` 的 `clearAll: true` 表示該使用者的所有欄位 |
| 雙向 | `{ "type": "op", "path", "value", "hlc", "opId" }` | 未儲存的值。以最大的 `hlc` 為準 |
| 往主機 | `{ "type": "sync" }` | 要求快照 |
| 來自主機 | `{ "type": "snapshot", "ops": [] }` | 所有未儲存的值，每個的形式如 `op` |
| 來自主機 | `{ "type": "reset", "entries": [] }` | 有人未儲存便離開。每個條目有 `path`，連同 `value` 及 `hlc`，或以 `baseline: true` 表示已儲存的值 |
| 來自主機 | `{ "type": "saved" }` | 頁面已儲存。目前的值成為新的基準 |

主機在轉送的訊息加入 `userId`，並在 `focus` 及 `op` 加入 `userName`。`hlc` 是按時間排序的文字：`<milliseconds>.<counter>.<user id>`。如 `op` 的時間比主機自己的時鐘超前太多，主機**必須**拒絕它，因為它會勝過其後的每次修改。**推薦**以一分鐘為限。主機**可以**另以其他訊息類型合併長文字。

傳送 `x-cms-editor-page-id`（13.2）的頁面不會自行開啟 socket。這由主機的用戶端負責，並按 `name` 配對輸入欄。以另一名稱提交的輸入欄，在 `data-cms-sync-path` 說明其欄位。

## 14. 編輯、建立及閱讀檢視

*模組：Editor views。* 插件可就其已批准的頁面類型取代主機的編輯器。這些呼叫需要已授予的 `trusted-ui`。

| Manifest 欄位 | 請求 |
| --- | --- |
| `editViews` | `POST /__plugin/edit`，連同 `mode: "edit"`。沒有 `newViews` 時亦處理建立 |
| `newViews` | `POST /__plugin/edit`，連同 `mode: "new"` |
| `readViews` | `POST /__plugin/read` |

`/__plugin/edit` 的請求主體：

```ts
{
  mode: "new" | "edit",
  action: string,                 // form submission URL
  backHref: string,
  language: string, uiLocale: string, uiDirection: "ltr" | "rtl",
  pageType: string,
  page: {
    id: number | "", uuid: string,  // both empty for a new page
    name: string, slug: string, pageType: string,
    weight: number, start: string | null, end: string | null,
    timezone: string | null,
    lect: string                  // JSON-encoded
  },
  versions: { id: number, created_at: string, action: string }[],
  flash?: string, errors?: string[]
}
```

`/__plugin/read` 收到相同的內容，但以 `editHref` 取代 `mode` 及 `action`。

回應是 13.2 所述的片段或用戶端檢視。插件以 `404` 表示不處理。不論是不處理、錯誤或無法使用的回應，主機都**必須**改用自己的檢視，令編輯者永不會被拒諸門外。

表單**必須**提交至編輯請求主體中 `action` 欄位指定的主機網址。由主機儲存頁面。插件不會自行寫入該頁面。

**頁面欄位**：`name`、`slug`、`weight`、`start`、`end`、`timezone`、`page_type`、`parent_id`、`tag_ids`（可重複）、`language`、`return_to`。`action` 選擇操作，一般儲存時為空白，或為 `publish`。經此表單發佈時，須按 13.7 作相同檢查及確認。

**內容欄位**：

| 欄位名稱 | 寫入至 |
| --- | --- |
| `@date` | 屬性 `date` |
| `*venue` | 指標 `venue` |
| <code>.title&#124;en</code> | `title.en` |
| `.speakers[0]@email` | 可重複欄位項目的屬性 |
| <code>.speakers[0].name&#124;en</code> | 可重複欄位項目的多語欄位 |
| `.speakers[0]*company` | 可重複欄位項目的指標 |
| `.days[0].slots[1]@time` | 巢狀的可重複欄位 |
| <code>#0.body&#124;en</code> | 區塊 0 的欄位 |

在表單中，可重複欄位最多巢狀兩層。沒有語言後綴時，值會寫入表單的 `language`。雙底線是名稱的一部分，因此 `.link__label|en` 會寫入 `link__label.en`。主機按 8.4 的規則把提交的內容合併到已儲存的 lect。因此顯示可重複欄位的表單，**必須**提交其所有項目，並**建議**以隱藏欄位提交每個項目的 `_id`，例如 `.speakers[0]@_id` 或 `#0@_id`。表單新增或移動項目或區塊時，亦**必須**按 8.4 提交其 `_weight` 值，例如 `.speakers[0]@_weight` 或 `#0@_weight`。

## 15. 錯誤、限制及重試

### 15.1 錯誤格式

來自 `/__cms` 的每個錯誤都是 JSON，並有固定的、可供機器讀取的代碼：

```json
{ "error": "code", "message": "Optional text for people" }
```

用戶端**必須**根據狀態碼及 `error` 分支處理，永不根據 `message`。它們**必須**按狀態碼處理未知的代碼。

| 狀態碼 | `error` | 意思 |
| --- | --- | --- |
| 400 | `invalid_body` | 並非預期的 JSON 形式 |
| 404 | `not_found` | 沒有這項記錄，或模組不受支援 |
| 413 | `body_too_large`，並附 `max_bytes` | 請求過大 |
| 413 | `batch_too_large`，並附 `max` | 項目過多 |
| 503 | `service_mutation_unavailable`、`audit_unavailable` | 主機無法完成或記錄該工作 |
| 503 | `regulated_writes_unavailable` | 主機的政策已暫停寫入 |
| 503 | `security_control_unavailable` | 所需安全控制暫時無法使用 |

### 15.2 最低限額

符合規定的主機**必須**接受至少以下的大小。它**可以**接受更多，但可移植的插件**不得**超出這些限額。

| 項目 | 限額 |
| --- | --- |
| Manifest | 256 KiB |
| 頁面清單 | 每次呼叫 500 個 |
| 批次建立、更新、刪除、發佈、撤回 | 100 個項目 |
| 批次清單 | 20 項查詢及 500 個頁面 |
| 複製、刪除下層頁面 | 每次呼叫 1000 個頁面，可繼續 |
| 每個頁面的標籤 | 5000 |
| 每次 ensure 呼叫的標籤 | 200 |
| JSON 請求主體 | 8 MiB，另有說明者除外 |
| 檔案上載 | 25 MiB |

主機如要讀取完整的插件回應，例如 JSON、HTML 或資源，**必須**拒絕超過 8 MiB 的回應。這不適用於邊接收邊轉送的下載。

### 15.3 重試

**撤回及刪除檔案。** 呼叫 `POST /pages/unpublish` 或 `DELETE /files` 前，須在經驗證的安全能力清單中核實 `operation-receipts`。每個新操作均須在 `x-cms-operation-id` 傳送新的隨機 UUID。缺少 id 或格式錯誤時回應 `400 invalid_operation`。兩條路由均遵守以下規則：

- 每次嘗試均須驗證身分並檢查當前權限。id 的範圍限於該租戶及註冊，並綁定使用者或服務工作、方法、路徑、查詢及請求主體的原始位元組。改變用途時回應 `409 operation_conflict`。
- 在產生任何效果前，持久記錄該 id，並綁定每個所選頁面的發佈版本或檔案的物件版本，包括不存在的狀態。依次處理同時抵達的重複請求。一併提交每項變更及回執，或採用等效的條件寫入。復原時**不得**影響其後的發佈或替換檔案。
- 完全相同的重試須回傳已記錄的狀態碼及結果，不得重複執行或通報事件。待處理的撤回按發佈協定第 6 節繼續。新操作按當前狀態處理。完成後須保留回執至少 48 小時，重新啟動後亦然。未完成的工作不得過期。
- 只可在首次嘗試後 24 小時內重試，沿用操作 id 並重新簽署新請求（4.7）。逾時或遺失 id 時，須先核對當前狀態並重新取得授權，才可開始新操作。

**一般規則。**

- 除 `429` 外，**不得**原封不動地重試得到 `4xx` 回應的請求。
- 寫入時如遇 `5xx` 或逾時，結果是**不明**的。寫入可能已經生效。插件在重複不具冪等性的寫入之前，**必須**先檢查。
- 輸入不變時，可安全重複讀取、`tags/ensure`、`taxonomies/ensure`、沿用 `charge_id` 的收費、沿用 `refund_id` 的退款及沿用 `grant_id` 的插件錢包調整。
- 一般頁面更新（9.7）的 `If-Match` 用於檢查頁面，無法確認是哪個請求作出變更。結果不明時，插件**必須**先重新讀取受影響的記錄並核對所有擬作變更，才可寫入。已套用的變更不得重做。如有同時進行的修改或結果不明而無法安全核對，須停止並交由人員審查。切勿盲目重播整個批次。對等端 PATCH 使用第 10.8 節的回執。
- 重複 `PUT /state/:key` 前先核對期間有否其他寫入。重複刪除頁面前先核對所選記錄。下層頁面的選取條件可能配對到新記錄。
- 輸入不變時，可安全重複 `POST /holds`。`POST /credits/usage` 應傳送目前的總數，而非舊的總數。
- 重複 `POST /pages/publish` 前先檢查頁面，因為其後可能已有更改或撤回。重複 `POST /audit/events` 可能令同一事件記錄兩次。
- 不可盲目重複的有：沒有為每個頁面提供 `uuid` 的 `POST /pages` 及 `POST /pages/batch`、`POST /pages/duplicate`，以及 `POST /sequences/:key/next`。提供 `uuid` 時，如首次呼叫已建立頁面，重複呼叫會回應 `uuid_conflict`。在只認識 id 的主機上（9.12），`id` 及 `id_conflict` 亦然。

## 16. 版本與擴充

本文件為協定版本 1。啟用可選功能前，檢查雙方協商所得的模組及安全控制。單憑版本號無法確定是否支援 8.8 或 10.8。

**草案修訂號。** 六份文件共用一個草案修訂號，即每份文件開首的整數。其後的草案更改規則時，它都會增加，而[變更記錄](changelog.md)列出各項變更。首份草案的修訂號為 1。版本 1 定稿後不再列出草案修訂號。

- 主機以 `draft`（16.2）說明其修訂號，插件則以 `protocolDraft`（16.1）說明。
- 兩者不同，或其中一方沒有提供時，主機**建議**告知管理員。插件如通過所有其他檢查，**不得**只因此編號而被停用，而此編號亦不能證明具備任何安全控制。

本草案要求已簽署的請求（4.7）。主機及其插件**必須**一同更新，因為任何一方都會拒絕另一方未簽署的呼叫。

- 將協商所得的版本綁定至註冊。版本有變時**必須**暫停存取，直至重新審批。
- 升級現有部署時，按 8.8 檢討現有披露批准。切勿從 `reveal:` 推斷 SPI、PHI 或複寫權限。任何一方無法執行當前類別規則時，暫停存取相關類型。
- 按 10.8 要求明確配對及經驗證的探索。如主機缺少 `replication` 或任何必要控制，即使雙方均報告版本 1，對等端仍**必須**停用複寫。

本版本的演變規則如下：

- 同一版本內**可以**加入新的可選欄位、標頭、錯誤代碼、路由及模組。接收方**必須**忽略不認識的欄位及標頭。
- 移除此處任何內容或改變其意思，均需要新版本。此規則在版本 1 定稿後生效。在此之前，只需新的草案修訂號。
- 私有的 manifest 欄位**建議**以 `x-` 後接供應商名稱開頭，例如 `x-acme-theme`。私有路由**建議**位於 `/__cms/x/<vendor>/` 或 `/__plugin/x/<vendor>/` 之下。

### 16.1 插件說明其版本

Manifest 欄位 `protocolVersion` 是正整數，指明插件所用的協定版本。沒有此欄位即表示 1。

- 主機**不得**執行其版本不受支援的插件。它**建議**告知管理員或營運者原因。
- 主機執行插件時，**必須**使用該插件所宣告的版本，即使主機亦支援較新的版本。
- 並非正整數的值會令 manifest 無效。

版本 1 仍屬草案期間，`protocolDraft` 指明插件所依據的草案修訂號。它亦是正整數。主機會忽略任何其他值。

### 16.2 主機說明其版本

`GET /__cms/protocol` 需要 4.5 的標頭，並回應：

```json
{
  "version": 1,
  "draft": 1,
  "modules": ["core", "hooks", "uuids", "replication"],
  "security": {
    "version": 1,
    "capabilities": [
      "tenant-isolation", "acting-user-required", "scoped-service-identity",
      "field-level-protection", "audit-log", "replica-class-sets"
    ]
  }
}
```

`version` 是主機支援的最高版本。版本 1 仍屬草案期間，`draft` 是其草案修訂號。`modules` 列出此部署目前可提供的模組。此版本定義的名稱有：

`core`、`enrollment`、`hooks`、`publishing`、`admin-ui`、`editor-views`、`state`、`sequences`、`files`、`limits`、`credits`、`audit-holds`、`replication`（10.8），以及供遵從 9.12 的主機使用的 `uuids`。

- 主機**必須**只列出已實作的模組，並且**必須**一律列出 `core`。
- 已列出的模組仍可能需要批准。例如 `files` 並沒有說明此插件可使用哪些前綴。
- 插件**必須**忽略不認識的名稱。
- 早於此路由的主機回應 `404`。此時插件**必須**假設為版本 1，並把各模組視為不明，而非不存在。這不能證明主機具備任何必要的安全控制。
- 本草案**需要**提供 `security`。按[安全協定第 2 節](cms-security-protocol.md#2-安全要求)分別檢查安全能力、模組及批准。插件**不得**執行依賴未經核實控制的工作。

## 17. 安全考慮

**對主機而言**

- *伺服器端請求偽造*：插件網址由管理員輸入。每次連線均須按 4.1 檢查目的地，包括 DNS 解析後實際使用的位址。
- *最小權限*：每次請求都要檢查已宣告**及**已批准的範圍。
- *冒用身分*：沒有 6.2 的綁定，插件便可藉提供另一插件的 id 而取得其批准。
- *程式碼改變*：如不固定雜湊值，批准資源一次便等於批准該插件日後在該處提供的一切。
- *不受信任的標記*：把所有插件 HTML、範本輸出及標頭視為不受信任，即使來自受信任的插件亦然。要預期已清理的 HTML 再次解析時會改變，並且永不讓插件 HTML 看到 CSP nonce（13.3）。
- *存於插件的規則*：甚麼須保持私隱，不可取決於插件是否在線或是否誠實。保存其規則的副本，沒有副本便拒絕發佈，並在放寬標示前詢問管理員（5.7）。
- *資料最小化*：預設遮蔽個人資料，並在 hook 中傳送識別碼而非內容。已標示欄位亦不應納入搜尋（8.6），而發佈目標只應收到已為它批准的內容（12.1）。
- *已批准資源以外的指令碼*：在主機的 origin 上回傳插件位元組的每一條其他路由，都是執行未經批准指令碼的途徑。對所有這些路由採用 13.1 及 13.4。
- *偽造的管理員動作*：插件頁面毋須指令碼便可冒充管理員行事：一個經偽裝的按鈕就能把表單提交至主機路由。批准須要求 6.3 的證明，任何其他給予存取權的路由亦然，例如使用者、角色及設定：新的管理員可以批准該插件。對刪除資料或降低其保護的路由，亦應如此。JSON 主體不是證明，因為主機的指令碼可能把 JSON 提交至它在頁面中找到的網址。已批准的指令碼可以讀取任何後台頁面，因此這不能限制它。
- *憑聲稱收費*：插件可在 `x-acting-user-id` 指明任何使用者。只向經 token 證明的使用者收費（10.6）。

**對插件而言**

- 先檢查簽署，才做任何其他事，包括在解析 `x-cms-user` 之前。
- 把各租戶分開。每個快取、佇列及已儲存的記錄都以租戶 id 劃分。
- 永不以輸入決定主機網址，並且永不帶著已簽署的請求跟隨重新導向。
- 永不回傳已儲存的設定或憑證，即使是對設定它的主機亦然。
- 在每個後台動作檢查權限。導覽項目是否可見並不是存取控制。
- 公開端點需要自己的簽署，並以配對密鑰以外的金鑰製作。
- 把憑證存放在插件平台的密鑰庫，而非主機狀態或頁面內容。

擁有 `trusted-ui`、已批准資源或 `writeTypes: ["*"]` 的插件可造成很大損害。主機**建議**在批准之時清楚說明這一點。

## 附錄 A：最小插件

以下單一租戶例子示範身分驗證、探索及無人值守的更新。它以 `uuid` 識別頁面，因此需要列出 `uuids` 的主機（9.12）。部署環境從密鑰儲存庫提供有效的服務憑證，並提供兩個持久儲存的介面。`runOnce` 按租戶、插件及操作 id 依次處理重試，記錄成功工作，並在重試前核對結果未明的寫入。`firstUse` 記住請求 id（4.7），只在首次使用時回應 true。此例省略儲存實作。HTTP 層**必須**在把標頭值合併到 Fetch 的 `Headers` 物件前，拒絕受簽署標頭重複出現的請求（第 4.7 節）。

```js
const MANIFEST = {
  id: 'labeler',
  name: 'Labeler',
  version: '1.0.0',
  protocolVersion: 1,
  protocolDraft: 1,
  requiresSecurity: ['scoped-service-identity'],
  trustLevel: 'server-only',
  uuids: true,
  hooks: ['create'],
  contentTypes: { writeTypes: ['event'] },
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const bytes = text => new TextEncoder().encode(text);
const SIGNED = /^(x-cms-(?!signature$)|x-acting-|x-plugin-|(x-mask-style|if-match|content-type)$)/;

async function signingKey(secret, direction) {
  const root = await crypto.subtle.importKey('raw', bytes(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({
    name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(),
    info: bytes(`0xcms/request-signing/v1/${direction}`),
  }, root, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign', 'verify']);
}

async function signedText(method, url, headers, body) {
  const { pathname, search } = new URL(url);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return bytes([
    '0xcms/request/v1', method, pathname + search,
    [...hash].map(x => x.toString(16).padStart(2, '0')).join(''),
    ...[...headers].filter(([name]) => SIGNED.test(name)).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, value]) => `${name}:${value}`),
  ].join('\n'));
}

async function signedFetch(secret, method, url, extra = {}, body = '') {
  const headers = new Headers({
    ...extra, 'x-plugin-id': MANIFEST.id, 'x-cms-request-id': crypto.randomUUID(),
    'x-cms-timestamp': String(Math.floor(Date.now() / 1000)),
  });
  const mac = await crypto.subtle.sign('HMAC', await signingKey(secret, 'plugin-to-host'),
    await signedText(method, url, headers, bytes(body)));
  headers.set('x-cms-signature', 'v1=' + btoa(String.fromCharCode(...new Uint8Array(mac)))
    .replaceAll('+', '-').replaceAll('/', '_').replace('=', ''));
  return fetch(url, {
    method, headers, body: body || undefined,
    redirect: 'manual', signal: AbortSignal.timeout(15000),
  });
}

async function verified(request, body, env) {
  const { headers } = request;
  const [, text] = /^v1=([A-Za-z0-9_-]{43})$/.exec(headers.get('x-cms-signature') ?? '') ?? [];
  const id = headers.get('x-cms-request-id');
  const timestamp = headers.get('x-cms-timestamp');
  if (!text || !UUID.test(id ?? '') || !/^[0-9]+$/.test(timestamp ?? '')) return false;
  for (const [name, value] of headers) {
    if (SIGNED.test(name) && /[^\x00-\x7f]/.test(value)) return false;
  }
  const mac = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0));
  return await crypto.subtle.verify('HMAC', await signingKey(env.PLUGIN_SECRET, 'host-to-plugin'), mac,
    await signedText(request.method, request.url, headers, body)) &&
    Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300 &&
    await env.firstUse(id);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/__plugin/manifest') return Response.json(MANIFEST);
    if (pathname !== '/__plugin/hooks/create' || request.method !== 'POST') {
      return new Response('not found', { status: 404 });
    }

    if (!env.PLUGIN_SECRET) return new Response('not configured', { status: 500 });
    const body = await request.arrayBuffer();
    if (!await verified(request, body, env)) return new Response('forbidden', { status: 403 });

    const tenant = request.headers.get('x-cms-tenant') ?? env.CMS_URL;
    if (tenant !== env.CMS_URL) return new Response(null, { status: 403 });
    const op = request.headers.get('x-cms-operation-id');
    if (!op) return new Response(null, { status: 400 });
    const offer = await signedFetch(env.PLUGIN_SECRET, 'GET', `${tenant}/__cms/protocol`);
    if (!offer.ok) return new Response(null, { status: 503 });
    const { version, modules, security } = await offer.json();
    if (!Number.isInteger(version) || version < MANIFEST.protocolVersion || !modules?.includes('uuids') ||
        security?.version !== 1 || !Array.isArray(security.capabilities) ||
        !MANIFEST.requiresSecurity.every(x => security.capabilities.includes(x)) ||
        !env.SERVICE_TOKEN) return new Response(null, { status: 503 });
    const { pages, page } = JSON.parse(new TextDecoder().decode(body));
    for (const { uuid, page_type: type } of pages ?? [page]) {
      if (type !== 'event') continue;
      if (!UUID.test(uuid)) return new Response(null, { status: 400 });
      await env.runOnce([tenant, MANIFEST.id, op, uuid], async () => {
        const response = await signedFetch(env.PLUGIN_SECRET, 'PATCH', `${tenant}/__cms/pages/${uuid}`, {
          'content-type': 'application/json', 'x-cms-service-token': env.SERVICE_TOKEN,
        }, JSON.stringify({ lect: { label: 'new' }, version_action: 'labeled' }));
        if (!response.ok) throw new Error('update failed');
      });
    }
    return new Response(null, { status: 204 });
  },
};
```

執行方法：部署它，在主機上註冊其網址，把所產生的密鑰儲存為 `PLUGIN_SECRET`，把主機的正規 origin 儲存為 `CMS_URL`，批准對 `event` 的寫入權，為指定活動配置 `page-update` 授權並以 `SERVICE_TOKEN` 儲存，然後啟用它。它只訂閱 `create`，因此它自己的更新不會再次觸發它。

## 附錄 B：實作檢查清單

**核心主機**

- [ ] 在大小限制內取得並驗證 manifest（5, 5.10）
- [ ] 拒絕內部的插件網址，並且不跟隨重新導向（4.1）
- [ ] 為每個插件建立一個密鑰，除登記外永不傳送它（4.2）
- [ ] 簽署使用配對密鑰的呼叫並執行第 4.7 節的檢查，領取票據除外（7.3）
- [ ] 綁定 manifest 的 id，並把 id 有變的插件下線（6.2）
- [ ] 儲存批准，並在每次請求時檢查（6.3）
- [ ] 只讓擁有某類別權限的人批准對該類別的存取（6.3）
- [ ] 啟用、更新 manifest 及執行操作時均落實所需控制（16.2）
- [ ] 區分使用者證明與限定範圍的服務授權（4.6）
- [ ] 跟進所有刪除路由尚未完成的撤回（9.9）
- [ ] 重試獲授權的 `purge` 通知，撤銷後仍追蹤未完成的清理工作（11）
- [ ] 以 `cursor` 讀取時每個頁面恰好出現一次，並且不遺漏 `as_of` 之後的變更（9.1）
- [ ] 遮蔽標示為個人資料的頁面名稱，並隨機產生 slug（5.7）
- [ ] 最遲在輪換後十分鐘停用先前的密鑰（7.4）
- [ ] 目標回報較高的修訂號時，永不自行重複舊的發佈（12）
- [ ] 只接受附有插件頁面永不會收到的證明的批准（6.3）
- [ ] 如有點數功能，只向經 acting token 證明的使用者收費（10.6）
- [ ] 拒絕需要不受支援版本的插件，並提供 `/protocol`（16）
- [ ] 以所述的錯誤代碼實作第 9 節的所有路由
- [ ] 如列出 `uuids`，凡使用 id 之處都接受並提供 uuid（9.12）
- [ ] 遵從核心協定，包括其測試向量（8）
- [ ] 寫回遮蔽值時保留已儲存的值，即使項目已移動（8.5）
- [ ] 從篩選及搜尋中排除已遮蔽的欄位，即使沒有標示亦然（8.6）
- [ ] 切勿將 `identity:email` 視為 `lookup:<type>`（8.7 至 8.9）
- [ ] 如提供電郵查找，必定有其獨立的批准、限額及日誌（8.7）
- [ ] 每次披露時檢查類型、類別，以及使用者或工作的權限（8.8）
- [ ] 只在獲批准後把使用者的電郵地址傳送給插件，並永不傳送多人共用的地址（8.9）
- [ ] 只在獲批准後讓插件權限代替內容權限，並只限於該插件自己的類型、檔案及獲批准的讀取（8.10）
- [ ] 不執行任何未經批准的插件指令碼，不論其類型或路徑（13.1, 13.4）
- [ ] 所有插件位元組均附上 `nosniff`，並清理用戶端檢視所產生的內容（13.1, 13.3）
- [ ] 不讓插件範本及 HTML 得到其 CSP nonce（13.3）
- [ ] 如有後台介面，提供插件頁面所用的主機頁面、動作、圖示及共用範本（13.7, 13.8）
- [ ] 忽略其後台以外的 `return_to`，以及並非自己所寫的查詢文字（13.7）
- [ ] 採用主機的有效政策，政策不明時拒絕發佈及複寫（5.7）
- [ ] 更新、取消註冊及重新安裝後仍保留主機限制（5.7、6.3）
- [ ] 清除規則及擴大發佈範圍時，分別檢查所需權限（安全協定 6.1、發佈協定 4.1）
- [ ] 只向發佈目標傳送已批准的頁面類型，並遮蔽聯絡資料（12.1）
- [ ] 對沒有的模組回應 `404`（3）

**CMS 對等複寫（可選，10.8）**

每個支援的方向均須執行[符合性協定第 4.3 節](cms-conformance-protocol.md#43-cms-對等複寫)。

- [ ] 協商 `replica-class-sets`，讀寫時檢查所有來源及本地類別。
- [ ] 一般註冊不可藉更改 manifest 取得複寫權。沒有複寫模組的版本 1 主機不能啟用同步。
- [ ] 其他租戶的相同 UUID 不授予存取權。失去必要控制時暫停工作。
- [ ] 一般 PII 批准仍會遮蔽 SPI 及 PHI。取代上層物件不能清除隱藏欄位。
- [ ] 回應遺失後，離線修改只提交一次。重用操作 id 傳送不同內容會失敗。
- [ ] 過時的驗證器不能覆蓋並行修改。測試互不影響及重疊的修改。
- [ ] 遺漏、重複或次序相反的 hook 最終仍能同步，且不會觸發回寫。測試只發出 `publish` 的儲存。
- [ ] 回寫後，已發佈來源的公開內容不變。撤回、刪除及撤銷授權各有不同結果。
- [ ] 撤銷後，即使重新啟動亦不能執行佇列中的修改。日誌沒有敏感值。

**核心插件**

- [ ] 提供有效的公開 manifest，不含密鑰，並有 `protocolVersion`（5, 16.1）
- [ ] 拒絕沒有有效簽署的所有其他 `/__plugin` 呼叫（4.3）
- [ ] 除領取票據外，簽署對主機 API 的請求，並在受保護路由執行第 4.7 節的檢查
- [ ] 從同一份記錄得出租戶、密鑰及主機網址（4.3）
- [ ] 只登記已列出的 origin、限制請求頻率，並且永不回傳設定（7.2, 7.4）
- [ ] 在輪換及撤銷時，以及最多五分鐘後，移除快取中的密鑰（7.4）
- [ ] 憑快取記錄拒絕呼叫前，先重新讀取已儲存的記錄（7.4）
- [ ] 先刪除所保存的已清除頁面資料，才作確認（11）
- [ ] 傳送陣列時送回各項目的 `_id`，加入或移動項目時亦傳送 `_weight`（8.4）
- [ ] 如收取點數，在工作失敗後退還收費（10.6）
- [ ] 不跟隨來自主機的重新導向（4.1）
- [ ] 為已登入使用者服務時送回 `acting_token`（4.6）
- [ ] 為每個租戶檢查必要安全控制（16.2）
- [ ] 作為目標時，拒絕過時的頁面寫入並回報最新修訂號（12）
- [ ] 清楚處理 `forbidden_page_type` 及缺少的模組（3, 6.3）
- [ ] 查看 `200` 批次回應中每個項目的 `errors`（9.6）
- [ ] 在列出 `uuids` 的主機上，以 uuid 識別頁面及標籤（9.12）
- [ ] 忽略舊內容中的空白項目（8.3）
- [ ] 把寫入逾時視為結果不明（15.3）
- [ ] 只使用此處所列的主機路徑及共用範本（13.7, 13.8），並且沒有在線狀態時仍可運作（13.9）
- [ ] 把已遮蔽的姓名或電郵地址視為不屬於任何人，並拒絕取決於它的決定（8.9）
- [ ] 如請求 `permit:own-pages`，每次呼叫前檢查自己的權限及該頁面（8.10）

## 附錄 C：參考主機說明

*僅供參考。* 以下描述 Worker CMS，並非要求。

- 它在 Cloudflare Workers 上執行，並使用 D1。協定並不需要這兩者。
- 其實作指南為 [plugin-api.md](plugin-api.md)。插件從何處載入範本，載於 [plugin-view-loading.md](https://github.com/LionRockJS/worker-cms/blob/main/docs/plugin-view-loading.md)。
- 它在任何情況下都遮蔽 `x-cms-user` 中的 `name`；`email` 亦會遮蔽，除非已批准 `identity:email`（8.9）。使用子帳戶的人共用一個地址，因此他們的地址保持遮蔽。
- 它只支援協定版本 1。需要較新版本的插件會保持無法使用，原因會寫入主機的日誌。
- 它把 manifest 快取約 60 秒，插件呼叫在 15 秒後逾時。
- 它把插件規則的副本（5.7）保存在 `plugin_type_rules`。第一份副本取自當時所提供的 manifest。放寬標示的批准位於 Admin → Plugins → Page types。
- 它支援貨幣 `credit` 及 `diamond`。
- 其批准證明（6.3）是表單欄位 `_cms_form` 或標頭 `X-CMS-Form-Token`。`/admin/plugins-manage`、`/admin/users`、`/admin/roles`、`/admin/settings`、`/admin/erasure` 及 `/admin/audit/classes` 之下的所有變更都需要它。指令碼從 `GET /admin/plugins-manage/proposals` 的該回應標頭讀取它。它在整個工作階段內有效。
- 獲准使用者（8.6）擁有 `pii:reveal` 權限。每個使用者每小時可經一個插件對已標示欄位進行 600 次搜尋。
- 它容許每個插件每小時進行 300 次電郵查找（8.7），而該插件的每個已登入使用者另有 300 次。
- 它按欄位名稱遮蔽電郵地址、電話號碼及其旁邊的姓名，並按標示遮蔽已標示欄位。它只從搜尋排除已標示欄位，對其他遮蔽值的處理未達 8.6 的要求。表單設定不會按名稱遮蔽：即以 `label_` 開頭者，例如 `label_email`，以及開關 `require_email`。
- 發佈批准位於 Plugins 之下，在該插件的頁面類型畫面。
- 在遮蔽聯絡資料之處，它亦遮蔽儲存在旁邊的姓名，例如 `first_name`。
- `batch-weight`（13.7）接受 5000 項更新。刪除動作一律返回後台首頁。它為通知簽署，只供該通知所屬的使用者觀看。
- 其頁面表單（14）另有 `editors`，這是較舊的標籤，不屬本協定。如頁面沒有自己的存取政策，儲存時略去它便會清除該標籤。
- 其樣式表以 Tailwind 建立，只包含其自身畫面所用的 class。
- 在線狀態條目（13.9）如 10 分鐘沒有續期便會終止。長文字以 Yjs 經 `text-sync` 及 `text-update` 訊息合併。
- 它亦接受列於 `assets`、位於 `/assets/sections/` 之下的已編譯 section 範本。可移植的插件應提供 Liquid section。
- 除了 `submissionTypes`（5.7）所列類型的記錄外，它仍會匯入每項 `id` 為負數的記錄，不論其類型為何。
- 它列出 `uuids`，並由計時工作替換已儲存指標內的 id（9.12），每次最多 10 個頁面。看過所有頁面後，會在一天後重新開始。若插件已停用或沒有回應，它便無法得知 `uuids: true`，因此該插件的頁面類型須等候。可使用所有類型的插件會令所有類型等候。主機的日誌會列出這些類型及插件。它不會替換舊版本或回收筒內的 id。

它尚未遵從以下各點：

- 它仍以 `page_id` 代替頁面的 `parent_id`，以 `parent_tag` 代替標籤的 `parent_id`（12），並以 `invalid_page_id` 代替 `invalid_parent_id`（9.1、9.5、9.7、10.5、14）。
- 它在 `x-plugin-secret` 傳送配對密鑰，並不簽署請求（4.7）。
- 它接受沒有 `trustLevel` 的 manifest，並當作請求 `trusted-ui`（5.3）。
- 對沒有指明使用者的收費，它回應 `400 acting_user_required`，而非 `401 acting_token_required`（10.6）。
- 它接受沒有 `charge_id` 的收費，因此重試該項收費時可能重複扣款（10.6）。
- 重複的錢包調整如只有 `note` 不同，它不會回應 `409 grant_conflict`（10.6）。
- 它不會為頁面傳送 `ETag`，並會忽略 `If-Match`（9.4、9.7）。更新時可改為傳送 `if_lect`，其值須與已儲存的 lect 完全相符。
- 它沒有服務授權（安全協定第 5 節）。它容許插件在沒有使用者的情況下建立、複製、更改、刪除及發佈頁面，以及上載檔案和回報用量。此時建立頁面不會收取其價格（10.6）。
- 它會重新發佈 `autoPublishTypes` 所列的類型，而沒有逐一按類型批准（6.3）。
- 它容許任何擁有 `plugin:manage` 的人批准對個人資料的存取（6.3）。
- 它容許插件把標籤加入任何分類（9.11）。
- 其批准證明可在整個工作階段內重用，並適用於上述任何變更。它沒有如安全協定[第 6 節](cms-security-protocol.md#6-後台操作)所要求般與單一操作綁定。
- 如有多個已儲存項目符合某遮罩，它會取最接近的一個，而不是拒絕（8.5）。
- 它不會從插件 HTML 移除 `<base>`、`<object>`、`<embed>` 或 `<meta http-equiv>`（13.3）。其內容安全政策會阻擋前三者。
- 它不會按每個使用者遮蔽即時編輯，亦不會拒絕超前的 `hlc`（13.9）。
- `GET /protocol` 沒有 `draft` 及 `security`（16.2），主機亦會忽略 `requiresSecurity`（5.2）。因此遵從本文件的插件，會拒絕執行依賴任何控制的工作。
- 它不傳送亦不檢查頁面修訂號（12），因此遵從本文件的目標會拒絕其傳送。
- `pii:reveal` 及 `reveal:` 亦涵蓋 `spi`。它沒有為 `spi` 及 `phi` 另設權限或能力（8.8）。
- 收到 acting token 時，它會檢查頁面存取權，但不檢查使用者本身是否有權作該項變更（安全協定第 4 節）。
- 它在沒有 `holds:place` 批准、使用者或服務授權的情況下，仍會加上保留（10.7）。
- 其刪除路由的回應沒有 `withdrawal`，而 `DELETE /pages/children` 不會撤回已發佈副本（9.9）。
- 它沒有 `privacy:` 權限，亦沒有安全協定第 6.1 節降低保護的步驟。管理員在一個畫面批准放寬標示。
- 它不支援複寫（10.8）。
- 它沒有以下路由及選項：`cursor`、`updated_since` 及 `as_of`（9.1）、刪除操作的 `POST` 形式（9.9）、`POST /pages/unpublish`（10.1）、`DELETE /files`（10.4）及 `POST /credits/refund`（10.6）。
- 它不傳送 `restore`、`purge` 或 `tag` hook（11），並會忽略 `pageName`（5.7）。
- 輪換期間，它在同一時間只接受一個密鑰（7.4）。
- 它仍使用 `parent_page_id`（9.9）、`tagId`（12），以及 `violation` 中的 `pluginId` 及 `pageType`（9.5）等名稱。

<!-- {% endraw %} -->
