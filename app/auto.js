'use strict';
/* ---------- automatyczne dodawanie do atlasu: seria z vagonWEB albo bocznica.eu, której atlas nie zna ---------- */
(()=>{
 const POL=/^(?:E[UPTMDNW]|S[UPMTNAD])\d{2,3}$/,KIND=s=>/^E[UPTM]/.test(s)?'el':/^E/.test(s)?'ezt':/^S[UPMT]/.test(s)?'sp':'szt',RC=/lokomotyw|parow[oó]z|zesp[oó][lł]y? trakcyjn|tabor kolejowy|wagony spalinowe|wagony silnikowe/i;
 const busy={},done={};let tried={};try{tried=JSON.parse(localStorage.getItem('autoT')||'{}')||{}}catch(e){}
 const esr=s=>s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&'),same=s=>norm(s).replace(/[\s-]/g,'');
 const api=async p=>{const r=await fetch('https://pl.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',origin:'*',redirects:1,...p}));if(!r.ok)throw Error(r.status);const j=await r.json();if(j.error)throw Error(j.error.code);return j.query||{}};
 /* Artykuł przyjmuję tylko wtedy, gdy jest o taborze i wymienia dokładnie tę serię. */
 async function article(s){const tok=new RegExp('(^|[^\\p{L}\\d])'+esr(s)+'($|[^\\p{L}\\d])','u'),pr={prop:'categories|extracts|revisions',cllimit:'max',exintro:1,explaintext:1,exlimit:'max',rvprop:'content',rvslots:'main'};
  const txt=p=>{const v=(p.revisions||[])[0];return v?String(v.slots&&v.slots.main&&v.slots.main['*']||v['*']||''):''},ok=p=>!('missing'in p)&&!('invalid'in p)&&RC.test((p.categories||[]).map(c=>c.title).join('|'))&&(tok.test(p.title)||tok.test(txt(p)));
  for(const q of[{titles:s+'|PKP '+s},{generator:'search',gsrsearch:`"${s}"`,gsrnamespace:0,gsrlimit:5}]){const P=Object.values((await api({...pr,...q})).pages||{}).filter(ok).sort((a,b)=>(tok.test(b.title)-tok.test(a.title))||(a.index||0)-(b.index||0));if(P[0])return{t:P[0].title,x:P[0].extract||'',w:txt(P[0]),c:(P[0].categories||[]).map(c=>c.title).join('|')}}return null}
 const flat=v=>v.replace(/<ref[^>]*\/>/gi,'').replace(/<ref[\s\S]*?<\/ref>/gi,'').replace(/<!--[\s\S]*?-->/g,'').replace(/<br\s*\/?>/gi,'; ').replace(/<[^>]+>/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\{\{[^{}]*\}\}/g,' ').replace(/'{2,}|\[|\]/g,'').replace(/&nbsp;|\u00a0/g,' ').replace(/\s+/g,' ').trim();
 /* Z tabelki biorę liczbę tylko wtedy, gdy jest jedna; kilka wartości oznacza kilka odmian. */
 function facts(w){const o={},f=[];for(const m of w.slice(0,12e3).matchAll(/^\s*\|\s*([^=|\n]{2,60}?)\s*=\s*(.+)$/gm))f.push([norm(m[1]),flat(m[2])]);const one=(re,lo,hi,fix)=>{for(const[k,v]of f)if(re.test(k)&&v){const N=[...new Set((v.match(/\d{1,3}(?: \d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g)||[]).map(x=>+x.replace(/ /g,'').replace(',','.')).map(x=>fix?fix(x):x).filter(x=>x>=lo&&x<=hi))];if(N.length===1)return N[0];if(N.length)return}},tx=re=>{const h=f.find(([k,v])=>re.test(k)&&v);return h?h[1]:''};
  o.v=one(/predkosc/,40,350);o.p=one(/^moc/,80,2e4);o.l=one(/^dlugosc/,5,300,x=>x>1e3?x/1e3:x);o.mk=tx(/^(producent|wytworca)/).slice(0,60);o.y=tx(/lata (produkcji|budowy)|^okres (produkcji|budowy)/).slice(0,30);return o}
 const brief=x=>{const t=x.replace(/\s+/g,' ').trim();if(t.length<=420)return t;const c=t.slice(0,420),i=Math.max(c.lastIndexOf('. '),c.lastIndexOf('; '));return i>120?c.slice(0,i+1):c.replace(/\s\S*$/,'')+'…'};
 const redraw=()=>{if(sel&&document.body.classList.contains('open')&&$('#vwb')&&$('#vwb').isConnected)showTrain(sel,true);if(view==='atlas'&&!document.body.classList.contains('open'))atlas()};
 function put(s,a){const old=CUS[s];if(old&&(old.x||!(old.a&&old.a.au)))return false;const v=cusClean(s,{t:now(),a:{...a,au:1}});if(!v)return false;CUS[s]=v;if(!saveCus()){if(old)CUS[s]=old;else delete CUS[s];return false}applyCus();dirty();return true}
 async function more(s){if(busy[s]||now()-(tried[s]||0)<864e5)return;busy[s]=1;try{const A=await article(s);tried[s]=now();try{localStorage.setItem('autoT',JSON.stringify(tried))}catch(e){}if(!A){if(CUS[s])photos(s);return}
   const f=facts(A.w),k=POL.test(s)?KIND(s):/elektryczne zesp|elektryczne wagony/i.test(A.c)?'ezt':/spalinowe zesp|wagony spalinowe/i.test(A.c)?'szt':/parow[oó]z/i.test(A.c)?'par':/lokomotywy spalinowe/i.test(A.c)?'sp':'el',fresh=!CUS[s];
   if(put(s,{k,w:'PKP Intercity',t:brief(A.x),src:A.t,...f})){if(fresh)toast(`Dodano do atlasu: ${s}`,4e3);if(sheetA===s&&$('#gal')&&$('#gal').isConnected)showA(s);photos(s)}}catch(e){if(CUS[s])photos(s)}finally{delete busy[s];redraw()}}
 const photos=s=>{phq=phq.then(async()=>{try{await findPh(s);redraw()}catch(e){}})};window.autoMore=more;
 window.autoAtlas=t=>{if(t.ag!=='IC'||t.cat==='EIP')return;const L=[],v=window.vagon(t),z=!wyl('bocznica')&&BZ[t.nr];if(v&&v!=='czekam'){L.push(...v.p);for(const x of v.a)L.push(x[1].split('-')[0])}if(bzOk(z))L.push(...z.p);
  for(const s0 of new Set(L)){const s=s0.replace(/\s+/g,' ').trim();if(done[s]||kin(s)||serie(s)||!cusKey(s)||ATLAS.some(a=>same(a.s)===same(s)))continue;done[s]=1;if(CUS[s])continue;
   if(POL.test(s)){if(put(s,{k:KIND(s),w:'PKP Intercity'})){toast(`Dodano do atlasu: ${s}. Szukam danych i zdjęć…`,5e3);setTimeout(redraw,0)}more(s)}else if(/\d{3}/.test(s))more(s)}};
 const wyl=x=>!!(window.wylaczone&&wylaczone(x));
})();

