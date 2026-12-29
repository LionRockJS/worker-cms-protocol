// The building, the light, the walk through it and the card.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {UI,HALLS} from './content.js';
import {VOICE} from './narration.js';
import * as K from './kit.js';
import {build} from './halls.js';
const {C,box,cyl,group,text,at,tr,calm,mat,mesh}=K,$=i=>document.getElementById(i);

const L=15,W=16,H=6.400,DOOR=2.200,DH=4.300,N=HALLS.length,side=k=>k%2?-1:1,mid=k=>-(k+.5)*L; // hall k runs from z=-k*L to -(k+1)*L
const fonts=()=>Promise.all(['800 40px Gabarito','700 40px Gabarito','600 40px "Red Hat Mono"',...(zh()?['700 40px "Noto Sans HK"','800 40px "Noto Sans HK"']:[])].map(f=>document.fonts.load(f,zh()?JSON.stringify(HALLS)+ZHWORDS:'Aa').catch(()=>{})));
const ZHWORDS='頁面訪客看到的畫已儲存場地送出保留草稿公開副本回收筒版檢視者審閱編輯管理員撰寫發佈刪除使用私隱查資料庫檔案插件斷線會太早中結束找不活動取賓我想要…姓名電郵拒絕來源複修訂號依據子帳戶媒體搜尋點數背景工作計日誌大堂月晚春1234567890，。「」';
let lang='en';const zh=()=>lang!='en';

/* ---------- scene and light ---------- */
const cv=$('view'),R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.080;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,1,.1,220);cam.rotation.order='YXZ';
scene.fog=new THREE.Fog('#e3e9ff',38,150);
{const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#5d8bff');g.addColorStop(.5,'#cfe0ff');g.addColorStop(1,'#ffffff');x.fillStyle=g;x.fillRect(0,0,4,256);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;scene.background=t}
{const p=new THREE.PMREMGenerator(R);scene.environment=p.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.42;p.dispose()}
scene.add(new THREE.HemisphereLight('#ffffff','#f1eaf6',1.900));
const sun=new THREE.DirectionalLight('#fff3dc',2.500),sunDir=new THREE.Vector3(-.34,1,.3).normalize();sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:60});sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;sun.shadow.radius=3;scene.add(sun,sun.target);
// the shadow follows the visitor in whole shadow pixels, so its edges stay still
const sx=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),sunDir).normalize(),sy=new THREE.Vector3().crossVectors(sunDir,sx),px=38/2048;
function follow(z){const t=sun.target.position.set(0,0,z),a=Math.round(t.dot(sx)/px)*px,b=Math.round(t.dot(sy)/px)*px,c=t.dot(sunDir);t.copy(sx).multiplyScalar(a).addScaledVector(sy,b).addScaledVector(sunDir,c);sun.position.copy(t).addScaledVector(sunDir,30)}

