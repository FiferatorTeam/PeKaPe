'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const MIN=6e4,TZ='Europe/Warsaw',hm=new Intl.DateTimeFormat('pl-PL',{timeZone:TZ,hour:'2-digit',minute:'2-digit'}),dfmt=new Intl.DateTimeFormat('pl-PL',{timeZone:TZ,day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
const now=()=>Date.now(),T=t=>hm.format(t);
const warsaw=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(now());return p.replace(/-/g,'')};
function base(d){const y=+d.slice(0,4),m=+d.slice(4,6)-1,k=+d.slice(6,8);const u=Date.UTC(y,m,k,11);const h=+new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',hourCycle:'h23'}).format(u);return u-(h-12)*36e5-432e5}
let DAY=null,TR=[],LIVE=null,liveIx={},liveNo={},liveV=0,liveErr='',sel=null,filter='all',view='map',visible=true,pt=null;
const dead=()=>!window.Native;

/* ---------- rozkład ---------- */
function setDay(d,all){DAY=d;TR=[];d.sh=[];
 for(const t of d.trips)for(const[mask,date]of[[1,d.date],[2,d.prev]])if(t[1]&mask){const f=t[9];
  TR.push({id:t[0],date,iso:date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6),b:base(date),ag:t[2],cat:t[3],name:t[4],head:t[5],pcat:t[6],shp:t[7],veh:t[8],f,nr:(String(t[10]||'').match(/^\d+/)||String(t[4]).match(/^\d+/)||[''])[0],no:(t[4].match(/^[\d/]+/)||[t[4]])[0],v:-1,s0:base(date)+f[3]*1e3,s1:base(date)+f[f.length-5]*1e3})}
 if(!all)TR=TR.filter(t=>t.s1>now()-3*36e5||t.date===d.date);
}
function shape(i){if(i<0)return null;if(DAY.sh[i])return DAY.sh[i];const r=DAY.shapes[i],n=r.length/3;if(n<2)return null;const a=new Float64Array(n),o=new Float64Array(n),k=new Float64Array(n);let x=0,y=0,z=0;for(let j=0;j<n;j++){x+=r[j*3];y+=r[j*3+1];z+=r[j*3+2];a[j]=x/1e5;o[j]=y/1e5;k[j]=z/100}return DAY.sh[i]={a,o,k,n}}
function at(s,km){let l=0,h=s.n-1;if(km<=s.k[0])return[s.a[0],s.o[0]];if(km>=s.k[h])return[s.a[h],s.o[h]];while(h-l>1){const m=l+h>>1;s.k[m]<=km?l=m:h=m}const q=s.k[h]-s.k[l],f=q>0?(km-s.k[l])/q:0;return[s.a[l]+(s.a[h]-s.a[l])*f,s.o[l]+(s.o[h]-s.o[l])*f]}
/* Godziny danego pociągu po uwzględnieniu danych na żywo */
function calc(t){if(t.w)return t;if(t.v===liveV&&t.S)return t;t.v=liveV;const f=t.f,S=[];
 for(let i=0;i<f.length;i+=7)S.push({q:f[i],i:f[i+1],pa:t.b+f[i+2]*1e3,pd:t.b+f[i+3]*1e3,a:0,d:0,km:f[i+4],pl:f[i+5],tr:f[i+6],ok:false,cx:false});
 for(const s of S){s.a=s.pa;s.d=s.pd}
 const u=liveIx[t.id+'|'+t.iso]||liveNo[t.ag+'|'+t.no.split('/')[0]+'|'+t.iso];t.live=!!u;t.cx=!!(u&&u.cancelled);t.det=!!(u&&u.detour);t.delay=null;let lc=-1;
 if(u&&u.stop_times&&!t.det){const m=new Map(S.map(s=>[s.q,s]));
  for(const x of u.stop_times){const s=m.get(x.stop_sequence);if(!s)continue;s.cx=!!x.cancelled;s.ok=!!x.confirmed;const a=x.arrival?Date.parse(x.arrival):NaN,d=x.departure?Date.parse(x.departure):NaN;
   if(a===a)s.a=a;else if(d===d)s.a=Math.min(d,s.pa+Math.max(0,d-s.pd));if(d===d)s.d=d;else if(a===a)s.d=s.pd+Math.max(0,a-s.pa)}
  S.forEach((s,i)=>{if(s.ok&&!s.cx)lc=i});
  const n=S.slice(lc+1).find(s=>!s.cx);
  if(lc>=0){const c=S[lc],dl=lc===S.length-1?c.a-c.pa:c.d-c.pd;t.delay=Math.round(dl/MIN);
   if(n&&dl>=MIN&&Math.abs(n.a-n.pa)<1e3)for(let i=lc+1;i<S.length;i++){S[i].a=Math.max(S[i].a,S[i].pa+dl);S[i].d=Math.max(S[i].d,S[i].pd+dl)}}
  else if(n)t.delay=Math.round((n.d-n.pd)/MIN)}
 let p=0;for(const s of S){if(s.cx)continue;s.a=Math.max(s.a,p);s.d=Math.max(s.d,s.a);p=s.d}
 t.S=S;t.M=S.filter(s=>!s.cx);t.lc=lc;return t}
function pos(t,n){if(t.w)return wPos(t,n);calc(t);const M=t.M;if(t.cx||M.length<2)return null;const L=M.length-1;if(n<M[0].d-10*MIN||n>M[L].a+3*MIN)return null;
 let i=0;while(i<L&&n>=M[i+1].a)i++;const A=M[i],B=M[i+1],run=!!B&&n>A.d,fr=run?(n-A.d)/Math.max(1,B.a-A.d):0;const s=shape(t.shp);let ll;
 if(s&&A.km>=0&&(!B||B.km>=0))ll=at(s,A.km+(B?(B.km-A.km)*fr:0));
 else{const p=DAY.stops[A.i],q=B?DAY.stops[B.i]:p;ll=[p[1]+(q[1]-p[1])*fr,p[2]+(q[2]-p[2])*fr]}
 if(!ll[0])return null;return{ll,i,run,A,B,v:run&&A.km>=0&&B.km>=0?Math.round((B.km-A.km)/((B.a-A.d)/36e5)):0}}
const maybe=n=>TR.filter(t=>t.s0-15*MIN<n&&t.s1+240*MIN>n);
const label=t=>t.w?t.lab:t.cat+' '+t.no,title=t=>t.w?t.nam:t.name.slice(t.no.length).trim();
const cls=t=>{if(t.w&&t.delay==null)return t.cx?'bad':'wl';calc(t);return t.cx?'bad':t.delay==null?'no':t.delay<=5?'ok':t.delay<=15?'mid':'bad'};
const dtxt=t=>{if(t.w)return wTxt(t);calc(t);return t.cx?'odwołany':t.delay==null?(t.live?'brak danych':'wg rozkładu'):t.delay<=0?'o czasie':'+'+t.delay+' min'};
const COL={IC:'#e2571a',KM:'#13803b',PR:'#b3202c',KS:'#1f5fae',KD:'#8a6a00',KW:'#8a4b12',SKM:'#b3202c',SKMT:'#20508e',LKA:'#a3254f',KML:'#1b4f8a',AR:'#137c88',RJ:'#8f6d00',LEO:'#2b2f36'};
const col=t=>t.w?t.col:t.cat==='EIP'?'#0c2f6e':t.cat==='TLK'?'#7a0f96':t.cat==='EIC'?'#555c61':COL[t.ag]||'#44555c';
const tag=t=>`<span class="tag" style="background:${col(t)}">${esc(label(t))}</span>`;
const far=t=>t.w?t.far:/^(IC|RJ|LEO)$/.test(t.ag);

/* ---------- na żywo ---------- */
let polling=false;
const ixLive=(j,ix,no)=>{for(const u of j&&j.trip_updates||[]){ix[u.trip_id+'|'+u.start_date]=u;for(const n of u.numbers||[])no[u.agency_id+'|'+n+'|'+u.start_date]=u}};let polled=0,liveAt=0;
async function poll(force){if(polling||!DAY||!(visible||force))return;polled=now();polling=true;try{const r=await fetch('/data/live.json');if(!r.ok)throw 0;const j=await r.json();LIVE=j;liveAt=now();liveIx={};liveNo={};
 ixLive(j,liveIx,liveNo);liveErr=''}catch(e){liveErr='Brak połączenia z danymi o opóźnieniach'}liveV++;polling=false;draw();if(sel)showTrain(sel,true)}
function status(c){const ws=window.wStat&&wStat();if(ws)return $('#stat').innerText=ws;if(!DAY)return $('#stat').textContent='';let s=c+' '+pl(c,'pociąg','pociągi','pociągów')+' w trasie';if(liveErr)s+='\n'+liveErr;else if(LIVE){const m=Math.round((now()-Date.parse(LIVE.timestamp))/MIN);s+='\nOpóźnienia: '+(m<1?'przed chwilą':m<120?m+' min temu':'dane sprzed ponad 2 godzin')}else s+='\nŁaduję opóźnienia…';$('#stat').innerText=s}
const pl=(n,a,b,c)=>n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c;

