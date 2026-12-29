// The nine exhibits. Each one is built facing +z, about 12 wide, with the wall behind it at z=-3.4.
// An exhibit gives: g (its group), actions() for the card's buttons, demo (what the guided tour presses: '-x' quietly undoes x first, 'x:y' speaks line y) and first (opening line).
import * as THREE from 'three';
import * as K from './kit.js';
const {C,ART,at,box,cyl,ball,group,text,tag,badge,page,mini,plugin,person,house,plinth,stand,screen,mesh,mat,pop,gone,hop,jump,to,wait,run}=K;
const next=c=>ART[(ART.indexOf(c)+1)%ART.length];
const hide=(o,s=0)=>{o.visible=!!s;o.scale.setScalar(s||.001);return o};
const press=(o,id)=>{o.userData.press=id;return o};

export function build(say){
const E=[];

/* 1. The page and its reflection */
E.push(k=>{
 const g=group(),p=press(at(page(),-2.500,.5,0,1.220),'paint'),m=press(at(group(),2.300,.12,0),'shot');
 const pic=(()=>{const q=page(C.rose,K.GALA,false);q.position.set(0,.95,.16);q.scale.set(.86,.86,.12);return q})();
 const oval=(a,b,c,z,d)=>{const o=mesh(new THREE.CylinderGeometry(1,1,d,72),c,0,2.200,z);o.rotation.x=Math.PI/2;o.scale.set(a,1,b);return o};
 m.add(oval(1.520,2.050,C.sun,0,.22),oval(1.340,1.870,mat(C.sky,.12,{metalness:.25}),.05,.16),pic,box(1.900,.14,1.200,C.ink,0,.07,0),box(.2,.6,.2,C.ink,0,.3,-.1));
 const flash=at(mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:0,toneMapped:false})),-2.500,2.300,1);flash.castShadow=flash.receiveShadow=false;flash.scale.setScalar(2.400);flash.visible=false;
 g.add(at(plinth(1.700,.5),-2.500,0,0),p,m,flash,at(tag(['The page','頁面'],{h:.27}),-2.500,.32,2),at(tag(['What visitors see','訪客看到的畫面'],{h:.27}),2.300,.32,1.200));
 g.children.slice(-2)[0].position.z=1.800;
 return {g,demo:['paint','shot'],first:['The page and its snapshot look the same, for now.','頁面和它的快照，現時一模一樣。'],actions:()=>[
  {id:'paint',label:['Redecorate the page','為頁面換個裝飾'],run:async()=>{jump(p,.35);await wait(.2);p.paint(next(p.color));await wait(.5);say(k,['The page has changed. Visitors still see the old snapshot.','頁面已改變，但訪客看到的仍是舊快照。'])}},
  {id:'shot',label:['Publish a new snapshot','發佈新的快照'],run:async()=>{flash.visible=true;run(.6,q=>flash.material.opacity=.95*(1-q),'out').then(()=>flash.visible=false);
   const s=at(mini(p.color,1.200),-2.500,2.600,1);g.add(s);await hop(s,[2.300,2.300,.8],1,1);pic.paint(p.color);await gone(s);g.remove(s);say(k,['A new snapshot is out. Now visitors see the change.','新快照已發佈，訪客現在看到改動。'])}}]}});