/* ---------- the building ---------- */
const wall='#f7f6fb',floor=(()=>{
 const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');x.fillStyle='#ece9f2';x.fillRect(0,0,1024,1024);let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
 for(let i=0;i<2600;i++){const a=rnd()*1024,b=rnd()*1024,r=2+rnd()**4*9,n=5+(rnd()*3|0);x.fillStyle=['#ffffff','#d6d3e2','#c9c7da','#ffffff','#dcd9e8',C.sd,'#f7a9bd','#f3d777','#bdbad0','#ffffff'][rnd()*10|0];for(const [ox,oy] of [[0,0],[1024,0],[0,1024],[-1024,0],[0,-1024]]){const q=s;x.beginPath();for(let k=0;k<n;k++){const t=k/n*6.283,u=r*(.6+rnd()*.5);x.lineTo(a+ox+Math.cos(t)*u,b+oy+Math.sin(t)*u)}x.fill();s=q}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(W/4,N*L/4);t.anisotropy=8;
 const m=mesh(new THREE.PlaneGeometry(W,N*L),new THREE.MeshStandardMaterial({map:t,roughness:.38}),0,0,-N*L/2);m.rotation.x=-Math.PI/2;m.castShadow=false;return m})();
scene.add(floor);
let still=group();const block=(w,h,d,c,x,y,z)=>still.add(mesh(new THREE.BoxGeometry(w,h,d),mat(c,.9),x,y,z)),laid=()=>{scene.add(K.bake(still));still=group()};
HALLS.forEach((o,k)=>{const s=side(k),z=mid(k);
 block(.4,H,L,o.c,s*(W/2+.2),H/2,z);block(.4,H,L,wall,-s*(W/2+.2),H/2,z);
 for(const q of [-1,1])block(.06,.22,L,C.ink,q*(W/2-.03),.11,z);
 // the rule of the hall, on the wall opposite the exhibit
 const r=at(text(o.r,{h:.62,w:9.500}),-s*(W/2-.02),3.500,z);r.rotation.y=s*Math.PI/2;still.add(r);
 const b=group(box(3,.16,.8,C.sun,0,.5,0,.05),box(.16,.44,.7,C.ink,-1.100,.22,0,.02),box(.16,.44,.7,C.ink,1.100,.22,0,.02));at(b,-s*6.700,0,z);b.rotation.y=Math.PI/2;still.add(b);
 // rope in front of the exhibit
 for(let j=0;j<3;j++){const pz=z-5.300+j*5.300;still.add(cyl(.04,.04,.34,C.ink,s*1.750,.17,pz,12),cyl(.15,.17,.05,C.ink,s*1.750,.025,pz,20),K.ball(.07,C.sun,s*1.750,.37,pz));
  if(j<2)still.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(s*1.750,.31,pz),new THREE.Vector3(s*1.750,.12,pz+2.650),new THREE.Vector3(s*1.750,.31,pz+5.300)),12,.028,6),C.red))}
 laid()});
for(let k=0;k<=N;k++){const z=-k*L,open=k>0&&k<N,c=open?HALLS[k].c:wall,f=c==C.blue||c==C.red?C.white:C.ink;
 if(!open){block(W,H,.4,k?C.sun:c,0,H/2,z+(k?-.2:.2));continue}
 const w=W/2-DOOR;for(const q of [-1,1]){block(w,H,.3,c,q*(DOOR+w/2),H/2,z+.1);block(w,H,.2,wall,q*(DOOR+w/2),H/2,z-.15);block(.14,DH,.62,C.ink,q*(DOOR-.07),DH/2,z)}
 block(DOOR*2,H-DH,.3,c,0,DH+(H-DH)/2,z+.1);block(DOOR*2,H-DH,.2,wall,0,DH+(H-DH)/2,z-.15);block(DOOR*2,.14,.62,C.ink,0,DH-.07,z);
 still.add(at(text(HALLS[k].t,{h:.62,f}),0,5.350,z+.27));const back=at(text(HALLS[k-1].t,{h:.62}),0,5.350,z-.27);back.rotation.y=Math.PI;still.add(back);laid()}
laid();
still.add(at(text(['See you on the web','網上再見'],{h:1.100}),0,4,-N*L+.03));
{const cast=[at(K.house(C.red),-5,0,0,.95),at(K.plugin(C.rose,1.050),-2.100,0,.3),at(K.page(),0,0,.5,.85),at(K.plugin(C.blue,1.050),2.100,0,.3),at(K.person(C.red,'#f3c6a0','#3a3d6b',1),4.200,0,.3),at(K.person(C.blue,'#8a5a3c','#2a1a16',3),5.800,0,.3)];const g=group(...cast);g.position.set(-1.700,0,-N*L+1.200);g.scale.setScalar(.7);still.add(g)}
{const n=N*6,b=new THREE.InstancedMesh(new THREE.BoxGeometry(W+.8,.34,.16),mat(wall,.9),n),m=new THREE.Matrix4();for(let i=0;i<n;i++)b.setMatrixAt(i,m.makeTranslation(0,H-.17,-(i+.5)*L/6));b.castShadow=true;scene.add(b);
 for(const x of [-4,0,4])block(.16,.3,N*L,wall,x,H-.16,-N*L/2);laid()}