/* ---------- mapa ---------- */
const map=L.map('map',{zoomControl:false,attributionControl:true,minZoom:3,maxZoom:18,worldCopyJump:true}).setView([52.1,19.4],6);
map.attributionControl.setPrefix('').addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · PKP PLK · GTFS: M. Kuranowski');
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(map);
const rr=L.canvas({padding:.3}),lines=NET.w.map(w=>{const p=[];let a=0,b=0;for(let i=0;i<w.length;i+=2){a+=w[i];b+=w[i+1];p.push([a/1e4,b/1e4])}return p});
L.polyline(lines,{renderer:rr,color:'#35606e',weight:1.6,opacity:.55,interactive:false,smoothFactor:1.5}).addTo(map);
const routeL=L.polyline([],{color:'#102a33',weight:5,opacity:.75,interactive:false}).addTo(map);let ptM=null;
const cv=document.createElement('canvas');cv.style.cssText='position:absolute;pointer-events:none;z-index:650';map.getPanes().markerPane.appendChild(cv);let hits=[],lhits=[],GR=[],zooming=false;
const CC={ok:'#16834f',mid:'#d98200',bad:'#c22a23',no:'#6b7c84',wl:'#1f6fb5'};
function show(t){if(filter==='frt')return false;if(filter==='far')return far(t);if(filter==='reg')return !far(t);if(filter==='late'){calc(t);return t.delay>5}return true}
function draw(){if(!DAY&&!(window.WT&&WT.length)||zooming)return;const n=now(),z=map.getZoom(),sz=map.getSize(),r=window.devicePixelRatio||1;if(cv.width!==Math.round(sz.x*r)||cv.height!==Math.round(sz.y*r)){cv.width=Math.round(sz.x*r);cv.height=Math.round(sz.y*r);cv.style.width=sz.x+'px';cv.style.height=sz.y+'px'}
 L.DomUtil.setPosition(cv,map.containerPointToLayerPoint([0,0]));const g=cv.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,sz.x,sz.y);hits=[];let c=0;const big=z>=10,rad=z<7?3.6:z<9?5:6.5;g.font='700 12px Roboto,sans-serif';g.textBaseline='middle';const list=[];
 for(const t of window.WT?maybe(n).concat(WT):maybe(n)){const p=pos(t,n);if(!p)continue;c++;if(!show(t)&&t!==sel)continue;const q=map.latLngToContainerPoint(p.ll);if(q.x<-60||q.y<-60||q.x>sz.x+60||q.y>sz.y+60)continue;list.push([t,p,q])}
 list.sort((a,b)=>(a[0]===sel)-(b[0]===sel)||(a[0].delay||0)-(b[0].delay||0));
 /* pociągi w tym samym punkcie (na stacji znamy tylko stację, nie peron) tworzą jedną grupę */
 const G=[];if(big)for(const e of list){const o=G.find(o=>Math.hypot(o.x-e[2].x,o.y-e[2].y)<8);if(o)o.l.push(e);else G.push({x:e[2].x,y:e[2].y,l:[e]})}
 for(const[t,p,q]of list){const k=CC[cls(t)];hits.push([q.x,q.y,t]);
  if(p.run){const f=pos(t,n+45e3);if(f){const w=map.latLngToContainerPoint(f.ll),a=Math.atan2(w.y-q.y,w.x-q.x);if(w.distanceTo(q)>.05){g.save();g.translate(q.x,q.y);g.rotate(a);g.fillStyle=k;g.beginPath();g.moveTo(rad+6,0);g.lineTo(rad-1,-rad*.75);g.lineTo(rad-1,rad*.75);g.fill();g.restore()}}}
  g.beginPath();g.arc(q.x,q.y,rad,0,7);g.fillStyle=k;g.fill();g.lineWidth=t===sel?3:1.3;g.strokeStyle=t===sel?'#ffc21a':'#fff';g.stroke()}
 for(const o of G)if(o.l.length>1){g.beginPath();g.arc(o.x,o.y,10,0,7);g.fillStyle='#102a33';g.fill();g.lineWidth=2;g.strokeStyle=o.l.some(e=>e[0]===sel)?'#ffc21a':'#fff';g.stroke();g.fillStyle='#fff';g.textAlign='center';g.fillText(o.l.length,o.x,o.y+.5);g.textAlign='left'}
 lhits=[];const put=[],RH=22,free=b=>!put.some(a=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3]);
 const stack=(x,y,L)=>{L.sort((a,b)=>(b[0]===sel)-(a[0]===sel)||a[0].s1-b[0].s1||(a[0].id<b[0].id?-1:1));const R=L.length>4?L.slice(0,3):L,rows=R.map(e=>({t:e[0],s:label(e[0]),c:col(e[0])}));if(L.length>4)rows.push({all:L.map(e=>e[0]),s:'+'+(L.length-3)+' więcej',c:'#102a33'});
  const w=Math.max(...rows.map(r=>g.measureText(r.s).width))+14,h=rows.length*RH,x0=Math.max(2,Math.min(sz.x-w-2,x-w/2)),up=y-14-h,dn=y+14;let y0=null;for(let k=0;k<14&&y0===null;k++)for(const v of[up-k*RH/2,dn+k*RH/2])if(v>=2&&v+h<=sz.y-2&&free([x0,v,w,h])){y0=v;break}if(y0===null)y0=up;
  put.push([x0,y0,w,h]);if(Math.abs(y0-up)>1&&Math.abs(y0-dn)>1){g.beginPath();g.moveTo(x,y);g.lineTo(x,y0>y?y0:y0+h);g.strokeStyle='#102a33';g.lineWidth=1.5;g.stroke()}
  rows.forEach((r,i)=>{const yy=y0+i*RH;g.fillStyle=r.c;g.fillRect(x0,yy,w,RH-1);if(r.t&&r.t===sel){g.strokeStyle='#ffc21a';g.lineWidth=2.5;g.strokeRect(x0+1,yy+1,w-2,RH-3)}g.fillStyle='#fff';g.fillText(r.s,x0+7,yy+RH/2+.5);lhits.push([x0,yy,w,RH,r.t||r.all])})};
 if(big)for(const o of G.sort((a,b)=>b.l.some(e=>e[0]===sel)-a.l.some(e=>e[0]===sel)||b.l.length-a.l.length||a.y-b.y||a.x-b.x))stack(o.x,o.y,o.l);else{const e=list.find(e=>e[0]===sel);if(e)stack(e[2].x,e[2].y,[e])}
 GR=G;
 status(c)}
map.on('zoomstart',()=>{zooming=true;cv.style.display='none'}).on('zoomend',()=>{zooming=false;cv.style.display='';draw()}).on('move moveend resize',draw);
map.on('click',e=>{if(pickCb)return pickDone(e.latlng);const p=e.containerPoint,lh=lhits.find(r=>p.x>=r[0]-4&&p.x<=r[0]+r[2]+4&&p.y>=r[1]&&p.y<r[1]+r[3]);if(lh)return Array.isArray(lh[4])?trainsAt(lh[4]):showTrain(lh[4]);const gr=GR.find(o=>o.l.length>1&&Math.hypot(o.x-p.x,o.y-p.y)<20);if(gr)return trainsAt(gr.l.map(e=>e[0]));let b=null,m=26;for(const[x,y,t]of hits){const d=Math.min(Math.hypot(x-p.x,y-p.y),Math.hypot((x-p.x)/2,y-22-p.y));if(d<m){m=d;b=t}}if(b)showTrain(b);else if(document.body.classList.contains('peek'))closeSheet()});
map.on('contextmenu',e=>pickCb?pickDone(e.latlng):window.wOn&&wOn()?wBoard([e.latlng.lat,e.latlng.lng],'w tym miejscu'):passing(e.latlng,'w tym miejscu'));
setInterval(()=>{if(visible&&view==='map')draw()},1000);

/* ---------- co tu przejedzie ---------- */
function dist(a,b,c,d){const k=Math.cos(a*Math.PI/180);return Math.hypot(a-c,(b-d)*k)*111.2}
function segd(P,A,B){const k=Math.cos(P[0]*Math.PI/180),ax=(A[1]-P[1])*k,ay=A[0]-P[0],bx=(B[1]-P[1])*k,by=B[0]-P[0],dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy,f=q?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/q)):0;return[Math.hypot(ax+f*dx,ay+f*dy)*111.2,f]}
function passes(lat,lon,lim,from,to){const out=[],P=[lat,lon],ST=20e3;for(const t of TR){if(t.s0>to||t.s1<from-4*36e5)continue;calc(t);if(t.cx)continue;const M=t.M;if(M.length<2)continue;const e=Math.min(to,M[M.length-1].a),s=Math.max(from-MIN,M[0].d);if(e<s)continue;let bd=lim,bt=0,prev=null,x=s;
  while(x<=e+ST){const p=pos(t,x);if(!p){prev=null;x+=ST;continue}const D=dist(lat,lon,p.ll[0],p.ll[1]);if(prev){const[q,f]=segd(P,prev[0],p.ll);if(q<bd-.005){bd=q;bt=prev[1]+f*(x-prev[1])}}else if(D<bd){bd=D;bt=x}prev=[p.ll,x];x+=D>lim+8?Math.max(ST,Math.min(10*MIN,(D-lim-4)/260*36e5)):ST}
  if(bt&&bt>=from)out.push({t,d:bd,at:bt})}
 return out.sort((a,b)=>a.at-b.at)}
const inTxt=t=>{const m=Math.round((t-now())/MIN);return m<0?'przed chwilą':m<1?'teraz':m<60?`za ${m} min`:`za ${Math.floor(m/60)} godz.${m%60?` ${m%60} min`:''}`};setInterval(()=>$$('[data-in]').forEach(e=>e.textContent=inTxt(+e.dataset.in)),1e4);
function passing(ll,where){pt=ll;if(ptM)ptM.remove();ptM=L.circleMarker(ll,{radius:9,color:'#102a33',weight:3,fillColor:'#ffc21a',fillOpacity:1,interactive:false}).addTo(map);map.setView(ll,Math.max(map.getZoom(),12));sel=null;
 if(!DAY)return toast('Rozkład jeszcze się wczytuje');
 sheet('<h2>Szukam pociągów…</h2>',true);setTimeout(()=>{const r=passes(ll.lat,ll.lng,1.5,now()-2*MIN,now()+2*36e5);
 sheet(`<h2>Co przejedzie ${where}</h2><div class="mut">Najbliższe 2 godziny, do 1,5 km od punktu. Godziny są szacowane, a pociągów towarowych tu nie widać.</div><div class="btns"><button class="yel" id="pz">Zaplanuj</button><button class="ghost" id="wh">Powiadamiaj o pociągach w tym miejscu</button></div><div style="margin-top:12px">${r.length?r.slice(0,40).map(x=>`<button class="card" style="background:var(--bg)" data-t="${TR.indexOf(x.t)}"><div class="row"><div>${tag(x.t)}<span class="b">${esc(title(x.t))}</span><div class="mut">do: ${esc(x.t.head)}</div></div><div style="text-align:right"><div class="b" data-in="${Math.round(x.at)}">${inTxt(x.at)}</div><div class="mut">ok. ${T(x.at)}</div><div class="d ${cls(x.t)}">${dtxt(x.t)}</div></div></div></button>`).join(''):'<div class="empty">W ciągu 2 godzin nic tędy nie jedzie. Możesz przytrzymać palec na innym miejscu mapy, najlepiej przy torach.</div>'}</div>`,true);$('#wh').onclick=()=>watchSheet([ll.lat,ll.lng]);$('#pz').onclick=()=>planSheet([ll.lat,ll.lng])},30)}