/* 2. Merging a change */
E.push(k=>{
 const g=group(),slabOf=(key,val,c=C.mist,w=3.500)=>{const q=group(box(w,.78,.2,c,0,0,0,.08),at(text(key,{h:.24,m:1,f:C.blue,a:'left'}),-w/2+.2,0,.11)),t=at(text(val,{h:.3,a:'left'}),-w/2+(w>3?1.350:.95),0,.11);q.add(t);q.t=t;return q};
 g.add(at(box(4.100,4.500,.25,C.white,0,0,0,.14),-2.900,2.700,-.6),at(text(['Stored page','已儲存頁面'],{h:.38}),-2.900,4.450,-.45),at(box(3.500,4.500,.25,C.white,0,0,0,.14),1.900,2.700,-.6),at(text('speakers',{h:.32,m:1}),1.900,4.450,-.45));
 for(const x of [-4.300,-1.500,.7,3.100])g.add(box(.14,.6,.5,C.ink,x,.3,-.6));
 const day=[['1 May','5 月 1 日'],['8 May','5 月 8 日']];let d=0;
 const title=at(slabOf('title',K.GALA),-2.900,3.500,-.35),venue=at(slabOf('venue',['City Hall','大會堂']),-2.900,1.500,-.35);let date=at(slabOf('date',day[0]),-2.900,2.500,-.35);
 const kept=[title,venue].map(q=>{const b=hide(badge(1,.22));b.position.set(1.500,0,.16);q.add(b);return b});
 g.add(title,date,venue);
 let id=3,list=[['s1','Alex'],['s2','Mei'],['s3','Sam']].map(([i,n],j)=>{const s=at(slabOf(i,n,C.mist,2.800),1.900,3.500-j,-.35);s.id_=i;s.n=n;g.add(s);return s});
 const sent=at(tag(['Sent','送出'],{h:.26,bg:C.ink,f:C.white}),0,2,2.200);hide(sent);g.add(sent);
 const mei=()=>list.find(s=>s.n=='Mei');
 return {g,demo:['-again','date','list'],first:['The page has a title, a date, a venue and three speakers.','頁面有標題、日期、場地和三位講者。'],actions:()=>[
  {id:'date',label:['Send a new date','送出新日期'],run:async()=>{d=1-d;const n=at(slabOf('date',day[d],C.sun),-2.900,.75,2.200);n.visible=false;g.add(n);sent.position.set(-2.900,1.450,2.200);pop(sent);await pop(n);await wait(.5);gone(sent);
   const old=date;await hop(n,[-2.900,2.500,-.2],.9,.5);g.remove(old);n.position.z=-.35;date=n;kept.forEach(b=>pop(b));say(k,['Only the date was sent, so only the date changed. The title and venue were kept.','只送出了日期，因此只有日期改變。標題和場地維持不變。']);await wait(1.600);kept.forEach(gone)}},
  {id:mei()?'list':'again',label:mei()?['Send a list without Mei','送出沒有 Mei 的清單']:['Send a list with Mei again','送出再次加入 Mei 的清單'],run:async()=>{
   const drop=mei(),a=list.find(s=>s.id_=='s1'),b=list.find(s=>s.id_=='s3'),nm=drop?'Sam Lee':'Sam',rows=[['s1','Alex'],['s3',nm,1]];if(!drop)rows.push(['s'+(++id),'Mei',1]);
   const news=rows.map(([i,n,c],j)=>{const s=at(slabOf(i,n,c?C.sun:C.mist,2.800),1.900,2.200-j*.85,2.200);s.id_=i;s.n=c&&i!='s3'?'Mei':n;s.visible=false;g.add(s);return s});
   sent.position.set(1.900,2.900,2.200);pop(sent);await Promise.all(news.map(s=>pop(s)));await wait(.7);gone(sent);
   if(drop){to(drop.rotation,{z:-.5},.7,'in');to(drop.position,{y:-1.500,z:.3},.7,'in').then(()=>g.remove(drop))}
   await hop(news[0],[1.900,3.500,-.2],.6,.2);g.remove(a);await hop(news[1],[1.900,b.position.y,-.2],.6,.2);g.remove(b);await to(news[1].position,{y:2.500},.35);
   if(news[2])await hop(news[2],[1.900,1.500,-.2],.6,.2);news.forEach(s=>s.position.z=-.35);list=news;
   say(k,drop?['Mei was not in the list, so Mei was removed. Sam moved up a place, but s3 is still s3, so the new name went to Sam.','清單沒有 Mei，因此 Mei 被移除。Sam 雖然上移一位，但 s3 仍是 s3，所以新名稱套用到 Sam。']:['Mei comes back as a new item, with a new _id. Alex and Sam were matched by theirs.','Mei 以新項目加入，因此有新的 _id。Alex 和 Sam 則按原有的 _id 配對。'])}}]}});