/* ---------- exhibits, a few visitors, and the page that shows you around ---------- */
const said=[],shows=build((k,s)=>{said[k]=s;if(k==cur)$('said').textContent=tr(s)});
shows.forEach((e,k)=>{said[k]=e.first;e.g.position.set(side(k)*4.600,0,mid(k));e.g.rotation.y=-side(k)*Math.PI/2;scene.add(e.g)});
[[0,C.red,'#c98b5e',C.ink,1],[2,C.blue,'#ffd9b8','#7a3d1d',2],[4,C.rose,'#8a5a3c','#2a1a16',3],[6,C.sun,'#f3c6a0','#3a3d6b',0],[8,C.red,'#ffd9b8','#7a3d1d',2]].forEach(([k,a,b,c,d])=>{const s=side(k),p=at(K.person(a,b,c,d,.68),s*1.200,0,mid(k)+5);p.rotation.y=s*(Math.PI/2+.5);scene.add(p)});
const guide=K.page();guide.scale.setScalar(.38);scene.add(guide);
const spot=k=>new THREE.Vector3(side(k)*.700,0,mid(k)+side(k)*3.200);

/* ---------- walking ---------- */
const me={p:new THREE.Vector3(1.200,1.700,-.7),yaw:.1,pitch:-.02};
let cur=0,entered=false,fly=null,goal=null,touring=0,busy=false,shift={x:0,y:0};
const dirOf=(a,b)=>new THREE.Vector3().subVectors(b,a).normalize();
const face=d=>{me.yaw=Math.atan2(-d.x,-d.z);me.pitch=Math.asin(Math.max(-1,Math.min(1,d.y)))};
const stop=k=>new THREE.Vector3(-side(k)*(cam.aspect<.9?6.200:5),1.750,mid(k)+.4),look=k=>new THREE.Vector3(side(k)*4.600,2.550,mid(k));
function go(k){
 if(!entered)enter();goal=null;const a=me.p.clone(),b=stop(k),here=at_(a.z),pts=[a];
 if(here!=k){const f=k>here?1:-1;for(let i=here;i!=k;i+=f){const z=-(f>0?i+1:i)*L;pts.push(new THREE.Vector3(0,1.750,z+f*1.400),new THREE.Vector3(0,1.750,z-f*1.400))}}
 pts.push(b);
 const g=spot(k),steps=Math.min(8,Math.max(1,Math.round(guide.position.distanceTo(g)/2.200))),from=guide.position.clone();
 const via=here==k||from.distanceTo(g)<3?[from,g]:[from,...pts.slice(1,-1).map(p=>new THREE.Vector3(p.x,0,p.z)),g],walk=new THREE.CatmullRomCurve3(via,false,'catmullrom',.2);
 if(calm){$('fade').style.opacity=1;setTimeout(()=>{me.p.copy(b);face(dirOf(b,look(k)));guide.position.copy(g);$('fade').style.opacity=0},220);return K.wait(1.500)}
 const curve=new THREE.CatmullRomCurve3(pts,false,'catmullrom',.35),len=curve.getLength(),d=Math.min(9,Math.max(1.200,1.600+len/6.500)),v0=new THREE.Vector3(0,0,-1).applyEuler(cam.rotation);
 return new Promise(done=>{fly?.done();fly={t:0,d,curve,v0,k,done,walk,steps:steps*2,moved:from.distanceTo(g)>.5}})}