/* Okno otwiera się od razu, żeby planować można było także w domu i bez zgody na położenie. */
$('#near').onclick=()=>{if(window.wOn&&wOn()){const c=map.getCenter();return wBoard([c.lat,c.lng],'w pobliżu środka mapy')}const w=s=>{sheet(`<h2>Co przejedzie koło Ciebie</h2><div id="nw">${s}</div><div class="btns"><button class="yel" id="pz">Zaplanuj</button></div><div class="mut">Wybierzesz miejsce, dzień i godziny, a ja podpowiem najlepszą porę.</div>`,true);$('#pz').onclick=()=>planSheet()};w('Ustalam położenie…');navigator.geolocation.getCurrentPosition(p=>{if(!$('#nw')||!document.body.classList.contains('open'))return;passing(L.latLng(p.coords.latitude,p.coords.longitude),'koło Ciebie')},()=>{if($('#nw'))$('#nw').textContent='Nie znam Twojego położenia. Włącz lokalizację albo przytrzymaj palec na mapie w wybranym miejscu.'},{enableHighAccuracy:true,timeout:15e3,maximumAge:6e4})};

/* ---------- moje położenie ---------- */
let meM=null,meC=null,meB=false;
$('#loc').onclick=()=>{if(meB)return;const no=()=>{meB=false;$('#loc').classList.remove('busy');toast('Nie znam Twojego położenia. Włącz lokalizację w telefonie i zezwól na nią aplikacji.',6e3)};if(!navigator.geolocation)return no();meB=true;$('#loc').classList.add('busy');
 navigator.geolocation.getCurrentPosition(p=>{meB=false;$('#loc').classList.remove('busy');const l=[p.coords.latitude,p.coords.longitude],r=p.coords.accuracy||0;
  if(!meM){meC=L.circle(l,{radius:r,stroke:false,fillColor:'#1a73e8',fillOpacity:.15,interactive:false}).addTo(map);meM=L.circleMarker(l,{radius:13,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1,interactive:false}).addTo(map)}
  meC.setLatLng(l).setRadius(r);meM.setLatLng(l).bringToFront();if(view==='map')map.setView(l,Math.max(map.getZoom(),r>1500?11:13));if(r>1500)toast('Położenie jest przybliżone, z dokładnością do '+Math.round(r/1e3)+' km.',5e3)},no,{enableHighAccuracy:true,timeout:15e3,maximumAge:15e3})};

/* ---------- karta pociągu ---------- */
const FL={k:'klimatyzacja',i:'Wi-Fi',d:'jedzenie i picie',b:'rowery',w:'miejsce na wózek',q:'strefa ciszy',c:'przedział dla dzieci',r:'obowiązkowa rezerwacja',v:'automat z przekąskami'};
const VT={EMU:'Elektryczny zespół trakcyjny',DMU:'Spalinowy zespół trakcyjny','coupled train':'Lokomotywa z wagonami'};
const CT={'luggage car':'bagaż','buffet car':'bar','couchette car':'kuszetki','accessible car':'dla wózków','movie theater car':'kino','conductor car':'służbowy','post car':'poczta','restaurant car':'restaur.','bike storage car':'rowery','lounge car':'salonka','sleeping car':'sypialny','passenger car':'wagon'};
/* ---------- planowana lokomotywa z vagonWEB: jedna strona, dopiero gdy ktoś otworzy pociąg ---------- */
let VW={};try{VW=JSON.parse(localStorage.getItem('vagon2')||'{}')||{}}catch(e){}const vwWait={},vwErr={},vwCb={},vwWhy={};
const vwYear=t=>+t.date.slice(0,4)+(+t.date.slice(4)>=1213?1:0),vwCat=t=>['EIP','EIC','IC','TLK'].includes(t.cat)?t.cat:'IC',vwKey=t=>vwYear(t)+'|'+vwCat(t)+'|'+t.no.split('/')[0];
const vwUrl=t=>`https://www.vagonweb.cz/razeni/${vwYear(t)}/PL/PKPIC/${vwCat(t)}/${encodeURIComponent(t.no.split('/')[0])}?lang=pl`;
/* {at, p: serie z planu, a: [[dzień, numer], ...] z prawdziwych składów} */
const vwOk=(x,days)=>x&&Array.isArray(x.p)&&Array.isArray(x.a)&&now()-x.at<(x.p.length||x.a.length?days||2:1)*864e5,vwBusy=k=>vwWait[k]&&now()-vwWait[k]<9e4;
/* vagonWEB odrzuca programy (403), więc aplikacja nie odpytuje go sama; włączyć dopiero po zgodzie autora serwisu */
const VWAUTO=false;
const vwAsk=k=>{vwWait[k]=now();Native.vagon(k)},vwKeyOk=k=>/^20\d\d\|[A-Z]{2,4}\|\d{1,6}$/.test(k);
/* dane, 'czekam' albo null */
function vagon(t){if(t.ag!=='IC'||t.cat==='EIP'||dead()||!Native.vagon)return null;const k=vwKey(t),x=VW[k],have=vwOk(x,60)&&(x.p.length||x.a.length)?x:null;if(vwOk(x)||!VWAUTO)return have;if(vwBusy(k))return have||'czekam';if(vwWait[k]){delete vwWait[k];vwErr[k]=now()}if(now()-(vwErr[k]||0)<5*MIN||!vwKeyOk(k))return have;vwAsk(k);return have||'czekam'}
function vagonGot(s){const p=s.split(';'),k=p[0];delete vwWait[k];if(p[1]==='ok'){const v={at:now(),p:[],a:[]};for(const x of p.slice(2)){let m;if(/^P:.{2,24}$/.test(x))v.p.push(x.slice(2));else if(m=x.match(/^A:(20\d\d-\d\d-\d\d):([A-Z]{2}\d{2,4}[A-Z]{0,2}-\d{2,4}[A-Z]?)$/))v.a.push([m[1],m[2]])}VW[k]=v;const a=Object.keys(VW);if(a.length>600)a.sort((x,y)=>VW[x].at-VW[y].at).slice(0,150).forEach(x=>delete VW[x]);try{localStorage.setItem('vagon2',JSON.stringify(VW))}catch(e){}}else if(p[1]!=='przerwane'){vwErr[k]=now();vwWhy[k]=p[2]||''}
 if(vwCb[k]){const f=vwCb[k];delete vwCb[k];f(p[1])}
 if(window.rareDraw)rareDraw();
 if(sel&&sel.ag==='IC'&&vwKey(sel)===k&&document.body.classList.contains('open')&&$('#vwb'))showTrain(sel,true)}
/* gdy odczyt w tle się nie udał, można otworzyć stronę i odczytać z niej */
const vwRead=t=>!(window.wylaczone&&wylaczone('vagonweb'))&&t.cat!=='EIP'&&!dead()&&!!Native.vagonPage&&vwKeyOk(vwKey(t))&&!vwBusy(vwKey(t))&&!(vwOk(VW[vwKey(t)],60)&&(VW[vwKey(t)].p.length||VW[vwKey(t)].a.length));
const vwNote=t=>{const k=vwKey(t);return t.ag!=='IC'||t.cat==='EIP'||dead()?'':vwErr[k]&&!vwOk(VW[k],60)?`Nie udało się odczytać lokomotywy z vagonWEB${vwWhy[k]?' ('+esc(vwWhy[k])+')':''}.`:vwOk(VW[k])?'vagonWEB nie podaje lokomotywy tego pociągu.':vwKeyOk(k)?'Dotknij „Odczytaj z vagonWEB”, a sprawdzę, która jest w planie.':''};
const dash8=d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6),dm=d=>(+d.slice(8))+'.'+d.slice(5,7);
/* ---------- wersja próbna: seria z bocznica.eu, jedna strona po otwarciu karty pociągu ---------- */
let BZ={};try{BZ=JSON.parse(localStorage.getItem('bocznica')||'{}')||{}}catch(e){}const bzWait={},bzErr={},bzWhy={};
const bzOk=(x,d)=>x&&Array.isArray(x.p)&&now()-x.at<(x.p.length?d||3:1)*864e5;
function boczn(t){if(t.ag!=='IC'||t.cat==='EIP'||dead()||!Native.bocznica||!/^\d{2,6}$/.test(t.nr))return null;const k=t.nr,x=BZ[k],have=bzOk(x,60)&&x.p.length?x:null;if(bzOk(x))return have;if(bzWait[k]&&now()-bzWait[k]<6e4)return have||'czekam';if(now()-(bzErr[k]||0)<5*MIN)return have;bzWait[k]=now();Native.bocznica(k);return have||'czekam'}
function bocznGot(s){const p=s.split(';'),k=p[0];delete bzWait[k];if(p[1]==='ok'){delete bzErr[k];BZ[k]={at:now(),p:p.slice(2).filter(x=>/^P:.{2,24}$/.test(x)).map(x=>x.slice(2))};const a=Object.keys(BZ);if(a.length>600)a.sort((x,y)=>BZ[x].at-BZ[y].at).slice(0,150).forEach(x=>delete BZ[x]);try{localStorage.setItem('bocznica',JSON.stringify(BZ))}catch(e){}}else if(p[1]!=='przerwane'){bzErr[k]=now();bzWhy[k]=p[2]||''}
 if(window.rareDraw)rareDraw();if(sel&&sel.ag==='IC'&&sel.nr===k&&document.body.classList.contains('open')&&$('#vwb'))showTrain(sel,true)}