/* 3. Draft, public, trash */
E.push(k=>{
 const g=group(),D=[-2.600,.45,.4],P=[1.400,0,0],B=[4.700,0,.2];let where='draft',live=null,v=1;
 let p=press(at(page(),...D,.82),'save');
 const win=screen(2.500,1.700,(x)=>live?K.party(x,250,170,live):K.lost(x,250,170));win.position.set(P[0],2.350,-.4);
 const bin=group(mesh(new THREE.CylinderGeometry(.95,.72,1.500,40,1,true),mat(C.sky,.5,{side:THREE.DoubleSide}),0,.75,0),cyl(.72,.72,.06,C.ink,0,.03,0),mesh(new THREE.TorusGeometry(.95,.07,12,48),C.ink,0,1.500,0));bin.children[2].rotation.x=Math.PI/2;at(bin,...B);
 const old=[];const rack=at(group(box(1.100,.1,.7,C.ink,0,0,0,.03)),-5,.9,-1.500);rack.add(box(.16,.9,.16,C.ink,0,-.45,0,.02));
 g.add(at(plinth(1.350,.45,C.sun),D[0],0,D[2]),p,win,at(stand(1.200,1.180,.7),P[0],0,-.4),bin,rack,at(tag(['Draft','草稿'],{h:.28}),D[0],.25,1.850),at(tag(['Public copy','公開副本'],{h:.28}),P[0],.6,.1),at(tag(['Trash','回收筒'],{h:.28}),B[0],.6,1.250),at(tag(['Versions','版本'],{h:.22}),-5,.42,-1));
 const keep=async()=>{const m=mini(p.color,.9),n=at(group(m,at(tag('v'+v,{h:.17,bg:C.ink,f:C.white}),0,-.2,.1)),D[0],1.700,.4);v++;g.add(n);old.push(n);old.slice(0,-3).forEach(o=>g.remove(o));old.splice(0,old.length-3);old.forEach((o,j)=>o!=n&&to(o.position,{y:1.450+j*.98},.4));await hop(n,[-5,1.450+(old.length-1)*.98,-1.500],.9,.4)};
 return {g,demo:['-new','-back','pub','del','back'],first:['The page is a draft. Nothing is public yet.','頁面是草稿，尚未公開。'],actions:()=>where=='draft'?[
   {id:'save',label:['Save a change','儲存修改'],run:async()=>{jump(p,.25);keep();await wait(.3);p.paint(next(p.color));await wait(.8);say(k,live&&live!=p.color?['Saved. The earlier version is kept, and the public copy has not changed.','已儲存，並保留先前的版本。公開副本沒有改變。']:['Saved. The earlier version is kept, so there is a way back.','已儲存，並保留先前的版本，方便日後回到之前的內容。'])}},
   {id:'pub',label:['Publish','發佈'],run:async()=>{const m=at(mini(p.color,1.200),D[0],2,.6);g.add(m);await hop(m,[P[0],2.400,.1],.9,.9);g.remove(m);live=p.color;win.redraw();say(k,['A copy is on the website. The draft stays where it was.','網站上已有一份副本，草稿仍在原處。'])}},
   {id:'del',label:['Delete','刪除'],run:async()=>{const was=live;to(p.scale,{x:.5,y:.5,z:.5},1);await hop(p,[B[0],.75,B[2]],1,1.900);live=null;win.redraw();where='trash';say(k,was?['The page is in trash, and its public copy was taken down.','頁面已移至回收筒，公開副本亦已撤回。']:['The page is in trash. It can still be restored.','頁面已移至回收筒，仍可還原。'])}}]
  :where=='trash'?[
   {id:'back',label:['Restore','還原'],run:async()=>{to(p.scale,{x:.82,y:.82,z:.82},1);await hop(p,D,1,1.900);where='draft';say(k,['The page is a draft again, with its versions. It was not published again.','頁面變回草稿，版本亦保留，但沒有重新發佈。'])}},
   {id:'purge',label:['Purge for good','永久清除'],run:async()=>{const bits=Array.from({length:12},(_,j)=>at(ball(.07+j%3*.04,ART[j%5],0,0,0),B[0],1.600,B[2]));g.add(...bits);gone(p);old.forEach(gone);bits.forEach((b,j)=>{const a=j/12*6.283;hop(b,[B[0]+Math.cos(a)*1.500,.1,B[2]+Math.sin(a)*1.300],.9,1.200).then(()=>gone(b)).then(()=>g.remove(b))});await wait(1.200);old.length=0;where='gone';say(k,['Gone for good, along with its versions.','頁面連同所有版本已永久刪除。'])}}]
  :[{id:'new',label:['Start a new draft','建立新草稿'],run:async()=>{g.remove(p);p=press(at(page(),...D),'save');p.visible=false;g.add(p);v=1;await pop(p,.82);where='draft';say(k,['A new page, with a new uuid.','這是一個新頁面，有新的 uuid。'])}}]}});

