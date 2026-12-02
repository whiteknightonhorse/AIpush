// FleetGraph: swarm view of the fleet. One canvas, no libraries. Ported from the approved design (AP-0037); the logic is the design's.
// Changes from the design: typed module export instead of window.FleetGraph, ring `held` in the place of `review` (the route has no review count),
// colours and fonts read from the canvas (tokens), class names prefixed sw-, destroy() for the SPA, no matchMedia at import time, and step() waits for the first layout (the page starts before its data).
// FleetGraph.init(canvas, () => data, {big, overlay, dock, describe, tour, refill}) · .event(e, {visualOnly}) · .refresh() · .story(e) · .tour(on) · .destroy()
// AP-0039: at rest in the zoomed tour no node is cut by the panel edge (label whole inside the inset and disc whole inside, or both wholly outside: zoom lowered or the node panned off), names and state words dim to 0.7 at least and are never hidden;
// while the camera moves a label that reaches the inset, and a node that reaches the panel edge, fade out.
// AP-0039 hub: while the hub centre is on screen its "FLEET ENGINE" label is whole inside the inset, never fades and meets no node label or card (it slides sideways into the inset or goes above the disc, else the zoom is lowered); the hub centre stays inside the inset;
// the core disc is whole inside the inset when a camera of the zoom step allows it (soft rule); the tick ring may be cropped by the panel edge.
// AP-0039 stream: the stream camera never zooms and the stream has no story card (a story is the travel pulse, the hub flash, the ripples on the focus node and the dimming); the page keeps the zoom and the card.
// AP-0038: the tour rests on the full-fit view between stories, the stream card takes a free canvas corner, the phone card is a block under the panel (dock).
/* eslint-disable */
// Tour rhythm (seconds): the full-fit rest after a story, the travel between nodes, the arrive hold with the story card.
export const TRAVEL=2.8;
export const restS=(big:boolean)=>big?10:8;
export const holdS=(big:boolean)=>big?5.6:5;
export const tourDue=(phase:string,t:number,big:boolean)=>phase==='idle'?t>=restS(big):phase==='travel'?t>=TRAVEL:phase==='arrive'?t>=holdS(big):false;
// A box is {t:'c',x,y,r} (circle) or {t:'r',x,y,w,h}; a rectangle r is {x,y,w,h}.
export function hitsBox(r:any,b:any){if(b.t==='c'){const dx=Math.max(r.x-b.x,0,b.x-(r.x+r.w)),dy=Math.max(r.y-b.y,0,b.y-(r.y+r.h));return dx*dx+dy*dy<b.r*b.r;}return r.x<b.x+b.w&&r.x+r.w>b.x&&r.y<b.y+b.h&&r.y+r.h>b.y;}
// The stream card: try each size (widest first) and, per size, the corners from the farthest of the node it describes (the one kept last time first); the first free one wins, none = null (never covers).
export function pickCorner(W:number,H:number,sizes:Array<{w:number,h:number}>,at:{x:number,y:number},boxes:any[],gap:number,prefer?:string){
const out:any[]=[];for(const z of sizes){const cs=[['tl',gap,gap],['tr',W-z.w-gap,gap],['bl',gap,H-z.h-gap],['br',W-z.w-gap,H-z.h-gap]].map(([k,x,y]:any)=>({k,x,y,d:Math.hypot(x+z.w/2-at.x,y+z.h/2-at.y)}));
cs.sort((a,b)=>b.d-a.d);if(prefer){const i=cs.findIndex(c=>c.k===prefer);if(i>0)cs.unshift(cs.splice(i,1)[0]);}
for(const c of cs)if(!boxes.some(b=>hitsBox({x:c.x,y:c.y,w:z.w,h:z.h},b)))return{corner:c.k,x:c.x,y:c.y,w:z.w,h:z.h};}
return null;}
// A label box that is not whole inside the panel inset and still meets the panel is cut; a box wholly outside the panel is not.
export const INSET=12;
const within=(r:any,W:number,H:number)=>r.x>=INSET&&r.y>=INSET&&r.x+r.w<=W-INSET&&r.y+r.h<=H-INSET,beyond=(r:any,W:number,H:number)=>r.x>=W||r.y>=H||r.x+r.w<=0||r.y+r.h<=0;
export const labelCut=(r:any,W:number,H:number)=>!within(r,W,H)&&!beyond(r,W,H);
// A node is cut unless its label is whole inside the inset and its footprint d {x,y,r} (the disc) whole inside the panel, or both are wholly outside (a label alone on screen, or a disc alone, is cut too).
export const nodeCut=(r:any,d:any,W:number,H:number)=>{const b={x:d.x-d.r,y:d.y-d.r,w:2*d.r,h:2*d.r};return !((within(r,W,H)&&b.x>=0&&b.y>=0&&b.x+b.w<=W&&b.y+b.h<=H)||(beyond(r,W,H)&&beyond(b,W,H)));};
// The opacity share of a node disc d {x,y,r} while the camera moves: 1 from 8 px inside the panel, 0 when it touches the edge or lies outside.
export const discFade=(d:any,W:number,H:number)=>Math.max(0,Math.min(1,Math.min(d.x-d.r,d.y-d.r,W-d.x-d.r,H-d.y-d.r)/8));
// The opacity share of a label while the camera moves: 1 from 4 px inside the inset, 0 at the inset and beyond.
export const edgeFade=(r:any,W:number,H:number)=>Math.max(0,Math.min(1,(Math.min(r.x,r.y,W-r.x-r.w,H-r.y-r.h)-INSET)/4));
// Dim of the nodes other than the one in the story: names and state words keep 0.7, sparklines and counts 0.5.
export const dimMul=(a:number,text:boolean)=>1-(text?.3:.5)*a;
// The first camera {z,x,y} that is accepted by ok and cuts no node (nodesAt gives each label rectangle r and footprint d in panel px): zoom from zMax down to 1 in steps of .04, each with every pan; null = none.
// hubAt(c, nodes) rates the hub under c: 0 = rejected (centre outside the inset or no whole free label), 1 = accepted, 2 = accepted with the core disc whole; at one zoom a 2 is taken before a 1.
export function pickView(zMax:number,pans:number[][]|((z:number)=>number[][]),nodesAt:(c:any)=>any[],ok:(c:any)=>boolean,W:number,H:number,hubAt?:(c:any,g:any[])=>number){
const zs:number[]=[];for(let z=zMax;z>1.001;z-=.04)zs.push(Math.round(z*100)/100);zs.push(1);
for(const z of zs){let soft:any=null;for(const p of typeof pans==='function'?pans(z):pans){const c={z,x:p[0],y:p[1]},g=nodesAt(c);if(g.some(q=>nodeCut(q.r,q.d,W,H)))continue;const h=hubAt?hubAt(c,g):2;if(!h||!ok(c))continue;if(h===2)return c;soft=soft||c;}if(soft)return soft;}
return null;}
// The label box {x,y,w,h} of the hub in panel px for a hub centre (sx,sy), the label size w x h and the gap dy: centred below the disc, slid sideways into the inset (grown by pad), else above the disc; the first one that is whole inside the inset and meets none of others; none = null.
export function hubLabelBox(sx:number,sy:number,w:number,h:number,dy:number,others:any[],W:number,H:number,pad=0){
const x=Math.max(INSET+pad,Math.min(W-INSET-pad-w,sx-w/2));
for(const y of [sy+dy,sy-dy-h]){const r={x,y,w,h};if(y>=INSET+pad&&y+h<=H-INSET-pad&&!others.some(b=>hitsBox(r,b)))return r;}
return null;}
const TAU=Math.PI*2,RINGS=['queue','active','held','done'],CAP:any={queue:10,active:6,held:6,done:14};
const ROFF={queue:36,active:26,held:18,done:10},SP={queue:.12,active:.9,held:.35,done:.06},SM={working:1,review:.6,idle:.22,paused:0};
// A card in review is still in `active` on the route and a returned card goes back to it, so only started and accepted move a card between rings.
const MOVE={started:['queue','active'],accepted:['active','done']};
const WORD={working:'WORKING',review:'REVIEW',idle:'IDLE',paused:'PAUSED'};
const norm=t=>{t=String(t||'').replace(/^card_/,'');return t==='rejected'?'returned':t;};
let RM:MediaQueryList;
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
let MONO='monospace',SANS='sans-serif';
// Node, particle, pulse and colour records are plain objects owned by this module; they stay `any` as in the design.
let cv:any,ctx:any,getD:any,o:any={},W=0,H=0,s=1,fs=1,C:any={},F:any={},L:any=null,nodes:any[]=[],byId:any={},stars:any[]=[],pulses:any[]=[],ripples:any[]=[],carriers:any[]=[],T=0,lastTs=0,raf=0,onScreen=true;
const hub={x:0,y:0,flash:0},cam={x:0,y:0},view={z:1,x:0,y:0},S:any={q:[],phase:'idle',t:0,n:0};
let hover:any=null,pin:any=null,card:any=null,cardN:any=null,cvOff={x:0,y:0},dimA=0,PH:MediaQueryList,cardSz:any=null,cardPick:any=null;
function rgba(h,a){h=(h||'#888').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${Math.max(0,Math.min(1,a))})`;}
function v(n){return getComputedStyle(cv).getPropertyValue(n).trim()||'#888888';}
function readC(){C={dark:document.documentElement.dataset.theme==='dark',text:v('--ctp-text'),sub:v('--ctp-sub0'),ter:v('--ctp-overlay1'),line:v('--ctp-surface1'),s0:v('--ctp-surface0'),green:v('--ctp-green'),mauve:v('--ctp-mauve'),red:v('--ctp-red'),peach:v('--ctp-peach'),accent:v('--accent'),blue:v('--ctp-blue'),sky:v('--ctp-sky'),crust:v('--ctp-crust'),mantle:v('--ctp-mantle'),card:v('--surface-card')};
C.state={working:C.green,review:C.mauve,idle:C.ter,paused:C.sky};
C.ev={started:C.blue,review:C.mauve,accepted:C.green,returned:C.red,held:C.peach};
C.ring={queue:C.ter,active:C.green,held:C.mauve,done:C.sub};MONO=v('--font-mono');SANS=v('--font-sans');
C.halo=C.dark?rgba(C.crust,.85):rgba(C.mantle,.9);}
const total=p=>RINGS.reduce((a,r)=>a+((p.counts||{})[r]|0),0);
const mono=name=>{const w=String(name).trim().split(/\s+/);return (w.length>1?w[0][0]+w[1][0]:w[0].slice(0,2)).toUpperCase();};
function mk(r,a?){return{ring:r,from:r,tr:1,a:a!=null?a:Math.random()*TAU,sp:.7+Math.random()*.6};}
function build(){const D=getD();const old=byId;byId={};nodes=D.projects.map((p,i)=>{const n=old[p.id]||{id:p.id,parts:[],flash:0,held:0,phase:Math.random()*TAU,cT:Math.random()*2};n.p=p;n.i=i;byId[p.id]=n;return n;});nodes.forEach(reconcile);}
function reconcile(n){const c=n.p.counts||{};RINGS.forEach(r=>{const want=Math.min(CAP[r],Math.max(0,c[r]|0));const have=n.parts.filter(q=>q.ring===r);for(let k=have.length;k<want;k++)n.parts.push(mk(r,(k/Math.max(1,want))*TAU+Math.random()*.4));for(let k=have.length;k>want;k--){const q=have.pop();n.parts.splice(n.parts.indexOf(q),1);}});}
function makeStars(){const n=Math.min(280,Math.round(W*H/2100));stars=[];for(let i=0;i<n;i++){const z=Math.pow(Math.random(),1.6)*.85+.15;stars.push({x:Math.random()*(W+40)-20,y:Math.random()*(H+40)-20,z,r:.35+z*1.15,tw:Math.random()*TAU,sp:.4+Math.random()*1.6});}}
function resize(){W=Math.max(1,cv.clientWidth);H=Math.max(1,cv.clientHeight);const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);cvOff={x:cv.offsetLeft,y:cv.offsetTop};makeStars();layout();if(!running())draw();}
function layout(){if(!W||!nodes.length){if(cv)cv.dataset.nodes='[]';return;}const compact=W<520;
s=o.big?.95:Math.max(.5,Math.min(1.12,Math.min(W/880,H/620)));
fs=o.big?1.55:Math.max(.86,Math.min(1,W/860));
F.name=`600 ${13.5*fs}px ${SANS}`;F.sub=`600 ${10*fs}px ${MONO}`;F.hub=`600 ${9*fs}px ${MONO}`;
const spark=!compact;ctx.font=F.name;let bw=0;nodes.forEach(n=>bw=Math.max(bw,ctx.measureText(n.p.name).width));
ctx.font=F.sub;const tw=ctx.measureText('000').width+5*fs;bw=Math.max(bw,ctx.measureText('WORKING').width+8*fs);const sw=64*fs,sh=12*fs;if(spark)bw=Math.max(bw,sw+tw);
const l1=13.5*fs*1.3,l2=10*fs*1.45,bh=l1+l2+(spark?5*fs+sh:0);
nodes.forEach(n=>n.r=s*(18+Math.min(8,Math.sqrt(total(n.p))*1.1)));
const Rq=26*s+ROFF.queue*s,pad=8*s;
// The full-fit view keeps every label and its halo 18 px inside the panel (12 px inset and 6 px for the camera settling) through the drift of the hub and the nodes (16 s across, 12 s down).
const ix=18+16*s+2*fs-pad,iy=18+12*s+2*fs-pad;
let A=compact?W/2-Math.max(Rq,bw/2)-pad-ix:W/2-Rq-bw-pad*2-ix;A=Math.max(A,74*s+Rq*.9);
const V=Math.max(Rq*1.3,H/2-Rq-bh-pad*2-iy);
nodes.forEach(n=>{ctx.font=F.name;let w=ctx.measureText(n.p.name).width;ctx.font=F.sub;w=Math.max(w,ctx.measureText(WORD[n.p.state]||'').width+8*fs);if(spark)w=Math.max(w,sw+tw);n.lw=w;});
const L0=L;L={cx:W/2,cy:H/2,A,V,bw,bh,Rq,pad,spark,sw,sh,tw,l1,l2,compact};
// The poll re-lays the swarm out: the camera keeps its place unless the canvas centre moved.
if(!L0||L0.cx!==L.cx||L0.cy!==L.cy){view.x=L.cx;view.y=L.cy;view.z=1;S.camT=null;}
const N=nodes.length;nodes.forEach((n,i)=>{const th=(-120+i*360/N)*Math.PI/180,c=Math.cos(th),sn=Math.sin(th);n.ux=c;n.uy=sn;n.side=!compact&&Math.abs(sn)<.5;
let ax=A*Math.sign(c)*Math.pow(Math.abs(c),.6);if(!n.side&&Math.abs(c)>.05)ax=Math.sign(c)*Math.max(Math.abs(ax),bw/2+10*s);n.ax=ax;n.ay=V*Math.max(-1,Math.min(1,sn/.866));});
// Where the nodes rest (canvas px, before drift and camera): read by the frame check, which hovers the first node.
cv.dataset.nodes=JSON.stringify(nodes.map((n:any)=>({id:n.id,x:Math.round(L.cx+n.ax),y:Math.round(L.cy+n.ay)})));}
function place(){const still=!running();cam.x=still?0:10*s*Math.sin(T*.045);cam.y=still?0:7*s*Math.sin(T*.031+1);hub.x=L.cx+cam.x;hub.y=L.cy+cam.y;
nodes.forEach(n=>{const st=n.p.state;let wx=0,wy=0;if(!still){if(st==='working'){wx=3*s*Math.sin(T*.6+n.phase);wy=3*s*Math.cos(T*.5+n.phase);}else if(st!=='paused'){wx=6*s*Math.sin(T*.12+n.phase);wy=5*s*Math.cos(T*.09+n.phase*1.3);}}n.x=hub.x+n.ax+wx;n.y=hub.y+n.ay+wy;});}
function ctrl(n){const dx=n.x-hub.x,dy=n.y-hub.y;return[(hub.x+n.x)/2-dy*.16,(hub.y+n.y)/2+dx*.16];}
function bez(n,t){const c=ctrl(n),u=1-t;return[u*u*hub.x+2*u*t*c[0]+t*t*n.x,u*u*hub.y+2*u*t*c[1]+t*t*n.y];}
function ringR(n,r){return n.r+s*ROFF[r];}
function arrive(pu){const n=pu.n,t=pu.type,col=C.ev[t]||C.accent;n.flash=1;ripples.push({n,t:0,dur:1.1,col});if(t==='accepted')ripples.push({n,t:-.28,dur:1.1,col});if(t==='held')n.held=1;if(!pu.visualOnly)movePart(n,t);}
function movePart(n,t){const m=MOVE[t];if(!m)return;let q=n.parts.find(p=>p.ring===m[0]&&p.tr>=1);if(q){q.from=m[0];q.ring=m[1];q.tr=0;}else{q=mk(m[1]);q.from=m[0];q.tr=0;n.parts.push(q);}
const same=n.parts.filter(p=>p.ring===m[1]);if(same.length>CAP[m[1]]){const old=same.find(p=>p!==q);n.parts.splice(n.parts.indexOf(old),1);}}
function storyStep(dt){if(!o.tour||RM.matches){S.phase='idle';return;}if(hover)return;S.t+=dt;
if(S.phase==='travel'&&!S.hubHit&&S.t/TRAVEL>.5){S.hubHit=1;hub.flash=1;}
if(!tourDue(S.phase,S.t,!!o.big))return;
if(S.phase==='travel')arriveStory();else if(S.phase==='arrive')rest();else next();}
function rest(){S.phase='idle';S.t=0;S.camT=null;if(!hover&&!PH.matches)hideCard();}
function next(){let e=S.q.shift();if(!e&&o.refill){S.q=o.refill().slice();e=S.q.shift();}if(!e){S.phase='idle';S.t=0;return;}const n=byId[e.project];if(!n)return;
S.prevE=S.ev;S.prevN=S.cur;S.ev=e;S.cur=n;S.t=0;S.hubHit=0;S.head=null;if(!hover)hideCard();if(S.prevN)S.phase='travel';else arriveStory();}
function arriveStory(){S.phase='arrive';S.t=0;S.n++;const n=S.cur,col=C.ev[norm(S.ev.type)]||C.accent;n.flash=1;[0,-.32,-.64].forEach(t=>ripples.push({n,t,dur:1.4,col,big:1}));if(!hover){storyCard();S.camT=fitCam(n);}}
function storyCard(){if(o.big)return;showCard(S.cur,S.ev,S.prevN?{n:S.prevN,e:S.prevE}:null,'story');}
function camera(dt){let tz=1,tx=L.cx,ty=L.cy;const Z=L.compact?1.12:1.32;
if(o.tour&&!RM.matches&&!PH.matches){if(hover){tz=view.z;tx=view.x;ty=view.y;}else if(S.phase==='arrive'&&S.cur&&!o.big){const c=S.camT||(S.camT=fitCam(S.cur));tz=c.z;tx=c.x;ty=c.y;}else if(S.phase==='travel'&&S.head&&!o.big){const px=L.cx+(S.head[0]-L.cx)*.45,py=L.cy+(S.head[1]-L.cy)*.45,c=viewFit(1+(Z-1)*.6,[[px,py],[(px+L.cx)/2,(py+L.cy)/2],[L.cx,L.cy]],()=>true)||{z:1,x:L.cx,y:L.cy};tz=c.z;tx=c.x;ty=c.y;}}
const k=1-Math.exp(-dt*1.5),kv=tz===1&&!hover?1-Math.exp(-dt*6):k;view.z+=(tz-view.z)*kv;view.x+=(tx-view.x)*kv;view.y+=(ty-view.y)*kv;S.settled=Math.abs(tz-view.z)<.01&&Math.abs(tx-view.x)<1.5&&Math.abs(ty-view.y)<1.5;dimA+=((o.tour&&S.phase!=='idle'&&!hover?1:0)-dimA)*k;}
function step(dt){if(!L)return;T+=dt;hub.flash=Math.max(0,hub.flash-dt*1.5);storyStep(dt);camera(dt);
nodes.forEach(n=>{const st=n.p.state,mul=SM[st]??.2;n.flash=Math.max(0,n.flash-dt*1.3);n.held=Math.max(0,n.held-dt*.7);
n.parts.forEach(q=>{q.a+=dt*SP[q.ring]*q.sp*mul;if(q.tr<1)q.tr=Math.min(1,q.tr+dt/1.1);});
if(st==='working'||st==='review'){n.cT-=dt;if(n.cT<=0){n.cT=st==='working'?2+Math.random()*1.6:5+Math.random()*3;carriers.push({n,t:0,dur:st==='working'?2.2:3.4,col:C.state[st]});}}});
carriers.forEach(c=>c.t+=dt/c.dur);carriers=carriers.filter(c=>c.t<1);
pulses.forEach(p=>{p.t+=dt/p.dur;if(p.t>=1&&!p.done){p.done=1;arrive(p);}});pulses=pulses.filter(p=>p.t<1.25);
ripples.forEach(r=>r.t+=dt/r.dur);ripples=ripples.filter(r=>r.t<1);
stars.forEach(st=>{st.x-=st.z*3*dt;if(st.x<-20)st.x+=W+40;});}
function glow(x,y,r0,r1,col,a){const g=ctx.createRadialGradient(x,y,r0,x,y,r1);g.addColorStop(0,rgba(col,a));g.addColorStop(1,rgba(col,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r1,0,TAU);ctx.fill();}
function circ(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);}
function draw(){if(!L)return;place();const D=getD(),dk=C.dark;ctx.clearRect(0,0,W,H);ctx.setLineDash([]);
// nebula + stars
if(dk){glow(W*.3+cam.x*.5,H*.35+cam.y*.5,0,W*.42,C.mauve,.07);glow(W*.74+cam.x*.5,H*.66+cam.y*.5,0,W*.36,C.blue,.05);}else{glow(W*.5,H*.5,0,W*.5,C.accent,.06);}
stars.forEach(st=>{const tw=.6+.4*Math.sin(T*st.sp+st.tw);const a=dk?(.18+.6*st.z)*tw:(.10+.22*st.z)*tw;ctx.fillStyle=rgba(dk?C.text:C.ter,a);const x=st.x+cam.x*st.z*2.2-(view.x-L.cx)*st.z*.35,y=st.y+cam.y*st.z*2.2-(view.y-L.cy)*st.z*.35,r=st.r*(1+(view.z-1)*st.z);ctx.fillRect(x,y,r,r);});
ctx.save();ctx.translate(W/2,H/2);ctx.scale(view.z,view.z);ctx.translate(-view.x,-view.y);
// orbit guides
ctx.lineWidth=1;[[.56,.56],[1,1]].forEach(([kx,ky],i)=>{ctx.strokeStyle=rgba(C.line,dk?.16:.28);ctx.setLineDash([2*s,7*s]);ctx.lineDashOffset=(i?-1:1)*T*4;ctx.beginPath();ctx.ellipse(hub.x,hub.y,L.A*kx+(i?0:10*s),L.V*ky,0,0,TAU);ctx.stroke();});ctx.setLineDash([]);
// mesh between neighbours
const N=nodes.length;ctx.lineWidth=1;nodes.forEach((n,i)=>{const m=nodes[(i+1)%N];ctx.strokeStyle=rgba(C.line,dk?.18:.3);ctx.beginPath();ctx.moveTo(n.x,n.y);ctx.quadraticCurveTo((n.x+m.x)/2+(((n.x+m.x)/2)-hub.x)*.12,(n.y+m.y)/2+(((n.y+m.y)/2)-hub.y)*.12,m.x,m.y);ctx.stroke();});
// hub spokes
nodes.forEach(n=>{const st=n.p.state,c=C.state[st],k=ctrl(n);ctx.beginPath();ctx.moveTo(hub.x,hub.y);ctx.quadraticCurveTo(k[0],k[1],n.x,n.y);
if(st==='working'){ctx.strokeStyle=rgba(c,dk?.5:.6);ctx.lineWidth=1.6*s;ctx.setLineDash([6*s,6*s]);ctx.lineDashOffset=-T*22*s;}
else if(st==='review'){ctx.strokeStyle=rgba(c,dk?.38:.5);ctx.lineWidth=1.3*s;ctx.setLineDash([3*s,5*s]);ctx.lineDashOffset=-T*6*s;}
else if(st==='paused'){ctx.strokeStyle=rgba(c,.3);ctx.lineWidth=1;ctx.setLineDash([1.5*s,5*s]);ctx.lineDashOffset=0;}
else{ctx.strokeStyle=rgba(C.line,dk?.4:.55);ctx.lineWidth=1;ctx.setLineDash([]);}
ctx.stroke();ctx.setLineDash([]);});
drawVein();
if(dk)ctx.globalCompositeOperation='lighter';
// ambient carriers
carriers.forEach(c=>{const p=bez(c.n,c.t),a=Math.sin(c.t*Math.PI)*.55;glow(p[0],p[1],0,5*s,c.col,a*.6);ctx.fillStyle=rgba(c.col,a);circ(p[0],p[1],1.6*s);ctx.fill();});
// event pulses
pulses.forEach(pu=>{const col=C.ev[pu.type]||C.accent,t=Math.min(1,pu.t),te=ease(t),big=pu.type==='accepted',fade=pu.t>1?1-(pu.t-1)/.25:1;
for(let k=14;k>=1;k--){const tt=Math.max(0,te-k*.016);const p=bez(pu.n,tt);ctx.fillStyle=rgba(col,(1-k/14)*.55*fade);circ(p[0],p[1],(big?3.4:2.6)*s*(1-k/20));ctx.fill();}
if(pu.t<1){const p=bez(pu.n,te);glow(p[0],p[1],0,(big?22:16)*s,col,dk?.75:.5);ctx.fillStyle=dk?'#fff':col;circ(p[0],p[1],(big?4.2:3.4)*s);ctx.fill();}});
ctx.globalCompositeOperation='source-over';
// nodes
nodes.forEach(n=>drawNode(n));
drawHub(D);
// ripples
ripples.forEach(r=>{if(r.t<0)return;const e=ease(r.t),n=r.n,R=n.r+(ringR(n,'queue')-n.r+(r.big?48:22)*s)*e;ctx.strokeStyle=rgba(r.col,(1-r.t)*(r.big?.95:.85));ctx.lineWidth=(r.big?3.2:2.2)*s*(1-r.t)+.5;circ(n.x,n.y,R);ctx.stroke();});
nodes.forEach(n=>label(n));ctx.globalAlpha=1;ctx.restore();placeCard();}
function dimOf(n,text?:boolean){return o.tour&&S.cur&&n!==S.cur&&!(S.phase==='travel'&&n===S.prevN)?dimMul(dimA,!!text):1;}
function veinPts(){const a=S.prevN,b=S.cur,P=[];for(let i=0;i<=30;i++)P.push(bez(a,1-i/30));for(let i=1;i<=30;i++)P.push(bez(b,i/30));return P;}
function drawVein(){if(!o.tour||!S.prevN||!S.cur)return;const tr=S.phase==='travel',fa=S.phase==='arrive'&&S.t<1.6;if(!tr&&!fa)return;
const P=veinPts(),col=C.ev[norm(S.ev.type)]||C.accent,prog=tr?ease(Math.min(1,S.t/TRAVEL)):1,f=tr?1:1-S.t/1.6,dk=C.dark;
const path=k=>{ctx.beginPath();ctx.moveTo(P[0][0],P[0][1]);const m=k*(P.length-1),i=Math.floor(m);for(let j=1;j<=i;j++)ctx.lineTo(P[j][0],P[j][1]);if(i<P.length-1){const u=m-i,a=P[i],b=P[i+1],h=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];ctx.lineTo(h[0],h[1]);return h;}return P[P.length-1];};
ctx.lineCap='round';ctx.setLineDash([4*s,7*s]);ctx.lineDashOffset=0;path(1);ctx.strokeStyle=rgba(col,(dk?.3:.4)*f);ctx.lineWidth=1.8*s;ctx.stroke();
if(dk)ctx.globalCompositeOperation='lighter';ctx.setLineDash([]);path(prog);ctx.strokeStyle=rgba(col,.16*f);ctx.lineWidth=9*s;ctx.stroke();
ctx.setLineDash([6*s,6*s]);ctx.lineDashOffset=-T*36*s;const h=path(prog);ctx.strokeStyle=rgba(col,.95*f);ctx.lineWidth=2.8*s;ctx.stroke();ctx.setLineDash([]);
if(tr){S.head=h;glow(h[0],h[1],0,26*s,col,dk?.85:.55);ctx.fillStyle=dk?'#fff':col;circ(h[0],h[1],4.8*s);ctx.fill();}
ctx.globalCompositeOperation='source-over';ctx.lineCap='butt';}
function showCard(n,e,from,mode){if(!card||!o.describe)return;card.innerHTML=o.describe(n.p,e,from&&{p:from.n.p,e:from.e},mode);card.dataset.state=n.p.state;card.classList.add('sw-on');cardSz=null;if(cardN!==n)cardPick=null;cardN=n;}
function hideCard(){if(card)card.classList.remove('sw-on');cardN=null;}
// Everything the story card must not cover, in canvas px (pad grows each box): node discs, node labels with their sparklines, the hub and its label.
function boxes(pad:number,cam?:any){if(!L)return[];const c=cam||view,z=c.z,X=x=>(x-c.x)*z+W/2,Y=y=>(y-c.y)*z+H/2,out:any[]=[];
nodes.forEach(n=>{out.push({t:'c',x:X(n.x),y:Y(n.y),r:n.r*z+pad});out.push({t:'r',...labelRect(n,c,pad)});});
const hr=24*s;out.push({t:'c',x:X(hub.x),y:Y(hub.y),r:(hr+20*s)*z+pad});const hb=hubBox(c);
if(hb)out.push({t:'r',x:hb.x-pad,y:hb.y-pad,w:hb.w+2*pad,h:hb.h+2*pad});return out;}
// The label boxes and discs of the nodes in panel px under camera c: what the hub label must not meet.
function nodeBoxes(c:any){return nodes.flatMap((n:any)=>[{t:'r',...labelRect(n,c,0)},{t:'c',x:(n.x-c.x)*c.z+W/2,y:(n.y-c.y)*c.z+H/2,r:n.r*c.z}] as any[]).concat(cardBox(c));}
// The page story card under camera c as a box list (empty when the card is not drawn over the canvas): the hub label must not meet it.
function cardBox(c:any):any[]{if(!card||!cardN||o.big||!L||L.compact||PH.matches||!card.classList.contains('sw-on'))return[];return[{t:'r',...cardRect(cardN,cardCam(c))}];}
// The camera the page card is placed for: while the arrive camera is still moving, the one it moves to (the card does not cross the hub on the way).
function cardCam(c:any){return c===view&&S.phase==='arrive'&&S.camT&&!hover?S.camT:c;}
// The rectangle of the page story card beside node n under camera c (panel px).
function cardRect(n:any,c:any){const sx=(n.x-c.x)*c.z+W/2,sy=(n.y-c.y)*c.z+H/2,cw=card.offsetWidth,ch=card.offsetHeight,off=ringR(n,'queue')*c.z+14*s,right=sx<W/2;return{x:Math.max(8,Math.min(W-cw-8,right?sx+off:sx-off-cw)),y:Math.max(8,Math.min(H-ch-8,sy-ch/2)),w:cw,h:ch};}
// The hub label box under camera c, as drawn: free of the nodes when a place is free, else the first whole one.
function hubBox(c:any,others?:any[],pad=0){ctx.font=F.hub;const z=c.z,w=(ctx.measureText(getD().fleet_paused?'FLEET PAUSED':'FLEET ENGINE').width+18*fs)*z,h=12*fs*z,sx=(hub.x-c.x)*z+W/2,sy=(hub.y-c.y)*z+H/2,dy=58*s*z;
return hubLabelBox(sx,sy,w,h,dy,others||nodeBoxes(c),W,H,pad)||(others?null:hubLabelBox(sx,sy,w,h,dy,[],W,H));}
// The label box of a node (name, state word, sparkline and count) in panel px under camera c, grown by pad.
function labelRect(n:any,c:any,pad:number){const z=c.z,{lx,ly,al}=lab(n),w=n.lw,x0=al==='center'?lx-w/2:al==='left'?lx:lx-w;return{x:(x0-c.x)*z+W/2-pad,y:(ly-c.y)*z+H/2-pad,w:w*z+2*pad,h:L.bh*z+2*pad};}
// The first camera, zoom Z down to 1, that cuts no node (label with its halo and footprint, grown by the drift of the nodes) and that ok accepts.
function viewFit(zMax:number,pans:number[][]|((z:number)=>number[][]),ok:(c:any)=>boolean){return pickView(zMax,pans,c=>nodes.map(n=>({r:labelRect(n,c,2*fs+8*s*c.z),d:{x:(n.x-c.x)*c.z+W/2,y:(n.y-c.y)*c.z+H/2,r:(n.r+20*s)*c.z}})),ok,W,H,hubRate);}
// The rate of the hub under camera c for pickView: its centre inside the inset (with the drift), a whole free label, and the core disc whole inside the inset.
function hubRate(c:any,g:any[]){const z=c.z,sx=(hub.x-c.x)*z+W/2,sy=(hub.y-c.y)*z+H/2,mx=10*s*z,my=7*s*z,hr=24*s*z;
if(sx<INSET+mx||sx>W-INSET-mx||sy<INSET+my||sy>H-INSET-my)return 0;
if(!hubBox(c,g.flatMap(q=>[{t:'r',...q.r},{t:'c',x:q.d.x,y:q.d.y,r:q.d.r}]).concat(cardBox(c)),8*s*z))return 0;
return sx-hr-mx>=INSET&&sx+hr+mx<=W-INSET&&sy-hr-my>=INSET&&sy+hr+my<=H-INSET?2:1;}
// The widths the stream card may take (natural, 310, 260 px) with the height each one gives.
function sizes(){if(!cardSz){card.style.width='';const nat=card.offsetWidth;cardSz=[];[nat,310,260].filter(w=>w<=nat).forEach(w=>{card.style.width=w+'px';cardSz.push({w,h:card.offsetHeight});});}return cardSz;}
// The camera of the arrive phase: the stream stays on the full-fit view; on the page the first of these (zoom from the design zoom down to 1, pan a share of the way from the centre to the node, past the node too) that keeps the node in view
// and cuts no label (a node that cannot fit is panned wholly off); none = the full-fit view.
function fitCam(n){if(o.big)return{z:1,x:L.cx,y:L.cy};const Z=L.compact?1.12:1.32;
const pans=[.6,.8,1,1.2,1.4,1.7,2,0].map(f=>[L.cx+(n.x-L.cx)*f,L.cy+(n.y-L.cy)*f]);
for(let i=-8;i<=8;i++)for(let j=-6;j<=6;j++)pans.push([L.cx+i*W/8,L.cy+j*H/8]);
pans.splice(8,pans.length,...pans.slice(8).sort((a,b)=>Math.hypot(a[0]-n.x,a[1]-n.y)-Math.hypot(b[0]-n.x,b[1]-n.y)));
// Pans that put the hub centre at chosen places of the panel: a column of nodes can only be panned off while the hub centre stays inside the inset, a window a few px wide.
const hubPans=(z:number)=>[26,40,60,W/2,W-60,W-40,W-26].flatMap(tx=>[26,H/4,H/2,H*.75,H-26].map(ty=>[hub.x-(tx-W/2)/z,hub.y-(ty-H/2)/z]));
return viewFit(Z,z=>pans.concat(hubPans(z)),c=>{const ax=(n.x-c.x)*c.z+W/2,ay=(n.y-c.y)*c.z+H/2;if(!(ax>60&&ax<W-60&&ay>60&&ay<H-60))return false;const cb=cardBox(c);return !cb.length||!hitsBox(cb[0],{t:'c',x:(hub.x-c.x)*c.z+W/2,y:(hub.y-c.y)*c.z+H/2,r:(24*s+10*s)*c.z});})||{z:1,x:L.cx,y:L.cy};}
function placeCorner(n,sx,sy){sizes();
const pk=pickCorner(W,H,cardSz,{x:sx,y:sy},boxes(10),8,cardPick&&cardPick.corner);
if(!pk){card.style.visibility='hidden';return;}card.style.visibility='';cardPick=pk;card.style.width=pk.w+'px';card.style.transform=`translate(${Math.round(pk.x+cvOff.x)}px,${Math.round(pk.y+cvOff.y)}px)`;
const ax=Math.max(pk.x,Math.min(pk.x+pk.w,sx)),ay=Math.max(pk.y,Math.min(pk.y+pk.h,sy)),dx=ax-sx,dy=ay-sy,d=Math.hypot(dx,dy)||1,r0=n.r*view.z+5;if(d<r0+4)return;
const c=C.state[n.p.state];ctx.strokeStyle=rgba(c,.75);ctx.lineWidth=1.2;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(sx+dx/d*r0,sy+dy/d*r0);ctx.lineTo(ax,ay);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=c;circ(ax,ay,3);ctx.fill();}
function placeCard(){if(!card||!cardN)return;const n=cardN,sx=(n.x-view.x)*view.z+W/2,sy=(n.y-view.y)*view.z+H/2;
const ph=PH.matches;if(o.dock&&(card.parentNode===o.dock)!==ph)(ph?o.dock:o.overlay).appendChild(card);
if(ph){card.classList.remove('sw-dock');return;}
if(L.compact){card.classList.add('sw-dock');return;}card.classList.remove('sw-dock');
if(o.big){placeCorner(n,sx,sy);return;}
const{x,y,w:cw,h:ch}=cardRect(n,cardCam(view)),right=sx<W/2;
card.style.transform=`translate(${Math.round(x+cvOff.x)}px,${Math.round(y+cvOff.y)}px)`;
const ax=right?x:x+cw,ay=Math.max(y+16,Math.min(y+ch-16,sy)),dx=ax-sx,dy=ay-sy,d=Math.hypot(dx,dy)||1,r0=n.r*view.z+5;if(d<r0+4)return;
const c=C.state[n.p.state];ctx.strokeStyle=rgba(c,.75);ctx.lineWidth=1.2;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(sx+dx/d*r0,sy+dy/d*r0);ctx.lineTo(ax,ay);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=c;circ(ax,ay,3);ctx.fill();}
function hit(ev){const r=cv.getBoundingClientRect(),sx=(ev.clientX-r.left)*(W/r.width),sy=(ev.clientY-r.top)*(H/r.height),wx=(sx-W/2)/view.z+view.x,wy=(sy-H/2)/view.z+view.y;let best=null,bd=1e9;nodes.forEach(n=>{const d=Math.hypot(n.x-wx,n.y-wy);if(d<ringR(n,'active')+8*s&&d<bd){bd=d;best=n;}});return best;}
function setHover(n){if(n===hover)return;hover=n;cv.style.cursor=n?'pointer':'';
if(n){const e=getD().events.find(x=>x.project===n.id);showCard(n,e,null,'hover');n.flash=Math.max(n.flash,.6);}else if(o.tour&&S.phase==='arrive'&&S.cur)storyCard();else hideCard();kick();}
function drawNode(n){const p=n.p,st=p.state,c=C.state[st]||C.ter,dk=C.dark,foc=o.tour&&n===S.cur&&S.phase==='arrive'&&S.t<2.2,hb=foc?1+.16*Math.max(0,Math.sin(S.t*TAU*1.25))*(1-S.t/2.2):1,nf=discFade({x:(n.x-view.x)*view.z+W/2,y:(n.y-view.y)*view.z+H/2,r:n.r*view.z},W,H),br=(st==='working'&&running()?1+.05*Math.sin(T*1.8+n.phase):1)*hb,r=n.r*br,fl=Math.max(n.flash,foc?.7*(1-S.t/2.2):0);if(!nf)return;ctx.globalAlpha=dimOf(n)*nf;
const ga=(st==='working'?.42:st==='review'?.3:st==='idle'?.09:.06)*(dk?1:.6)+fl*.4;glow(n.x,n.y,r*.5,r*3.3,c,ga);
ctx.lineWidth=1;['done','held','active','queue'].forEach(k=>{ctx.strokeStyle=rgba(C.ring[k],(st==='working'?.13:.07)*(dk?1:1.6));circ(n.x,n.y,ringR(n,k));ctx.stroke();});
// particles
const pa=st==='idle'?.55:st==='paused'?.45:1;
n.parts.forEach(q=>{const R=q.tr<1?ringR(n,q.from)+(ringR(n,q.ring)-ringR(n,q.from))*ease(q.tr):ringR(n,q.ring),a=q.a+(q.tr<1?(1-q.tr)*.6:0),x=n.x+Math.cos(a)*R,y=n.y+Math.sin(a)*R;
let col=C.ring[q.ring];if(q.ring==='active'&&n.held>0&&Math.sin(T*18+q.a*5)>-.2)col=C.peach;
if(q.ring==='queue'){ctx.strokeStyle=rgba(col,.8*pa);ctx.lineWidth=1.1*s;circ(x,y,1.9*s);ctx.stroke();return;}
if(q.ring==='done'){ctx.fillStyle=rgba(col,.55*pa);circ(x,y,1.3*s);ctx.fill();return;}
if(q.ring==='active'&&st==='working'&&running()){ctx.strokeStyle=rgba(col,.35);ctx.lineWidth=1.3*s;ctx.beginPath();ctx.arc(n.x,n.y,R,a-.55,a);ctx.stroke();}
glow(x,y,0,6*s,col,(dk?.5:.3)*pa);ctx.fillStyle=rgba(col,pa);circ(x,y,(q.ring==='active'?2.5:2.2)*s);ctx.fill();});
// disk
ctx.fillStyle=dk?C.crust:C.card;circ(n.x,n.y,r);ctx.fill();ctx.fillStyle=rgba(c,dk?.16:.1);ctx.fill();
ctx.strokeStyle=rgba(c,st==='idle'?.7:st==='paused'?.6:1);ctx.lineWidth=(2+fl*1.6)*s;if(st==='paused')ctx.setLineDash([3*s,3*s]);circ(n.x,n.y,r);ctx.stroke();ctx.setLineDash([]);
if(st==='working'){ctx.strokeStyle=rgba(c,.85);ctx.lineWidth=1.6*s;const a0=T*1.4+n.phase;[0,Math.PI].forEach(o2=>{ctx.beginPath();ctx.arc(n.x,n.y,r+4.5*s,a0+o2,a0+o2+1.2);ctx.stroke();});}
else if(st==='review'){ctx.strokeStyle=rgba(c,.7);ctx.lineWidth=1.2*s;ctx.setLineDash([2*s,4*s]);ctx.lineDashOffset=-T*3;circ(n.x,n.y,r+4.5*s);ctx.stroke();ctx.setLineDash([]);}
ctx.fillStyle=st==='idle'?C.sub:c;ctx.font=`700 ${Math.round(r*.6)}px ${SANS}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(mono(p.name),n.x,n.y+r*.04);}
function drawHub(D){const x=hub.x,y=hub.y,hr=24*s,dk=C.dark,paused=D.fleet_paused,ac=paused?C.ter:C.accent,run=running()&&!paused;
glow(x,y,hr*.4,hr*3.6,ac,(dk?.34:.22)+hub.flash*.3);
ctx.lineWidth=1;for(let i=0;i<60;i++){const a=i/60*TAU+(run?T*.08:0),l=i%5?3*s:6*s,r0=hr+14*s;ctx.strokeStyle=rgba(i%5?C.ter:ac,i%5?.4:.8);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);ctx.lineTo(x+Math.cos(a)*(r0+l),y+Math.sin(a)*(r0+l));ctx.stroke();}
ctx.strokeStyle=rgba(ac,.75);ctx.lineWidth=1.6*s;for(let k=0;k<3;k++){const a=k*TAU/3-(run?T*.5:0);ctx.beginPath();ctx.arc(x,y,hr+7*s,a,a+1.3);ctx.stroke();}
ctx.strokeStyle=rgba(ac,.18);ctx.lineWidth=1;ctx.setLineDash([2*s,4*s]);ctx.lineDashOffset=run?T*5:0;circ(x,y,hr+26*s);ctx.stroke();ctx.setLineDash([]);
ctx.fillStyle=dk?C.crust:C.card;circ(x,y,hr);ctx.fill();ctx.strokeStyle=ac;ctx.lineWidth=(2+hub.flash*1.5)*s;ctx.stroke();
const k=hr*.42*(run?1+.06*Math.sin(T*2.2):1);ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle=ac;const rr=k*.28;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(-k/2,-k/2,k,k,rr);else ctx.rect(-k/2,-k/2,k,k);ctx.fill();ctx.restore();
const hz=view.z,cx=(x-view.x)*hz+W/2,cy=(y-view.y)*hz+H/2,hb=cx>=0&&cx<=W&&cy>=0&&cy<=H?hubBox(view):null;
if(hb){ctx.font=F.hub;ctx.textAlign='center';ctx.textBaseline='top';txt(paused?'FLEET PAUSED':'FLEET ENGINE',(hb.x+hb.w/2-W/2)/hz+view.x,(hb.y-H/2)/hz+view.y,C.sub,1.5);}}
function txt(t,x,y,col,ls?){if(ls&&'letterSpacing' in ctx)ctx.letterSpacing=ls*fs+'px';ctx.lineJoin='round';ctx.lineWidth=3.5*fs;ctx.strokeStyle=C.halo;ctx.strokeText(t,x,y);ctx.fillStyle=col;ctx.fillText(t,x,y);if('letterSpacing' in ctx)ctx.letterSpacing='0px';}
let actMax=1;
function lab(n){let lx,ly,al='center';if(n.side){al=n.ux>0?'left':'right';lx=n.x+(n.ux>0?1:-1)*(L.Rq+L.pad);ly=n.y-L.bh/2;}else{lx=n.x;ly=n.uy<0?n.y-L.Rq-L.pad-L.bh:n.y+L.Rq+L.pad;}return{lx,ly,al};}
function label(n){const p=n.p,st=p.state,c=C.state[st];const{lx,ly,al}=lab(n),fa=edgeFade(labelRect(n,view,0),W,H);if(!fa)return;ctx.globalAlpha=dimOf(n,true)*fa;
ctx.textAlign=al;ctx.textBaseline='top';ctx.font=F.name;txt(p.name,lx,ly,C.text);
ctx.font=F.sub;txt(WORD[st]||String(st).toUpperCase(),lx,ly+L.l1,st==='idle'?C.ter:c,1.2);
if(!L.spark)return;ctx.globalAlpha=dimOf(n)*fa;const a=p.activity_24h||[],sw=L.sw,sh=L.sh,y0=ly+L.l1+L.l2+5*fs,x0=al==='center'?lx-(sw+L.tw)/2:al==='left'?lx:lx-sw-L.tw,bw=sw/24;
ctx.fillStyle=C.halo;ctx.fillRect(x0-2,y0-2,sw+4,sh+4);
a.forEach((v,i)=>{if(v){const h=Math.max(2,v/actMax*sh);ctx.fillStyle=rgba(st==='working'?C.green:st==='review'?C.mauve:C.sub,i===23?1:.75);ctx.fillRect(x0+i*bw,y0+sh-h,bw-1,h);}else{ctx.fillStyle=rgba(C.line,.8);ctx.fillRect(x0+i*bw,y0+sh-1,bw-1,1);}});
ctx.textAlign='left';ctx.textBaseline='bottom';ctx.font=F.sub;txt(String(a.reduce((x,y)=>x+y,0)),x0+sw+5*fs,y0+sh+1,C.sub);}
function calcMax(){actMax=Math.max(1,...getD().projects.flatMap(p=>p.activity_24h||[]));}
function running(){return onScreen&&!document.hidden&&!RM.matches;}
function frame(ts){raf=0;if(!cv)return;if(!running()){draw();return;}const dt=lastTs?Math.min(.05,(ts-lastTs)/1000):.016;lastTs=ts;step(dt);draw();raf=requestAnimationFrame(frame);}
function kick(){if(!cv)return;if(running()){if(!raf){lastTs=0;raf=requestAnimationFrame(frame);}}else draw();}
const reset=()=>{cardSz=cardPick=S.camT=null;S.t=0;cv=null;ctx=null;card=null;cardN=null;hover=null;pin=null;L=null;nodes=[];byId={};stars=[];pulses=[];ripples=[];carriers=[];T=0;lastTs=0;raf=0;onScreen=true;dimA=0;view.z=1;S.q=[];S.phase='idle';S.cur=S.prevN=S.ev=null;o={};};
let off:Array<()=>void>=[];
export const FleetGraph={
init(canvas,getData,opts){if(cv)FleetGraph.destroy();cv=canvas;ctx=cv.getContext('2d');getD=getData;o=opts||{};RM=matchMedia('(prefers-reduced-motion: reduce)');PH=matchMedia('(max-width:480px)');readC();build();calcMax();
if(o.overlay){card=document.createElement('div');card.className='sw-callout';card.setAttribute('aria-live','polite');o.overlay.appendChild(card);}
const on=(t,type,fn)=>{t.addEventListener(type,fn);off.push(()=>t.removeEventListener(type,fn));};
on(cv,'pointermove',ev=>{if(ev.pointerType==='touch'||pin)return;setHover(hit(ev));});
on(cv,'pointerleave',()=>{if(!pin)setHover(null);});
on(cv,'click',ev=>{const n=hit(ev);pin=n&&n!==pin?n:null;setHover(pin);});
const ro=new ResizeObserver(resize);ro.observe(cv);off.push(()=>ro.disconnect());
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{onScreen=es[0].isIntersecting;kick();});io.observe(cv);off.push(()=>io.disconnect());}
on(document,'visibilitychange',kick);on(RM,'change',kick);on(PH,'change',kick);
// Read-only view of the camera and of the boxes the card must not cover, for scripts/fleet-live-frame-check.mjs (page px).
Object.defineProperty(window,'__fleetGraph',{configurable:true,get:()=>({view:{z:view.z,x:view.x,y:view.y},phase:S.phase,t:S.t,arrive:S.n,settled:!!S.settled,labels:()=>{const r=cv.getBoundingClientRect();const hb=hubBox(view);return nodes.map(n=>{const b=labelRect(n,view,0);return{x:b.x+r.left,y:b.y+r.top,w:b.w,h:b.h,a:edgeFade(b,W,H),dx:(n.x-view.x)*view.z+W/2+r.left,dy:(n.y-view.y)*view.z+H/2+r.top,dr:n.r*view.z};}).concat(hb?[{hub:1,x:hb.x+r.left,y:hb.y+r.top,w:hb.w,h:hb.h,a:1,dx:(hub.x-view.x)*view.z+W/2+r.left,dy:(hub.y-view.y)*view.z+H/2+r.top,dr:24*s*view.z}] as any[]:[]);},boxes:()=>{const r=cv.getBoundingClientRect();return boxes(0).map(b=>({...b,x:b.x+r.left,y:b.y+r.top}));}})});off.push(()=>{delete (window as any).__fleetGraph;});
const mo=new MutationObserver(()=>{readC();draw();});mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});off.push(()=>mo.disconnect());
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(cv){layout();draw();}});
resize();kick();},
event(e,opt){if(!cv)return;const n=byId[e.project];if(!n)return;const type=norm(e.type),vo=opt&&opt.visualOnly;calcMax();
if(!running()){if(!vo)movePart(n,type);draw();return;}
hub.flash=1;if(pulses.length>14)pulses.shift();pulses.push({n,type,t:0,dur:1.5,visualOnly:vo});kick();},
refresh(){if(!cv)return;build();calcMax();layout();draw();},
story(e){S.q.push(e);if(S.q.length>3)S.q.splice(0,S.q.length-3);},
tour(on){o.tour=!!on;S.t=0;if(!on){S.phase='idle';S.cur=S.prevN=null;if(!hover)hideCard();}kick();},
destroy(){if(raf)cancelAnimationFrame(raf);off.forEach(f=>f());off=[];if(card)card.remove();reset();}
};
