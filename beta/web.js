/* PeKaPe 2.0 w przeglądarce: zastępuje część androidową (rozkład, opóźnienia, kopia, zdjęcia). */
'use strict';
(()=>{
 const SRC='https://raw.githubusercontent.com/FiferatorTeam/PeKaPe/',DANE=SRC+'dane/',ZYWO=SRC+'opoznienia/zywo.gz',real=window.fetch.bind(window),VER='2.1.0 beta WWW';
 let INFO=null,infoAt=0,live=null,liveGot=0,lines=[],rest=null;
 const say=(k,s)=>setTimeout(()=>window.onNative&&onNative(k,s||''),0);
 const unzip=async r=>{const b=new Uint8Array(await r.arrayBuffer());if(b[0]!==0x1f||b[1]!==0x8b)return new TextDecoder().decode(b);if(!window.DecompressionStream)throw Error('stara');return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()};
 const store=()=>window.caches?caches.open('rozklad'):Promise.reject(Error('brak'));
 async function info(force){if(INFO&&!force&&Date.now()-infoAt<36e5)return INFO;try{const r=await real(DANE+'info.json',{cache:'no-cache'});if(!r.ok)throw Error(String(r.status));INFO=await r.json();infoAt=Date.now();try{localStorage.setItem('rozkladinfo',JSON.stringify(INFO))}catch(e){}}catch(e){if(!INFO){try{INFO=JSON.parse(localStorage.getItem('rozkladinfo'))}catch(x){}}if(!INFO)throw e}return INFO}
 /* Dzień rozkładu; pobrany raz zostaje w pamięci przeglądarki do następnego odświeżenia. */
 async function day(d){const i=await info();if(!/^\d{8}$/.test(d)||!i.days.includes(d))return new Response('',{status:404});const u=DANE+d+'.gz',key=u+'?v='+i.built;let c=null;try{c=await store();const h=await c.match(key);if(h)return new Response(await unzip(h))}catch(e){}
  let r;try{r=await real(u,{cache:'no-cache'});if(!r.ok)throw Error(String(r.status))}catch(e){if(c)for(const q of await c.keys())if(q.url.startsWith(u))return new Response(await unzip(await c.match(q)));throw e}
  const keep=r.clone(),t=await unzip(r);if(c)try{for(const q of await c.keys())if(q.url.startsWith(u)||q.url.slice(DANE.length,DANE.length+8)<i.days[0])await c.delete(q);await c.put(key,keep)}catch(e){}return new Response(t)}
 /* Skrócone opóźnienia zamieniane na układ, którego używa aplikacja. */
 function wide(j){const T=(b,s)=>s==null?undefined:new Date((b+s)*1e3).toISOString();return{timestamp:j.t,trip_updates:j.u.map(([id,sd,ag,no,fl,s])=>{const b=Date.parse(sd+'T00:00:00Z')/1e3,o=[];for(let i=0;i<s.length;i+=4){const x={stop_sequence:s[i]};if(s[i+1]&1)x.confirmed=true;if(s[i+1]&2)x.cancelled=true;const a=T(b,s[i+2]),d=T(b,s[i+3]);if(a)x.arrival=a;if(d)x.departure=d;o.push(x)}const u={trip_id:id,start_date:sd,agency_id:ag,numbers:no,stop_times:o};if(fl&1)u.cancelled=true;if(fl&2)u.detour=true;return u})}}
 async function delays(){if(!live||Date.now()-liveGot>27e4){const r=await real(ZYWO,{cache:'no-cache'});if(!r.ok)throw Error(String(r.status));live=wide(JSON.parse(await unzip(r)));liveGot=Date.now()}return{ok:true,status:200,json:async()=>live}}
 window.fetch=(u,o)=>{const s=typeof u==='string'?u:'';if(s.startsWith('/www/'))return real(s.slice(5),o);if(!s.startsWith('/data/'))return real(u,o);
  const d=(s.match(/[?&]d=(\d{8})/)||[])[1];if(s.startsWith('/data/day.json'))return day(warsaw());if(s.startsWith('/data/live.json'))return delays();if(/^\/data\/(plan|arch)\?/.test(s))return day(d);if(s==='/data/restore'&&rest)return Promise.resolve(new Response(rest));return Promise.resolve(new Response('',{status:404}))};
 const file=(acc,cam,f)=>{const i=document.createElement('input');i.type='file';if(acc)i.accept=acc;if(cam)i.setAttribute('capture','environment');i.style.display='none';document.body.append(i);i.oncancel=()=>i.remove();i.onchange=()=>{const x=i.files[0];i.remove();if(x)f(x)};i.click()};
 function save(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
 const no=()=>{};
 window.Native={version:()=>VER,setDirty:no,notifyCancel:no,notifyTrain:no,watchStart:no,watchStop:no,watchPlace:no,playVideo:no,pickVideos:no,syncPick:no,syncForget:no,
  openUrl:u=>{if(/^https?:\/\//i.test(u))window.open(u,'_blank','noopener')},mail:(a,s)=>{location.href='mailto:'+a+'?subject='+encodeURIComponent(s||'')},
  feedVersion:()=>INFO?INFO.feed||'':'',feedEnd:()=>INFO?INFO.days[INFO.days.length-1]:'',zipTime:()=>INFO?INFO.built:0,
  /* Rozkład przygotowuje GitHub; tu tylko sprawdzamy, czy jest nowszy. */
  refresh:()=>{(async()=>{try{say('progress','Pobieram rozkład…');const i=await info(true);if(!i.days.includes(warsaw()))return say('error','Na serwerze nie ma jeszcze rozkładu na dzisiaj. Spróbuj ponownie później.');if(!await loadDay())say('error',window.DecompressionStream?'Nie udało się pobrać rozkładu. Sprawdź internet i spróbuj ponownie.':'Ta przeglądarka jest za stara. Zaktualizuj ją i spróbuj ponownie.')}catch(e){say('error',e.message==='404'?'Rozkład nie jest jeszcze gotowy na serwerze. Spróbuj ponownie za kilka minut.':'Nie udało się pobrać rozkładu. Sprawdź internet i spróbuj ponownie.')}})()},
  fetchTitle:()=>say('title',''),
  backupLine:(l,first)=>{if(first)lines=[];lines.push(l+'\n');return true},backupSave:n=>{save(new Blob(lines,{type:'application/octet-stream'}),n);lines=[];toast('Kopia trafiła do pobranych plików.',5e3)},backupOpen:()=>file('',false,f=>{rest=f;say('restore')}),restoreDone:()=>{rest=null},
  share:(t,s)=>{if(navigator.share)navigator.share({title:t,text:s}).catch(no);else save(new Blob(['\ufeff'+s],{type:'text/csv'}),t+'.csv')},
  takePhoto:()=>file('image/*',true,async f=>{const o=D&&D.wantCam?D:{ts:now()};o.wantCam=false;const fresh=!o.id&&!o.ll;toast('Wczytuję zdjęcie…',2e4);let im;try{im=await pic(URL.createObjectURL(f))}catch(e){return toast('Tego zdjęcia nie da się otworzyć')}hideToast();if(fresh)here(o);readPhoto(im,o)}),takePending:()=>false};
 document.documentElement.classList.add('www');
 document.addEventListener('visibilitychange',()=>window.onVisible&&onVisible(!document.hidden));
 /* Przycisk Wstecz zamyka kartę zamiast strony. */
 addEventListener('load',()=>{history.pushState(1,'');addEventListener('popstate',()=>{if(window.goBack&&goBack())history.pushState(1,'');else history.back()});if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(no)});
})();