/* 4. Roles */
E.push(k=>{
 const g=group(),R=[['viewer',['Viewer','檢視者'],[C.sky,'#8a5a3c','#2a1a16',3],[],['A viewer has an account and nothing else.','檢視者只有帳戶，沒有其他權限。']],
  ['moderator',['Moderator','審閱者'],[C.sun,'#ffd9b8','#7a3d1d',2],[1,2],['A moderator reviews: publish and delete, but not write.','審閱者負責審閱：可發佈和刪除，但不可撰寫。']],
  ['editor',['Editor','編輯者'],[C.rose,'#c98b5e',C.ink,1],[0,1,2],['An editor writes, publishes and deletes.','編輯者可撰寫、發佈和刪除。']],
  ['admin',['Admin','管理員'],[C.red,'#f3c6a0','#3a3d6b',0],[0,1,2,3],['An admin always holds every permission. The last admin cannot lose the role.','管理員永遠擁有所有權限。最後一位管理員不能失去這個角色。']]];
 const lamps=[['Write','撰寫'],['Publish','發佈'],['Delete','刪除'],['Manage users','管理使用者']].map((s,j)=>{const x=-4.200+j*2.800,off=at(tag(s,{h:.3,bg:C.deep,f:C.sd}),x,4.700,-3),on=at(tag(s,{h:.3,bg:C.sun}),x,4.700,-2.950);on.visible=false;g.add(off,on);return on});
 const ring=mesh(new THREE.TorusGeometry(1.120,.06,12,64),C.sun);ring.rotation.x=Math.PI/2;ring.visible=false;g.add(ring);
 const who=R.map(([id,n,a],j)=>{const x=-4.200+j*2.800,p=press(at(person(...a),x,.5,0,1.080),id);g.add(at(plinth(.92,.5),x,0,0),p,at(tag(n,{h:.24}),x,.28,1));return p});let cur=-1;
 const light=l=>lamps.forEach((o,j)=>{const w=l.includes(j);if(w&&!o.visible)pop(o);else if(!w)o.visible=false});
 return {g,demo:['moderator','editor','strip'],first:['Four people, four roles. The signs above light up for what each may do.','四個人，四個角色。上方亮起的牌子，就是各人可以做的事。'],actions:()=>[...R.map(([id,n,,l,s],j)=>({id,label:n,on:cur==j,run:async()=>{cur=j;ring.visible=true;ring.position.set(who[j].position.x,.53,0);jump(who[j],.3);light(l);say(k,s);await wait(.5)}})),
  ...(cur>0?[{id:'strip',label:['Take the role away','移除角色'],run:async()=>{const n=R[cur][1];light([]);jump(who[cur],.12);cur=-1;ring.visible=false;say(k,['The role is gone. The very next request is checked again, and refused.','角色已移除。下一次請求會重新檢查，並被拒絕。']);await wait(.5)}}]:[])]}});

/* 5. Publishing to several targets */
E.push(k=>{
 const g=group(),ys=[4.300,2.750,1.200],X=4.300;let broken=false,failed=false,busyId='7f3c',copy=C.rose;
 const p=at(page(),-4.900,.4,.2,.72);
 g.add(at(plinth(1.050,.4),-4.900,0,.2),p,at(tag(['Draft','草稿'],{h:.24}),-4.900,.22,1.400),at(stand(5,.9,1.100),-.7,0,.2),box(4.800,.05,.8,C.ink,-.7,.93,.2,.02));
 const gate=at(group(box(.26,2.500,.9,C.blue,-1.150,1.250,0,.1),box(.26,2.500,.9,C.blue,1.150,1.250,0,.1),box(2.560,.55,.9,C.blue,0,2.550,0,.1),at(text(['Privacy check','私隱檢查'],{h:.27,f:C.white}),0,2.550,.46)),-.9,.93,.1);g.add(gate);
 const names=[['Database','資料庫'],['Files','檔案'],['Plugin','插件']];
 const art=[group(...[0,1,2].map(j=>cyl(.36,.36,.2,j%2?C.sky:C.blue,0,.12+j*.23,0))),group(at(mini(C.sun,.7),-.12,.38,0),at(mini(C.rose,.7),.12,.34,.08)),plugin(C.rose,.42)];
 const okB=[],noB=[];ys.forEach((y,j)=>{g.add(box(3,.1,1,C.white,X,y-.62,-.2,.03),at(art[j],X-.75,y-.56,-.1),at(text(names[j],{h:.27,a:'left'}),X-.2,y-.1,.2));const a=hide(at(badge(1,.22),X+1.150,y+.35,.15)),b=hide(at(badge(0,.22),X+1.150,y+.35,.15));g.add(a,b);okB.push(a);noB.push(b)});
 const board=box(3.300,5,.12,C.sky,X,2.750,-.8,.06);g.add(board);
 const cord=at(tag(['Unplugged','已斷線'],{h:.2,bg:C.red,f:C.white}),X+.35,ys[1]-.42,.42);hide(cord);g.add(cord);
 const id=at(tag('id 7f3c',{h:.2,m:1,bg:C.ink,f:C.white}),1.200,3.050,.3);hide(id);g.add(id);
 const send=async(j,c)=>{const m=at(mini(c,.8),1.200,1.750,.3);g.add(m);const bad=j==1&&broken;await hop(m,[X-1.500,ys[j]-.1,.4],.9,.3);if(bad){pop(noB[j]);await hop(m,[2.300,.4,1.400],.6,.5)}else pop(okB[j]);await gone(m);g.remove(m);return !bad};
 return {g,demo:['-mend','cut','go','mend','retry'],first:['The draft is ready. It holds an email field that must stay private.','草稿已準備好。當中的電郵欄位必須保密。'],actions:()=>[
  {id:'go',label:['Publish','發佈'],run:async()=>{[...okB,...noB].forEach(o=>o.visible=false);id.visible=false;busyId=Math.random().toString(16).slice(2,6).padEnd(4,'0');id.set('id '+busyId);copy=p.color;
   const s=group(mini(copy,1),at(tag('email',{h:.17,m:1,bg:C.pink}),0,-.62,.02));at(s,-4.900,1.900,.9);g.add(s);await hop(s,[-2.900,1.850,.3],.8,.5);const mail=s.children[1];
   await to(s.position,{x:-.9},.8);await to(mail.position,{y:-.95,z:1.300},.35,'out');to(mail.rotation,{z:-1},.6);to(mail.position,{y:-1.700},.6,'in').then(()=>mail.visible=false);await to(s.position,{x:1.200},.8);pop(id);g.remove(s);
   const r=await Promise.all(ys.map((_,j)=>wait(j*.15).then(()=>send(j,copy))));failed=r.includes(false);
   say(k,failed?['The database and the plugin have the page. The CMS reports that the files target failed.','資料庫和插件已收到頁面。CMS 回報：檔案目標失敗。']:['The email was removed first. Then all three targets got the same snapshot.','電郵先被移除，三個目標其後收到相同的快照。'])}},
  {id:broken?'mend':'cut',label:broken?['Plug the files back in','重新接上檔案目標']:['Unplug the files','拔掉檔案目標'],run:async()=>{broken=!broken;broken?pop(cord):gone(cord);say(k,broken?['The files target is unplugged. Publish and see what happens.','檔案目標已斷線。按「發佈」，看看會怎樣。']:failed?['The files target works again. Now retry what failed.','檔案目標已恢復，可以重試剛才失敗的操作。']:['The files target works again.','檔案目標已恢復。']);await wait(.4)}},
  ...(failed?[{id:'retry',label:['Retry what failed','重試失敗的目標'],run:async()=>{noB[1].visible=false;K.jump(id,.2);const r=await send(1,copy);failed=!r;say(k,r?[`Same snapshot, same id ${busyId}. Repeating it is safe, because every target can recognise it.`,`相同的快照，相同的 id ${busyId}。重試是安全的，因為目標能認出重複的操作。`]:['It failed again, because the files are still unplugged.','再次失敗，因為檔案目標仍未接上。'])}}]:[])]}});