/* ---------- gdzie jest teraz ta seria: pociągi, których pojazd aplikacja już zna ---------- */
(()=>{let all=false,cur='';
 /* Pewne: Pendolino w EIP i numer wpisany dziś w vagonWEB. Reszta to plan zapisany w telefonie po otwarciu pociągu. */
 function kit(t){if(t.ag!=='IC')return null;if(t.cat==='EIP')return{l:['ED250'],w:'zawsze Pendolino'};const v=window.vagon(t),z=BZ[t.nr];if(v&&v!=='czekam'){const r=v.a.filter(x=>x[0]===t.iso).map(x=>x[1]);if(r.length)return{l:r.map(n=>serie(n)||n.split('-')[0]),w:'widziano dziś '+r.join(', ')};if(v.p.length)return{l:v.p,w:'według planu'}}
  return!(window.wylaczone&&wylaczone('bocznica'))&&bzOk(z,60)&&z.p.length?{l:z.p,w:'według planu'}:null}
 function find(a){const n=now(),on=[],soon=[];let known=0,ic=0;for(const t of TR){if(t.ag!=='IC')continue;calc(t);const S=t.S,b=S[0].d,e=S[S.length-1].a;if(e<n||t.cx)continue;ic++;const k=kit(t);if(!k)continue;known++;if(!k.l.some(s=>{const q=kin(s);return q&&q.a===a}))continue;const p=b<=n?pos(t,n):null;if(p)on.push({t,k,p,x:e});else if(b>n&&b<n+12*36e5)soon.push({t,k,x:b})}
  on.sort((x,y)=>x.x-y.x);soon.sort((x,y)=>x.x-y.x);return{on,soon,known,ic}}
 const place=p=>p.run?`między ${DAY.stops[p.A.i][0]} a ${DAY.stops[p.B.i][0]}`:`stoi: ${DAY.stops[p.A.i][0]}`;
 const row=(x,on)=>`<button class="card whc" data-i="${TR.indexOf(x.t)}"><div class="row"><div>${tag(x.t)}<span class="b">${esc(title(x.t))}</span><div class="mut">${esc(DAY.stops[x.t.f[1]][0])} → ${esc(DAY.stops[x.t.f[x.t.f.length-6]][0])}<br>${on?esc(place(x.p)):'odjazd '+T(x.x)}<br>${esc(x.k.w)}</div></div><div class="d ${cls(x.t)}">${on?dtxt(x.t):''}</div></div></button>`;
 function draw(a){const e=$('#whr');if(!e||!DAY)return;if(!a.o.includes('IC')&&!a.au&&!TR.some(t=>{const k=t.ag==='IC'&&kit(t);return k&&k.l.some(s=>{const q=kin(s);return q&&q.a===a})})){e.innerHTML='';return}
  const src=!dead()&&!!(Native.bocznica||Native.vagonPage),r=find(a);if(!src&&!r.on.length&&!r.soon.length){e.innerHTML='';return}const m=all?1e3:4,on=r.on.slice(0,m),so=r.soon.slice(0,m),more=r.on.length+r.soon.length-on.length-so.length;
  const h=`<h3>Teraz w trasie${r.on.length?': '+r.on.length:''}</h3>${on.length?on.map(x=>row(x,1)).join(''):'<div class="mut">Nie znam teraz pociągu z tym pojazdem.</div>'}${so.length?'<h3>Wyruszą później</h3>'+so.map(x=>row(x,0)).join(''):''}${more?`<button class="ghost" id="whm" style="width:100%">Pokaż jeszcze ${more}</button>`:''}${a.s==='ED250'||!src?'':`<div class="mut" style="margin:8px 0 4px">Znam pojazdy ${r.known} z ${r.ic} ${pl(r.ic,'pociągu','pociągów','pociągów')} PKP Intercity, które dziś jeszcze jadą. Każdy otwarty pociąg IC powiększa tę listę. W dniu jazdy może przyjechać inny pojazd.</div>`}`;
  if(e._h===h)return;e._h=h;e.innerHTML=h;e.querySelectorAll('.whc').forEach(b=>b.onclick=()=>{const t=TR[+b.dataset.i];if(!t)return;closeSheet();go('map');showTrain(t);const c=$('#cen');if(c)c.onclick()});const w=$('#whm');if(w)w.onclick=()=>{all=true;draw(a)}}
 window.whereBox=a=>{all=false;cur=a.s;draw(a)};
 setInterval(()=>{if(!visible||!document.body.classList.contains('open')||sheetA!==cur)return;const a=ATLAS.find(x=>x.s===cur);if(a&&$('#whr'))draw(a)},2e4)})();