const at_=z=>Math.max(0,Math.min(N-1,Math.floor(-z/L)));
const smooth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
function flying(dt){
 const f=fly;f.t=Math.min(f.d,f.t+dt);const p=f.t/f.d,u=smooth(0,1,p);f.curve.getPointAt(u,me.p);me.p.y=1.750+Math.sin(u*f.curve.getLength()*2.100)*.018;
 const ahead=f.curve.getPointAt(Math.min(1,u+.08)),d=ahead.distanceTo(me.p)>.05?dirOf(me.p,ahead):f.v0.clone();d.y=0;
 const w=smooth(.5,.97,p),v=f.v0.clone().lerp(d,smooth(0,.35,p)).lerp(dirOf(me.p,look(f.k)),w);if(v.lengthSq()>.001)face(v.normalize());
 if(f.moved){const q=Math.min(1,p*1.150),e=smooth(0,1,q);f.walk.getPointAt(e,guide.position);const n=f.walk.getPointAt(Math.min(1,e+.02));if(q<1){guide.position.y=Math.abs(Math.sin(e*f.steps*Math.PI))*.38;guide.rotation.y=Math.atan2(n.x-guide.position.x,n.z-guide.position.z)}}
 if(p==1){fly=null;f.done()}}
// walls, doors and ropes
function clear(x,z){if(z>-.6||z<-N*L+3)return false;const k=at_(z),q=-z-k*L,near=(q<.65&&k>0)||(q>L-.65&&k<N-1);if(near)return Math.abs(x)<DOOR-.45;return side(k)*x<1.300&&side(k)*x>-W/2+.7&&!(Math.abs(z-mid(k))<1.900&&side(k)*x<-5.700)}
const keys=new Set();
function walking(dt){
 let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0),r=(keys.has('d')?1:0)-(keys.has('a')?1:0),turn=(keys.has('arrowleft')?1:0)-(keys.has('arrowright')?1:0);me.yaw+=turn*1.700*dt;
 let dx=0,dz=0;const v=dt*4.200;
 if(f||r){goal=null;const n=Math.hypot(f,r);dx=(-Math.sin(me.yaw)*f+Math.cos(me.yaw)*r)/n*v;dz=(-Math.cos(me.yaw)*f-Math.sin(me.yaw)*r)/n*v}
 else if(goal){const a=goal.x-me.p.x,b=goal.z-me.p.z,n=Math.hypot(a,b);if(n<.12)goal=null;else{dx=a/n*Math.min(v,n);dz=b/n*Math.min(v,n)}}
 const {x,z}=me.p;if(clear(x+dx,z+dz)){me.p.x+=dx;me.p.z+=dz}else if(clear(x+dx,z)&&Math.abs(dx)>.002)me.p.x+=dx;else if(clear(x,z+dz)&&Math.abs(dz)>.002)me.p.z+=dz;else goal=null;
 if(!clear(me.p.x,me.p.z)&&!clear(x+dx,z+dz)&&(f||r)){const c=at_(z);me.p.x+=(-side(c)*2-me.p.x)*Math.min(1,dt*3)}}

/* ---------- the card ---------- */
function acts(){
 const e=shows[cur],had=document.activeElement?.dataset?.act,place=[...$('acts').children].indexOf(document.activeElement),list=e.actions();
 $('acts').replaceChildren(...list.map((a,i)=>{const b=document.createElement('button'),sel=a.on!=null;b.dataset.act=a.id;b.textContent=tr(a.label);b.className='btn '+(sel?(a.on?'bg-cobalt text-white hover:bg-cobalt-deep':'bg-mist hover:bg-sky'):(a.main||(!list.some(x=>x.main)&&i==0)||a.id=='strip'?'bg-sun hover:bg-[#ffdb57]':'bg-mist hover:bg-sky'));if(sel)b.setAttribute('aria-pressed',a.on);
  if(a.toggle){b.textContent=(a.on?'✓ ':'')+tr(a.label)}
  b.onclick=()=>{halt();act(a.id)};return b}));
 if(had)($('acts').querySelector(`[data-act="${had}"]`)||$('acts').children[place]||$('acts').lastElementChild)?.focus();
 const s=e.slider?.();$('slide').hidden=!s;if(s){$('s-label').textContent=tr(s.label);Object.assign($('s-in'),{min:s.min,max:s.max,value:s.value});$('s-in').oninput=v=>{halt();if(busy)return;s.set(+v.target.value);acts()}}}
