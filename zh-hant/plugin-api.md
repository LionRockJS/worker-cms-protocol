# 插件 API 功能與限制

**原文：** [英文版](../en/plugin-api.md)

> **Worker CMS 實作參考。** 本文譯自[主機指南](https://github.com/LionRockJS/worker-cms/blob/main/docs/plugin-api.md)，只描述其中一種實作。草案修訂號 1 以[插件協定](plugin-protocol.md)（[英文版](../en/plugin-protocol.md)）為準。請特別留意第 4.7 節要求對請求簽署，並禁止傳送共用密鑰。下文的舊式驗證方法只適用於該主機。差異詳見[附錄 C](plugin-protocol.md#附錄-c參考主機說明)。

本文件說明此 CMS 主機實作的插件介面。可選的 `plugins` 功能提供伺服器之間使用的 `/__cms` API，並讓主機透過 manifest、後台、編輯器、hook 及發佈功能與插件整合。實際行為以 [API 路由](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/api/index.ts)及 [manifest 類型](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/types.ts)的程式碼為準。

其他主機及插件共用的規範見 [plugin-protocol.md](plugin-protocol.md)，內容模型見 [cms-core-protocol.md](cms-core-protocol.md)，可選功能見 [cms-features-protocol.md](cms-features-protocol.md)。`GET /__cms/protocol` 回傳此主機支援的版本及模組。插件可在 manifest 以 `protocolVersion` 宣告所用版本。如插件需要較新版本，主機便不會載入該插件。

## 驗證與批准

呼叫 `/__cms` 時，請傳送 `x-plugin-id: <manifest id>` 及 `x-plugin-secret: <registration secret>`，並使用所連接 CMS 的正規網址。主機會找出已啟用且獲批准的插件註冊，核對該項註冊專用的密鑰。主機不接受以舊有環境變數 `PLUGIN_SECRET` 的值驗證傳入請求。此 API 使用插件憑證驗證身分，不使用瀏覽器工作階段。

插件可寫入透過 `contentTypes.blueprint` 擁有的類型，以及已在 `contentTypes.writeTypes` 宣告並獲管理員批准的類型。讀取範圍亦包括已獲批准的 `contentTypes.readTypes`。宣告的委派範圍須在 **Plugins → plugin → Page types** 獲批准後才生效。已獲批准的 `*` 授權存取各個具體類型。切勿把 `*` 當作頁面的 `page_type` 傳送。

`x-acting-user-id` 可用來記錄操作歸屬哪名使用者，但不能指定由誰支付點數。收費須提供由主機簽署的 `x-acting-user-token`，否則呼叫回應 `401 acting_token_required`。這適用於按量收費、須付費的頁面建立、批次建立及複製，以及開始按月訂閱。完全沒有指明使用者的呼叫則不同：按量收費回應 `400 acting_user_required`，而建立頁面不會收費。`x-acting-user-id` 不能驗證使用者身分，亦不會授予該使用者的權限。受保護的變更記錄會識別已通過憑證驗證的插件，另行記錄插件聲稱的使用者身分。

自動連接使用 `autoTenant: true`、插件的登記及撤銷處理程序，以及 `POST /__cms/tenant/claim`。領取憑證時毋須以密鑰驗證，但須提供綁定至該插件、有效期為五分鐘的一次性登記票據。主機回傳租戶身分、CMS 網址及配對密鑰。可選的 `tenantVars` 列出管理員可按租戶覆寫的插件環境變數名稱。主機永遠看不到變數值，設定畫面只顯示哪些變數已設定。由 SDK 0.5.0 起，只有營運者在 `TENANT_ENROLL_ORIGINS` 列出的新 origin 才可向插件登記。

插件會自行向主機指定的正規 origin 呼叫領取端點。因此，插件的執行環境必須能透過 HTTPS 連到該 origin，且憑證須受公眾信任。只有 `localhost` 可使用明文 `http`。部署於 Cloudflare 的插件無法連到只供區域網絡使用的網址，例如 `https://cms.local`。此時領取會失敗，後台會顯示「The plugin refused the enrollment」（插件拒絕登記）。插件其後呼叫 CMS 時亦須能連到該 origin。請為這類主機提供公開網址，例如透過 Cloudflare Tunnel，詳見 [Raspberry Pi 指南](https://github.com/LionRockJS/worker-cms/blob/main/docs/install/raspberry-pi.md#public-address-with-a-cloudflare-tunnel)。

## 內置編輯器的指令碼

插件可為 CMS 編輯器加入功能，毋須透過 `editViews` 取代編輯器。請在 `assets` 宣告指令碼及其適用的頁面類型。

```json
{ "assets": [{ "path": "/assets/contact-duplicates.js", "label": "Duplicate warning", "editorTypes": ["contact"] }] }
```

主機只會在以下條件全部成立時，於建立及編輯畫面載入指令碼。插件須有受信任的介面，其已獲批准的藍圖須擁有該頁面類型，而檔案亦須獲管理員批准。主機會核對獲批准的內容雜湊值。檔案一經更改，便會停止載入，直至重新獲批。使用 `?native=1` 可開啟不載入這些指令碼的編輯器。即使指令碼未能載入，編輯器仍須可用。

## 可移轉的註冊設定

插件可在公開 manifest 宣告註冊設定的頂層欄位，例如 `"portableConfigFields": ["region", "displayLanguage"]`。主機會移轉各指定欄位的完整 JSON 值，包括所有巢狀值。請選擇可安全複製到另一個 CMS 的欄位。如清單缺漏或格式錯誤、無法取得 manifest，或插件身分與已鎖定的身分不符，匯出的設定便會是空的。

匯入時，目的地主機會檢查註冊網址上的 manifest，只合併已宣告且檔案中有提供的欄位。省略的欄位會保留目的地原有的值。舊版檔案亦遵從同一規則。共用密鑰、受信任介面的批准及檢視來源均由各安裝實例各自管理。

## 插件呼叫 CMS 的端點

以下所有路徑均相對於 `/__cms`。JSON 請求應傳送 `Content-Type: application/json`。以 PUT 上載檔案時，直接傳送物件的原始內容。

| 方法及路徑 | 功能 |
| --- | --- |
| `GET /pages` | 列出指定類型的頁面，必須提供 `page_type`。支援 `limit`、`offset`、文字查詢 `q`、上層頁面 `page_id`，以及指標、純量、範圍、ID 或 slug 篩選。可用 `fields` 選擇回傳欄位，亦可設定 `include_tags=1`、`include_live_status=1` 及 `count=0`。 |
| `POST /pages/list-batch` | 主體為 `{ queries: [...] }`。一次查詢多份各有識別鍵的類型清單，每項包含 `key`、`page_type`、`limit`、`sort`、`order`。可按純量、範圍或 ID 篩選，亦可透過 `group_by` 按分類分組。 |
| `POST /pages/search` | 以結構化條件跨可讀取的類型搜尋，支援 AND／OR 配對、排序、分頁及可選的 `include_tags: true`。`sort` 接受頁面欄位或未加密的藍圖路徑（`position[*].organization_name` 按第一列排序，空值置後）。只有已登入、具有 `pii:reveal` 權限並以 `x-acting-user-token` 證明身分的使用者，才會配對已標示欄位，見[搜尋已標示欄位](#搜尋已標示欄位)。設定 `sealed: false` 一律排除這些欄位。回應列明實際使用的 `sealed` 值。以 `GET /content-meta` 取得可搜尋路徑。 |
| `POST /pages/lookup` | 主體為 `{ page_type, fields, value }`。回傳載有完全相符電郵地址的頁面的 `ids`，見[查找電郵地址](#查找電郵地址)。 |
| `GET /pages/:id` | 讀取範圍內的草稿頁面，當中的 `lect` 已解析。 |
| `POST /pages` | 建立頁面，必須提供 `page_type`。支援名稱、slug、結構化 `lect`、上層頁面、排程、權重及標籤 ID。 |
| `POST /pages/batch` | 主體為 `{ pages: [...] }`。跨可寫入的類型建立頁面，回傳 `created`、附索引的 `errors` 及 `count`。 |
| `PUT /pages/:id`, `PATCH /pages/:id` | 兩者均作部分更新，會合併 `lect`，亦可更新中繼資料及標籤關聯。如提供 `if_lect`，其值須與已儲存的 lect 完全相符才會更新。 |
| `PATCH /pages/batch` | 主體為 `{ pages: [{ id, lect, version_action? }, ...] }`。逐頁合併部分 lect，回傳 `updated`、附索引的 `errors` 及 `count`。 |
| `POST /pages/duplicate` | 按來源上層頁面或指標選取並複製某類型的一組頁面。支援指定目標上層頁面、`drop_lect`、覆寫 lect 及以 `cursor` 接續操作。回傳 `count`、`next_cursor`、`done`。 |
| `POST /pages/publish` | 主體為 `{ ids: [...] }`。把範圍內的草稿頁面發佈至已設定的目標，按索引回報失敗項目，包括失敗的目標。須在 manifest 宣告 `"capabilities": ["publish:trigger"]`，並在 **Plugins → Page types** 批准 **Publish pages**。 |
| `DELETE /pages/:id` | 把範圍內的頁面移至回收筒，另行嘗試撤回發佈。 |
| `DELETE /pages/batch` | 主體為 `{ ids: [...] }`。一次把範圍內數量有限的頁面移至回收筒。 |
| `DELETE /pages/children` | 以 `page_type` 配合 `parent_page_id` 或指標篩選條件選取頁面。回傳 `trashed` 及 `done`。如 `done` 為 false，繼續呼叫。此端點不會撤回已發佈副本。 |
| `GET /content-meta` | 列出可讀取的頁面類型、語言、預設語言、分類名稱及 slug、可搜尋的 `path_specs` 及 `sensitive_fields`（各類型的 PII／SPI／PHI lect 路徑，例如 `email[*].email`）。可用 `types` 篩選。`tags=<taxonomy slug>,…` 會加入該等分類的 `tags`（`id`、`name`、`taxonomy_slug`）。 |
| `POST /taxonomies/ensure` | 主體為 `{ names: [name, ...] }`。最多接收 100 個名稱，回傳 `{ taxonomies: [{ name, slug }, ...] }`。須在 manifest 宣告 `"capabilities": ["taxonomy:create"]`，並在 **Plugins → Page types** 批准 **Create taxonomies**。名稱完全相符時沿用現有分類。 |
| `POST /tags/ensure` | 主體為 `{ tags: [{ taxonomy, name }, ...] }`。按分類 slug 及名稱查找或建立標籤，須有寫入權。 |
| `GET /limits` | 回傳生效的已宣告配額及用量。提供 `page_id` 查詢上層頁面用量，或提供 `pointer_value` 查詢指標用量，否則該範圍的用量為 `null`。 |
| `POST /ingest/submissions` | 分批把只存在於發佈庫的提交內容匯入草稿，可接續執行。須在 manifest 宣告 `submission` hook。 |
| `GET /state` | 列出主機為此插件管理的狀態，可按 `prefix` 篩選。 |
| `GET /state/:key` | 讀取一項狀態，項目不存在時回應 404。 |
| `PUT /state/:key` | 儲存 `{ value: <JSON> }`。透過 API 讀取時，項目的 `value` 欄位回傳序列化的 JSON 值。 |
| `DELETE /state/:key` | 刪除一個項目。即使項目不存在，操作亦會成功。 |
| `GET /sequences/:key` | 讀取此插件的計數器，未使用的計數器讀數為零。 |
| `POST /sequences/:key/next` | 以原子操作遞增並回傳計數器的值，首個值為一。 |
| `GET /files` | 使用 `prefix`、可選的 `/` 分隔符號、`limit` 及接續用的 `cursor` 列出已獲批准的儲存前綴下的物件。如提供 `key`，則改為下載單一物件。 |
| `HEAD /files?key=...` | 只讀取物件的中繼資料，不讀取內容。 |
| `PUT /files?key=...` | 把物件寫入主機 `MEDIA_BUCKET` 中已獲批准的前綴。沒有提供刪除檔案的端點。 |

### 搜尋已標示欄位

如欄位已在頁面類型的 `sensitiveFields` 中宣告（在 CMS 設定或擁有該類型的插件 manifest 內），插件看到的值會是 `***`。在 manifest 移除標示或降低保護程度，須經管理員批准才會生效。插件不得透過搜尋結果包含哪些頁面來推斷欄位值。

- 如 `field_key` 或搜尋 `path` 指向已標示欄位，須提供已登入且具有 `pii:reveal` 權限的使用者的 `x-acting-user-token`，否則回應 `403 masked_field`。背景工作、提供 `x-acting-user-id` 或擁有該類型均不足以符合要求。
- 如 `range_key` 指向已標示欄位，任何人都會收到 `403 masked_field`。`sort` 會忽略該欄位。
- 任何人都可使用自由文字搜尋（`q` 或沒有 `path` 的條件），但只有上述使用者的搜尋才會涵蓋已標示欄位。
- 每名使用者在每個插件每小時可作 600 次這類搜尋，超出後回應 `429 sensitive_search_limited`。每次均以 `plugin.sensitive-search` 記入審計記錄，不記錄搜尋文字。

搜尋結果與其他讀取結果一樣會被遮蔽。規則按標示套用，與欄位名稱無關。未標示的電郵地址或電話號碼仍會顯示為 `***`，但可供搜尋。如須限制搜尋，請加上標示。`GET /content-meta` 在 `sensitive_fields` 列出標示。標示欄位時亦會將其加密，詳見[欄位加密](https://github.com/LionRockJS/worker-cms/blob/main/docs/field-encryption.md)。

### 看到真實的聯絡資料

插件收到的姓名、電郵地址及電話號碼均為 `***`。如插件需要真實值，例如用來傳送電郵，可按頁面類型提出要求。

- 宣告 `"capabilities": ["reveal:guest"]`，並在 **Plugins → Page types** 批准 **See personal data (PII and SPI)**。單憑擁有該類型並不足夠。
- 適用於任何頁面類型的插件可宣告 `reveal:*`。每種類型會分開列出，須逐一批准，無法一次批准全部類型。
- 代表已登入的使用者呼叫時，須轉送行事使用者的 token。如使用者沒有 `pii:reveal` 權限，或只指明使用者而沒有提供 token，值仍為 `***`。沒有使用者的呼叫（例如 cron）只需上述批准。
- 如插件按排程傳送資料，只可讓具有 `pii:reveal` 權限的使用者選擇傳送哪些資料及目的地。由於相關頁面亦可在 CMS 編輯，請參照 Event Actions 的做法，儲存時為設定加上簽署，每次執行前再核對。
- 只有在呼叫時轉送已登入且具有 `pii:reveal` 權限的使用者的 token，才會顯示標示為 `spi` 的欄位。cron 或背景工作即使代表使用者執行，收到的仍是 `***`。
- 標示為 `phi` 的欄位一律維持 `***`。即使設定 `x-mask-style: partial`，仍會遮蔽。
- 插件須一直能處理 `***`，因為批准可被撤銷，而且並非所有使用者都可看到真實值。不可因兩筆記錄的遮蔽值相同而認定是同一人。

每次披露均記錄為一次 `page.pii-reveal` 讀取。

### 識別已登入的使用者

`x-cms-user` 一律載有使用者的 `id`，而電郵地址及姓名則顯示為 `***`。如插件按電郵地址配對身分，例如辨認設定中輸入的審批人，可要求取得已登入使用者本人的電郵地址。

- 宣告 `"capabilities": ["identity:email"]`，並在 **Plugins → Page types** 批准 **Know who is signed in**。姓名仍為 `***`。
- 子帳戶共用一個電郵地址，因此不會傳送該地址。
- 把 `***` 視為無法識別身分。切勿與另一個 `***` 比較，亦不得將它儲存為擁有人或審批人。任一方的身分被遮蔽時，須拒絕作出決定。
- 請求插件本身的檢視檔案時，不會附帶電郵地址。

實例可參考 Procurement 的 `src/permissions.ts` 及 `src/approval.ts`。

### 讓使用者毋須內容權限

如 CMS 檢查每名使用者本身的角色，只有插件權限的人會收到 `403 forbidden_user_action`。給予 `content:read` 及 `content:write` 可解決問題，但也會在 CMS 本身的畫面開放所有草稿。插件可請求以自己的權限代替：

- 宣告 `"capabilities": ["permit:own-pages"]`，並在 **Plugins → Page types** 批准 **Let its permissions open its pages**。加上 `permit:approved-reads`，便可同時讀取其他獲批准讀取的類型，例如聯絡人。
- 使用者須有 `plugin:access` 及該插件的一項權限。他們便可只透過該插件讀取、儲存及移除該插件自己類型的頁面，並使用其檔案。
- 發佈、發佈日期、標籤、保留及 `pii:reveal` 仍須各自的權限。
- CMS 無法得知哪項權限對應哪項操作。每次呼叫前，請檢查該權限，以及該使用者可否查看該頁面。

### 查找電郵地址

插件可透過 `POST /pages/lookup` 查找哪些頁面載有指定的電郵地址，毋須使用者登入。例如，傳送 `{ "page_type": "contact", "fields": ["email[*].email"], "value": "jane@example.com" }`，可得到 `{ "ids": [42] }`，亦可能沒有相符的 id。

- 宣告 `"capabilities": ["lookup:contact"]`，並在 **Plugins → Page types** 批准 **Find people by email address**。亦須有該類型的讀取權。
- `fields` 只接受種類為 `email`、已加標示且支援完全相符搜尋的欄位，否則回應 `400 invalid_fields`。比對整個電郵地址，不分大小寫。未標示的欄位（例如 Contacts 的 `position[*].general_email`）一律不會配對。
- 任何使用已獲批准插件的人都可得到回應，無論有沒有 `pii:reveal` 權限或登入。上述搜尋規則維持不變。
- 仍以明文儲存的地址亦會參與配對，因此即使批次加密程序尚未處理這些地址，仍可找到聯絡人。
- 多個頁面可共用一個地址。id 由小至大排列，最小的 id 未必屬於最早建立的頁面。由插件選擇使用哪個頁面。
- 每個插件每小時可查找 300 次，每名通過 `x-acting-user-token` 驗證的使用者另有 300 次額度。超出後回應 `429 lookup_limited`。每次均以 `plugin.email-lookup` 記入審計記錄，不記錄電郵地址。
- 以 id 讀取頁面的其他資料。頁面仍受遮蔽，聯絡資料旁的名稱（例如 `position[*].organization_name`）亦然。不可因兩個名稱遮蔽後看來相同而認定原值相同。表單設定（名稱以 `label_` 開頭的欄位及 `require_email` 開關）不屬於聯絡資料，會照常顯示，亦不會令頁面名稱被隱藏。
- 發生錯誤表示結果未知。切勿因查找失敗而建立聯絡人。

讀取頁面時取得的是草稿資料。`include_live_status` 只會為清單中包含完整欄位的列加入發佈狀態，選取部分欄位的列不適用。`include_tags` 亦要求完整的列。建立、更新、複製及刪除均使用主機的頁面歷史、審計及生命週期機制。批次更新 lect 時不會向即時編輯器傳送 Page Sync 通知。

## 請求及儲存限制

| 操作或資源 | 限制及行為 |
| --- | --- |
| 一般請求主體 | 除下列例外，限 25 MiB。按串流實際傳送的位元組計算，超出時回應 HTTP 413 `body_too_large`。 |
| 領取登記憑證的請求主體 | 4 KiB。 |
| 狀態請求主體 | 72 KiB。儲存的 JSON 值另受下述 64 KiB 上限約束。 |
| 檔案上載主體 | 預設 25 MiB。主機可用 `MAX_UPLOAD_MB` 設定整數 MiB。 |
| 頁面清單 | 預設 50 列，超出 1–500 範圍時調整至最接近的界限。以 `offset` 分頁。`count=0` 略過總數查詢並回傳 `total: -1`。 |
| 進階搜尋 | 預設 20 列，超出 1–500 範圍時調整至最接近的界限。`page` 由 1 開始。 |
| 批次清單 | 最多 20 項查詢，每項要求 1–500 個頁面，合計最多 500 個頁面。超出時回應 413 `batch_too_large`。 |
| 批次建立、更新 lect、發佈及按 ID 刪除 | 最多輸入 100 項，超出時回應 413 `batch_too_large`。 |
| 複製一組頁面 | 每次請求最多複製 1,000 份，每 100 份提交一次。使用 `next_cursor` 接續操作，直至 `done` 為真。 |
| 刪除下層頁面 | 每次請求最多 1,000 個頁面，每 100 個提交一次。重複使用相同的選取條件，直至 `done` 為真。 |
| 設置標籤 | 每次請求最多輸入 200 個標籤。 |
| 標籤關聯 | 建立或更新單一頁面時，最多輸入 5,000 個相異的有效標籤 ID。 |
| 清單查找篩選 | 最多 500 個 ID 及 500 個 slug。批次清單的每項查詢最多接受 500 個 ID。 |
| 清單指標篩選 | 驗證時最多接受 500 個相異值。SQL 逐一綁定參數，因此部署環境的資料庫參數上限可能要求分成更小的組別。 |
| 純量欄位篩選 | 一般清單最多接受 50 個相異值，批次清單的每項查詢最多輸入 50 個值。 |
| 插件狀態 | 每個插件最多 100 個相異鍵。鍵須符合 `^[a-z0-9._-]{1,64}$`。每個序列化為 UTF-8 的 JSON 值最多 64 KiB。達上限後新增鍵會回應 409 `too_many_keys`，仍可覆寫現有鍵。 |
| 插件序號 | 每個插件最多 1,000 個計數器。鍵的語法與狀態相同。達上限後新增計數器會回應 409 `too_many_sequences`，現有計數器仍可遞增。 |
| 檔案路徑及清單 | 正規化後的 UTF-8 路徑最多 1,024 個位元組，不可跨越目錄或使用反斜線。清單上限須為 1–1,000，預設 1,000。分隔符號只接受 `/`。 |
| 匯入提交內容 | 每次呼叫最多掃描 40 列來源資料，建立最多八個草稿頁面。使用主機儲存的 cursor 接續。 |
| Manifest 權限 | 只考慮首 32 項。有效值須使用插件自己的 `<id>:<suffix>` 命名空間。 |

各項限制的實作見[請求主體處理](https://github.com/LionRockJS/worker-cms/blob/main/src/core/http/request-body-limit.ts)、[頁面路由](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/api/pages.ts)、[狀態儲存](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/state.ts)、[序號](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/sequences.ts)、[檔案路由](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/api/files.ts)、[標籤設置](https://github.com/LionRockJS/worker-cms/blob/main/src/features/plugins/tag-ensure-evidence.ts)、[提交內容匯入](https://github.com/LionRockJS/worker-cms/blob/main/src/features/publish/submission-ingest.ts)。

## 可設定的配額及點數

manifest 的 `limits` 可宣告頁面配額，範圍包括 `total`、`per_parent` 或 `per_pointer`。主機在建立頁面時執行這些限制，複製亦包括在內。管理員設定的值會覆蓋 manifest 的預設值。`null` 表示不限額。如沒有預設值，則在設定前不限額。超出配額的請求回應 409 `limit_exceeded`，並附上 `violation`。沒有上層頁面或相符指標的候選頁面不受相應範圍的配額限制。`per_second` 是主機回傳給插件自行執行的操作限制，主機不會據此限制 API 請求頻率。

啟用可選的 `credits` 功能後，會加入以下端點。

| 方法及路徑 | 功能及限制 |
| --- | --- |
| `GET /credits` | 取得已宣告且生效的價格及結餘。 |
| `GET /credits/quote` | 按已宣告的鍵及數量報價，數量為 1–1,000,000。 |
| `POST /credits/charge` | 按已宣告的 `metered` 鍵收費，數量為 1–1,000,000，須提供 `x-acting-user-token`。結餘不足時回應 402 `insufficient_credits`。可提供以插件為範圍的 `charge_id`，以便安全重試。 |
| `POST /credits/plugin-grant` | 在插件自己的錢包增加點數（`amount` 為正數）或收回點數（負數，結餘不得低於零）。必須提供 `grant_id`，使呼叫具冪等性。沿用同一 id 但更改金額或貨幣時，回應 409 `grant_conflict`。錢包只支付此插件的費用，優先於會員結餘及共用點數池。 |
| `POST /credits/usage` | 為使用者申報已宣告的 `recurring` 鍵的用量，數量為 0–1,000,000,000。開始或重新啟動訂閱須有 `x-acting-user-token`，沒有 token 的申報只可更新現有訂閱。 |
| `GET /credits/subscriptions` | 讀取此提供者的訂閱，可按使用者篩選。 |

按量收費時，每份用量報告產生一個 `charge_id`，重試時沿用。ID 區分大小寫，由 1–128 個英文字母、數字、句點、底線、冒號或連字號組成。重試已完成的收費時，會回傳原來的回應，包括當時的結餘。沿用同一 ID 但更改付款人、鍵、數量、實體或備註時，回應 `409 charge_id_conflict`。被拒絕的收費不會保留該 ID。

宣告為 `plugin_only: true` 的費用只可從插件自己的錢包支付（見 `POST /credits/plugin-grant`），不會從會員結餘或共用點數池扣除。錢包結餘不足時回應 402，並在 `credit` 資料中列出 `plugin_only: true`。`GET /credits` 及 `GET /credits/quote` 均會回傳此標記。報價的 `affordable` 只考慮插件錢包的結餘。

主機在建立頁面的流程中處理 `page_create` 收費，插件不應重複收費。主機會定期掃描用量，為經常性費用結算。價格及貨幣由主機設定決定，插件請求不能指定。詳見[點數路由](https://github.com/LionRockJS/worker-cms/blob/main/src/features/credits/routes/contributor-api.ts)。

## CMS 與插件的整合

| Manifest 能力 | 主機行為及限制 |
| --- | --- |
| Manifest 及租戶探索 | 透過 `GET /__plugin/manifest` 取得 manifest，支援自動登記租戶及輪換或撤銷憑證。插件 ID 須符合 `^[a-z][a-z0-9-]{0,63}$`。 |
| 內容類型及欄位 | 提供藍圖、可重用區塊、分類設定、發佈時的 lect 欄位選取規則及欄位片段。 |
| 瀏覽器信任級別 | `server-only` 沒有瀏覽器介面。`sandboxed-ui` 使用 origin 不透明的 iframe，不可宣告自訂編輯或讀取檢視。`trusted-ui` 允許在 CMS 的 origin 使用獲批的資源及檢視。舊版 manifest 預設為 `trusted-ui`。 |
| 後台導覽及權限 | 在 `/admin/plugins/<id>` 下代理已驗證的 `/__plugin/admin/...` 請求，並列出可指派給角色的有效插件權限。 |
| 自訂編輯及讀取檢視 | `newViews`、`editViews`、`readViews` 會取代已宣告類型的相應主機檢視。 |
| 生命週期 hook | 已宣告的 `create`、`submission`、`update`、`publish`、`unpublish`、`delete` 通知會送往插件的 hook 處理程序。這些通知以非同步方式傳送，不構成跨 Workers 的交易。插件收到哪些頁面取決於以下規則。<br>• 沒有個別頁面存取政策的頁面會送往所有訂閱者。<br>• 如已啟用政策，只會送往在 manifest 宣告該頁面類型（透過藍圖、`readTypes` 或 `writeTypes`）**且**獲管理員批准存取該類型的插件。所有在後台建立的頁面均有此政策（只限擁有人，模式 600）。<br>• 個別頁面的模式位元只決定使用者可看到甚麼，不影響插件會收到甚麼。<br>• 不獲傳送的頁面會連同插件及事件記錄下來，絕不送出。 |
| 發佈目標 | 管理員在 **Plugins → Page types** 批准頁面類型後，設有 `publishTarget: true` 的插件會收到發佈及移除頁面的呼叫，主機會等待回應。除非另獲 **Receive contact details** 批准，否則聯絡資料會顯示為 `***`。移除請求一律送出。目標可另加標籤目錄及移除標籤的處理程序。目標失敗時會向管理員或 API 呼叫方回報。每次發佈呼叫均帶有 `x-cms-operation-id`，重試同一操作時沿用，目標可據此識別重複請求，避免重複執行。CMS 無法查詢插件目標的狀態，因此傳送結果未明的操作會留在發佈操作佇列，等待操作員處理。 |
| 自動發佈 | `autoPublishTypes` 讓已宣告的類型使用主機的自動發佈功能。 |
| 檢視傳送 | 檢視可來自主機、儲存桶快取或本地，見[載入插件檢視](https://github.com/LionRockJS/worker-cms/blob/main/docs/plugin-view-loading.md)。須同時提供公開的 `/__plugin/views/...` 供伺服器解析，以及須驗證身分的 `/__plugin/admin/views/...` 供用戶端檢視使用。 |
| 瀏覽器資源 | 須在 manifest 宣告資源，並由管理員批准及鎖定 SRI 值，方可執行 JavaScript 或套用 CSS。主機的 CSP 會封鎖行內 JavaScript。 |
| 租戶檔案 | 須宣告 `filePrefixes` 並另行取得批准。主機會拒絕預留互相重疊的前綴。每個鍵及清單查詢前綴均須在獲批的前綴之內。 |

## 失敗處理與存取範圍

即使 HTTP 回應成功，亦須檢查批次的 `errors`。有效的列可能已套用，而無效的列則按輸入索引回報。分批執行的操作與對外發佈所產生的變更並不構成一筆必須全部成功或全部回滾的交易。請保留已確認的進度。如未能確定是否已提交，須先核對實際狀態再重試。

常見錯誤包括輸入格式錯誤時的 400、密鑰錯誤時的 403 `forbidden`、類型未獲批准時的 403 `forbidden_page_type`、頁面或狀態不存在時的 404、更新前置條件不成立時的 409 `version_conflict`，以及大小或批次超出限制時的 413。存取檔案時可能收到 403 `file_storage_not_enabled` 或 `file_storage_not_approved`。沒有儲存桶時會收到 501 `file_storage_unavailable`。

可選功能及部署政策可能限制可用的操作。受規管模式目前會暫停業務資料變更、提交內容匯入及經常性收費。即使操作已獲授權，審計或分級失敗亦可能令操作被拒絕。詳見[受規管模式設定](https://github.com/LionRockJS/worker-cms/blob/main/docs/audit/runbooks/regulated-profile.md)。

主機狀態以不透明的 JSON 儲存由主機管理的設定及關聯。切勿用它儲存憑證，請把憑證存於插件 Worker 的密鑰設定。取消插件註冊時會移除狀態，但會刻意保留序號計數器，以免重用號碼。此 API 不允許執行任意 SQL，亦不提供對其他插件資料或檔案前綴的無限制存取。