/* zagraniczne odmiany lokomotyw, które są w atlasie pod polskim oznaczeniem */
const KIN=[[/(^|\s)(193|[567]193|1293|383)(\D|$)/,'Vectron',1],[/(^|\s)[79]?754(\D|$)/,'ČD 754',1],[/(^|\s)(1216|6183|183)(\D|$)/,'EU44']],kin=s=>{const a=ATLAS.find(x=>x.s===s);if(a)return{a};const m=s.match(/^([A-Z]{2}\d{2,3})[A-Z]{1,3}$/),c=m&&ATLAS.find(x=>x.s===m[1]);if(c)return{a:c,like:true};const k=KIN.find(x=>x[0].test(s)),b=k&&ATLAS.find(x=>x.s===k[1]);return b?{a:b,like:!k[2]}:null},ANY={s:'Lokomotywa',k:'el',col:['#c9d3d7','#5d7a86']};
/* pojazd z miniaturą takiego zdjęcia, jakie jest ustawione w atlasie */
const vcard=(s,num)=>{const q=kin(s),a=q&&q.a;return a?`<button class="card vwc" data-s="${esc(a.s)}"><div class="row"><div><div class="b" style="font-size:20px">${esc(num||s)}</div><div class="mut">${q.like?`tego samego typu co ${esc(a.s)}<br>`:''}${esc(a.n||a.mk)}${a.v?'<br>do '+a.v+' km/h':''}</div></div><div class="art-s">${thumb(a)}</div></div></button>`:`<div class="chipset" style="margin-top:8px"><span class="chp">${esc(num||s)}</span></div>`};
function stockHtml(t){const v0=vagon(t),z=boczn(t),zs=z&&z!=='czekam'?z.p:[],fromZ=zs.length&&!(v0&&v0!=='czekam'&&v0.p.length),v=fromZ?{p:zs,a:v0&&v0.a||[]}:v0,chip=l=>`<div class="chipset">${l.map(s=>ATLAS.some(a=>a.s===s)?`<button data-s="${esc(s)}">${esc(s)}</button>`:`<span class="chp">${esc(s)}</span>`).join('')}</div>`;
 if(z==='czekam'&&!v)return'<h3>Pojazd</h3><div class="mut">Sprawdzam w bocznica.eu…</div>';if(v==='czekam')return'<h3>Pojazd</h3><div class="mut">Sprawdzam w vagonWEB…</div>';
 if(v){const td=t.iso,real=v.a.filter(x=>x[0]===td).map(x=>x[1]),old=v.a.filter(x=>x[0]!==td&&x[0]<=dash8(warsaw())),ez=l=>l.length&&l.every(s=>/^(E[DN]|S[AND])\d/.test(s)),src='<div class="mut" style="margin-top:6px">';let h='';
  if(real.length)h+=`<h3>${ez(real)?'Zespół':real.length>1?'Lokomotywy':'Lokomotywa'} tego dnia</h3>${real.map(n=>vcard(serie(n)||n,n)).join('')}${src}Ktoś widział ten pociąg i wpisał numer w vagonWEB.</div>`;
  else if(v.p.length)h+=`<h3>${ez(v.p)?'Zespół według planu':v.p.length>1?'Lokomotywy według planu':'Lokomotywa według planu'}</h3>${v.p.map(s=>vcard(s)).join('')}${src}Źródło: ${fromZ?'bocznica.eu':'vagonWEB'}.${v.p.length>1?' Mogą się zmieniać na trasie.':''} W dniu jazdy może przyjechać inny pojazd.</div>`;
  if(old.length)h+=`<h3>Ostatnio jechały</h3>${old.slice(0,5).map(x=>`<div class="row" style="padding:3px 0"><b>${esc(x[1])}</b><span class="mut">${dm(x[0])}</span></div>`).join('')}${v.p.length&&!real.length&&!fromZ?'':src+'Źródło: vagonWEB.</div>'}`;if(h)return h}
 const st=stock(t),zk=t.nr,nt=(bzErr[zk]?`Nie udało się odczytać z bocznica.eu${bzWhy[zk]?' ('+esc(bzWhy[zk])+')':''}. `:bzOk(BZ[zk])&&t.ag==='IC'?'bocznica.eu nie podaje pojazdu tego pociągu. ':'')+vwNote(t);return(st?`<h3>${st.h}</h3>${st.l.length===1?vcard(st.l[0]):chip(st.l)}`:'')+(nt?`<div class="mut" style="margin-top:8px">${nt}</div>`:'')}
function stock(t){const v=DAY.veh[t.veh],ty=v?v[0]:'';if(t.cat==='EIP')return{h:'To jest',l:['ED250']};if(t.ag==='IC'){if(ty==='EMU')return{h:'Prawdopodobnie jeden z tych zespołów',l:['ED160','ED161','ED74']};return{h:'Lokomotywa: najczęściej jedna z tych',l:['EU160','EP09','EU07','EP07','EU200','EU44','SU160']}}
 const l=ATLAS.filter(a=>a.o.includes(t.ag)&&(ty==='DMU'?a.k==='szt':ty==='EMU'?a.k==='ezt':true)).map(a=>a.s);return l.length?{h:'Tabor, którym zwykle jeździ ten przewoźnik',l}:null}
function showTrain(t,keep){if(t.w)return showW(t,keep);if(keep&&!document.body.classList.contains('open'))return;const n=now(),p=pos(t,n),y=keep?$('#body').scrollTop:0;sel=t;calc(t);const S=t.S,v=DAY.veh[t.veh],last=t.M[t.M.length-1];
 const ag=DAY.ag[t.ag]||t.ag,nm=i=>esc(DAY.stops[i][0]);let w;if(t.cx)w='Pociąg odwołany';else if(p)w=p.run?`Jedzie: ${nm(p.A.i)} → ${nm(p.B.i)}`:`Stoi na stacji ${nm(p.A.i)}`;else w=t.M[0]&&n<t.M[0].d?`Odjedzie o ${T(t.M[0].d)} ze stacji ${nm(t.M[0].i)}`:last?`Dojechał do stacji ${nm(last.i)}`:'';
 const obs=LOG.filter(o=>o.no&&o.no===t.no&&o.ag===t.ag);
 const h=`<h2>${tag(t)}${esc(title(t))}</h2><div class="mut">${nm(S[0].i)} → ${nm(S[S.length-1].i)}<br>${esc(ag)}</div><div class="big">${w}</div>
 <div class="row"><span class="d ${cls(t)}">${dtxt(t)}</span><span class="mut">${p&&p.v?'średnio '+p.v+' km/h na tym odcinku':''}</span></div>${t.det?'<p class="mut">Pociąg jedzie objazdem, więc jego miejsce na mapie może być błędne.</p>':''}
 <div class="btns"><button class="yel" id="obs">Widzę ten pociąg</button><button class="ghost" id="cen">Pokaż na mapie</button></div>
 <h3>Skład</h3>${v&&v[3].length?`<div class="train">${v[3].map(k=>`<div class="car ${/1/.test(k[2])?'c1':/buffet|rest/.test(k[1])?'bar':/sleep|couch/.test(k[1])?'sl':''}"><b>${esc(k[0]||'–')}</b>${k[2]?'klasa '+esc(k[2])+'<br>':''}${esc(CT[k[1]]||'')}${/k/.test(k[3])?'<br>klima':''}</div>`).join('')}</div>`:''}
 <div class="mut">${v?[VT[v[0]]||'',v[3].length?v[3].length+' '+pl(v[3].length,'wagon','wagony','wagonów')+' według planu':'',[...v[2]].map(c=>FL[c]).filter(Boolean).join(', ')].filter(Boolean).map(esc).join('<br>'):'Przewoźnik nie podaje składu tego pociągu.'}</div>
 <div id="vwb">${stockHtml(t)}</div>
 ${obs.length?`<h3>Twoje obserwacje tego pociągu</h3>${obs.map(o=>`<div>${esc(o.loco||'bez numeru')} <span class="mut">${dfmt.format(o.ts)}</span></div>`).join('')}`:''}
 ${t.ag==='IC'?`<div class="btns">${vwRead(t)?'<button class="'+(BZ[t.nr]&&BZ[t.nr].p.length?'ghost':'yel')+'" id="vrd">'+(BZ[t.nr]&&BZ[t.nr].p.length?'Sprawdź numer w vagonWEB':'Odczytaj z vagonWEB')+'</button>':''}<button class="ghost" id="vag">Zobacz skład w vagonWEB</button></div>`:''}
 <h3>Trasa</h3><ul class="stops">${S.map((s,i)=>{const past=!s.cx&&n>=(i?s.a:s.d),dl=Math.round(((i===S.length-1?s.a-s.pa:s.d-s.pd))/MIN);return`<li class="${past?'past ':''}${s.cx?'cx':''}"><span class="t">${T(i===S.length-1?s.pa:s.pd)}</span><i></i><span>${nm(s.i)}<small>${[s.pl&&s.pl!=='BUS'?'peron '+esc(s.pl):s.pl==='BUS'?'autobus':'',s.tr?'tor '+esc(s.tr):''].filter(Boolean).join(', ')}</small></span><span class="d ${dl>15?'bad':dl>5?'mid':'ok'}">${dl>0&&!s.cx?'+'+dl:''}</span></li>`}).join('')}</ul>`;
 sheet(h,true);if(keep)$('#body').scrollTop=y;if(window.autoAtlas)autoAtlas(t);$$('#vwb .vwc').forEach(e=>io.observe(e));const s=shape(t.shp);routeL.setLatLngs(s?[...s.a].map((a,i)=>[a,s.o[i]]):S.map(x=>DAY.stops[x.i].slice(1)));
 $('#obs').onclick=()=>form({no:t.no,ag:t.ag,train:label(t)+' '+title(t),place:p?(p.run?DAY.stops[p.A.i][0]+' – '+DAY.stops[p.B.i][0]:DAY.stops[p.A.i][0]):''});
 $('#cen').onclick=()=>{go('map');const q=pos(t,now());if(q){map.setView(q.ll,Math.max(11,map.getZoom()),{animate:false});map.panBy([0,map.getSize().y*.22],{animate:false})}else if(s)map.fitBounds(routeL.getBounds());else toast('Tego pociągu nie ma teraz w trasie')};
 const rd=$('#vrd');if(rd)rd.onclick=()=>Native.vagonPage(vwKey(t));const g=$('#vag');if(g)g.onclick=()=>url(vwUrl(t));if(!keep)draw()}
function url(u){dead()?window.open(u):Native.openUrl(u)}

