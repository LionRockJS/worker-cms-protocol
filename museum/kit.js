// Drawing kit: colours, text, movement and the museum's cast of characters.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const C={blue:'#2743e3',deep:'#1b2fae',sky:'#cdd7ff',sd:'#a9b8fb',pink:'#ffc2d1',rose:'#ff8dab',sun:'#ffcf24',gold:'#f5b400',red:'#f0402f',ink:'#14163a',white:'#ffffff',mist:'#eef1ff'};
export const ART=[C.rose,C.sun,C.sd,C.red,C.blue];
export const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- language: every label redraws itself when it changes ---------- */
let zh=0;const labels=[];
export const tr=s=>Array.isArray(s)?s[zh]:s;
export const setZh=v=>{zh=v?1:0;labels.forEach(f=>f())};
const FONT='Gabarito,"Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif',MONO='"Red Hat Mono",Menlo,Consolas,monospace';

/* ---------- movement ---------- */
const moves=new Set();
const ease={out:p=>1-(1-p)**3,io:p=>p<.5?4*p**3:1-(2-2*p)**3/2,back:p=>1+2.7*(p-1)**3+1.7*(p-1)**2,in:p=>p*p,lin:p=>p};
export const run=(d,f,e='io')=>new Promise(done=>moves.add({t:0,d:calm?.001:d,f,e:ease[e],done}));
export const wait=d=>new Promise(done=>moves.add({t:0,d:calm?d*.4:d,f(){},e:ease.lin,done}));
export function to(o,p,d=.7,e='io'){const a={};for(const k in p)a[k]=o[k];return run(d,q=>{for(const k in p)o[k]=a[k]+(p[k]-a[k])*q},e)}
export function hop(o,p,d=1,h=1.200){const a=o.position.clone(),b=new THREE.Vector3(...p);return run(d,q=>{o.position.lerpVectors(a,b,q);o.position.y+=h*4*q*(1-q)},'io')}
export const jump=(o,h=.3)=>{const y=o.position.y;return run(.5,q=>{o.position.y=y+h*4*q*(1-q)},'lin')};
export function pop(o,s=1){o.visible=true;return run(.45,q=>o.scale.setScalar(Math.max(.001,s*q)),'back')}
export function gone(o){const s=o.scale.x;return run(.25,q=>o.scale.setScalar(Math.max(.001,s*(1-q))),'in').then(()=>{o.visible=false})}
export function tick(dt){for(const m of moves){m.t+=dt;const p=Math.min(1,m.t/m.d);m.f(m.e(p));if(p==1){moves.delete(m);m.done()}}}

/* ---------- basic shapes ---------- */
const mats={};
export const mat=(c,r=.62,o={})=>mats[c+r+JSON.stringify(o)]||=new THREE.MeshStandardMaterial({color:c,roughness:r,...o});
export function mesh(g,c,x=0,y=0,z=0,r){const m=new THREE.Mesh(g,c.isMaterial?c:mat(c,r));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;return m}
export const box=(w,h,d,c,x,y,z,r=.06)=>mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)),c,x,y,z);
export const cyl=(a,b,h,c,x,y,z,n=40)=>mesh(new THREE.CylinderGeometry(a,b,h,n),c,x,y,z);
export const ball=(r,c,x,y,z)=>mesh(new THREE.SphereGeometry(r,24,16),c,x,y,z);
export function group(...k){const g=new THREE.Group();k.forEach(o=>g.add(o));return g}
export const at=(o,x,y,z,s)=>{o.position.set(x,y,z);if(s)o.scale.setScalar(s);return o};
const shape=p=>{const s=new THREE.Shape();p.forEach(([x,y],k)=>k?s.lineTo(x,y):s.moveTo(x,y));return s};
export const slab=(p,d,c,b=.03)=>mesh(new THREE.ExtrudeGeometry(shape(p),{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:3}),c);