async function act(id){
 const e=shows[cur],a=e.actions().find(x=>x.id==id);if(busy||!a)return;busy=true;$('acts').style.opacity=.55;
 try{await a.run()}finally{busy=false;$('acts').style.opacity='';acts()}}
function card(){
 const o=HALLS[cur];$('c-title').textContent=tr(o.t);$('c-text').textContent=tr(o.d);$('said').textContent=tr(said[cur]);$('read').textContent=tr(o.l);$('read').href=tr(o.u);$('card').scrollTop=0;acts();
 [...$('plan').children].forEach((b,k)=>{b.setAttribute('aria-current',k==cur);b.firstChild.className='block rounded-full transition-all '+(k==cur?'h-5 w-5 ring-3 ring-ink':'h-4 w-4')});
 $('prev').style.visibility=cur?'':'hidden';$('next').style.visibility=cur<N-1?'':'hidden'}
$('plan').append(...HALLS.map((o,k)=>{const b=document.createElement('button'),d=document.createElement('span');b.className='grid h-11 min-w-0 flex-1 place-items-center rounded-full';d.style.background=o.c;b.append(d);b.onclick=()=>{halt();go(k)};return b}));
function enter(){entered=true;$('intro').hidden=true;$('card').hidden=false;$('home').classList.remove('invisible');card();sized()}
function playing(){$('mute').hidden=!touring;$('mute').title=tr(au.muted?UI.unmute:UI.mute);$('mute').setAttribute('aria-label',$('mute').title);$('mute-i').setAttribute('d',au.muted?'M16 9.500l5 5M21 9.500l-5 5':'M15.500 8.500a5 5 0 0 1 0 7M18 5.500a9 9 0 0 1 0 13');$('play').setAttribute('aria-label',tr(touring?UI.pause:UI.play));$('play').title=tr(touring?UI.pause:UI.play);$('play-i').setAttribute('d',touring?'M6 4h4.500v16H6zM13.500 4H18v16h-4.500z':'M7 4v16l13-8z')}
const halt=()=>{if(touring){touring=0;au.pause();playing()}};
const rest=async(s,id)=>{const end=performance.now()+s*1000;while(performance.now()<end&&touring==id)await K.wait(.05)};
const reading=s=>zh()?tr(s).length*.17:tr(s).length*.052;

/* the voice: one recording per language, played line by line. Without it the tour waits as long as reading takes */
const au=new Audio(),tapes={};let held=false,taped='';
async function tune(){
 const l=lang;au.pause();au.removeAttribute('src');taped='';
 try{const u=await(tapes[l]||=fetch(zh()?'narration-zh-hant.mp3':'narration.mp3').then(r=>r.ok?r.blob():Promise.reject(r.status)).then(b=>URL.createObjectURL(b)));if(l==lang){au.src=u;taped=l}}catch{delete tapes[l]}}
async function tell(key,id){ // true once the line was heard; a language switch starts the line again
 for(;;){
  const l=lang,[,from,till]=VOICE[key][zh()?1:0],end=performance.now()+3000;
  while(!(taped==l&&au.readyState)&&lang==l&&performance.now()<end&&touring==id)await K.wait(.05);
  if(touring!=id)return false;if(lang!=l)continue;if(taped!=l||!au.readyState)return false;
  try{au.currentTime=from;await au.play()}catch{if(lang!=l)continue;return false}
  while(touring==id&&lang==l&&au.currentTime<till&&(held||!au.paused))await K.wait(.03);
  if(touring!=id)return false;au.pause();if(lang==l)return true}}
document.addEventListener('visibilitychange',async()=>{if(document.hidden){held=!au.paused;au.pause()}else if(held){if(touring)await au.play().catch(()=>{});held=false}});