/* ---------- lista ---------- */
function list(){const q=norm($('#find').value.trim()),el=$('#results');if(!DAY){el.innerHTML='<div class="empty">Rozkład nie jest jeszcze wczytany.</div>';return}const n=now();let r;
 const start='<div class="mut" style="margin:2px 4px 10px">';
 if(!q){r=maybe(n).filter(t=>far(t)&&pos(t,n)).sort((a,b)=>a.s0-b.s0);el.innerHTML=start+'Dalekobieżne w trasie</div>'+r.slice(0,150).map(li).join('');if(!r.length)el.innerHTML='<div class="empty">Teraz żaden pociąg dalekobieżny nie jest w trasie.</div>';return}
 const st=new Set();DAY.stops.forEach((s,i)=>{if(norm(s[0]).startsWith(q))st.add(i)});
 const hit=t=>{const l=norm(label(t)+' '+title(t));return l.includes(q)||t.no.startsWith(q)};r=TR.filter(hit).slice(0,60);
 let h=r.length?start+'Pasujące pociągi</div>'+r.map(li).join(''):'';
 if(st.size&&q.length>2&&!/^\d/.test(q)){const d=[];for(const t of TR){if(t.s1<n-60*MIN||t.s0>n+5*36e5)continue;for(let i=1;i<t.f.length;i+=7)if(st.has(t.f[i])){calc(t);const s=t.S[(i-1)/7],e=i<t.f.length-7?s.d:s.a;if(e>n-MIN&&e<n+3*36e5&&!s.cx)d.push([e,t,s]);break}}d.sort((a,b)=>a[0]-b[0]);
  h+=start+'Najbliższe 3 godziny na stacji</div>'+(d.slice(0,60).map(([e,t,s])=>`<button class="card" data-t="${TR.indexOf(t)}"><div class="row"><div>${tag(t)}<span class="b">${esc(title(t))}</span><div class="mut">do: ${esc(t.head)}<br>${esc(DAY.stops[s.i][0])}${s.pl?', peron '+esc(s.pl):''}</div></div><div style="text-align:right"><div class="b">${T(e)}</div><div class="d ${cls(t)}">${dtxt(t)}</div></div></div></button>`).join('')||'<div class="empty">Brak pociągów.</div>')}
 el.innerHTML=h||'<div class="empty">Nic nie pasuje. Sprawdź numer lub wpisz początek nazwy stacji.</div>'}
/* wszystkie pociągi z jednego punktu mapy */
function trainsAt(a){const q=a.filter(t=>t.w||TR.includes(t)).sort((x,y)=>x.s1-y.s1);if(!q.length)return;const p=pos(q[0],now()),nm=p?plName([L.latLng(p.ll).lat,L.latLng(p.ll).lng]):'';sheet(`<h2>${q.length} ${pl(q.length,'pociąg','pociągi','pociągów')} w tym miejscu</h2>${nm?`<div class="mut">${esc(nm)}</div>`:''}<div style="margin-top:12px">${q.map(li).join('')}</div>`,true)}
const li=t=>t.w?wLi(t):`<button class="card" data-t="${TR.indexOf(t)}"><div class="row"><div>${tag(t)}<span class="b">${esc(title(t))}</span><div class="mut">${T(t.s0)} ${esc(DAY.stops[t.f[1]][0])} → ${esc(DAY.stops[t.f[t.f.length-6]][0])}${t.date!==DAY.date?' (wczoraj)':''}</div></div><div class="d ${cls(t)}">${dtxt(t)}</div></div></button>`;
let ft;$('#find').oninput=()=>{clearTimeout(ft);ft=setTimeout(list,180)};