// things that never move become one mesh per material, which keeps the frame rate up
export function bake(g){
 g.updateMatrixWorld(true);const by=new Map(),rest=[];
 g.traverse(o=>{if(!o.isMesh)return;if(o.isInstancedMesh||o.material.transparent||o.material.map){rest.push([o,o.matrixWorld.clone()]);return}
  let q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q.applyMatrix4(o.matrixWorld);for(const k in q.attributes)if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);
  by.has(o.material)?by.get(o.material).push(q):by.set(o.material,[q])});
 const out=new THREE.Group();for(const [m,l] of by){const q=new THREE.Mesh(mergeGeometries(l),m);q.castShadow=q.receiveShadow=true;out.add(q)}
 rest.forEach(([o,w])=>{o.removeFromParent();w.decompose(o.position,o.quaternion,o.scale);out.add(o)});return out}

/* ---------- canvas pictures and text ---------- */
export function picture(w,h,draw,k=3){
 const cv=document.createElement('canvas');cv.width=w*k;cv.height=h*k;const x=cv.getContext('2d');
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
 tx.redraw=()=>{x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,w,h);draw(x);tx.needsUpdate=true};tx.redraw();return tx}
export const rr=(x,a,b,w,h,r,f)=>{x.fillStyle=f;x.beginPath();x.roundRect(a,b,w,h,r);x.fill()};
export const word=(x,s,a,b,z,f=C.ink,al='center',m)=>{x.fillStyle=f;x.textAlign=al;x.font=`${m?600:700} ${z}px ${m?MONO:FONT}`;x.fillText(tr(s),a,b)};
export const flat=(tx,w,h)=>new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tx,transparent:true,roughness:.8}));
const ruler=document.createElement('canvas').getContext('2d');
function wrap(s,w){const out=[''];for(const k of s.match(/[\u2e80-\uffef]|[^\s\u2e80-\uffef]+|\s+/g)||[]){const l=out[out.length-1];if(ruler.measureText(l+k).width>w&&l&&!/^[，。、」！？]$/.test(k))out.push(k.trimStart());else out[out.length-1]=l+k}return out}
export function text(s,{h=.3,f=C.ink,a='center',m,w,loose}={}){
 const o=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({transparent:true,toneMapped:false}));
 if(a=='left')o.geometry.translate(.5,0,0);
 o.draw=()=>{
  const px=Math.max(48,Math.min(190,h*250)),font=ruler.font=`${m?600:800} ${px}px ${m?MONO:FONT}`,ls=w?wrap(tr(s),w/h*px):[tr(s)],lh=px*1.180;
  const cv=document.createElement('canvas');cv.width=Math.ceil(Math.max(...ls.map(l=>ruler.measureText(l).width),1))+8;cv.height=Math.ceil(lh*ls.length+px*.2);
  const x=cv.getContext('2d');x.font=font;x.fillStyle=f;x.textBaseline='middle';x.textAlign=a;ls.forEach((l,k)=>x.fillText(l,a=='left'?4:cv.width/2,lh*(k+.5)+px*.1));
  o.material.map?.dispose();const t=o.material.map=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;o.material.needsUpdate=true;
  o.scale.set(cv.width/px*h,cv.height/px*h,1)};
 o.set=v=>{s=v;o.draw()};o.draw();if(!loose)labels.push(o.draw);return o}
export function tag(s,{h=.26,bg=C.white,f=C.ink,m}={}){
 const t=text(s,{h,f,m,loose:1}),b=box(1,1,.1,bg),g=group(b,t);t.position.z=.056;
 const fit=()=>{t.draw();b.geometry.dispose();const y=h*1.750;b.geometry=new RoundedBoxGeometry(t.scale.x+h*1.200,y,.1,5,.049);roundEnds(b,t.scale.x+h*1.200,y)};
 g.set=v=>{t.set(v);fit()};fit();labels.push(fit);return g}
function roundEnds(b,w,h){const s=new THREE.Shape(),r=h/2;s.absarc(w/2-r,0,r,-Math.PI/2,Math.PI/2);s.absarc(-w/2+r,0,r,Math.PI/2,Math.PI*1.500);
 b.geometry.dispose();b.geometry=new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2,curveSegments:18}).translate(0,0,-.035)}
