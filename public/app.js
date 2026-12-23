'use strict';
const offline = location.protocol==='file:' || !!globalThis.PICKTWO_OFFLINE;
const pollId = offline ? '' : globalThis.PickTwoPoll.id;
const team = !!pollId;
let room, screen='loading', draft=null, busy=false, boardTab='rank', serial=0;
let customPreview=false, refreshing=false;
const safe=escapeHTML;
const voteKey='draft.'+(pollId || 'demo');
const ownerKey='id.'+pollId;
let owner=team ? (remember.get(ownerKey)||randomToken()) : null;
const canSaveOwner = team ? remember.set(ownerKey,owner) : true;
const own=()=>room.ballots.find(b=>b.mine);
const shareURL = ()=>location.origin+'/';
const hdr = ()=>({'x-picktwo':owner});
function saveDraft() { if (!customPreview && draft) remember.set(voteKey,draft); }
function clearDraft() { draft=null; if(!customPreview) remember.drop(voteKey); }
function practiceData() {
  const name=remember.get('practice.name','');
  const ballots=remember.get('practice.ballots',[]);
  return { title:'디자인 시안 월드컵',items:examples,ballots:ballots.map(b=>({...b,mine:b.name===name})) };
}
function remoteRoom(data) {
  return data;
}
function validDraft(d) {
  if(!d || typeof d.name!=='string' || !d.name || d.name.length>12 || d.version!==(own()?.version||0))return false;
  if(d.edit && !own())return false;
  if(!d.edit && own())return false;
  if(own() && d.name!==own().name)return false;
  if(!d.edit) {
    if (!Array.isArray(d.order)||!Array.isArray(d.history)||d.order.length!==room.items.length) return false;
    try {Cup.bracket(d.order,d.history);}catch{return false;}
  }
  return !d.selected || (Array.isArray(d.selected)&&d.selected.length<=2&&d.selected.every(i=>Number.isInteger(i)&&room.items[i])&&new Set(d.selected).size===d.selected.length);
}
function setScreen(next, preserve=false) {
  if (pop.open) pop.close();
  if (light.open) light.close();
  screen=next; serial++;
  document.body.dataset.page=next;
  const ready=!!room;
  const homeTab = next==='home' || next==='match' || next==='review';
  $('header').innerHTML=`<div class="topbar">
    <button class="logo" data-act="home" aria-label="PickTwo 첫 화면"><img src="mark.svg" alt="">PickTwo</button>
    <nav aria-label="주요 메뉴">
      ${ready?`<button class="tab voteTab ${homeTab?'active':''}" data-act="vote">투표하기</button>
      <button class="tab ${next==='results'?'active':''}" data-act="results">${icon('chart',18)}팀 결과</button>`:''}
      ${team && ready?`<button class="smallBtn" data-act="share">${icon('link',18)}<span>링크 복사</span></button>`:
        offline?`<button class="smallBtn" id="tryImages">${icon('cards',18)}<span>내 시안 보기</span></button>`:''}
    </nav></div>`;
  if (!preserve) {
    window.scrollTo(0,0);
    root.focus({preventScroll:true});
  }
  root.classList.toggle('wideMain',!['home','loading','error'].includes(next));
}
function imgTag(i,focus=false) {
  const a=room.items[i];
  return `<img draggable="false" src="${safe(a.src)}" alt="${safe(a.name)}" ${focus?'fetchpriority="high"':'loading="lazy"'}>`;
}
function zoomBtn(i,group='all') {
  return `<button class="zoomBtn" data-act="zoom" data-i="${i}" data-group="${group}" aria-label="${safe(room.items[i].name)} 확대" title="확대 보기">${icon('zoom',20)}</button>`;
}
function thumb(i,group='all') {
  return `<button class="thumb" data-act="zoom" data-i="${i}" data-group="${group}" aria-label="${safe(room.items[i].name)} 확대">${imgTag(i)}</button>`;
}
function titleHTML() {
  const title=room.title.trim();
  return title.endsWith('월드컵') ? safe(title.slice(0,-3))+'<em>월드컵<svg viewBox="0 0 162 15" preserveAspectRatio="none" aria-hidden="true"><path d="M3 11Q61-2 158 7Q162 8 158 11Q72 6 4 15Q-1 15 3 11" fill="currentColor"/></svg></em>' : safe(title);
}
function info() {
  return `<div class="meta"><span>${icon('cards')}시안 ${room.items.length}개</span><i></i><span>${icon('shuffle')}무작위 대진</span><i></i><span>${icon('cup')}최종 2개</span></div>`;
}
function home() {
  if(!room)return;
  setScreen('home');
  const me=own();
  const ongoing=draft && !me;
  const previewTag = team?'':`<div class="demoLabel">${customPreview?'내 시안 미리보기':'예시 시안으로 연습 중'}<i></i>${customPreview?'이 창에서만 볼 수 있어요':'팀 투표에 반영되지 않아요'}</div>`;
  let entry;
  if(me) {
    entry=`<div class="returning"><p><b>${safe(me.name)}</b>님의 최종 선택</p>
      <div class="twoThumbs">${me.picks.map(i=>`<div>${thumb(i,'mine')}<b>${safe(room.items[i].name)}</b></div>`).join('')}</div>
      <div class="actions"><button class="ghost" data-act="edit">${icon('edit',18)}내 투표 수정</button><button class="primary" data-act="results">팀 결과 보기</button></div>
      ${team?'':'<button class="textBtn" data-act="another">다른 닉네임으로 체험</button>'}</div>`;
  } else if(ongoing) {
    const progress = draft.selected?'최종 선택 확인':draft.history.length+' / '+(room.items.length-2)+'회 비교 완료';
    entry=`<div class="returning"><p><b>${safe(draft.name)}</b>님 · ${progress}</p><button class="primary big" data-act="resume">${icon('play')}투표 이어하기</button><button class="textBtn" data-act="restart">${icon('refresh',16)}처음부터 다시 하기</button></div>`;
  } else {
    entry=`<form id="entry" novalidate>
      <label for="nickname">닉네임</label>
      <div class="nickname">${icon('user',21)}<input type="text" id="nickname" maxlength="12" autocomplete="off" placeholder="닉네임을 입력해 주세요" required><span id="nameLength">0 / 12</span></div>
      <small id="entryError" class="error" role="alert"></small>
      <button class="primary big" type="submit">${icon('play',20)}투표 시작하기</button></form>`;
  }
  root.innerHTML=`<section class="welcome">
    <div class="heroArt"><img src="trophy.svg" alt="" fetchpriority="high"></div>
    <h1 class="heroTitle ${room.title.length>13?'longTitle':''}">${titleHTML()}</h1>
    <p class="intro">둘씩 비교하며 가장 마음에 드는 시안 2개를 골라보세요.</p>
    ${info()}
    <div class="entryPanel">${entry}</div>
    <button class="galleryLink" data-act="gallery">${icon('gallery',17)}전체 시안 보기</button>
    ${previewTag || (me ? '' : '<p class="teamNotice">닉네임과 최종 선택은 링크를 받은 팀원에게 공개돼요.</p>')}
  </section>`;
  if($('entry')) {
    const field=$('nickname');
    field.oninput=()=>{ $('nameLength').textContent=field.value.length+' / 12'; $('entryError').textContent=''; };
    $('entry').onsubmit=e=>{
      e.preventDefault();
      const name=Cup.normalize(field.value);
      let error='';
      if(!name||name.length>12) error='닉네임을 1~12자로 입력해 주세요.';
      else if(!canSaveOwner) error='투표 수정을 위해 브라우저의 사이트 저장을 허용해 주세요.';
      else if(room.ballots.some(b=>Cup.key(b.name)===Cup.key(name))) error='이미 참여한 닉네임이에요. 다른 이름을 입력해 주세요.';
      if(error) { $('entryError').textContent=error;field.focus();return; }
      draft={name,order:Cup.shuffle(room.items.length),history:[],version:0,edit:false};
      saveDraft(); match();
    };
  }
}
function resume() {
  if(!draft) return home();
  if(draft.selected)review();else match();
}
function gallery() {
  const cells=room.items.map((item,i)=>`<button class="galleryTile" aria-label="${safe(item.name)} 확대" data-act="zoom" data-i="${i}"><div>${imgTag(i)}<span class="zoomBtn">${icon('zoom',18)}</span></div><b>${safe(item.name)}</b></button>`).join('');
  modal('전체 시안 '+room.items.length+'개','<div class="galleryGrid">'+cells+'</div>',true);
}
function match() {
  const r=Cup.bracket(draft.order,draft.history);
  if(r.finalists) {draft.selected=r.finalists;saveDraft();return review();}
  setScreen('match');
  const [a,b]=r.pair;
  const card=i=>`<article class="duel" data-card="${i}">
    <div class="choiceArt"><button data-act="choose" data-i="${i}" class="pickImage" disabled aria-label="${safe(room.items[i].name)} 선택">${imgTag(i,true)}</button>
    ${zoomBtn(i,'pair')}</div>
    <button data-act="choose" data-i="${i}" class="chooseBtn" disabled><span>${safe(room.items[i].name)}</span><span>${icon('check',18)}선택</span></button>
  </article>`;
  root.innerHTML=`<section class="contest">
    <div class="progressBox">
      <div class="stepInfo"><b>${r.round} <span>${r.number} / ${r.count}</span></b><span>전체 ${r.total}번 중 ${r.done+1}번째</span></div>
      <div class="progress" role="progressbar" aria-label="투표 진행" aria-valuenow="${r.done+1}" aria-valuemin="0" aria-valuemax="${r.total}"><i style="width:${100*(r.done+1)/r.total}%"></i></div>
    </div>
    <h1>더 마음에 드는 시안은?</h1>
    <div class="versus">${card(a)}<b class="vs">VS</b>${card(b)}</div>
    <div class="battleFoot"><button class="textBtn" data-act="undo" ${!r.done?'disabled':''}>${icon('undo',18)}이전 선택</button>
    <span class="hint">${r.byes?'무작위로 뽑힌 '+r.byes+'개는 예선 없이 다음 라운드에 올라가요.':'마지막에 모든 시안을 다시 보고 바꿀 수 있어요.'}</span>
    <button class="textBtn" data-act="gallery">${icon('gallery',17)}전체 시안</button></div>
  </section>`;
  root.querySelectorAll('.pickImage img').forEach(el=>{
    const onLoad=()=>{ if(el.naturalWidth)el.closest('.duel').querySelectorAll('[data-act="choose"]').forEach(btn=>btn.disabled=false); };
    const onError=()=>{const parent=el.closest('.duel');if(parent&&!parent.querySelector('.imgRetry'))parent.querySelector('.choiceArt').insertAdjacentHTML('beforeend','<button class="imgRetry ghost" data-act="resume">이미지 다시 불러오기</button>');};
    el.onload=onLoad;el.onerror=onError;
    if(el.complete)el.naturalWidth?onLoad():onError();
  });
  const future=draft.order.slice(2*(r.done+1));
  if(team) future.slice(0,2).forEach(i=>{const pre=new Image(); pre.fetchPriority='low'; pre.src=room.items[i].src;});
}
function choose(i) {
  if(screen!=='match'||busy||light.open||pop.open) return;
  const r=Cup.bracket(draft.order,draft.history);
  if(!r.pair.includes(i))return;
  busy=true;
  root.querySelector('[data-card="'+i+'"]').classList.add('chosen');
  draft.history.push(i);saveDraft();
  setTimeout(()=>{busy=false;match();},matchMedia('(prefers-reduced-motion: reduce)').matches?30:215);
}
function undo() {
  if(!draft || draft.edit || !draft.history.length)return;
  draft.history.pop();delete draft.selected;saveDraft();match();
}
function review() {
  setScreen('review');
  root.innerHTML=`<section class="reviewPage">
    <div class="sectionTitle"><h1>${draft.edit?'내 투표 수정':'최종 시안 2개를 확인해 주세요'}</h1>
    <p>탈락했던 시안도 다시 고를 수 있어요. 두 시안은 각각 한 표를 받아요.</p></div>
    <div class="rowTitle"><h2>전체 시안 <span>${room.items.length}개</span></h2>
      ${!draft.edit?'<button class="textBtn" data-act="undo">'+icon('undo',17)+'이전 선택</button>':'<button class="textBtn" data-act="cancelEdit">수정 취소</button>'}
    </div>
    <div class="reviewGrid">${room.items.map((a,i)=>`<article class="option" data-option="${i}">
      <button class="tileChoose" aria-label="${safe(a.name)}" data-act="toggle" data-i="${i}" aria-pressed="false">
        <div>${imgTag(i)}</div><span class="tileName">${safe(a.name)}</span><span class="tileTick">${icon('check',16)}</span>
      </button>${zoomBtn(i)}
    </article>`).join('')}</div>
    <div class="confirmBar"><div class="confirmInner">
      <div class="picked"><strong id="count"></strong><div id="selected"></div></div>
      <button id="submitVote" class="primary" data-act="submit"></button>
      <p class="error" role="alert" id="submitError"></p>
    </div></div>
  </section>`;
  updateReview();
}
function updateReview() {
  const ids=draft.selected;
  root.querySelectorAll('[data-option]').forEach(card=>{
    const active=ids.includes(+card.dataset.option);
    card.classList.toggle('on',active);
    card.querySelector('button').setAttribute('aria-pressed',String(active));
  });
  $('count').textContent='선택 '+ids.length+' / 2';
  $('selected').innerHTML=ids.map(i=>`<div>${thumb(i)}<span>${safe(room.items[i].name)}</span></div>`).join('');
  $('submitVote').disabled=ids.length!==2||busy;
  $('submitVote').innerHTML=icon('check',19)+(draft.edit?'수정 저장하기':'투표 제출하기');
  $('submitError').textContent='';
  saveDraft();
}
function toggle(i) {
  if(screen!=='review'||!room.items[i])return;
  const ids=draft.selected;
  if(ids.includes(i)) ids.splice(ids.indexOf(i),1);
  else if(ids.length<2)ids.push(i);
  else {
    modal('어떤 시안을 바꿀까요?',`<p class="help">새로 고른 시안은 <b>${safe(room.items[i].name)}</b>입니다. 대신 뺄 시안을 골라 주세요.</p>
      <div class="swapGrid">${ids.map((j,k)=>`<div><button class="swap" aria-label="${safe(room.items[j].name)} 빼기" data-act="swap" data-i="${i}" data-pos="${k}">${imgTag(j)}<b>${safe(room.items[j].name)} 빼기</b></button>${zoomBtn(j)}</div>`).join('')}</div>`);
    return;
  }
  updateReview();
}
function edit() {
  const b=own();
  if(!b)return home();
  if(!draft?.edit||draft.version!==b.version) draft={name:b.name,selected:b.picks.slice(),edit:true,version:b.version};
  saveDraft();review();
}
async function submitVote() {
  if (!draft || busy || draft.selected?.length!==2 || new Set(draft.selected).size!==2)return;
  busy=true;
  $('submitVote').disabled=true;$('submitVote').textContent='저장 중…';
  try {
    const name=draft.name,picks=draft.selected.slice();
    if(team) {
      const data=await request('v='+pollId,{method:'POST',headers:{...hdr(),'Content-Type':'application/json'},body:JSON.stringify({name,picks,version:draft.version})});
      room=remoteRoom(data);
    } else {
      const old=own();
      if(old){old.picks=picks;old.version++;}
      else room.ballots.push({name,picks,version:1,mine:true});
      if(!customPreview) {
        remember.set('practice.ballots',room.ballots);
        remember.set('practice.name',name);
      }
    }
    const changed=draft.edit;
    busy=false; clearDraft();boardTab='rank';results(false);
    notice(changed?'두 시안을 수정했어요.':'투표를 제출했어요.');
  } catch(err) {
    busy=false;updateReview();$('submitError').textContent=err.message;
    if(!draft.edit && err.message.includes('닉네임')) {
      modal('닉네임을 다시 정해 주세요',`<p class="help">${safe(err.message)} 선택한 시안은 그대로 유지돼요.</p><form id="rename"><input id="newName" maxlength="12" required class="field" placeholder="새 닉네임" aria-label="새 닉네임"><button type="submit" class="primary">새 이름으로 제출하기</button></form>`);
      $('rename').onsubmit=e=>{e.preventDefault();const name=Cup.normalize($('newName').value);if(name&&name.length<=12){draft.name=name;saveDraft();pop.close();submitVote();}};
    }
  }
}
function resultRows() {
  if(!room.ballots.length)return `<section class="empty">${icon('chart',42)}<h2>아직 제출된 투표가 없어요</h2><p>첫 투표가 끝나면 시안별 득표와 팀원별 선택을 볼 수 있어요.</p><button class="primary" data-act="vote">${draft?'투표 이어하기':'투표하러 가기'}</button></section>`;
  if(boardTab==='people')return room.ballots.map(b=>`<div class="memberRow">
    <div class="person"><span class="avatar">${safe(Array.from(b.name)[0])}</span><strong>${safe(b.name)}</strong>${b.mine?'<span class="myTag">나</span>':''}</div>
    <div class="memberPicks">${b.picks.map(i=>`<div>${thumb(i)}<b>${safe(room.items[i].name)}</b></div>`).join('')}</div>
  </div>`).join('');
  return Cup.ranking(room.items,room.ballots).map(r=>`<div class="rankRow ${r.rank && r.rank<=2?'leading':''}">
    <div class="rankNo">${r.tied?'<small>공동</small>':''}${r.rank?r.rank+'위':'–'}</div>
    ${thumb(r.i)}
    <div class="rankInfo"><div><strong>${safe(r.name)}</strong><b>${r.votes}표</b></div>
    <div class="bar"><i style="width:${100*r.votes/room.ballots.length}%"></i></div>
    ${r.votes?`<p>${r.fans.map(safe).join(' · ')}</p>`:''}</div>
  </div>`).join('');
}
function paintBoard() {
  if (screen!=='results')return;
  const len=room.ballots.length;
  $('total').textContent=len+'명 참여 · 총 '+(len*2)+'표';
  $('board').innerHTML=resultRows();
  $('mineActions').innerHTML = own() ? `<button class="ghost" data-act="edit">${icon('edit',17)}내 투표 수정</button>` :
    len?`<button class="ghost" data-act="vote">${draft?'투표 이어하기':'투표하기'}</button>`:'';
  document.querySelectorAll('[data-act="boardTab"]').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.kind===boardTab));
  });
}
function results(refresh=true) {
  setScreen('results');
  root.innerHTML=`<section class="resultsPage">
    <div class="resultsTitle"><div><p class="eyebrow">${safe(room.title)}</p><h1>팀 투표 결과</h1></div>
      <div id="mineActions"></div></div>
    <div class="statsLine"><span>${icon('people',19)}<b id="total"></b></span>
    ${team?`<button class="textBtn" id="refreshBtn" data-act="refresh">${icon('refresh',17)}새로고침</button>`:'<span class="muted">이 브라우저의 연습 결과</span>'}</div>
    <div id="boardError" class="error" role="alert"></div>
    <div class="switchTabs"><button data-act="boardTab" data-kind="rank">${icon('cup',18)}시안별 순위</button>
      <button data-act="boardTab" data-kind="people">${icon('people',18)}팀원별 선택</button></div>
    <div id="board"></div>
    ${team?'<p class="resultsNote">결과를 보고 있는 동안 15초마다 갱신돼요. 같은 표를 받은 시안은 공동 순위예요.</p>':
      (own()?'<button class="textBtn another" data-act="another">다른 닉네임으로 체험</button>':'')}
  </section>`;
  paintBoard();
  if(team&&refresh)sync();
}
async function sync(manual=false) {
  if(screen!=='results'||!team||refreshing||document.hidden)return;
  const epoch=serial;
  refreshing=true;
  $('refreshBtn').disabled=true;
  try {
    const data=await request('v='+pollId,{headers:hdr()});
    if(epoch!==serial)return;
    if(data.revision>room.revision){
      room=remoteRoom(data);
      if(draft && (own()?.version||0)!==draft.version)clearDraft();
      paintBoard();
    }
    $('boardError').textContent='';
    if(manual)notice('최신 결과를 확인했어요.');
  }catch(err){if(epoch===serial)$('boardError').textContent=err.message+' 마지막으로 확인한 결과를 표시하고 있어요.';}
  finally{refreshing=false;if($('refreshBtn'))$('refreshBtn').disabled=false;}
}
setInterval(()=>{if(!light.open&&!pop.open)sync();},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
async function copyLink(url,success) {
  try {
    await navigator.clipboard.writeText(url);
    if(success)success();else notice('투표 링크를 복사했어요.');
  } catch {
    if($('shareInput')) { $('shareInput').select(); $('copyStatus').textContent='주소를 길게 눌러 복사해 주세요.'; }
    else shareModal(url,false);
  }
}
function shareModal(url,created=true) {
  modal(created?'투표 링크가 준비됐어요':'팀에 공유할 링크',`<p class="help">이 링크를 받은 사람은 시안과 닉네임별 결과를 볼 수 있어요. 팀원에게만 공유해 주세요.</p>
    <input class="field" id="shareInput" aria-label="팀 투표 주소" readonly value="${safe(url)}">
    <button class="primary" id="copyLinkBtn">${icon('copy',18)}링크 복사</button>
    <p id="copyStatus" role="status"></p>`);
  $('copyLinkBtn').onclick=()=>copyLink(url,()=>{$('copyStatus').textContent='복사했어요. 팀 채팅에 붙여 넣어 주세요.';});
  $('shareInput').onclick=()=>{ $('shareInput').select(); };
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-act]');
  if(!btn||btn.disabled||busy||light.open)return;
  const {act,group,kind,pos}=btn.dataset, i=Number(btn.dataset.i);
  switch(act) {
    case 'close':pop.close();break;
    case 'home':if(room)home();else location.assign('/');break;
    case 'vote':resume();break;
    case 'results':boardTab='rank';results();break;
    case 'gallery':gallery();break;
    case 'share':copyLink(shareURL());break;
    case 'resume':resume();break;
    case 'zoom': {
      const ids = group==='pair'?Cup.bracket(draft.order,draft.history).pair:
        group==='mine'?own().picks:room.items.map((_,i)=>i);
      viewer(ids.map(j=>room.items[j]),ids.indexOf(i));
      break;
    }
    case 'choose':choose(i);break;
    case 'undo':undo();break;
    case 'toggle':toggle(i);break;
    case 'swap':draft.selected[Number(pos)]=i;pop.close();updateReview();break;
    case 'submit':submitVote();break;
    case 'edit':edit();break;
    case 'cancelEdit':clearDraft();results();break;
    case 'restart':modal('투표를 처음부터 할까요?','<p class="help">지금까지의 선택을 지우고 대진을 다시 섞어요.</p><div class="actions"><button class="ghost" data-act="close">취소</button><button class="primary" data-act="reset">다시 시작</button></div>');break;
    case 'reset':clearDraft();home();break;
    case 'boardTab':boardTab=kind;paintBoard();break;
    case 'refresh':sync(true);break;
    case 'another':if(!team){for(const b of room.ballots)b.mine=false;if(!customPreview)remember.drop('practice.name');clearDraft();home();}break;
    case 'retry':boot();break;
  }
});
async function boot() {
  try {
    if(!team)room=practiceData();
    else {
      if(!/^[a-f0-9]{32}$/.test(pollId))throw Error('공유받은 투표 주소를 확인해 주세요.');
      room=remoteRoom(await request('v='+pollId,{headers:hdr()}));
    }
    document.title=room.title+' · PickTwo';
    const saved=remember.get(voteKey);
    if(validDraft(saved))draft=saved;
    home();
  } catch(e) {
    if(room)return;
    setScreen('error');
    root.innerHTML=`<div class="empty"><h1>투표를 열지 못했어요</h1><p>${safe(e.message)}</p><button class="primary" data-act="retry">다시 시도</button></div>`;
  }
}
boot();