/* 6. The publication window and replies */
E.push(k=>{
 const g=group(),W=5.200,H=3.100,z=-.3;let day=3,live=null,n=0;
 const win=at(screen(W,H,x=>live?K.party(x,W*100,H*100,C.rose):K.lost(x,W*100,H*100)),-.5,3.500,z);
 const L=6.300,x0=-.5-L/2,px=d=>x0+d/21*L,rail=(a,b,c)=>box(px(b)-px(a),.26,.3,c,(px(a)+px(b))/2,1.300,.5,.05);
 const knob=at(group(ball(.24,C.red,0,.3,0),cyl(.05,.05,.4,C.red,0,.12,0)),px(3),1.350,.5);
 const date=d=>{const m=d<7?[4,24+d]:[5,d-6];return [`${m[1]} ${m[0]==4?'April':'May'}`,`${m[0]} 月 ${m[1]} 日`]};
 const flag=at(tag(date(3),{h:.21,bg:C.red,f:C.white}),0,.75,0);knob.add(flag);
 g.add(win,at(stand(7,1.050,.9),-.5,0,.4),rail(0,7,C.sky),rail(7,14,C.sun),rail(14,21,C.sky),knob,...[[['Too early','太早'],3.500],[['Public','公開中'],10.500],[['Ended','已結束'],17.500]].map(([s,d])=>at(text(s,{h:.25}),px(d),.72,.87)));
 const v=at(person(C.blue,'#c98b5e',C.ink,2),4.300,0,.9,.95),h=at(house(C.red),-5.300,0,-.8,.62);v.rotation.y=-.35;g.add(v,h);
 const set=d=>{day=+d;knob.position.x=px(day);flag.set(date(day));const was=live;live=day>=7&&day<14;if(was!==live)win.redraw()};set(3);
 const line=()=>say(k,live?[`On ${date(day)[0]} the page is public. Visitors can see it and reply.`,`${date(day)[1]}，頁面公開中，訪客可以瀏覽和回覆。`]:day<7?[`On ${date(day)[0]} it is too early. Visitors see “page not found”.`,`${date(day)[1]}，時間未到，訪客會看到「找不到頁面」。`]:[`On ${date(day)[0]} the page has ended. Visitors see “page not found” again.`,`${date(day)[1]}，頁面已結束，訪客再次看到「找不到頁面」。`]);
 const glide=async d=>{const a=day;await run(1.300,q=>{const x=Math.round(a+(d-a)*q);if(x!=day)set(x)});set(d);line()};
 return {g,demo:['open','reply','late'],first:['On 27 April it is too early. Visitors see “page not found”.','4 月 27 日，時間未到，訪客會看到「找不到頁面」。'],
  slider:()=>({min:0,max:20,value:day,label:['Date: '+date(day)[0],'日期：'+date(day)[1]],set:d=>{set(d);line()}}),actions:()=>[
  ...(live?[{id:'reply',label:['Reply “Yes!”','回覆「會！」'],run:async()=>{const m=at(tag(['Yes!','會！'],{h:.26,bg:C.sun}),4.300,2.500,1);m.visible=false;g.add(m);jump(v,.25);await pop(m);await hop(m,[.4,3.500,.4],.8,.6);jump(win,.06);await hop(m,[-5.300,2.600,.4],1,.8);await gone(m);g.remove(m);
    const d=at(mini(C.sun,.75),-5.300+(n%3-1)*.45,2.250+(n%3)*.02,.2+n%3*.05);d.visible=false;g.add(d);n++;if(n>3)g.remove(g.children.find(o=>o.old&&o!=d));d.old=1;await pop(d,.75);say(k,['The site stored the reply, and the CMS made a draft from it. A reply is never published.','網站儲存了回覆，CMS 再據此建立草稿。回覆永遠不會發佈。'])}}]:[{id:'open',label:['Go to 4 May','前往 5 月 4 日'],run:()=>glide(10)}]),
  ...(day<14?[{id:'late',label:['Go to 11 May','前往 5 月 11 日'],run:()=>glide(17)}]:[])]}});