export function badge(ok,r=.24){
 const g=group(cyl(r,r,.1,ok?C.blue:C.red,0,0,0));g.children[0].rotation.x=Math.PI/2;
 const p=ok?[[-.42,.02],[-.1,-.32],[.46,.34]]:null,b=(a,c)=>{const dx=c[0]-a[0],dy=c[1]-a[1],m=box(Math.hypot(dx,dy)*r+r*.2,r*.24,.05,C.white,(a[0]+c[0])/2*r,(a[1]+c[1])/2*r,.065,.02);m.rotation.z=Math.atan2(dy,dx);m.castShadow=false;return m};
 ok?g.add(b(p[0],p[1]),b(p[1],p[2])):g.add(b([-.36,-.36],[.36,.36]),b([-.36,.36],[.36,-.36]));return g}

/* ---------- characters ---------- */
export const blinkers=[];
function eyes(gap,r,y,z,c=C.ink){const g=group(...[-1,1].map(k=>{const e=mesh(new THREE.SphereGeometry(r,16,12),mat(c,.25),k*gap,0,0);e.scale.z=.5;e.castShadow=false;return e}));g.position.set(0,y,z);blinkers.push(g);return g}
function smile(r,y,z,w=.022){const m=mesh(new THREE.TorusGeometry(r,w,8,20,Math.PI*.8),C.ink,0,y,z);m.rotation.z=Math.PI*1.100;m.castShadow=false;return m}
// front of a page, in the same drawing units as the animated explainer
function front(x,c,name){x.save();x.translate(104,310);
 rr(x,-86,-252,172,112,10,c);x.strokeStyle=c==C.blue?C.white:C.ink;x.lineWidth=3;x.beginPath();x.moveTo(-86,-246);x.quadraticCurveTo(0,-206,86,-246);x.stroke();
 x.fillStyle=c==C.sun?C.red:C.sun;for(const p of [[-74,-241,-50,-232,-66,-214],[-34,-228,-8,-223,-23,-203],[10,-223,36,-228,21,-206],[52,-233,75,-241,69,-218]]){x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(p[2],p[3]);x.lineTo(p[4],p[5]);x.fill()}
 if(name)word(x,name,0,-98,30);
 rr(x,-78,-80,156,10,5,C.sd);rr(x,-78,-60,104,10,5,C.sd);x.restore()}
export const GALA=['Spring Gala','春日晚會'];
export function page(c=C.rose,name=GALA,legs=true){
 const y0=legs?.46:0,g=new THREE.Group(),b=new THREE.Group();b.position.y=y0;g.add(b);
 const s=slab([[-1.010,.03],[1.010,.03],[1.010,2.330],[.62,2.730],[-1.010,2.730]],.12,C.white);s.position.z=-.06;b.add(s);
 const f=slab([[.62,2.730],[.62,2.330],[1.010,2.330]],.03,C.sd,.01);f.position.z=.09;b.add(f);
 const tx=picture(208,276,x=>front(x,c,name)),p=flat(tx,2.080,2.760);p.position.set(0,1.380,.096);p.receiveShadow=true;b.add(p);labels.push(tx.redraw);
 b.add(eyes(.26,.095,1.340,.11),smile(.17,1.180,.11));
 if(legs)for(const k of [-1,1]){g.add(cyl(.05,.05,.5,C.ink,k*.36,.26,0,14));const q=box(.32,.1,.36,C.ink,k*.38,.05,.07);g.add(q)}
 g.paint=v=>{c=v;tx.redraw()};Object.defineProperty(g,'color',{get:()=>c});return g}
const minis={};
export function mini(c=C.rose,s=1){
 const tx=minis[c]||=picture(68,92,x=>{rr(x,8,9,52,34,5,c);rr(x,8,52,52,7,3,C.sd);rr(x,8,66,36,7,3,C.sd)},4);
 const p=flat(tx,.68,.92);p.position.z=.036;const g=group(box(.68,.92,.06,C.white,0,0,0,.028),p);g.scale.setScalar(s);
 g.paint=v=>{const n=mini(v);p.material=n.children[1].material};return g}
