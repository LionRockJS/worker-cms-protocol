# 變更記錄

**原文：** [英文版](../en/changelog.md)。如兩個版本有歧異，以英文版為準。

六份協定共用一個草案修訂號，見[插件協定第 16 節](plugin-protocol.md#16-版本與擴充)。本頁列出每個修訂號對實作者有何改變，僅供參考。

## 草案修訂號 2

加入新規則。標明**不相容**的各項，改變了修訂號 1 已有的內容。

**主機及 CMS**

- 每個區塊及項目均會取得 `_id`。**不相容：** 傳送方提供 `_id` 時，陣列按 `_id` 合併；另一類型的區塊會完全取代已儲存的區塊（核心協定第 5.2 及 7 節）。
- 更改權重、匯入及還原均會設定 `updated_at`，而更改權重會通報 `update`（核心協定第 4 及 12.7 節）。
- 新增 `restore`、`purge` 及 `tag` hook。`purge` 會重複傳送，直至插件確認（插件協定第 11 節）。
- `sensitiveFields` 可以 `pageName` 標示頁面名稱（插件協定 5.7）。
- 新增路由：`POST /pages/unpublish`（插件協定 10.1）、`DELETE /files` 及服務操作 `file-delete`（10.4）、`POST /credits/refund`（10.6），以及 `POST /pages/delete-batch` 及 `/pages/delete-children`（9.9）。能力 `publish:trigger` 現亦涵蓋撤回。
- `GET /pages` 可以 `cursor` 讀取整份清單，並以 `updated_since` 讀取變更（9.1）。
- 先前的密鑰在輪換後最多十分鐘內有效（7.4）。
- **不相容：** `DELETE /pages/children` 以 `parent_id` 代替 `parent_page_id`，而 `violation` 以 `plugin_id` 及 `page_type` 代替 `pluginId` 及 `pageType`。
- `index.json` 的項目載有發佈時段、上層頁面及標籤（發佈協定第 9 節）。

**插件**

- **不相容：** 收到修訂號較低的操作時，發佈目標回應 `409 stale_revision` 及 `latest`，而不再是 `204`（插件協定第 12 節）。
- **不相容：** `publish/remove-tag` 傳送 `id`，而不再是 `tagId`（第 12 節）。
- 保存頁面內容的插件須訂閱 `purge`，並刪除所保存的資料。
- 插件憑快取記錄拒絕呼叫前，須重新讀取已儲存的租戶記錄（7.4）。
- 新增表格，概述各路由的要求（4.8）。

## 草案修訂號 1

這是首份有編號的草案。與之前的草案相比：

- 文件、manifest（`protocolDraft`）及 `GET /__cms/protocol`（`draft`）均說明草案修訂號。
- 規則中如「須」或「切勿」等指示，與**必須**或**不得**具同等約束力。
- 說明 `start`、`end` 及 `timezone` 的確切格式（核心協定第 4.2 節），並為不存在的日期，以及因時鐘調校而跳過或重複的本地時間，新增測試向量（發佈協定附錄 A）。
- `POST /pages/duplicate` 接受 uuid，其 cursor 是不透明的（插件協定 9.8）。
- 提供 `uuid` 時，可安全地重複建立頁面（插件協定 15.3）。
- 最小插件以 `uuid` 識別頁面（插件協定附錄 A）。
- 有關 Worker CMS 的說明列出更多它尚未遵從之處（各文件的附錄 C）。