/* 7. A plugin asks, an admin decides */
E.push(k=>{
 const g=group(),Q=[['events',['Manage events','管理活動']],['publish',['Publish pages','發佈頁面']],['guests',['Read guests','讀取賓客資料']]],ok=[1,0,0];
 g.add(at(box(5,3.900,.2,C.white,0,0,0,.14),-1.500,2.900,-.7),at(text(['I would like to…','我想要…'],{h:.42}),-1.500,4.350,-.58),box(.16,1.200,.3,C.ink,-3.400,.6,-.7),box(.16,1.200,.3,C.ink,.4,.6,-.7));
 const rows=Q.map(([id,s],j)=>{const y=3.550-j*.95,yes=at(badge(1,.27),1.850,0,.18),no=at(badge(0,.27),1.850,0,.18),q=press(at(group(box(4.500,.78,.12,C.mist,0,0,0,.05),at(text(s,{h:.33,a:'left'}),-2,0,.08),yes,no),-1.500,y,-.5),id);yes.visible=!!ok[j];no.visible=!ok[j];g.add(q);return [yes,no]});
 const p=at(plugin(C.sun,1.250),3.600,.3,.3),ad=at(person(C.blue,'#f3c6a0','#3a3d6b',0),-5.300,0,.4,1.050);ad.rotation.y=.3;g.add(at(plinth(1.350,.3),3.600,0,.3),p,ad,at(tag(['Plugin','插件'],{h:.24}),3,.2,1.750),at(tag(['Admin','管理員'],{h:.24}),-5.300,.24,1.250));
 const no=hide(at(tag(['Refused','拒絕'],{h:.32,bg:C.ink,f:C.white}),3.600,3.700,.5));
 const card=hide(at(group(box(2.900,1.550,.1,C.white,0,0,0,.05),at(text(['Guest','賓客'],{h:.26}),0,.5,.06),at(text(['Name','姓名'],{h:.22,a:'left',f:C.blue}),-1.250,.08,.06),at(text('***',{h:.34,a:'left'}),.1,.04,.06),at(text(['Email','電郵'],{h:.22,a:'left',f:C.blue}),-1.250,-.4,.06),at(text('***',{h:.34,a:'left'}),.1,-.44,.06)),3.600,3.900,.4));g.add(no,card);
 return {g,demo:['-guests','read','guests','read:read2'],first:['The admin has approved one request so far. The other two are still refused.','管理員至今只批准了一項要求，其餘兩項仍被拒絕。'],actions:()=>[...Q.map(([id,s],j)=>({id,label:s,on:!!ok[j],toggle:1,run:async()=>{ok[j]^=1;jump(ad,.15);const [y,n]=rows[j];(ok[j]?n:y).visible=false;await pop(ok[j]?y:n);no.visible=false;card.visible=false;
    say(k,ok[j]?[`Approved: ${s[0].toLowerCase()}. This changes nothing about the other requests.`,`已批准：${s[1]}。其他要求不受影響。`]:[`Withdrawn: ${s[0].toLowerCase()}. The plugin’s access stops.`,`已撤回：${s[1]}。插件的存取隨即停止。`])}})),
  {id:'read',label:['Let the plugin open a guest','讓插件開啟賓客頁面'],main:1,run:async()=>{no.visible=card.visible=false;jump(p,.3);await wait(.4);if(ok[2]){await pop(card);say(k,['Approved, so the page opens. Personal details still arrive as stars, because showing them needs its own approval.','已獲批准，因此可以開啟頁面。個人資料仍以星號顯示，因為顯示真實資料須另行批准。'])}else{await pop(no);say(k,['Refused. The plugin asked to read guests, but nobody approved it.','被拒絕。插件要求讀取賓客資料，但未獲批准。'])}}}]}});