/* ---------- atlas ---------- */
const KN={el:'Elektryczne',sp:'Spalinowe',ezt:'Zespoły elektryczne',szt:'Szynobusy',par:'Parowozy'};let ak='',ac='';const KRAJ=[['','Polska'],['US','USA'],['FI','Finlandia']];
function art(a,sm){const c=a.col||['#ddd','#888'],K='#102a33',cars=a.k==='ezt'||a.k==='szt'?a.cz||2:a.cz||1,wh=(x,y=52,r=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;let W,s='';
 if(a.k==='par'){W=150;const n=a.a.includes('E')?5:a.a.includes('D')?4:3;s=`<rect x="50" y="20" width="62" height="18" rx="8" fill="${c[0]}"/><rect x="36" y="10" width="20" height="32" fill="${c[0]}"/><rect x="40" y="15" width="10" height="9" fill="#cfe3ea"/><rect x="98" y="8" width="7" height="13" fill="${c[0]}"/><rect x="72" y="14" width="10" height="7" rx="3" fill="${c[0]}"/><rect x="4" y="20" width="28" height="22" fill="${c[0]}"/><rect x="4" y="42" width="116" height="4" fill="${c[1]}"/>`+[10,26].map(x=>wh(x)).join('')+[...Array(n)].map((_,i)=>`<circle cx="${50+i*13}" cy="49" r="6.4" fill="${c[1]}" stroke="${K}" stroke-width="1.6"/>`).join('')+wh(114)}
 else if(a.k==='el'||a.k==='sp'){const six=/Co/.test(a.a),one=x=>{let o=`<path d="M${x+5} 16h100l5 10v20H${x}V26z" fill="${c[0]}" stroke="${K}" stroke-width="1.5"/><rect x="${x+1}" y="35" width="108" height="6" fill="${c[1]}"/><path d="M${x+7} 19h9v9h-13zM${x+103} 19h-9v9h13z" fill="#29424c"/>`;for(let i=0;i<4;i++)o+=`<rect x="${x+27+i*15}" y="21" width="10" height="7" rx="1" fill="#52707b"/>`;if(a.k==='el')o+=`<path d="M${x+22} 16l9-7-9-6m-5 0h13" fill="none" stroke="${K}" stroke-width="1.6"/>`;const w=six?[14,26,38,72,84,96]:[18,34,76,92];return o+w.map(k=>wh(x+k)).join('')};
  if(/^SM|^SU42/.test(a.s)){W=114;s=`<path d="M4 26h30V13h22v13h54v20H4z" fill="${c[0]}" stroke="${K}" stroke-width="1.5"/><rect x="37" y="16" width="16" height="8" fill="#29424c"/><rect x="5" y="37" width="104" height="5" fill="${c[1]}"/>`+(six?[14,26,38,72,84,96]:[20,36,78,94]).map(k=>wh(k)).join('')}
  else{W=cars*113+2;for(let i=0;i<cars;i++)s+=one(2+i*113)}}
 else{const n=sm?Math.min(cars,3):cars,cw=58;W=n*cw+4;for(let i=0;i<n;i++){const x=2+i*cw,f=i===0,l=i===n-1;s+=`<path d="M${x+(f?12:0)} 18H${x+cw-1-(l?12:0)}${l?`l11 15v13`:'v28'}H${x}${f?'V33l12-15':'V18'}z" fill="${c[0]}" stroke="${K}" stroke-width="1.4"/><rect x="${x+(f?16:4)}" y="23" width="${cw-9-(f?12:0)-(l?12:0)}" height="8" rx="2" fill="#29424c"/><rect x="${x+1}" y="38" width="${cw-3}" height="4" fill="${c[1]}"/>`+wh(x+10,51,4)+wh(x+20,51,4)+wh(x+cw-22,51,4)+wh(x+cw-12,51,4);if(a.k==='ezt'&&i===(n>1?1:0))s+=`<path d="M${x+22} 18l9-7-9-6m-5 0h13" fill="none" stroke="${K}" stroke-width="1.5"/>`}}
 return`<svg class="art" viewBox="0 0 ${W} 60" aria-hidden="true"><path d="M0 58h${W}" stroke="#8fa2a9" stroke-width="2"/>${s}</svg>`}
const dec=x=>String(x).replace('.',',');
function atlas(){const raw=$('#afind').value.trim(),q=norm(raw).replace(/[\s-]+/g,'');$('#akinds').innerHTML=KRAJ.map(([k,n])=>`<button data-c="${k}" class="${k===ac?'on':''}">${n}</button>`).join('')+'<i class="sep"></i>'+[['','Wszystko'],...Object.entries(KN)].map(([k,n])=>`<button data-k="${k}" class="${k===ak?'on':''}">${n}</button>`).join('');
 let r=ATLAS.filter(a=>(a.cc||'')===ac&&(!ak||a.k===ak)),note='';if(q){const m=ATLAS.filter(a=>{const s=norm(a.s).replace(/-/g,'');return q.startsWith(s)}).sort((a,b)=>b.s.length-a.s.length);
  if(m.length)r=[m[0],...ATLAS.filter(a=>a!==m[0]&&norm(a.s).startsWith(norm(m[0].s)))];else r=ATLAS.filter(a=>norm(a.s+' '+a.n+' '+a.mk).replace(/[\s-]+/g,'').includes(q));
  const u=uic(raw);if(u){note=u;r=[]}else if(!r.length)note=guess(raw)}
 const nq=raw.replace(/\s+/g,' ').toUpperCase(),can=q&&!r.length&&cusKey(nq)&&!uic(raw);$('#atlas').innerHTML=(note?`<div class="card">${note}</div>`:'')+`<button class="ghost" id="oadd" style="margin:0 0 12px">${can?'Dodaj „'+esc(nq)+'” do atlasu':'+ Dodaj pozycję'}</button>`+r.map(a=>`<button class="card" data-s="${esc(a.s)}"><div class="row"><div><div class="b" style="font-size:18px">${esc(a.s)}</div><div class="mut">${a.au?'dodane automatycznie<br>':a.own?'dodane ręcznie<br>':''}${esc(a.n||a.mk||KN[a.k])}${a.v?'<br>'+a.v+' km/h':''}</div></div><div class="art-s">${thumb(a)}</div></div></button>`).join('')+(q?'':'<p class="mut" id="phn" style="padding:4px 8px"></p><p class="mut" style="padding:4px 8px">Dane są poglądowe i mogą zawierać błędy. Zdjęcia pochodzą z Wikimedia Commons. Są dobierane automatycznie, więc czasem trafi się nieodpowiednie. Strzałkami na zdjęciu wybierzesz inne.</p>');phNote();$('#oadd').onclick=()=>ownForm(null,can?nq:'');$$('#atlas [data-s]').forEach(e=>io.observe(e))}
function guess(s){const m=s.trim().match(/^([ESTOP])([UPTMNDWRAKyl]?)\w*/i);if(!m)return'Nie znam tego oznaczenia.';const A={E:'elektryczny',S:'spalinowy'}[m[1].toUpperCase()],B={U:'uniwersalna lokomotywa',P:'lokomotywa do pociągów pasażerskich',T:'lokomotywa towarowa',M:'lokomotywa manewrowa',N:'zespół do ruchu podmiejskiego',D:'zespół do ruchu dalszego',W:'zespół do wysokich peronów',R:'zespół do ruchu regionalnego',A:'szynobus lub zespół'}[(m[2]||'').toUpperCase()];return A&&B?`<b>${esc(s)}</b> nie ma jeszcze w atlasie, ale samo oznaczenie coś mówi: napęd ${A}, ${B}.`:'Nie ma tego w atlasie.'}
function uic(s){const d=s.replace(/\D/g,'');if(d.length<11||d.length>12)return'';const K={90:'lokomotywa, inny rodzaj',91:'lokomotywa elektryczna, co najmniej 100 km/h',92:'lokomotywa spalinowa, co najmniej 100 km/h',93:'elektryczny zespół dużych prędkości',94:'elektryczny zespół trakcyjny',95:'spalinowy zespół trakcyjny',96:'wagon doczepny specjalny',97:'elektryczna lokomotywa manewrowa',98:'spalinowa lokomotywa manewrowa',99:'pojazd specjalny, na przykład do naprawy torów'}[d.slice(0,2)],C={51:'Polska',54:'Czechy',56:'Słowacja',80:'Niemcy',81:'Austria',55:'Węgry',24:'Litwa',84:'Holandia',87:'Francja',83:'Włochy',85:'Szwajcaria',74:'Szwecja',86:'Dania'}[d.slice(2,4)];let ch='';if(d.length===12){let t=0;for(let i=0;i<11;i++){let x=+d[i]*(i%2?1:2);t+=x>9?x-9:x}ch=(10-t%10)%10===+d[11]?'Cyfra kontrolna się zgadza.':'Cyfra kontrolna się nie zgadza, sprawdź numer.'}
 return`<div class="b">Międzynarodowy numer pojazdu</div>${K?'Rodzaj: '+K:'To raczej numer wagonu.'}<br>Kraj rejestracji: ${C||'kod '+d.slice(2,4)}<br>${ch}<div class="mut">Skrót po numerze, na przykład PL-PKPIC, oznacza właściciela lub użytkownika.</div>`}
let sheetA=null;function showA(s){const a=ATLAS.find(x=>x.s===s);if(!a)return;sheetA=s;const g=[['Prędkość maksymalna',a.v&&a.v+' km/h'],['Moc',a.p&&a.p.toLocaleString('pl-PL')+' kW'],['Masa',a.m&&dec(a.m)+' t'],['Długość',a.l&&dec(a.l)+' m'],['Układ osi',a.a],['Człony',(a.k==='ezt'||a.k==='szt'||a.cz)&&a.cz],['Lata produkcji',a.y],['Zbudowano',a.c&&a.c.toLocaleString('pl-PL')+' szt.']].filter(x=>x[1]);
 const ob=LOG.filter(o=>o.loco&&norm(o.loco).replace(/[\s-]/g,'').startsWith(norm(a.s).replace(/-/g,'')));const own=a.o.map(o=>({towarowe:'przewoźnicy towarowi',zabytek:'pojazdy zabytkowe',WKD:'WKD',IC:'PKP Intercity',PR:'Polregio',KM:'Koleje Mazowieckie',KS:'Koleje Śląskie',KD:'Koleje Dolnośląskie',KW:'Koleje Wielkopolskie',SKM:'SKM Warszawa',SKMT:'SKM Trójmiasto',SKPL:'SKPL',LKA:'ŁKA',KML:'Koleje Małopolskie',AR:'Arriva'}[o]||o)).join(', ');
 sheet(`<h2>${esc(a.s)}${a.n?' „'+esc(a.n)+'”':''}</h2><div class="mut">${KN[a.k]}${a.mk?', '+esc(a.mk):''}</div><div id="gal" style="margin:16px 0">${art(a)}</div>${a.t?`<p style="white-space:pre-line">${esc(a.t)}</p>`:''}<div class="grid">${g.map(x=>`<div><span>${x[0]}</span><b>${esc(x[1])}</b></div>`).join('')}${g.length%2?'<div></div>':''}</div>${own?`<div class="mut">Gdzie spotkasz: ${esc(own)}</div>`:''}<div id="whr"></div>${a.au?`<div class="mut" style="margin-top:8px">Pozycja dodana automatycznie.${a.src?' Opis i dane: Wikipedia, CC BY-SA 4.0. Mogą dotyczyć całego typu, nie tylko tej serii.':' Szczegółów na razie brak. Możesz je dopisać.'}</div>`:''}<div class="btns"><button class="yel" id="aobs">Widzę ten pojazd</button>${a.own?'<button class="ghost" id="aedt">Popraw lub usuń</button>':''}</div>${ob.length?`<h3>Twoje obserwacje: ${ob.length}</h3>${ob.slice(0,30).map(o=>`<button class="lnk" ${o.vid?`data-p="${esc(o.id)}"`:`data-o="${esc(o.id)}"`}>${o.vid?'▶ ':''}${esc(o.loco)} <span class="mut">${dfmt.format(o.ts)}</span></button>`).join('')}`:''}<h3>Parametry i historia</h3><div id="art"></div><h3>Własne linki</h3><div id="lks"></div>`);linkBox(a);artBox(a);if(window.whereBox)whereBox(a);if(a.au&&!a.src&&window.autoMore)autoMore(a.s);const ed=$('#aedt');if(ed)ed.onclick=()=>ownForm(a);$('#aobs').onclick=()=>form({loco:a.s+'-'});gallery(a)}
$('#afind').oninput=atlas;$('#akinds').onclick=e=>{const b=e.target.closest('button');if(b){if(b.dataset.c!=null)ac=b.dataset.c;else ak=b.dataset.k;$('#afind').value='';atlas()}};

/* ---------- zdjęcia z Wikimedia Commons ---------- */
const ALT={Marathon:'111Ed'},NOPE=/wn[eę]trze|kabin|interior|cab(in)? |cockpit|pulpit|fotel|seat|tablic|logo|plan |schem|diagram|drawing|model|map(a|\b)|toalet|toilet|silnik|engine|w[oó]zek|bogie|zegar|accident|wypadek|crash|katastrof/i;
const RAIL=/locomotive|railway|rail |train|multiple unit|PKP|Pesa|Newag|Stadler|Pafawag|lokomotyw|poci[aą]g|tabor/i;
let PH={},phq=Promise.resolve();try{PH=JSON.parse(localStorage.getItem('foto3')||'{}')}catch(e){}
const savePH=()=>{try{localStorage.setItem('foto3',JSON.stringify(PH))}catch(e){}};
const plain=h=>(new DOMParser().parseFromString(h||'','text/html').body.textContent||'').replace(/\s+/g,' ').trim();
const phOk=x=>x&&x.l&&(x.l.length||now()-x.at<3*864e5)&&now()-x.at<60*864e5;
/* Zdjęcia usunięte z atlasu: klucz -> {t: kiedy, h: 1 usunięte / 0 przywrócone, f: opis zdjęcia}. Osobno dla każdej serii, bo zdjęcie złe tu może pasować gdzie indziej. */
let HID={};try{HID=JSON.parse(localStorage.getItem('ukryte')||'{}')||{}}catch(e){}const saveHid=()=>{try{localStorage.setItem('ukryte',JSON.stringify(HID))}catch(e){}};
const hkey=(s,f)=>f.own?'d:'+f.own.id+':'+String(f.own.pid||'').replace(/[^\w-]/g,''):s+'|'+f.p,isHid=(s,f)=>{const h=HID[hkey(s,f)];return!!(h&&h.h)};
const web=s=>(PH[s]&&PH[s].l||[]).filter(f=>!isHid(s,f)),diary=s=>LOG.filter(o=>o.photo&&serie(o.loco)===s&&!isHid(s,{own:o}));
const hidOf=s=>Object.keys(HID).filter(k=>HID[k].h&&(k.startsWith(s+'|')||(k.startsWith('d:')&&LOG.some(o=>o.photo&&serie(o.loco)===s&&hkey(s,{own:o})===k))));
const putBack=(s,f)=>{const x=PH[s];if(f&&x&&!x.l.some(y=>y.p===f.p)&&x.l.length<19)x.l.push(f)};
/* gotowe = nie trzeba pytać Wikimedia; gdy ktoś usunął wszystkie znalezione, szukam kolejnych */
const phReady=s=>phOk(PH[s])&&(PH[s].l.length?web(s).length>0:PH[s].q===2);
const PHX={'F40PH-3C':{q:'F40PH',x:' MBTA',c:/MBTA|F40PH/i},GP40MC:{c:/MBTA|GP40/i},HSP46:{c:/HSP46|MBTA/i},'ALC-42':{c:/Charger|ALC-42|Amtrak/i},'SC-44':{c:/Charger|SC-44|Amtrak/i},P42DC:{c:/P42DC|Genesis|Amtrak/i},'ACS-64':{c:/ACS-64|Amtrak/i},Acela:{c:/Acela/i},Vectron:{c:/vectron/i},'ČD 754':{q:'754',x:' "Class 754"',y:'"Class 754"',c:/class 754|rada 754|T ?478\.4/i}};
/* Szukam po kolei: w tytułach plików, w opisach i kategoriach, a na końcu w artykule Wikipedii o tym typie. */
async function findPh(s){if(phReady(s))return PH[s];const X=PHX[s]||{},q=X.q||ALT[s]||s,re=q.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&').replace(/-/g,'[-_ ]?'),num=new RegExp('(^|[^a-z0-9])'+re+'[a-z]{0,2}[-_ .]*\\d{2,4}(?!\\d)','i'),tok=new RegExp('(^|[^a-z0-9])'+re+'($|[^a-z0-9])','i'),o=[],seen={};
 const ask=async(host,extra,judge,add)=>{const r=await fetch(`https://${host}/w/api.php?`+new URLSearchParams({action:'query',format:'json',origin:'*',prop:'imageinfo|categories',cllimit:'max',iiprop:'url|mime|size|extmetadata',iiurlwidth:960,iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Categories',...extra}));if(!r.ok)throw Error(r.status);const j=await r.json();if(j.error)throw Error(j.error.code);
  for(const p of Object.values(j.query&&j.query.pages||{})){const i=(p.imageinfo||[])[0];if(!i||i.mime!=='image/jpeg'||i.width<700||i.width<i.height*1.1||!/^https:\/\/upload\.wikimedia\.org\//.test(i.thumburl||'')||!/^https:\/\/commons\.wikimedia\.org\//.test(i.descriptionurl||'')||seen[i.descriptionurl])continue;
   const t=p.title.replace(/^[^:]+:/,'').replace(/\.\w+$/,'');if(NOPE.test(t))continue;const m=i.extmetadata||{},v=k=>plain(m[k]&&m[k].value),c=(p.categories||[]).map(x=>x.title).join(' ')+' '+v('Categories'),n=num.test(t),k=judge(t,c,n);if(k==null)continue;seen[i.descriptionurl]=1;
   const f={u:i.thumburl,w:i.width,p:i.descriptionurl,t,a:(v('Artist')||'autor na stronie zdjęcia').slice(0,90),c:v('LicenseShortName')||'licencja na stronie zdjęcia',k:k+add+(p.index||0)};if(k>=1e4)f.y=1;o.push(f)}},rail=c=>RAIL.test(c)||(X.c&&X.c.test(c));
 const srch=x=>({generator:'search',gsrnamespace:6,gsrlimit:40,gsrsearch:x+' filetype:bitmap'});
 await ask('commons.wikimedia.org',srch(`intitle:"${q}"`+(X.x||'')),(t,c,n)=>(tok.test(t)||n)&&(rail(c)||(n&&!c.trim()))?(n?0:100):null,0);
 if(o.length<3&&q.length>2)try{await ask('commons.wikimedia.org',srch(X.y||`"${q}"`+(X.x||'')),(t,c,n)=>rail(c)&&(X.y?X.c.test(c):tok.test(c)||n||tok.test(t))?0:null,300)}catch(e){}
 if(!o.length)try{const A=ATLAS.find(a=>a.s===s)||{};let T=A.src||WIKI[s];if(!T){await wikiFind();T=WK.m[s]}if(typeof T==='string'&&T)await ask('pl.wikipedia.org',{generator:'images',gimlimit:50,titles:T},(t,c,n)=>/\b(map|mapa|herb|flag|logo|portrait)\b/i.test(t)?null:n||tok.test(t)?0:rail(c+' '+t)?1e4:null,600)}catch(e){}
 o.sort((a,b)=>a.k-b.k);PH[s]={at:now(),q:2,l:o.filter(f=>!isHid(s,f)).slice(0,12),n:0};savePH();return PH[s]}
/* Zdjęcia do całego atlasu dobieram w tle, po jednej serii, żeby nie obciążać Wikimedia. */
let phBad=0,phAt=0;async function phFill(){if(!visible||!navigator.onLine||now()<phAt||!$('#load').classList.contains('off')||document.body.classList.contains('blk'))return;const a=ATLAS.find(a=>!phReady(a.s));if(!a){phAt=now()+6*36e5;return}phAt=now()+6e4;phq=phq.then(async()=>{try{await findPh(a.s);phBad=0;phAt=now()+2500;if(view==='atlas'){thumbs();phNote()}}catch(e){phAt=now()+Math.min(36e5,3e4*2**phBad++)}});await phq}
setInterval(phFill,3e3);
const phHas=a=>web(a.s).length||MY.some(m=>m.s===a.s)||diary(a.s).length;
function phNote(){const e=$('#phn');if(!e)return;const L=ATLAS.filter(a=>!phHas(a)),w=L.filter(a=>!phReady(a.s)).length,B=L.filter(a=>phReady(a.s));e.textContent=`Zdjęcia ma ${ATLAS.length-L.length} z ${ATLAS.length} serii.`+(w?` Szukam jeszcze dla ${w}.`:'')+(B.length?' Bez zdjęcia: '+B.map(a=>a.s).join(', ')+'.':'')}
const small=u=>u.replace(/\/960px-/,'/330px-');
const thumb=a=>{const c=COVER[a.s]||'',mine=MY.filter(m=>m.s===a.s),w=web(a.s),J=diary(a.s),m=mine.find(m=>'m:'+m.id===c),d=c.startsWith('d:')&&J.find(o=>'d:'+o.id===c),q=w.find(f=>f.u===c),e=J[0],pt=o=>o.thumb||o.photo,u=m?m.thumb:d&&d.photo?pt(d):q?small(q.u):mine[0]?mine[0].thumb:e?pt(e):w[0]&&small(w[0].u);return u?`<img class="ph" loading="lazy" src="${esc(u)}" alt="${esc(a.s)}">`:art(a,1)};
document.addEventListener('error',e=>{const i=e.target;if(i.classList&&i.classList.contains('ph')){const b=i.closest('[data-s]'),a=b&&ATLAS.find(x=>x.s===b.dataset.s);if(!a)return;const big=i.src.replace('/330px-','/960px-');if(big!==i.src&&!i.dataset.r){i.dataset.r=1;i.src=big}else i.outerHTML=art(a,1)}},true);
const thumbs=()=>$$('#atlas [data-s]').forEach(e=>{const a=ATLAS.find(x=>x.s===e.dataset.s),t=e.querySelector('.art-s');if(!a||!t)return;const h=thumb(a);if(t._h!==h){t._h=h;t.innerHTML=h}});
const io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);const el=e.target,a=ATLAS.find(x=>x.s===el.dataset.s);if(!a||phReady(a.s))continue;phq=phq.then(async()=>{if(!el.isConnected)return;try{await findPh(a.s);el.querySelector('.art-s').innerHTML=thumb(a)}catch(x){}})}},{rootMargin:'150px'});
const keyOf=f=>f.own?'d:'+f.own.id:f.my?'m:'+f.my.id:f.u;let COVER={};try{COVER=JSON.parse(localStorage.getItem('okladki')||'{}')}catch(e){}
let COVT={};try{COVT=JSON.parse(localStorage.getItem('okladkiT')||'{}')}catch(e){}const saveCov=()=>{try{localStorage.setItem('okladki',JSON.stringify(COVER));localStorage.setItem('okladkiT',JSON.stringify(COVT))}catch(e){}},setCover=(s,k)=>{COVER[s]=k;COVT[s]=now();saveCov();dirty()};
async function gallery(a){const el=$('#gal');if(!el)return;let x,err=false;try{x=await findPh(a.s)}catch(e){err=true;x=PH[a.s]||{l:[],n:0}}
 if(!el.isConnected)return;const L=[...MY.filter(m=>m.s===a.s).map(m=>({my:m})),...diary(a.s).map(o=>({u:o.photo,own:o})),...web(a.s)],HK=hidOf(a.s);let bad=0,n=Math.max(0,L.findIndex(f=>keyOf(f)===COVER[a.s]));
 const add='<div class="btns"><button class="ghost" id="padd">Dodaj własne zdjęcia</button>';const back=HK.length?`<button class="ghost" id="pback">Przywróć usunięte (${HK.length})</button>`:'';
 const wire=()=>{$('#padd').onclick=()=>addMine(a);const r=$('#pback');if(r)r.onclick=()=>{for(const k of HK){const h=HID[k],f=h.f;HID[k]={...h,h:0,t:now()};putBack(a.s,f)}saveHid();savePH();dirty();gallery(a);toast('Przywrócono zdjęcia')}};
 const after=()=>{const y=L[n+1]||L[n-1];if(y)setCover(a.s,keyOf(y))},hide=f=>{after();const h={t:now(),h:1};if(!f.own)h.f={u:f.u,w:f.w,p:f.p,t:f.t,a:f.a,c:f.c};HID[hkey(a.s,f)]=h;saveHid();dirty();gallery(a);toast(f.own?'Usunięto z atlasu. W dzienniku zdjęcie zostaje.':'Usunięto zdjęcie z atlasu')};
 const show=async()=>{if(!L.length){el.innerHTML=art(a)+`<div class="mut">${err?'Zdjęcia z internetu są teraz niedostępne, więc widać rysunek.':HK.length?'Nie mam już innych zdjęć tej serii. Możesz dodać własne albo przywrócić usunięte.':'Nie znalazłem zdjęcia tej serii na wolnej licencji.'}</div>${add}${back}</div>`;wire();return}
  const f=L[n],mine=n;if(f.my&&!f.u)try{f.u=(await req((await store('readonly','photos')).get(f.my.id))).photo}catch(e){f.u=f.my.thumb}if(!el.isConnected||mine!==n)return;
  el.innerHTML=`<div class="phb"><img src="${esc(f.u)}" alt="${esc(a.s)}, dotknij, aby powiększyć">${L.length>1?'<button id="pv" aria-label="Poprzednie zdjęcie">‹</button><button id="nx" aria-label="Następne zdjęcie">›</button>':''}</div><div class="cred">${f.own?'Zdjęcie z dziennika, '+dfmt.format(f.own.ts):f.my?'Własne zdjęcie, dodane '+dfmt.format(f.my.ts):`${esc(f.t)}<br>Fot. ${esc(f.a)}, ${esc(f.c)}, <button id="src">Wikimedia Commons</button>${f.y?'<br>Zdjęcie z artykułu o tym typie, seria może być inna.':''}`}${L.length>1?`<br>Zdjęcie ${n+1} z ${L.length}`:''}</div>${add}<button class="ghost" id="pdel">Usuń to zdjęcie</button>${back}</div>`;wire();
  const im=el.querySelector('.phb img');im.onerror=()=>{if(++bad<L.length){n=(n+1)%L.length;show()}else{el.innerHTML=art(a)+'<div class="mut">Nie udało się wczytać zdjęcia.</div>'+add+back+'</div>';wire()}};im.onclick=()=>zoom(f.w>1920?f.u.replace('/960px-','/1920px-'):f.u,f.u);
  const mv=d=>{bad=0;n=(n+d+L.length)%L.length;setCover(a.s,keyOf(L[n]));show()};if(L.length>1){$('#pv').onclick=()=>mv(-1);$('#nx').onclick=()=>mv(1);let sx=0;const b=el.querySelector('.phb');b.ontouchstart=e=>sx=e.touches[0].clientX;b.ontouchend=e=>{const d=e.changedTouches[0].clientX-sx;if(Math.abs(d)>45)mv(d<0?1:-1)}}
  const q=$('#src');if(q)q.onclick=()=>url(f.p);const d=$('#pdel');let sure=false;if(d)d.onclick=async()=>{if(!f.my)return hide(f);if(!sure){sure=true;d.textContent='Na pewno usunąć?';return}try{after();await delD('photos',f.my.id);await loadMine();gallery(a);toast('Usunięto zdjęcie')}catch(e){toast('Nie udało się usunąć')}}};show()}

/* ---------- własne zdjęcia: dowolny format i rozmiar ---------- */
let MY=[];async function loadMine(){try{const o=[],r=(await store('readonly','photos')).openCursor();await new Promise((ok,no)=>{r.onsuccess=()=>{const c=r.result;if(!c)return ok();const{photo,...m}=c.value;o.push(m);c.continue()};r.onerror=()=>no(r.error)});MY=o.sort((a,b)=>b.ts-a.ts)}catch(e){toast('Nie udało się wczytać własnych zdjęć')}}
const pic=u=>new Promise((o,x)=>{const i=new Image();i.onload=()=>o(i);i.onerror=()=>x(Error('format'));i.src=u});
function scale(im,max){const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.86)}
async function fit(file,i){const u=URL.createObjectURL(file);let im;try{try{im=await pic(u);if(!im.naturalWidth)throw 0}catch(e){im=await pic('/data/pick/'+i+'?'+now())}return{photo:scale(im,2000),thumb:scale(im,360)}}finally{URL.revokeObjectURL(u)}}
function addMine(a){const f=document.createElement('input');f.type='file';f.accept='image/*';f.multiple=true;f.id='mine';f.style.display='none';document.body.append(f);f.onchange=async()=>{const L=[...f.files];f.remove();let ok=0,bad=0,last;for(let i=0;i<L.length;i++){toast(`Dopasowuję zdjęcie ${i+1} z ${L.length}…`,2e4);try{const p=await fit(L[i],i),id=now()+'-'+Math.random().toString(36).slice(2,8);await putD('photos',{id,s:a.s,ts:now(),...p});ok++;last=id}catch(e){bad++}}
  if(last)setCover(a.s,'m:'+last);await loadMine();thumbs();if(sheetA===a.s)gallery(a);toast(bad?`Dodano: ${ok}. Nie udało się otworzyć lub zapisać: ${bad}.`:`Dodano ${ok} ${pl(ok,'zdjęcie','zdjęcia','zdjęć')}`,5e3)};f.oncancel=()=>f.remove();f.click()}

