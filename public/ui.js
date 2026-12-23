'use strict';
const $ = id => document.getElementById(id);
const root = $('root'), pop = $('pop'), light = $('light');
const escapeHTML = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const glyph = {
  play:'<path d="M6 4a1 1 0 0 1 1.6-.9L21 11a1.2 1.2 0 0 1 0 2L7.6 21A1 1 0 0 1 6 20Z" fill="currentColor" stroke="none"/>',
  user:'<circle cx="12" cy="7.3" r="4"/><path d="M4.5 21v-1.5a7.6 6 0 0 1 15 0V21"/>',
  chart:'<path d="M4 19V9M10 19V4m6 15v-7m5 7H3" stroke-width="2.2"/>',
  gallery:'<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
  cards:'<rect x="7" y="3" width="14" height="15" rx="2"/><path d="M3 6v12a3 3 0 0 0 3 3h12m-11-7 4-4 3 3 3.5-3.5L21 13"/><circle cx="14" cy="7" r="1" fill="currentColor" stroke="none"/>',
  shuffle:'<path d="M3 6h1q3.1 0 5 3m6 7q1.5 2 4 2h2M3 18h1c7 0 7-12 15-12h2m-3-3 3 3-3 3m0 6 3 3-3 3"/>',
  cup:'<path d="M6 3h12v5c0 5-3 7-6 7s-6-2-6-7ZM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 3v3m-4 3h8m-6 0 1-3h2l1 3"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  fit:'<path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/>',
  link:'<path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7L11 5m3 6a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-1.5"/>',
  check:'<path d="M4.5 12.5 10 18 20 6" stroke-width="2.6"/>',
  undo:'<path d="M4 11h10.5a5 5 0 1 1 0 10H9M9 6l-5 5 5 5" transform="translate(0 -2)"/>',
  refresh:'<path d="M3.3 10A9 9 0 0 1 19 6l2 3M21 4v5h-5m4.7 5A9 9 0 0 1 5 18l-2-3m0 5v-5h5"/>',
  edit:'<path d="M4 15.5 15.3 4.2a2 2 0 0 1 3 0l1.5 1.5a2 2 0 0 1 0 3L8.5 20 3 21zM14 6l4 4"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1c0-7 14-7 14 0v1m0-15c4 0 4 6 0 6m2 3q4 1 4 6"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 1"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  tick:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  home:'<path d="m3 10 9-7 9 7v10H3Zm6 10v-7h6v7"/>'
};
function icon(name,size=20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${glyph[name]}</svg>`;
}
let noteTimer;
function notice(message) {
  const el = $('toast');
  clearTimeout(noteTimer);
  el.textContent=message;
  el.classList.add('show');
  noteTimer=setTimeout(()=>el.classList.remove('show'),3100);
}
function modal(title,body,wide=false) {
  pop.className = wide?'wide':'';
  pop.innerHTML = `<div class="popHead"><h2 id="popTitle">${escapeHTML(title)}</h2><button class="iconBtn" aria-label="닫기" data-act="close">${icon('x',23)}</button></div><div class="popBody">${body}</div>`;
  if (!pop.open) pop.showModal();
  pop.scrollTop=0;
}
pop.addEventListener('click', e=>{
  if (e.target!==pop) return;
  const r=pop.getBoundingClientRect();
  if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) pop.close();
});
const remember = {
  get(k,fallback=null) { try {return JSON.parse(localStorage.getItem('picktwo.'+k)) ?? fallback;} catch {return fallback;} },
  set(k,v) { try {localStorage.setItem('picktwo.'+k,JSON.stringify(v));return true;}catch{return false;} },
  drop(k) {try {localStorage.removeItem('picktwo.'+k);}catch{}}
};
function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function request(url,options={}) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),35000);
  try {
    const res = await fetch('/api/poll?'+url,{...options,signal:controller.signal,cache:'no-store'});
    if (res.status===413) throw Error('전송할 수 있는 용량을 초과했어요.');
    const data=await res.json().catch(()=>null);
    if (!data) throw Error('서버에 연결되지 않았어요. Vercel에 프로젝트 전체를 배포했는지 확인해 주세요.');
    if (!res.ok) throw Error(data.error || '저장에 실패했어요. 다시 시도해 주세요.');
    return data;
  } catch(e) {
    if (e.name==='AbortError'||e instanceof TypeError) throw Error('서버와 연결이 끊겼어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    throw e;
  } finally {clearTimeout(timer);}
}