async function tour(k,hello){
 const id=touring=performance.now();playing();
 for(;k<N&&touring==id;k++){
  const there=go(k),walk=fly?.d||0;
  if(hello){await tell('hi',id);hello=false}else await rest(walk-1.200,id);
  await there;if(touring!=id)return;if(!await tell(''+k,id))await rest(1+reading(HALLS[k].d),id);await rest(.5,id);
  for(const step of shows[k].demo){
   const quiet=step[0]=='-',[a,line=a]=step.replace('-','').split(':');while(busy)await K.wait(.1);if(touring!=id)return;
   const b=shows[k].actions().find(x=>x.id==a);if(!b||(b.toggle&&b.on!=quiet))continue;
   if(quiet){await act(a);continue}
   const heard=tell(k+'.'+line,id);await rest(.5,id);if(touring!=id)return;await act(a);if(!await heard)await rest(1+reading(said[k]),id);await rest(.7,id)}}
 if(touring!=id)return;$('said').textContent=VOICE.bye[zh()?1:0][0];if(!await tell('bye',id))await rest(6,id);if(touring==id)halt()}

/* ---------- language ---------- */
async function speak(l){
 lang=l;document.documentElement.lang=zh()?'zh-Hant':'en';
 if(zh()&&!$('hk')){const f=document.createElement('link');f.id='hk';f.rel='stylesheet';f.href='https://fonts.googleapis.com/css2?family=Noto+Sans+HK:wght@500;700;900&display=swap';const ok=new Promise(r=>{f.onload=f.onerror=r});document.head.append(f);await ok}
 K.setZh(zh());document.title=tr(UI.name);words();tune();fonts().then(()=>K.setZh(zh()))}
function words(){
 $('i-title').textContent=$('home').textContent=tr(UI.name);$('i-text').textContent=tr(UI.intro);$('i-help').textContent=tr(matchMedia('(pointer:coarse)').matches?UI.helpTouch:UI.help);
 $('tour').textContent=tr(UI.tour);$('tour').disabled=false;$('free').textContent=tr(UI.free);$('free').hidden=false;$('home').title=tr(UI.home);cv.setAttribute('aria-label',tr(UI.view));
 $('prev').setAttribute('aria-label',tr(UI.prev));$('next').setAttribute('aria-label',tr(UI.next));[...$('plan').children].forEach((b,k)=>{b.setAttribute('aria-label',tr(HALLS[k].t));b.title=tr(HALLS[k].t)});
 $('lang').textContent=zh()?'English':'繁體中文';$('lang').lang=zh()?'en':'zh-Hant';playing();if(entered)card()}
const wanted=()=>{const h=location.hash.slice(1);return h=='en'||h=='zh-hant'?h:/^zh/i.test(navigator.language)?'zh-hant':'en'};
$('lang').onclick=()=>{location.hash=zh()?'en':'zh-hant'};
addEventListener('hashchange',()=>{if(wanted()!=lang)speak(wanted())});

/* ---------- controls ---------- */
$('tour').onclick=()=>tour(0,true);$('mute').onclick=()=>{au.muted=!au.muted;playing()};$('free').onclick=()=>go(0);
$('prev').onclick=()=>{halt();go(Math.max(0,(fly?.k??cur)-1))};$('next').onclick=()=>{halt();go(Math.min(N-1,(fly?.k??cur)+1))};
$('play').onclick=()=>touring?halt():tour(fly?.k??cur);
$('home').onclick=()=>{halt();fly?.done();fly=goal=null;entered=false;$('intro').hidden=false;$('card').hidden=true;$('home').classList.add('invisible');lobby();sized()};
const typing=e=>e.target.tagName=='INPUT'||e.metaKey||e.ctrlKey||e.altKey;
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(typing(e)||!/^(w|a|s|d|arrow(up|down|left|right))$/.test(k)||!cvReady)return;e.preventDefault();keys.add(k);halt();if(fly){fly.done();fly=null}if(!entered)enter()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
const ray=new THREE.Raycaster(),hit=e=>{const r=cv.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
 for(const h of ray.intersectObjects([floor,shows[cur].g],true)){if(h.object==floor)return {floor:h.point};let o=h.object,v=true;for(let q=o;q;q=q.parent)v&&=q.visible;if(!v)continue;for(;o;o=o.parent)if(o.userData.press)return {press:o.userData.press};return {}}return {}};
