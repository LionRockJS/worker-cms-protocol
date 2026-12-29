// Every sentence the visitor reads outside the exhibits: [English, 繁體中文].
const SITE='https://lionrockjs.github.io/worker-cms-protocol/';
const doc=(file,en,zh)=>[`${SITE}en/${file}.html#${en}`,`${SITE}zh-hant/${file}.html#${encodeURIComponent(zh)}`];

export const UI={
 name:['Museum of a Page','一個頁面的博物館'],
 intro:['Walk through nine halls and try the rules of the Worker CMS Protocol with your own hands. One page, Spring Gala, shows you around.','走過九個展廳，親手試試 Worker CMS 協定的規則。名為「春日晚會」的頁面會帶你參觀。'],
 help:['Drag to look around. Click the floor or press W, A, S and D to walk.','拖曳可環顧四周。點按地面，或按 W、A、S、D 鍵可走動。'],
 helpTouch:['Drag to look around. Tap the floor to walk.','拖曳可環顧四周。輕按地面可走動。'],
 tour:['Take the guided tour','參加導賞團'],free:['Walk by myself','自行參觀'],
 prev:['Previous hall','上一個展廳'],next:['Next hall','下一個展廳'],play:['Play the guided tour','播放導賞'],pause:['Pause the guided tour','暫停導賞'],
 mute:['Mute the voice','關閉旁白'],unmute:['Turn the voice on','開啟旁白'],
 home:['Back to the entrance','返回入口'],view:['3D museum. The card describes the hall you are in.','3D 展館。說明卡介紹你所在的展廳。'],
};

// title, text on the card, rule on the opposite wall, protocol link, wall colour
export const HALLS=[
 {t:['Meet the page','認識這個頁面'],
  d:['This page announces a party. Visitors to the website never see the page itself. They see its snapshot, like a reflection that holds still.','這個頁面宣佈一場晚會。網站訪客看不到頁面本身，只會看到它的快照，就像靜止的倒影。'],
  r:['A website shows the snapshot, never the draft.','網站顯示快照，絕不顯示草稿。'],
  l:['Read about the snapshot','閱讀有關快照的規則'],u:doc('cms-publish-protocol','4-the-snapshot','4-快照'),c:'#2743e3'},
 {t:['Inside a page','頁面的內部'],
  d:['A page’s content is one JSON object, called a lect. A change can carry only the fields that are new. Lists are sent whole, and matched by _id.','頁面內容是一個 JSON 物件，稱為 lect。修改時可以只送出有變的欄位。清單則須完整送出，並按 _id 配對。'],
  r:['What you do not send keeps its value.','沒有送出的欄位，會保留原來的值。'],
  l:['Read about merging','閱讀有關合併的規則'],u:doc('cms-core-protocol','7-merging','7-合併'),c:'#ffcf24'},
 {t:['The life of a page','頁面的生命週期'],
  d:['A page starts as a draft. It can be saved, published, moved to trash and restored. Only a purge deletes it for good.','頁面最初是草稿，可以儲存、發佈、移至回收筒及還原。只有清除，才會永久刪除頁面。'],
  r:['Restoring a page does not publish it again.','還原頁面，不會令它重新發佈。'],
  l:['Read about the page lifecycle','閱讀有關頁面生命週期的規則'],u:doc('cms-core-protocol','12-page-lifecycle','12-頁面生命週期'),c:'#ff8dab'},
 {t:['Who may do what','誰可以做甚麼'],
  d:['Every CMS has the same four standard roles. These are their default permissions. Pick a person to see what they may do.','每個 CMS 都有相同的四個標準角色，以下是它們的預設權限。選擇一個人，看看可以做甚麼。'],
  r:['Roles are checked on every request.','每次請求，都會檢查角色。'],
  l:['Read about roles','閱讀有關角色的規則'],u:doc('cms-core-protocol','112-roles','112-角色'),c:'#2743e3'},
 {t:['Going public','公開頁面'],
  d:['Publishing copies the draft, takes private fields out, and sends the same snapshot to every target. Try breaking one of them.','發佈時會複製草稿、移除私隱欄位，再把相同的快照送到每個目標。試試弄壞其中一個。'],
  r:['One failed target never stops the others.','一個目標失敗，不會阻礙其他目標。'],
  l:['Read about publishing','閱讀有關發佈的規則'],u:doc('cms-publish-protocol','5-publishing','5-發佈'),c:'#ffcf24'},
 {t:['On the website','在網站上'],
  d:['This page is public from 1 May until 8 May. The website checks those times on every read. Move the date and watch the screen.','這個頁面由 5 月 1 日起公開，至 5 月 8 日為止。網站每次讀取都會檢查時間。移動日期，看看畫面。'],
  r:['Too early or too late looks the same as “not found”.','太早或太遲，都與「找不到頁面」一樣。'],
  l:['Read about what a site shows','閱讀有關網站顯示內容的規則'],u:doc('cms-publish-protocol','10-reading','10-讀取'),c:'#cdd7ff'},
 {t:['Adding a plugin','加入插件'],
  d:['A plugin arrives with a list of requests, and you are the admin. Decide on each one, then let the plugin open a guest’s page.','插件帶着一份要求清單到來，而你就是管理員。逐項決定，再讓插件開啟一位賓客的頁面。'],
  r:['Asking for something never grants it.','提出要求，並不代表已獲批准。'],
  l:['Read about approvals','閱讀有關批准的規則'],u:doc('plugin-protocol','63-approvals','63-批准'),c:'#f0402f'},
 {t:['Two CMSs, one page','兩個 CMS，一個頁面'],
  d:['One CMS owns the page and the other keeps a private copy. An edit to the copy goes back with the revision it was based on.','一個 CMS 擁有頁面，另一個保存私有複本。修改複本後，變更會連同所依據的修訂號一併送回。'],
  r:['An edit based on an old revision is refused.','依據舊修訂號的修改，會被拒絕。'],
  l:['Read about replication','閱讀有關複寫的規則'],u:doc('plugin-protocol','108-cms-peer-replication','108-cms-對等複寫'),c:'#ff8dab'},
 {t:['The optional wing','可選功能展區'],
  d:['A CMS can leave these six features out and still follow the protocol. Open a case to see what each one does.','CMS 可以不提供這六項功能，仍然符合協定。打開展櫃，看看各項功能的用途。'],
  r:['Follow the rules, and your CMS, plugin or website can join in.','按照這些規則，你的 CMS、插件或網站也能加入。'],
  l:['Read the full protocol','閱讀完整協定'],u:[SITE,SITE],c:'#2743e3'},
];