export function plugin(c=C.sun,s=1){const g=group(box(1.720,1.460,1.050,c,0,.73,0,.28),box(.18,.5,.18,C.ink,-.37,1.640,0),box(.18,.5,.18,C.ink,.37,1.640,0),eyes(.26,.095,.94,.525),smile(.17,.78,.53));g.scale.setScalar(s);return g}
export function person(shirt,skin,hair,kind=0,s=1){
 const pts=[];for(let k=0;k<=14;k++){const a=k/14*Math.PI/2;pts.push(new THREE.Vector2(Math.cos(a)*.56+.001,.45+Math.sin(a)*.68))}pts.unshift(new THREE.Vector2(.56,0));
 const g=group(mesh(new THREE.LatheGeometry(pts,36),mat(shirt,.7,{side:THREE.DoubleSide})),cyl(.14,.14,.3,skin,0,1.200,0),ball(.43,skin,0,1.610,0));
 const cap=(r,t,x=0)=>{const m=mesh(new THREE.SphereGeometry(r,28,16,0,Math.PI*2,0,t),mat(hair,.8,{side:THREE.DoubleSide}),0,1.640,-.02);m.rotation.x=x;return m};
 g.add(cap(.462,1.450,-.42));
 if(kind==1){const m=ball(.47,hair,0,1.720,-.06);m.scale.set(1.08,.95,1);m.position.y=1.780;g.add(m)}
 if(kind==2)g.add(...[-1,1].map(k=>{const m=mesh(new THREE.CapsuleGeometry(.1,.5,6,14),mat(hair,.8),k*.41,1.430,-.08);return m}));
 if(kind==3)g.add(ball(.2,hair,0,2.150,-.1));
 g.add(eyes(.16,.055,1.640,.41),smile(.1,1.510,.41,.016));g.scale.setScalar(s);return g}
export function house(roof=C.red,sign='CMS'){
 const r=slab([[-1.560,1.940],[1.560,1.940],[1.080,2.800],[-1.080,2.800]],2.100,roof,.04);r.position.z=-1.050;
 const g=group(box(2.680,1.960,1.900,C.white,0,.98,0,.05),r,box(.3,.8,.3,C.ink,.85,2.900,-.3));
 for(const k of [-1,1])g.add(box(.64,.58,.06,C.sun,k*.8,1.350,.95),box(.05,.58,.03,C.white,k*.8,1.350,.985,.01),box(.64,.05,.03,C.white,k*.8,1.350,.985,.01));
 g.add(box(.6,.95,.06,C.ink,0,.48,.95,.02),ball(.05,C.sun,.18,.45,1),box(1.500,.54,.1,C.ink,0,2.370,1.120));
 const t=text(sign,{h:.34,f:C.white});t.position.set(0,2.370,1.180);g.add(t);return g}
export const plinth=(r,h,c=C.white)=>group(cyl(r,r,h,c,0,h/2,0,56),cyl(r+.03,r+.03,.06,C.ink,0,.03,0,56));
export const stand=(w,h,d,c=C.white)=>group(box(w,h,d,c,0,h/2,0,.03),box(w+.04,.07,d+.04,C.ink,0,.035,0,.01));
export function screen(w,h,draw){ // a website in a browser window
 const pw=w*100,ph=h*100,tx=picture(pw,ph,draw,2.500),p=flat(tx,w,h);p.position.set(0,-.12,.075);p.material.roughness=.4;labels.push(tx.redraw);
 const g=group(box(w+.24,h+.56,.14,C.ink,0,0,0,.065),p,...[C.red,C.sun,C.sd].map((c,k)=>{const b=cyl(.055,.055,.03,c,-w/2+.1+k*.18,h/2+.08,.075,18);b.rotation.x=Math.PI/2;return b}));g.redraw=tx.redraw;return g}
export function party(x,w,h,c){rr(x,0,0,w,h,8,C.white);rr(x,w*.05,h*.07,w*.9,h*.42,10,c);x.fillStyle=c==C.sun?C.red:C.sun;for(let k=0;k<6;k++){const a=w*(.1+k*.145),b=h*(.1+Math.sin((k+.5)/6*Math.PI)*.07);x.beginPath();x.moveTo(a,b);x.lineTo(a+w*.09,b);x.lineTo(a+w*.045,b+h*.12);x.fill()}
 word(x,GALA,w/2,h*.68,h*.16);rr(x,w*.2,h*.77,w*.6,h*.045,h*.02,C.sd);rr(x,w*.3,h*.86,w*.4,h*.045,h*.02,C.sd)}
export function lost(x,w,h){rr(x,0,0,w,h,8,C.white);word(x,'404',w/2,h*.55,h*.36,C.sd);word(x,['Page not found','找不到頁面'],w/2,h*.76,h*.12)}