/* ---------- powiększanie ---------- */
function zoom(u,alt){const z=$('#zoom'),im=$('#zoom img');let k=1,x=0,y=0,P=new Map(),d0=0,k0=1,cx=0,cy=0,lt=0,mvd=0;const put=()=>{const r=im.getBoundingClientRect(),W=im.offsetWidth,H=im.offsetHeight,mx=Math.max(0,(W*k-innerWidth)/2),my=Math.max(0,(H*k-innerHeight)/2);x=Math.max(-mx,Math.min(mx,x));y=Math.max(-my,Math.min(my,y));im.style.transform=`translate(${x}px,${y}px) scale(${k})`};
 const to=(q,px,py)=>{q=Math.max(1,Math.min(8,q));const ox=px-innerWidth/2,oy=py-innerHeight/2;x=ox-(ox-x)*q/k;y=oy-(oy-y)*q/k;k=q;put()};im.onerror=()=>{if(alt&&im.src!==alt){im.src=alt;alt=null}};im.onload=put;im.style.transform='';im.src=u;z.classList.add('on');
 const mid=()=>{const[a,b]=[...P.values()];return[Math.hypot(a[0]-b[0],a[1]-b[1]),(a[0]+b[0])/2,(a[1]+b[1])/2]};
 z.onpointerdown=e=>{if(e.target.id==='zx')return;z.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)mvd=0;if(P.size===2){[d0,cx,cy]=mid();k0=k;mvd=99}};
 z.onpointermove=e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];P.set(e.pointerId,[e.clientX,e.clientY]);mvd+=Math.abs(dx)+Math.abs(dy);if(P.size===2){const[d,a,b]=mid();x+=a-cx;y+=b-cy;cx=a;cy=b;to(k0*d/Math.max(1,d0),a,b)}else if(P.size===1&&k>1){x+=dx;y+=dy;put()}};
 z.onpointerup=e=>{if(!P.delete(e.pointerId))return;if(P.size||mvd>12)return;const t=now();if(t-lt<320){to(k>1?1:3,e.clientX,e.clientY);lt=0}else lt=t};z.onpointercancel=e=>P.delete(e.pointerId);$('#zx').onclick=unzoom}
