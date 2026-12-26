'use strict';
/* ---------- własne pozycje w atlasie ---------- */
/* CUS: oznaczenie -> {t: kiedy zmienione, x: 1 gdy usunięte, a: dane}; wygrywa nowszy zapis, tak jak przy okładkach */
const BASEN=ATLAS.length,BASE=new Set(ATLAS.map(a=>norm(a.s).replace(/[\s-]/g,'')));let CUS={};
const cusKey=s=>typeof s==='string'&&s.length>1&&/^[\p{L}\d][\p{L}\d .\/-]{0,19}$/u.test(s)&&!(s in Object.prototype);
const KCOL={el:['#3e7f8c','#f2c230'],sp:['#4f8a5b','#f2c230'],ezt:['#f4f4f0','#2a5aa8'],szt:['#f4f4f0','#c43a2e'],par:['#23272b','#c8372a']};
/* dane mogą przyjść z pliku od kogoś innego, więc każde pole sprawdzam i przepisuję */
function cusClean(k,v){if(!cusKey(k)||!isO(v)||typeof v.t!=='number'||!isFinite(v.t)||v.t<1||v.t>4e15)return null;if(v.x===1)return{t:v.t,x:1};const a=v.a;if(!isO(a)||!Object.prototype.hasOwnProperty.call(KCOL,a.k))return null;const tx=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'',nm=(x,lo,hi)=>typeof x==='number'&&x>=lo&&x<=hi?x:undefined;return{t:v.t,x:0,a:{k:a.k,n:tx(a.n,40),mk:tx(a.mk,60),y:tx(a.y,30),t:tx(a.t,600),w:tx(a.w,80),v:nm(a.v,1,600),p:nm(a.p,1,20000),l:nm(a.l,1,500),cz:nm(a.cz,1,12)}}}
function applyCus(){ATLAS.length=BASEN;for(const s of Object.keys(CUS).sort()){const c=CUS[s];if(c.x||BASE.has(norm(s).replace(/[\s-]/g,'')))continue;ATLAS.push({...c.a,s,own:1,o:c.a.w?[c.a.w]:[],a:'',col:KCOL[c.a.k]})}}
const saveCus=()=>{try{localStorage.setItem('wlasne',JSON.stringify(CUS));return true}catch(e){toast('Brak miejsca w pamięci. Nie zapisano pozycji.');return false}};
try{const o=JSON.parse(localStorage.getItem('wlasne')||'{}');for(const k of Object.keys(o)){const v=cusClean(k,o[k]);if(v)CUS[k]=v}}catch(e){}applyCus();
/* zwraca liczbę przyjętych zmian; wołane przed resztą pliku, żeby zdjęcia tych serii miały do czego trafić */
function mergeCus(r,manual){let n=0;if(isO(r))for(const k of Object.keys(r).slice(0,2e3)){const v=cusClean(k,r[k]),m=CUS[k];if(!v)continue;if(manual&&!v.x&&m&&m.x){CUS[k]={...v,t:now()};n++}else if(!m||v.t>m.t){CUS[k]=v;n++}}if(n){saveCus();applyCus()}return n}
const cusNeed=r=>Object.keys(CUS).some(k=>CUS[k].t>(isO(r)&&isO(r[k])&&r[k].t||0));
function ownForm(a,pre){const e=a||{s:pre||'',k:ak||'szt'};let k=e.k;const f=(id,l,v,x)=>`<label for="${id}">${l}</label><input id="${id}" type="${x?'text" inputmode="decimal':'text'}" autocomplete="off" value="${esc(v==null?'':String(v).replace('.',x?',':'.'))}">`;
 sheet(`<h2>${a?'Popraw '+esc(a.s):'Dodaj pozycję'}</h2>${a?'':f('os','Oznaczenie, np. SD85',e.s)+'<div class="mut" id="oe" role="alert"></div>'}
 <label>Rodzaj</label><div class="chipset" id="ok">${Object.entries(KN).map(([x,n])=>`<button data-x="${x}" class="${x===k?'on':''}">${n}</button>`).join('')}</div>
 ${f('on','Nazwa własna',e.n)}${f('om','Producent',e.mk)}${f('ow','Gdzie jeździ',e.w||'')}
 <div class="two"><div>${f('oy','Lata produkcji',e.y)}</div><div>${f('ov','Prędkość, km/h',e.v,1)}</div></div><div class="two"><div>${f('op','Moc, kW',e.p,1)}</div><div>${f('ol','Długość, m',e.l,1)}</div></div>${f('oc','Liczba członów',e.cz,1)}
 <label for="ot">Opis</label><textarea id="ot" rows="4">${esc(e.t||'')}</textarea><div class="mut" style="margin-top:8px">Wystarczy samo oznaczenie. Zdjęcia dodasz po zapisaniu.</div>
 <div class="btns"><button class="yel grow" id="osv">Zapisz</button>${a?'<button class="ghost" id="odl">Usuń pozycję</button>':''}</div>`);
 $$('#ok button').forEach(b=>b.onclick=()=>{k=b.dataset.x;$$('#ok button').forEach(x=>x.classList.toggle('on',x===b))});
 $('#osv').onclick=()=>{const g=i=>$('#'+i).value.trim(),num=(i,n,lo,hi)=>{const t=g(i).replace(/\s/g,'').replace(',','.');if(!t)return;const x=+t;if(!(x>=lo&&x<=hi)){$('#'+i).focus();throw Error(`Sprawdź pole „${n}”: wpisz liczbę od ${lo} do ${hi}.`)}return x};let s=a?a.s:g('os').replace(/\s+/g,' ');if(s===s.toLowerCase())s=s.toUpperCase();
  try{if(!a){const er=m=>{$('#oe').textContent=m;$('#os').focus();throw 0};if(!s)er('Wpisz oznaczenie.');if(!cusKey(s))er('Oznaczenie może mieć od 2 do 20 znaków: litery, cyfry, spacje, kropki i myślniki.');const q=norm(s).replace(/[\s-]/g,''),h=ATLAS.find(x=>norm(x.s).replace(/[\s-]/g,'')===q);if(h)er(`${h.s} już jest w atlasie.`)}
   const v=cusClean(s,{t:now(),a:{k,n:g('on'),mk:g('om'),w:g('ow'),y:g('oy'),t:g('ot'),v:num('ov','Prędkość',1,600),p:num('op','Moc',1,20000),l:num('ol','Długość',1,500),cz:num('oc','Liczba członów',1,12)}});if(v.a.cz)v.a.cz=Math.round(v.a.cz);const old=CUS[s];CUS[s]=v;if(!saveCus()){if(old)CUS[s]=old;else delete CUS[s];return}applyCus();dirty();if(view==='atlas'){if(!a){$('#afind').value='';if(ak&&ak!==k)ak=''}atlas()}showA(s);toast(a?'Zapisano zmiany':'Dodano do atlasu')}catch(e){if(e)toast(e.message,5e3)}};
 const d=$('#odl');let sure=false;if(d)d.onclick=async()=>{if(!sure){sure=true;d.textContent='Usunąć razem ze zdjęciami?';return}for(const m of MY.filter(m=>m.s===a.s))await delD('photos',m.id);for(const l of LINKS.filter(l=>l.s===a.s))await delD('links',l.id);CUS[a.s]={t:now(),x:1};saveCus();applyCus();await loadMine();await loadLinks();dirty();closeSheet();if(view==='atlas')atlas();toast('Usunięto z atlasu. Obserwacje w dzienniku zostają.',4e3)}}