let drag=null,cvReady=false;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,far:0}};
cv.onpointermove=e=>{if(!drag){if(e.pointerType=='mouse'&&entered&&!fly){const h=hit(e);cv.style.cursor=h.press?'pointer':h.floor?'crosshair':'grab'}return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.far+=Math.abs(dx)+Math.abs(dy);if(drag.far<6||!cvReady)return;halt();if(fly){fly.done();fly=null}
 const s=.0042;me.yaw+=dx*s;me.pitch=Math.max(-.9,Math.min(.9,me.pitch+dy*s))};
cv.onpointerup=e=>{const d=drag;drag=null;if(!d||d.far>=6||!cvReady)return;if(!entered)return;halt();const h=hit(e);if(h.press)act(h.press);else if(h.floor&&!fly)goal=h.floor};
cv.onpointercancel=()=>{drag=null};

/* ---------- size and frame ---------- */
let dpr=Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.500:2),want={x:0,y:0};
function sized(){
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;R.setPixelRatio(dpr);R.setSize(w,h,false);
 const c=$(entered?'card':'intro').getBoundingClientRect(),tall=!matchMedia('(min-width:700px) and (min-aspect-ratio:11/10)').matches;want=tall?{x:0,y:(h-c.top)/2}:{x:-c.right/2,y:0};
 const fw=tall?w:w-c.right,fh=tall?c.top:h,asp=fw/fh; // the part of the window the card leaves free
 cam.aspect=w/h;const half=Math.min(Math.tan(.76),Math.max(Math.tan(.42),Math.tan(entered?.6:.56)/asp));cam.fov=Math.min(100,2*Math.atan(half*h/fh)*180/Math.PI);cam.updateProjectionMatrix()}
const ro=new ResizeObserver(sized);ro.observe(cv);ro.observe($('card'));ro.observe($('intro'));
function lobby(){me.p.set(-1.500,1.750,-.9);me.yaw=-.16;me.pitch=.03;guide.position.set(.15,0,-4.300);guide.rotation.y=-.25;cur=0}
lobby();
let last=0,slow=0,blink=0;
function frame(now){
 requestAnimationFrame(frame);const raw=(now-last)/1000,dt=Math.min(.1,Math.max(0,raw)),t=now/1000;last=now;
 if(raw<.2){slow=raw>.03?slow+1:Math.max(0,slow-1);if(slow>50&&dpr>1){dpr=Math.max(1,dpr-.35);slow=0;sized()}}
 K.tick(dt);if(fly)flying(dt);else if(entered)walking(dt);
 if(!fly){if(!calm)guide.position.y=Math.max(0,Math.sin(t*2.200)-.86)*1.600;const d=Math.atan2(me.p.x-guide.position.x,me.p.z-guide.position.z)-guide.rotation.y;guide.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*4)}
 const k=at_(me.p.z);if(entered&&k!=cur&&!busy){cur=k;card()}
 shows.forEach((e,i)=>{e.g.visible=Math.abs(i-k)<3;if(e.g.visible&&!calm)e.tick?.(dt,t)});
 if(!calm){blink=(t%3.400)<.13?.12:1;K.blinkers.forEach((b,i)=>b.scale.y=i%3==(t/3.400|0)%3?blink:1)}
 const m=calm?1:Math.min(1,dt*3);shift.x+=(want.x-shift.x)*m;shift.y+=(want.y-shift.y)*m;
 cam.position.copy(me.p);cam.rotation.set(me.pitch,me.yaw,0);cam.setViewOffset(cv.clientWidth,cv.clientHeight,shift.x,shift.y,cv.clientWidth,cv.clientHeight);
 follow(me.p.z-5);R.render(scene,cam)}
await speak(wanted());sized();shift={...want};cvReady=true;requestAnimationFrame(frame);