/* 8. Replication */
E.push(k=>{
 const g=group(),X=3.700;let own=15,cop=15,c=C.sun;
 const side=(x,roof,s)=>{const m=at(mini(C.sun,1.500),x,4,.2),r=at(tag(['Revision 15','修訂號 15'],{h:.24,bg:C.ink,f:C.white}),x,5.050,.2);g.add(at(house(roof,s),x,0,-.4,1.020),m,r);return {m,r}};
 const A=side(-X,C.red,['Owner','來源']),B=side(X,C.blue,['Copy','複本']);
 const rev=(s,n)=>{s.r.set([`Revision ${n}`,`修訂號 ${n}`]);K.pop(s.r)};
 g.add(box(3.600,.06,.5,C.white,0,.03,.4,.02));
 const yes=hide(at(badge(1,.42),-X+1.500,3.900,.5)),no=hide(at(badge(0,.42),-X+1.500,3.900,.5));g.add(yes,no);
 return {g,demo:['-sync','copy','own','copy:copy2','sync'],first:['Both CMSs hold revision 15 of the same page.','兩個 CMS 都有同一頁面的修訂號 15。'],actions:()=>[
  {id:'copy',label:['Edit the copy','修改複本'],run:async()=>{yes.visible=no.visible=false;const fresh=own==cop,nc=next(c);jump(B.m,.3);await wait(.2);B.m.paint(nc);await wait(.4);
   const t=at(tag([`Based on ${cop}`,`依據 ${cop}`],{h:.27,bg:C.sun}),X-1,3.400,1);t.visible=false;g.add(t);await pop(t);await hop(t,[-X+1.900,3.200,1],1.100,.9);
   if(fresh){pop(yes);own++;c=nc;A.m.paint(c);rev(A,own);await gone(t);await wait(.4);cop=own;rev(B,cop);say(k,[`The owner still had revision ${own-1}, so the edit was accepted. Both now have revision ${own}.`,`來源仍是修訂號 ${own-1}，因此接受了修改。雙方現在都是修訂號 ${own}。`])}
   else{pop(no);await hop(t,[0,.5,1.600],.7,.6);await gone(t);say(k,[`Refused. The edit was based on ${cop}, but the owner is at ${own}. Compare the two before trying again.`,`被拒絕。修改依據修訂號 ${cop}，但來源已是 ${own}。須先比較兩者，再作嘗試。`])}g.remove(t)}},
  {id:'own',label:['Edit the original','修改來源頁面'],run:async()=>{yes.visible=no.visible=false;jump(A.m,.3);await wait(.2);c=next(next(c));A.m.paint(c);own++;rev(A,own);say(k,[`The owner is at revision ${own}. The copy has not caught up yet.`,`來源已是修訂號 ${own}，複本尚未更新。`]);await wait(.5)}},
  ...(cop<own?[{id:'sync',label:['Compare and catch up','比較並更新複本'],run:async()=>{yes.visible=no.visible=false;const m=at(mini(c,1),-X,3.900,.8);g.add(m);await hop(m,[X,3.900,.8],1.200,.9);g.remove(m);B.m.paint(c);cop=own;rev(B,cop);say(k,[`The copy now has revision ${cop}, so its next edit can be accepted.`,`複本現在是修訂號 ${cop}，下一次修改便可獲接受。`])}}]:[])]}});