function unzoom(){$('#zoom').classList.remove('on');$('#zoom img').removeAttribute('src')}

/* ---------- dziennik ---------- */
let LOG=[],db=null;const req=r=>new Promise((o,x)=>{r.onsuccess=()=>o(r.result);r.onerror=()=>x(r.error)});
async function dbo(){if(db)return db;const r=indexedDB.open('sklady',6);r.onupgradeneeded=()=>{for(const n of['log','photos','films','del','links','small'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'})};return db=await req(r)}
const store=async(m,n='log')=>(await dbo()).transaction(n,m).objectStore(n);
async function loadLog(){try{LOG=(await req((await store('readonly')).getAll())).sort((a,b)=>b.ts-a.ts)}catch(e){toast('Nie udało się otworzyć dziennika')}log()}
function serie(l){const q=norm(l||'').replace(/[\s-]/g,''),m=ATLAS.filter(a=>q.startsWith(norm(a.s).replace(/-/g,''))).sort((a,b)=>b.s.length-a.s.length)[0];return m&&m.s}


/* ---------- okna ---------- */
/* karta z atlasu otwarta z planu: plan czeka odłożony i wraca bez ponownego liczenia */
let planKeep=null;
function atlasFromPlan(s){const n=[...$('#body').childNodes],y=$('#body').scrollTop;showA(s);planKeep={n,y};const b=document.createElement('button');b.className='ghost';b.style.cssText='display:block;margin:0 0 12px';b.textContent='‹ Wróć do planu';b.onclick=planReturn;$('#body').prepend(b)}
function planReturn(){const k=planKeep;planKeep=null;sheetA=null;$('#body').replaceChildren(...k.n);if(window.rareDraw)rareDraw();$('#body').scrollTop=k.y}
function sheet(h,peek){planKeep=null;$('#body').innerHTML=h;$('#body').scrollTop=0;document.body.classList.add('open');document.body.classList.toggle('peek',!!peek&&view==='map')}
function closeSheet(){planKeep=null;document.body.classList.remove('open','peek');if(view==='atlas'&&sheetA){const a=ATLAS.find(x=>x.s===sheetA),e=$$('#atlas [data-s]').find(x=>x.dataset.s===sheetA);if(a&&e)e.querySelector('.art-s').innerHTML=thumb(a)}sheetA=null;sel=null;routeL.setLatLngs([]);draw()}
$('#close').onclick=closeSheet;$('#shade').onclick=closeSheet;
function go(v){view=v;$$('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));document.body.classList.toggle('peek',v==='map'&&document.body.classList.contains('open'));if(v==='map'){map.invalidateSize();draw()}if(v==='list')list();if(v==='atlas')atlas();if(v==='log')log();if(pickCb&&v!=='map')pickCancel()}
$$('nav button').forEach(b=>b.onclick=()=>{if(b.id==='cam')return addSheet();closeSheet();go(b.dataset.v)});$('#q').onclick=()=>{closeSheet();go('list');$('#find').focus()};
$('#chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;filter=b.dataset.f;frLayer();$$('#chips button').forEach(x=>x.classList.toggle('on',x===b));draw()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-t],[data-s],[data-o]');if(!b||b.classList.contains('rr'))return;if(b.dataset.t!=null&&TR[b.dataset.t]){const t=TR[b.dataset.t];showTrain(t);if(view==='map'){const p=pos(t,now());if(p)map.panTo(p.ll)}}else if(b.dataset.s)showA(b.dataset.s);else if(b.dataset.o){const o=LOG.find(x=>x.id===b.dataset.o);if(o)form(JSON.parse(JSON.stringify(o)))}});
document.querySelectorAll('.gear').forEach(b=>b.onclick=()=>settings());
let tt;function toast(s,ms){$('#toast').textContent=s;$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(hideToast,ms||3200)}function hideToast(){$('#toast').classList.remove('on')}
window.goBack=()=>{if(moreBack())return 1;if($('#zoom').classList.contains('on')){unzoom();return 1}if(document.body.classList.contains('open')){if(planKeep)planReturn();else closeSheet();return 1}if(view!=='map'&&DAY){go('map');return 1}return 0};
window.onVisible=v=>{visible=v;if(v){if(DAY&&DAY.date!==warsaw())refresh();else if(now()-polled>4e4)poll();draw();if(SY.on&&(isDirty()||now()-SY.last>6e4))sync()}else if(SY.on&&isDirty())sync();else idle()};

/* ---------- start ---------- */
const T0=now(),SPL=window.SPLASH_MS==null?2600:window.SPLASH_MS;let lt0;function hideLoad(){clearTimeout(lt0);$('#loadtxt').textContent='';lt0=setTimeout(()=>$('#load').classList.add('off'),Math.max(0,T0+SPL-now()))}
function loading(s,err){clearTimeout(lt0);$('#loadtxt').textContent=s;$('#retry').hidden=$('#skip').hidden=!err}
function refresh(force){if(!DAY)$('#load').classList.remove('off');else toast('Odświeżam rozkład…',6e3);if(!dead())Native.refresh(!!force)}
window.onNative=(k,s)=>{if(k==='progress')DAY?toast(s,6e3):loading(s);else if(k==='toast')toast(s,5e3);else if(k==='error')DAY?toast(s,6e3):loading(s,true);else if(syncNative(k,s)||moreNative(k,s));else if(k==='saved')toast('Zapisano kopię. Dysk Google może ją wysłać z opóźnieniem.',6e3);else if(k==='restore')restore();else if(k==='day')loadDay()};
async function loadDay(){try{const r=await fetch('/data/day.json');if(!r.ok)return false;const d=await r.json();if(d.date!==warsaw())return false;if(sel)closeSheet();setDay(d);hideLoad();hideToast();draw();if(view==='list')list();poll();return true}catch(e){return false}}
$('#retry').onclick=()=>{loading('Próbuję ponownie…');refresh()};$('#skip').onclick=()=>{$('#load').classList.add('off');go('atlas')};
$('#load').onclick=e=>{if(DAY&&e.target.tagName!=='BUTTON')$('#load').classList.add('off')};
setInterval(()=>{if(!visible)return;if(DAY&&DAY.date!==warsaw())refresh();else poll()},12e4);

try{if(!dead()&&Native.version)$('#ver').textContent='Wersja '+Native.version()}catch(e){}
