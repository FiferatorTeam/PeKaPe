/* ---------- zdalne wyłączenie (tylko PeKaPe 2.0): plik stan.json w repozytorium autora ---------- */
'use strict';
(()=>{
 const URL0='https://raw.githubusercontent.com/FiferatorTeam/PeKaPe/main/stan.json',g=k=>{try{return localStorage.getItem(k)}catch(e){return null}},s=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},WER=/^\d{1,4}(\.\d{1,4}){1,3}$/;
 const older=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<4;i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)<(y[i]||0);return false};
 /* Przyjmujemy tylko znane pola we właściwej postaci; plik z błędem zostawia ostatni dobry stan. */
 const clean=j=>{if(!j||typeof j!=='object'||typeof j.blokada!=='boolean')throw Error('zly plik');const t=x=>typeof x==='string'?x.trim().slice(0,400):'';return{blokada:j.blokada,min:WER.test(t(j.najstarsza_wersja))?t(j.najstarsza_wersja):'',wyl:Array.isArray(j.wylacz)?j.wylacz.filter(x=>x==='bocznica'||x==='vagonweb'):[],msg:t(j.komunikat)}};
 let S={blokada:false,min:'',wyl:[],msg:''},last=0,busy=false,shown='';try{const c=JSON.parse(g('stan'));if(c&&Array.isArray(c.wyl))S=c}catch(e){}
 const www=()=>document.documentElement.classList.contains('www'),me=()=>{try{return(String(Native.version()).match(/^\d+(\.\d+)+/)||[''])[0]}catch(e){return''}};
 const why=()=>S.blokada?'stop':!www()&&S.min&&me()&&older(me(),S.min)?'stara':'';
 window.wylaczone=x=>S.wyl.includes(x);
 const bz=window.boczn,vg=window.vagon;window.boczn=t=>wylaczone('bocznica')?null:bz(t);window.vagon=t=>wylaczone('vagonweb')?null:vg(t);
 const box=document.createElement('div');box.id='blk';document.body.append(box);
 const bar=document.createElement('div');bar.id='blkbar';bar.innerHTML='<span>Aplikacja jest wyłączona</span><button type="button">Wróć</button>';document.body.append(bar);
 const journal=on=>{const c=document.body.classList;if(on){closeSheet();go('log')}else{closeSheet();if(view==='log')go('map')}c.toggle('blkj',on)};bar.querySelector('button').onclick=()=>journal(false);
 function apply(){const w=why(),c=document.body.classList,key=w+'|'+S.msg+'|'+S.min;if(!w){if(c.contains('blk')){c.remove('blk','blkj');shown=''}return}
  if(!c.contains('blk')){c.add('blk');try{watchOff()}catch(e){}}if(shown===key)return;shown=key;
  box.innerHTML=`<div><h2>${w==='stara'?'Potrzebna nowa wersja':'Aplikacja jest wyłączona'}</h2><p>${S.msg?esc(S.msg):w==='stara'?'Ta wersja już nie działa. Zainstaluj nową na obecnej, bez odinstalowywania. Dziennik i zdjęcia zostaną.':'Autor czasowo wyłączył PeKaPe 2.0.'}</p><p class="mut">Twój dziennik i zdjęcia są bezpieczne. Możesz je przeglądać i zapisać kopię.</p>${w==='stara'?'<button class="yel" id="b0">Pobierz nową wersję</button>':''}<button class="ghost" id="b1">Otwórz dziennik</button><button class="ghost" id="b2">Zapisz kopię</button><button class="ghost" id="b3">Sprawdź ponownie</button></div>`;
  const q=i=>box.querySelector(i);if(q('#b0'))q('#b0').onclick=()=>Native.getNewest(S.min);q('#b1').onclick=()=>journal(true);q('#b2').onclick=()=>backup();q('#b3').onclick=async()=>{toast('Sprawdzam…');const ok=await check(true);if(why())toast(ok?'Aplikacja nadal jest wyłączona.':'Nie udało się sprawdzić. Potrzebny jest internet.')}}
 /* Wiadomość od autora bez blokady: raz, gdy nic innego nie jest otwarte. */
 function news(){if(why()||!S.msg||g('stanmsg')===S.msg||!g('info1')||!visible||document.body.classList.contains('open')||!$('#load').classList.contains('off'))return;s('stanmsg',S.msg);sheet(`<h2>Wiadomość od autora</h2><div class="set"><div>${esc(S.msg)}</div></div><div class="btns"><button class="yel grow" id="bm">OK</button></div>`);$('#bm').onclick=closeSheet}
 async function check(force){if(busy||!force&&now()-last<30*MIN)return false;busy=true;last=now();const a=new AbortController(),t=setTimeout(()=>a.abort(),15e3);try{const r=await fetch(URL0,{cache:'no-cache',signal:a.signal});if(!r.ok)throw Error(String(r.status));S=clean(await r.json());s('stan',JSON.stringify(S));apply();return true}catch(e){last=now()-25*MIN;return false}finally{clearTimeout(t);busy=false}}
 /* Przy blokadzie z dziennika nie da się przejść do mapy ani planowania. */
 const go0=window.go;window.go=v=>{const c=document.body.classList;if(c.contains('blkj')&&v!=='log'){c.remove('blkj');return}go0(v)};
 const back=window.goBack;window.goBack=()=>{const c=document.body.classList;if(!c.contains('blk'))return back();if(!c.contains('blkj'))return 0;if(c.contains('open')||$('#zoom').classList.contains('on'))return back();journal(false);return 1};
 const vis=window.onVisible;window.onVisible=v=>{vis(v);if(v)check()};
 const set0=window.settings;window.settings=()=>{set0();const d=document.createElement('div');d.className='mut';d.style.marginTop='8px';d.textContent='Autor może zdalnie wyłączyć aplikację lub starą wersję. Aplikacja sprawdza to w serwisie GitHub. Dziennik i zapis kopii działają zawsze.';$('#about .btns').before(d)};
 apply();check(true);setInterval(()=>{if(visible)check();news()},5e3);
})();