/* 9. Six optional features */
E.push(k=>{
 const g=group(),icon=[
  ()=>group(at(person(C.rose,'#ffd9b8','#7a3d1d',2,.42),-.24,-.45,-.1),at(person(C.blue,'#c98b5e',C.ink,0,.42),.24,-.45,.1)),
  ()=>{const t=K.picture(100,76,x=>{K.rr(x,0,0,100,76,8,C.sky);x.fillStyle=C.sun;x.beginPath();x.arc(72,22,10,0,7);x.fill();x.fillStyle=C.blue;x.beginPath();x.moveTo(0,76);x.lineTo(34,30);x.lineTo(58,58);x.lineTo(74,44);x.lineTo(100,70);x.lineTo(100,76);x.fill()},4),p=K.flat(t,.9,.68);p.position.z=.045;return group(box(1,.78,.08,C.ink,0,0,0,.04),p)},
  ()=>{const r=mesh(new THREE.TorusGeometry(.27,.075,16,40),C.blue,-.08,.1,0),h=cyl(.07,.07,.42,C.ink,.24,-.24,0,18);h.rotation.z=Math.PI/4;return group(r,h)},
  ()=>group(...[0,1,2,3,4].map(j=>cyl(.32,.32,.1,j%2?C.gold:C.sun,(j%2)*.04,-.3+j*.13,0))),
  ()=>{const f=cyl(.42,.42,.12,C.red,0,0,0);f.rotation.x=Math.PI/2;const a=box(.06,.3,.04,C.white,0,.13,.08,.015),b=box(.06,.22,.04,C.white,.07,-.05,.08,.015);b.rotation.z=.95;return group(f,a,b)},
  ()=>group(box(.72,.88,.12,C.ink,0,0,0,.05),...[.22,0,-.22].map((y,j)=>box(j==2?.32:.48,.07,.03,C.white,j==2?-.08:0,y,.07,.01)))];
 const N=[['accounts',['Sub-accounts','子帳戶'],['Several people share one login. Each has their own permissions, and the login alone is not enough.','多人共用一個登入帳戶。各人有自己的權限，單憑共用登入並不足夠。']],
  ['media',['Media','媒體'],['Uploaded files each get their own address, and risky file types are refused.','每個上載的檔案都有自己的網址，有風險的檔案類型會被拒絕。']],
  ['search',['Search','搜尋'],['Finds drafts by their words and tags, but only the pages you may read.','按文字和標籤尋找草稿，但只限你有權讀取的頁面。']],
  ['credits',['Credits','點數'],['A CMS can charge for what plugins do. If the work fails, the credits go back.','CMS 可以就插件的動作收費。如果工作失敗，點數便會退回。']],
  ['work',['Background work','背景工作'],['Long work runs later, so nobody waits. Permission is checked again before it starts.','需時較長的工作稍後執行，無須等候。開始之前，會再次檢查權限。']],
  ['audit',['Audit log','審計日誌'],['Records who did what, and when. Not even an admin can edit it.','記錄誰在何時做了甚麼，連管理員也不能更改。']]];
 const glass=mat(C.white,.05,{transparent:true,opacity:.16,depthWrite:false}),lidC=mat(C.ink,.5);let cur=-1;
 const S=N.map(([id,n],j)=>{const back=j>2,x=(j%3-1)*3.900,z=back?-2.100:.9,h=back?2.900:.6,i=at(icon[j](),x,h+.78,z),pane=box(1.500,1.500,1.400,glass,x,h+.78,z,.03);pane.castShadow=false;
  const lid=box(1.560,.08,1.460,lidC,x,h+1.560,z,.03),glow=mesh(new THREE.BoxGeometry(1.340,.02,1.240),mat(C.sun,.5),x,h+.045,z);glow.visible=false;const q=press(group(box(1.700,h,1.600,C.white,x,h/2,z,.03),box(1.740,.07,1.640,C.ink,x,.035,z,.01),pane,lid,i,glow,at(tag(n,{h:.22}),x,h-.28,z+.86)),id);g.add(q);return {i,lid,glow,y:h}});
 return {g,demo:N.map(n=>n[0]),first:['Six glass cases. Pick one to open it.','六個玻璃展櫃，選擇一個打開。'],
  tick:(dt,t)=>S.forEach((s,j)=>{s.i.rotation.y+=((j==cur?t*1.200%6.283:Math.sin(t*.7+j)*.35)-s.i.rotation.y)*(j==cur?1:Math.min(1,dt*3))}),
  actions:()=>N.map(([id,n,s],j)=>({id,label:n,on:cur==j,run:async()=>{const o=S[cur];if(o){o.glow.visible=false;to(o.i.position,{y:o.y+.78},.4);to(o.lid.position,{y:o.y+1.560},.4)}cur=j;const q=S[j];q.glow.visible=true;to(q.lid.position,{y:q.y+2.500},.5,'back');say(k,s);await to(q.i.position,{y:q.y+1.450},.6,'back')}}))}});

return E.map((f,k)=>f(k));
}
