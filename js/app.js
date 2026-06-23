/* ============================================================
   NOVA AGENTS DEMO — 앱 로직
   ============================================================ */
const $=(s,el=document)=>el.querySelector(s);
const $$=(s,el=document)=>[...el.querySelectorAll(s)];
let SESSION=null, CURRENT_VIEW='dashboard', selectedRole='admin', liveTimer=null;

$$('.role-tab').forEach(t=>t.onclick=()=>{
  $$('.role-tab').forEach(x=>x.classList.remove('active'));
  t.classList.add('active'); selectedRole=t.dataset.role;
  $('#login-id').value = selectedRole==='admin'?'admin':'user1';
});

$('#login-form').onsubmit=e=>{
  e.preventDefault();
  const id=$('#login-id').value.trim(), pw=$('#login-pw').value.trim()||'demo';
  if(selectedRole==='admin'){
    if(id!==DB.admin.id||pw!==DB.admin.pw) return toast('관리자 계정 오류 (admin / demo)','bad');
    DB.loggedAdmin=true; SESSION={role:'admin',id:'admin',name:DB.admin.name};
  }else{
    const u=DB.users.find(u=>u.id===id);
    if(!u||pw!==u.pw) return toast('유저 계정 오류 (user1 / demo)','bad');
    SESSION={role:'user',id:u.id,name:u.name};
  }
  enterApp();
};
$('#logout').onclick=()=>{ if(SESSION?.role==='admin')DB.loggedAdmin=false; SESSION=null; clearInterval(liveTimer); $('#app').classList.add('hidden'); $('#login-screen').classList.remove('hidden'); };

const NAV={
  admin:[['dashboard','📊','대시보드'],['bots','🤖','전체 봇 (100)'],['users','👥','유저 / 결제'],['billing','🧾','결제 관리']],
  user:[['dashboard','📊','내 대시보드'],['connect','🔗','메신저 연결'],['mybots','🤖','내 봇'],['history','📜','작업 내역'],['billing','🧾','결제일']],
};
function enterApp(){
  $('#login-screen').classList.add('hidden'); $('#app').classList.remove('hidden');
  buildNav();
  $('#side-user').innerHTML=`<b>${SESSION.name}</b><br><span class="muted">${SESSION.role==='admin'?'🛡️ 관리자':'👤 '+(DB.users.find(u=>u.id===SESSION.id)?.company||'')}</span>`;
  CURRENT_VIEW='dashboard'; go('dashboard'); startLive(); startClock();
}
function buildNav(){
  const nav=$('#nav'); nav.innerHTML='';
  NAV[SESSION.role].forEach(([k,ico,label])=>{
    const d=document.createElement('div'); d.className='nav-item'+(k===CURRENT_VIEW?' active':'');
    d.innerHTML=`<span class="ico">${ico}</span>${label}`; d.onclick=()=>go(k); nav.appendChild(d);
  });
}
function go(v){ CURRENT_VIEW=v; $$('.nav-item').forEach((n,i)=>n.classList.toggle('active',NAV[SESSION.role][i][0]===v)); render(); }

function startLive(){
  clearInterval(liveTimer);
  liveTimer=setInterval(()=>{
    tickBots();
    const online=DB.bots.filter(b=>b.online).length;
    $('#net-pill').textContent=`● 가동봇 ${online}`;
    softRefresh();
  },1500);
}
function startClock(){ const u=()=>{$('#clock').textContent=new Date().toLocaleString('ko-KR',{hour12:false});}; u(); setInterval(u,1000); }

function render(){
  const titles={
    dashboard:['대시보드','전체 봇·유저·토큰 실시간 현황'],
    bots:['전체 봇 관리','분양 100개 봇 · 녹색=분양 / 흑백=미분양'],
    users:['유저 / 결제','유저 정보 · 사용봇 · 결제상태'],
    billing:['결제 관리','결제일 · 연체 정책 (1일경고/3일제한/5일회수)'],
    connect:['메신저 연결','텔레그램·카카오톡·디스코드·슬랙 연동'],
    mybots:['내 봇','분양받은 AI 에이전트 현황'],
    history:['작업 내역','진행중 · 과거 작업 기록'],
  };
  if(SESSION.role==='user'&&CURRENT_VIEW==='dashboard') titles.dashboard=['내 대시보드','내 봇 사용량 · 결제일'];
  if(SESSION.role==='user'&&CURRENT_VIEW==='billing') titles.billing=['결제일','구독 결제일 · 사용량 기반 청구'];
  const t=titles[CURRENT_VIEW]||['',''];
  $('#page-title').textContent=t[0]; $('#page-sub').textContent=t[1];
  const fn={dashboard:SESSION.role==='admin'?adminDashboard:userDashboard,bots:viewBots,users:viewUsers,billing:SESSION.role==='admin'?adminBilling:userBilling,
            connect:viewConnect,mybots:viewMyBots,history:viewHistory}[CURRENT_VIEW];
  $('#view').innerHTML=fn?fn():'<div class="card">준비중</div>';
  bindEvents();
}
function softRefresh(){
  // 토큰 라이브 숫자만 갱신
  DB.bots.forEach(b=>{
    const e=$(`#tok-${b.id}`); if(e) e.textContent=fmtInt(b.tokensToday);
    const m=$(`#tokm-${b.id}`); if(m) m.textContent=fmtInt(b.tokensMonth);
  });
  const tt=$('#total-token-today'); if(tt) tt.textContent=fmtInt(DB.bots.reduce((s,b)=>s+b.tokensToday,0));
  const live=$('#token-live'); if(live){ const sum=DB.bots.reduce((s,b)=>s+b.tokensLive,0); live.textContent='+'+fmtInt(sum); }
}

/* ============ 관리자 ============ */
function adminDashboard(){
  const assigned=DB.bots.filter(b=>b.owner).length;
  const online=DB.bots.filter(b=>b.online).length;
  const totalToday=DB.bots.reduce((s,b)=>s+b.tokensToday,0);
  const totalMonth=DB.bots.reduce((s,b)=>s+b.tokensMonth,0);
  const overdueUsers=DB.users.filter(u=>u.overdue>0);
  // 업무 대분류 비중 집계
  const catAgg={};
  DB.bots.filter(b=>b.owner).forEach(b=>b.cats.forEach(c=>catAgg[c.key]=(catAgg[c.key]||0)+c.weight));
  const topCats=Object.entries(catAgg).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const maxCat=topCats[0]?.[1]||1;
  // 사용빈도 top 봇
  const topBots=[...DB.bots].filter(b=>b.owner).sort((a,b)=>b.reqToday-a.reqToday).slice(0,5);

  return `
  <div class="grid cols-4">
    ${stat('🤖 분양 봇',`${assigned}/100`,'녹색=분양','up')}
    ${stat('🟢 실시간 가동',`${online}개`,'online','up')}
    ${stat('🔢 오늘 토큰',`<span id="total-token-today">${fmtInt(totalToday)}</span>`,`<span class="token-live" id="token-live">+0</span> 실시간`,'')}
    ${stat('⚠️ 연체 유저',`${overdueUsers.length}명`, overdueUsers.length?'조치 필요':'정상', overdueUsers.length?'down':'up')}
  </div>
  <div class="grid cols-2" style="margin-top:16px">
    <div class="card"><h3>📊 업무 대분류 비중 (전체 봇)</h3>
      ${topCats.map(([k,v])=>{const c=CATEGORIES.find(x=>x.key===k);return `
        <div style="margin-bottom:11px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${c.ico} ${k}</span><b>${Math.round(v/maxCat*100)}%</b></div>
        <div class="bar"><i style="width:${v/maxCat*100}%"></i></div></div>`;}).join('')}
    </div>
    <div class="card"><h3>🔥 사용빈도 TOP 봇 <span class="muted">(오늘 요청수)</span></h3>
      <ul class="rank-list">${topBots.map((b,i)=>`<li>
        <span class="rank-no">${i+1}</span><img class="av-md" src="${b.avatar}" alt="">
        <div style="flex:1"><b>${b.name}</b> <span class="muted">${b.id}</span><br>
        <span class="muted">주업무: ${b.topTask}</span></div>
        <b class="mono">${fmtInt(b.reqToday)}회</b></li>`).join('')}</ul>
    </div>
  </div>
  <div class="card" style="margin-top:16px"><h3>💳 연체 발생 현황 <span class="muted">(전체 ${DB.users.length}명 중 연체 ${overdueUsers.length}건)</span></h3>
    <table><thead><tr><th>유저</th><th>플랜</th><th>결제일</th><th>상태</th><th>경과</th><th>적용 정책</th><th>조치</th></tr></thead>
    <tbody>${(overdueUsers.length?overdueUsers:DB.users.slice(0,5)).map(u=>{const p=payPolicy(u.overdue);return `<tr>
      <td class="user-row"><b>${u.name}</b> <span class="muted">${u.company}</span></td>
      <td><span class="tag purple">${u.plan}</span></td>
      <td class="mono">${u.nextPayDay}</td>
      <td><span class="tag ${p.tag}">${p.label}</span></td>
      <td>${u.overdue>0?`<b class="down">+${u.overdue}일</b>`:'<span class="muted">-</span>'}</td>
      <td class="muted">${p.desc}</td>
      <td>${u.overdue>=1?`<button class="btn-ghost btn-sm" data-act="notify" data-id="${u.id}">📨 알림</button>`:'-'}
          ${u.overdue>=5?`<button class="btn-ghost btn-sm" data-act="recall" data-id="${u.id}">↩ 회수</button>`:''}</td>
    </tr>`;}).join('')}</tbody></table>
  </div>`;
}

function viewBots(){
  const assigned=DB.bots.filter(b=>b.owner).length;
  return `
  <div class="bot-legend">
    <span class="lg"><span class="sw" style="background:linear-gradient(135deg,#9d7bff,#7d5cff)"></span> 분양됨 (${assigned}개)</span>
    <span class="lg"><span class="sw" style="background:#33313f"></span> 미분양 (${100-assigned}개)</span>
    <span class="lg"><span class="bot-dot bd-on" style="position:static"></span> 가동중</span>
    <span class="lg"><span class="bot-dot bd-off" style="position:static"></span> 정지</span>
    <span style="margin-left:auto" class="muted">봇을 클릭하면 상세정보 · 토큰소모 · 업무비중을 확인합니다</span>
  </div>
  <div class="bot-grid">${DB.bots.map(b=>`
    <div class="bot-cell ${b.owner?'assigned':'free'}" data-bot="${b.id}" title="${b.name} · ${b.model} ${b.owner?'· 분양됨':'· 미분양'}">
      <span class="bot-dot ${b.online?'bd-on':'bd-off'}"></span>
      <img class="av" src="${b.avatar}" alt="${b.name}">
      <span class="lv">Lv${b.level}</span>
    </div>`).join('')}</div>`;
}

function viewUsers(){
  return `<div class="card"><h3>👥 유저 목록 / 사용 봇 / 결제</h3>
    <table><thead><tr><th>유저</th><th>플랜</th><th>사용 봇</th><th>오늘 토큰</th><th>월 토큰</th><th>결제일</th><th>상태</th><th></th></tr></thead>
    <tbody>${DB.users.map(u=>{
      const bots=botsOf(u.id);const p=payPolicy(u.overdue);
      const tok=bots.reduce((s,b)=>s+b.tokensToday,0);const tokm=bots.reduce((s,b)=>s+b.tokensMonth,0);
      return `<tr>
        <td><b>${u.name}</b><br><span class="muted">${u.company} · ${u.email}</span></td>
        <td><span class="tag purple">${u.plan}</span></td>
        <td>${bots.length}개 ${bots.slice(0,4).map(b=>`<img class="av-md" src="${b.avatar}" style="width:24px;height:24px;vertical-align:middle" title="${b.name}">`).join('')}</td>
        <td class="mono">${fmtInt(tok)}</td>
        <td class="mono">${fmtInt(tokm)}</td>
        <td class="mono">${u.nextPayDay}</td>
        <td><span class="tag ${p.tag}">${p.label}</span></td>
        <td><button class="btn-ghost btn-sm" data-act="userdetail" data-id="${u.id}">상세</button></td>
      </tr>`;}).join('')}</tbody></table></div>`;
}

function adminBilling(){
  return `<div class="notice">📌 연체 정책: <b>1일 초과</b> → 경고 알림 · <b>3일 초과</b> → 기능 제한 · <b>5일 초과</b> → 봇 회수(서비스 정지)</div>
  <div class="grid cols-3">
    ${DB.users.filter(u=>u.overdue>0).length?'':''}
    ${stat('💰 이번달 청구합계',fmtInt(DB.users.reduce((s,u)=>s+u.monthlyFee,0))+'원',`${DB.users.length}개 계정`,'')}
    ${stat('✅ 정상',DB.users.filter(u=>u.overdue===0).length+'명','결제 완료','up')}
    ${stat('⚠️ 연체/제한/회수',DB.users.filter(u=>u.overdue>0).length+'명','조치 대상','down')}
  </div>
  <div class="card" style="margin-top:16px"><h3>결제 상태 / 자동 조치</h3>
  <table><thead><tr><th>유저</th><th>월 요금</th><th>결제일</th><th>경과일</th><th>상태</th><th>자동 조치</th><th>실행</th></tr></thead>
  <tbody>${[...DB.users].sort((a,b)=>b.overdue-a.overdue).map(u=>{const p=payPolicy(u.overdue);return `<tr>
    <td><b>${u.name}</b> <span class="muted">${u.company}</span></td>
    <td class="mono">${fmtInt(u.monthlyFee)}원</td>
    <td class="mono">${u.nextPayDay}</td>
    <td>${u.overdue>0?`<b class="down">+${u.overdue}일</b>`:'<span class="up">정상</span>'}</td>
    <td><span class="tag ${p.tag}">${p.label}</span></td>
    <td class="muted">${p.desc}</td>
    <td>
      ${u.overdue>=1?`<button class="btn-ghost btn-sm" data-act="notify" data-id="${u.id}">📨 경고발송</button> `:''}
      ${u.overdue>=3?`<button class="btn-ghost btn-sm" data-act="restrict" data-id="${u.id}">🔒 기능제한</button> `:''}
      ${u.overdue>=5?`<button class="btn-ghost btn-sm" data-act="recall" data-id="${u.id}">↩ 봇회수</button>`:''}
      ${u.overdue===0?'<span class="muted">-</span>':''}
    </td></tr>`;}).join('')}</tbody></table></div>`;
}

/* ============ 유저 ============ */
function userDashboard(){
  const u=DB.users.find(x=>x.id===SESSION.id);
  const bots=botsOf(u.id);
  const tok=bots.reduce((s,b)=>s+b.tokensToday,0);
  const tokm=bots.reduce((s,b)=>s+b.tokensMonth,0);
  const p=payPolicy(u.overdue);
  // 내 봇 업무 비중
  const catAgg={};
  bots.forEach(b=>b.cats.forEach(c=>catAgg[c.key]=(catAgg[c.key]||0)+c.weight));
  const topCats=Object.entries(catAgg).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const maxCat=topCats[0]?.[1]||1;
  return `
  ${u.overdue>0?`<div class="notice" style="border-color:rgba(251,191,36,.5);color:#ffe08a">⚠️ 결제가 ${u.overdue}일 경과되었습니다. ${p.desc}. 빠른 결제 부탁드립니다.</div>`:''}
  <div class="grid cols-4">
    ${stat('🤖 내 봇',bots.length+'개',bots.filter(b=>b.online).length+'개 가동중','up')}
    ${stat('🔢 오늘 토큰',`<span id="total-token-today">${fmtInt(tok)}</span>`,`<span class="token-live" id="token-live">+0</span> 실시간`,'')}
    ${stat('📆 이번달 토큰',fmtInt(tokm),u.plan+' 플랜','')}
    ${stat('🧾 다음 결제일',u.nextPayDay,`<span class="tag ${p.tag}">${p.label}</span>`,'')}
  </div>
  <div class="grid cols-2" style="margin-top:16px">
    <div class="card"><h3>📊 내 봇 업무 비중 (대분류)</h3>
      ${topCats.map(([k,v])=>{const c=CATEGORIES.find(x=>x.key===k);return `
        <div style="margin-bottom:11px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${c.ico} ${k}</span><b>${Math.round(v/maxCat*100)}%</b></div>
        <div class="bar"><i style="width:${v/maxCat*100}%"></i></div></div>`;}).join('')||'<p class="muted">분양받은 봇이 없습니다.</p>'}
    </div>
    <div class="card"><h3>🟢 현재 진행중 작업</h3>
      <ul class="rank-list">${makeHistory(u.id).filter(h=>h.status==='진행중').slice(0,4).map(h=>`<li>
        <span class="rank-no">▶</span><div style="flex:1"><b>${h.task}</b><br><span class="muted">${h.bot} · ${h.cat} · ${h.at}</span></div>
        <span class="tag info">진행중</span></li>`).join('')||'<p class="muted">진행중인 작업이 없습니다.</p>'}</ul>
    </div>
  </div>`;
}

function viewConnect(){
  const u=DB.users.find(x=>x.id===SESSION.id);
  const bots=botsOf(SESSION.id);
  const myBot=bots[0];
  const botInfo = myBot
    ? `<div style="display:flex;gap:12px;align-items:center">
         <img class="av-md" src="${myBot.avatar}" style="width:40px;height:40px">
         <div><b>${myBot.name}</b> <span class="tag purple" style="font-size:10px">${myBot.model}</span><br>
         <span class="muted">${myBot.modelTag} · ${myBot.online?'🟢 가동중':'⚫ 정지'}${bots.length>1?` · 외 ${bots.length-1}개`:''}</span></div>
       </div>`
    : '<span class="muted">분양받은 봇이 없습니다.</span>';

  return `
  <div class="notice">🔗 분양받은 봇을 메신저에 연결하면 해당 앱에서 바로 AI 에이전트를 호출할 수 있습니다.
    <b>보통 한 사람당 1개의 봇</b>을 분양받습니다. (필요 시 여러 봇 분양도 가능)</div>
  <div class="card" style="margin-bottom:16px"><h3>🤖 연결할 내 봇</h3>${botInfo}</div>
  <div class="msg-grid">${Object.entries(MSG_GUIDE).map(([n,m])=>{
    const connected = CONNECT_STATE[`${SESSION.id}:${n}`];
    return `
    <div class="msg-card">
      <div class="msg-head"><div class="msg-ico" style="background:${m.color}33">${m.ico}</div>
        <div><div class="msg-name">${n}</div>
        <span class="muted">${connected?'<span class="tag ok" style="font-size:10px">✅ 연결됨</span>':'<span class="tag" style="background:#0c0b16;color:var(--muted)">미연결</span>'}</span></div></div>
      <ol class="msg-steps">${m.short.map(s=>`<li>${s}</li>`).join('')}</ol>
      <button class="btn-primary btn-block" style="margin-top:0" data-act="connect-msg" data-name="${n}">📖 연결 가이드 열기 (새 창)</button>
    </div>`;}).join('')}</div>
  <p class="muted" style="margin-top:14px">※ "연결 가이드 열기"를 누르면 토큰 발급 방법이 단계별로 안내되는 <b>새 창</b>이 뜹니다. 창을 띄워둔 채로 발급한 토큰을 붙여넣어 연동하세요.</p>`;
}

function viewMyBots(){
  const bots=botsOf(SESSION.id);
  if(!bots.length) return '<div class="card">분양받은 봇이 없습니다. 관리자에게 문의하세요.</div>';
  return `<div class="grid cols-3">${bots.map(b=>`
    <div class="card" style="cursor:pointer" data-bot="${b.id}">
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">
        <img class="av-lg" src="${b.avatar}"><div>
        <div style="font-weight:800">${b.name} <span class="muted">Lv${b.level}</span></div>
        <span class="tag ${b.online?'ok':''}" style="${b.online?'':'background:#0c0b16;color:var(--muted)'}">${b.online?'🟢 가동중':'⚫ 정지'}</span></div>
      </div>
      <div class="kv"><span>언어모델</span><b>${b.model} <span class="muted" style="font-weight:400">${b.modelTag}</span></b></div>
      <div class="kv"><span>오늘 토큰</span><b class="mono"><span id="tok-${b.id}">${fmtInt(b.tokensToday)}</span></b></div>
      <div class="kv"><span>이번달 토큰</span><b class="mono"><span id="tokm-${b.id}">${fmtInt(b.tokensMonth)}</span></b></div>
      <div class="kv"><span>오늘 요청수</span><b class="mono">${fmtInt(b.reqToday)}회</b></div>
      <div class="kv" style="border:0"><span>주 업무</span><b>${b.cats[0].ico} ${b.topTask}</b></div>
      <div class="pill-row">${b.cats.map(c=>`<span class="pill">${c.ico} ${c.key} ${c.weight}%</span>`).join('')}</div>
    </div>`).join('')}</div>`;
}

function viewHistory(){
  const h=makeHistory(SESSION.id);
  return `<div class="card"><h3>📜 작업 내역 <span class="muted">(최근 활동)</span></h3>
    <table><thead><tr><th>시각</th><th>봇</th><th>업무 대분류</th><th>작업 내용</th><th>토큰</th><th>상태</th></tr></thead>
    <tbody>${h.map(x=>`<tr>
      <td class="mono">${x.at}</td>
      <td><b>${x.bot}</b> <span class="muted">${x.botId}</span></td>
      <td>${x.cat}</td><td>${x.task}</td>
      <td class="mono">${fmtInt(x.tokens)}</td>
      <td><span class="tag ${x.status==='완료'?'ok':'info'}">${x.status}</span></td>
    </tr>`).join('')}</tbody></table></div>`;
}

function userBilling(){
  const u=DB.users.find(x=>x.id===SESSION.id);
  const bots=botsOf(u.id);const tokm=bots.reduce((s,b)=>s+b.tokensMonth,0);
  const p=payPolicy(u.overdue);
  return `<div class="grid cols-3">
    ${stat('🧾 다음 결제일',u.nextPayDay,`<span class="tag ${p.tag}">${p.label}</span>`,'')}
    ${stat('💳 월 구독료',fmtInt(u.monthlyFee)+'원',u.plan+' 플랜','')}
    ${stat('📆 이번달 사용량',fmtInt(tokm),'토큰','')}
  </div>
  <div class="card" style="margin-top:16px"><h3>구독 정보</h3>
    <div class="kv"><span>플랜</span><b>${u.plan}</b></div>
    <div class="kv"><span>가입일</span><b class="mono">${u.joined}</b></div>
    <div class="kv"><span>분양 봇 수</span><b>${bots.length}개</b></div>
    <div class="kv"><span>결제 상태</span><span class="tag ${p.tag}">${p.label}</span></div>
    <div class="kv" style="border:0"><span>다음 결제일</span><b class="mono">${u.nextPayDay}</b></div>
    ${u.overdue>0?`<div class="notice" style="margin-top:14px">${p.desc}. 결제일로부터 5일 초과 시 봇이 회수됩니다.</div>`:''}
    <button class="btn-primary btn-block" data-act="pay-now">💳 지금 결제하기 (데모)</button>
  </div>`;
}

/* ============ 공용 ============ */
function stat(label,value,sub,cls){return `<div class="card stat-card"><div class="label">${label}</div><div class="value">${value}</div><div class="sub ${cls||''}">${sub}</div></div>`;}

function bindEvents(){
  $$('.bot-cell,[data-bot]').forEach(el=>{ if(el.dataset.bot) el.onclick=()=>openBot(el.dataset.bot); });
  $$('[data-act]').forEach(b=>b.onclick=e=>{e.stopPropagation();handleAction(b);});
}
function handleAction(b){
  const act=b.dataset.act,id=b.dataset.id,u=DB.users.find(x=>x.id===id);
  switch(act){
    case 'notify': return toast(`📨 ${u.name}님께 결제 경고 메시지(SMS/메신저) 발송됨 (데모)`,'warn');
    case 'restrict': u.payState='기능제한'; toast(`🔒 ${u.name}님 봇 기능 제한 적용됨`,'warn'); render(); break;
    case 'recall':
      botsOf(id).forEach(bot=>{bot.online=false;}); u.payState='회수';
      toast(`↩ ${u.name}님 봇 회수 완료 — 서비스 정지`,'bad'); render(); break;
    case 'userdetail': return openUser(id);
    case 'connect-msg': return openConnectGuide(b.dataset.name);
    case 'pay-now': return toast('결제가 완료되었습니다 (데모). 결제일이 갱신됩니다.','ok');
  }
}

function openBot(id){
  const b=DB.bots.find(x=>x.id===id);
  const owner=b.owner?DB.users.find(u=>u.id===b.owner):null;
  modal(`<img class="av-md" src="${b.avatar}" style="vertical-align:middle"> ${b.name} <span class="muted">${b.id}</span>`,`
    <div class="kv"><span>분양 상태</span>${b.owner?`<span class="tag ok">분양됨 → ${owner.name} (${owner.company})</span>`:'<span class="tag">미분양</span>'}</div>
    <div class="kv"><span>언어모델</span><b>${b.model} <span class="muted" style="font-weight:400">· ${b.modelTag}</span></b></div>
    <div class="kv"><span>가동 상태</span><b>${b.online?'🟢 가동중':'⚫ 정지'}</b></div>
    <div class="kv"><span>레벨</span><b>Lv${b.level}</b></div>
    <div class="kv"><span>오늘 토큰 소모</span><b class="mono">${fmtInt(b.tokensToday)}</b></div>
    <div class="kv"><span>이번달 토큰</span><b class="mono">${fmtInt(b.tokensMonth)}</b></div>
    <div class="kv"><span>오늘 요청수</span><b class="mono">${fmtInt(b.reqToday)}회</b></div>
    <div class="kv"><span>가동률(uptime)</span><b class="mono">${b.owner?fmt(b.uptime,2)+'%':'-'}</b></div>
    <div class="kv" style="border:0"><span>마지막 활동</span><b>${b.lastActive}</b></div>
    <div style="margin-top:14px"><b style="font-size:13px">업무 비중 TOP 3 (대분류)</b>
      ${b.cats.map(c=>`<div style="margin-top:8px"><div style="display:flex;justify-content:space-between;font-size:12px"><span>${c.ico} ${c.key}</span><b>${c.weight}%</b></div><div class="bar"><i style="width:${c.weight}%"></i></div></div>`).join('')}
    </div>`,
    b.owner&&SESSION.role==='admin'?[['닫기','btn-ghost',closeModal],[b.online?'⏸ 일시정지':'▶ 재가동','btn-primary',()=>{b.online=!b.online;closeModal();toast(`${b.name} ${b.online?'재가동':'일시정지'}됨`,'ok');render();}]]
      :[['닫기','btn-ghost',closeModal]]);
}

function openUser(id){
  const u=DB.users.find(x=>x.id===id);const bots=botsOf(id);const p=payPolicy(u.overdue);
  modal(`👤 ${u.name} <span class="muted">${u.company}</span>`,`
    <div class="kv"><span>플랜 / 요금</span><b>${u.plan} · ${fmtInt(u.monthlyFee)}원/월</b></div>
    <div class="kv"><span>이메일</span><b>${u.email}</b></div>
    <div class="kv"><span>가입일</span><b class="mono">${u.joined}</b></div>
    <div class="kv"><span>결제일 / 상태</span><b>${u.nextPayDay} <span class="tag ${p.tag}">${p.label}</span></b></div>
    <div class="kv"><span>사용 봇</span><b>${bots.length}개</b></div>
    <div class="kv" style="border:0"><span>오늘/이번달 토큰</span><b class="mono">${fmtInt(bots.reduce((s,b)=>s+b.tokensToday,0))} / ${fmtInt(bots.reduce((s,b)=>s+b.tokensMonth,0))}</b></div>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">${bots.map(b=>`<img class="av-md" src="${b.avatar}" title="${b.name}">`).join('')}</div>`,
    [['닫기','btn-ghost',closeModal]]);
}

/* ============ 메신저 연동 가이드 (새 창) ============ */
let CONNECT_STATE={};   // `${userId}:${platform}` → true

const MSG_GUIDE = {
  '텔레그램':{ ico:'✈️', color:'#229ED9',
    service:'https://t.me/BotFather', serviceLabel:'① BotFather 열기 (t.me/BotFather)',
    tokenLabel:'HTTP API 토큰', tokenHint:'예: 7123456789:AAH9x...3kQ (숫자:문자 형식)',
    regex:'^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$',
    short:['@BotFather에서 /newbot','HTTP API 토큰 발급','새 창에서 토큰 입력→연동'],
    long:[
      "텔레그램 앱(또는 web.telegram.org)에서 검색창에 <b>@BotFather</b> 입력 후, 이름 옆에 파란 체크가 있는 공식 봇을 엽니다.",
      "BotFather 대화창에 <b>/newbot</b> 을 전송합니다.",
      "봇 <b>표시 이름</b>을 입력하고, 이어서 <b>사용자명</b>(반드시 <code>bot</code>으로 끝나야 함, 예: <code>my_nova_bot</code>)을 입력합니다.",
      "BotFather가 보내주는 <b>HTTP API 토큰</b>(예: <code>7123456789:AAH...</code>)을 복사합니다.",
      "아래 입력칸에 토큰을 붙여넣고 <b>연동하기</b>를 누르면 봇과 연결됩니다.",
    ]},
  '카카오톡':{ ico:'💛', color:'#FFB300',
    service:'https://developers.kakao.com', serviceLabel:'① 카카오 개발자센터 열기',
    tokenLabel:'REST API 키', tokenHint:'카카오 앱 > 앱 키 > REST API 키',
    regex:'^[A-Za-z0-9]{20,}$',
    short:['카카오 i 오픈빌더 봇 생성','스킬(콜백) 서버 등록','REST API 키 입력→연동'],
    long:[
      "<b>developers.kakao.com</b> 로그인 후 <b>내 애플리케이션 > 애플리케이션 추가</b>로 앱을 만듭니다.",
      "<b>카카오 i 오픈빌더</b>에서 챗봇을 생성하고 스킬(콜백) 서버 URL을 등록합니다.",
      "카카오톡 채널을 만들고 챗봇과 연결합니다.",
      "앱 설정 > <b>앱 키 > REST API 키</b>를 복사합니다.",
      "아래에 REST API 키를 붙여넣고 <b>연동하기</b>를 누릅니다.",
    ]},
  '디스코드':{ ico:'🎮', color:'#5865F2',
    service:'https://discord.com/developers/applications', serviceLabel:'① Discord 개발자 포털 열기',
    tokenLabel:'봇 토큰 (Bot Token)', tokenHint:'예: MTA5...(긴 영숫자 문자열)',
    regex:'^[A-Za-z0-9_.-]{50,}$',
    short:['Developer Portal > New Application','Bot > Reset Token 발급','토큰 입력→연동'],
    long:[
      "<b>discord.com/developers/applications</b>에서 <b>New Application</b>으로 앱을 만듭니다.",
      "좌측 <b>Bot</b> 메뉴 > <b>Add Bot</b> > <b>Reset Token</b>으로 토큰을 발급/복사합니다.",
      "<b>OAuth2 > URL Generator</b>에서 scope <code>bot</code> 권한을 선택해 초대 URL을 만들고 서버에 봇을 초대합니다.",
      "발급한 <b>봇 토큰</b>을 복사합니다.",
      "아래에 토큰을 붙여넣고 <b>연동하기</b>를 누릅니다.",
    ]},
  '슬랙':{ ico:'💼', color:'#611f69',
    service:'https://api.slack.com/apps', serviceLabel:'① Slack API 앱 페이지 열기',
    tokenLabel:'Bot User OAuth Token', tokenHint:'예: xoxb- 로 시작하는 토큰',
    regex:'^xoxb-[A-Za-z0-9-]{10,}$',
    short:['api.slack.com/apps > Create App','Bot Token Scopes 설정·설치','xoxb- 토큰 입력→연동'],
    long:[
      "<b>api.slack.com/apps</b>에서 <b>Create New App > From scratch</b>로 앱을 만듭니다.",
      "<b>OAuth & Permissions > Scopes > Bot Token Scopes</b>에서 권한(chat:write 등)을 추가합니다.",
      "<b>Install to Workspace</b>로 워크스페이스에 설치합니다.",
      "<b>Bot User OAuth Token</b>(<code>xoxb-...</code>)을 복사합니다.",
      "아래에 토큰을 붙여넣고 <b>연동하기</b>를 누릅니다.",
    ]},
};

function openConnectGuide(platform){
  const m=MSG_GUIDE[platform]; if(!m) return;
  const w=window.open('', 'nova_connect_'+encodeURIComponent(platform), 'width=480,height=760,scrollbars=yes,resizable=yes');
  if(!w){ toast('팝업이 차단되었습니다. 브라우저 팝업을 허용한 뒤 다시 시도해 주세요.','warn'); return; }
  const bot=botsOf(SESSION.id)[0];
  w.document.open(); w.document.write(guideHTML(platform,m,bot)); w.document.close();
  toast(`${platform} 연동 가이드를 새 창에 띄웠습니다.`,'ok');
}

// 새 창 → 메인 앱 콜백
window.novaMessengerConnected=function(platform){
  if(!SESSION) return;
  CONNECT_STATE[`${SESSION.id}:${platform}`]=true;
  toast(`✅ ${platform} 연동 완료! 메신저에서 봇을 사용할 수 있습니다.`,'ok');
  if(CURRENT_VIEW==='connect') render();
};

function guideHTML(platform,m,bot){
  const steps=m.long.map(s=>`<li>${s}</li>`).join('');
  const botLine=bot?`${bot.name} · ${bot.model} (${bot.modelTag})`:'분양받은 봇 없음';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${platform} 연동 가이드 — NOVA AGENTS DEMO</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;font-family:'Noto Sans KR',sans-serif}
body{background:#0f1020;color:#ece9f7;padding:20px}
.top{display:flex;align-items:center;gap:12px;border-bottom:2px solid ${m.color};padding-bottom:14px;margin-bottom:16px}
.ico{width:48px;height:48px;border-radius:12px;background:${m.color}33;display:grid;place-items:center;font-size:26px}
h1{font-size:17px}.sub{font-size:12px;color:#9b96b8;margin-top:3px}
.demo{font-size:10px;background:#9d7bff;color:#160a2e;padding:2px 7px;border-radius:6px;font-weight:900}
.bot{background:#17162a;border:1px solid #2a2842;border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:16px}
.svc{display:block;text-align:center;background:${m.color};color:#fff;text-decoration:none;font-weight:800;padding:13px;border-radius:10px;margin-bottom:18px}
ol{list-style:none;counter-reset:s}
ol li{counter-increment:s;position:relative;padding:11px 0 11px 38px;font-size:13.5px;line-height:1.65;border-bottom:1px solid #211f38}
ol li:before{content:counter(s);position:absolute;left:0;top:10px;width:25px;height:25px;background:${m.color};color:#fff;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800}
code{background:#0c0b16;color:#38e0e6;padding:1px 5px;border-radius:4px;font-size:12px}
.field{margin-top:18px}
label{display:block;font-size:12px;color:#9b96b8;margin-bottom:6px;font-weight:700}
input{width:100%;padding:12px;border-radius:10px;border:1px solid #2a2842;background:#0c0b16;color:#fff;font-size:13px;outline:none}
input:focus{border-color:${m.color}}
.hint{font-size:11px;color:#65607f;margin-top:6px}
button.go{width:100%;margin-top:14px;padding:14px;border:0;border-radius:10px;background:linear-gradient(135deg,#9d7bff,#7d5cff);color:#fff;font-weight:800;font-size:15px;cursor:pointer}
.ok{display:none;background:rgba(52,211,153,.12);border:1px solid #34d399;color:#9bf3cf;border-radius:10px;padding:14px;margin-top:14px;font-size:13px;text-align:center;line-height:1.6}
.err{color:#fb6f6f;font-size:12px;margin-top:8px;display:none}
.foot{font-size:10px;color:#65607f;text-align:center;margin-top:20px;line-height:1.6}
</style></head>
<body>
<div class="top"><div class="ico">${m.ico}</div>
  <div><h1>${platform} 연동 가이드 <span class="demo">DEMO</span></h1><div class="sub">토큰을 발급한 뒤 아래 칸에 입력하세요</div></div></div>
<div class="bot">🤖 연결할 봇: <b>${botLine}</b></div>
<a class="svc" href="${m.service}" target="_blank" rel="noopener">${m.serviceLabel} ↗</a>
<ol>${steps}</ol>
<div class="field">
  <label>${m.tokenLabel}</label>
  <input id="tok" placeholder="${m.tokenHint}" autocomplete="off">
  <div class="hint">${m.tokenHint}</div>
  <div class="err" id="err">⚠️ 토큰 형식이 올바르지 않습니다. 다시 확인해 주세요.</div>
  <button class="go" id="go">🔗 연동하기</button>
  <div class="ok" id="ok">✅ <b>${platform}</b> 연동이 완료되었습니다!<br>이제 메신저에서 봇을 사용할 수 있습니다. 이 창은 닫으셔도 됩니다.</div>
</div>
<div class="foot">⚠️ 데모: 입력한 토큰은 실제 전송·저장되지 않으며 형식 검증만 수행합니다.<br>NOVA AGENTS DEMO</div>
<script>
var RE=new RegExp(${JSON.stringify(m.regex)});
var P=${JSON.stringify(platform)};
document.getElementById('go').onclick=function(){
  var v=document.getElementById('tok').value.trim();
  if(!RE.test(v)){ document.getElementById('err').style.display='block'; return; }
  document.getElementById('err').style.display='none';
  document.getElementById('ok').style.display='block';
  var g=document.getElementById('go'); g.disabled=true; g.style.opacity=0.5; g.textContent='✅ 연동됨';
  try{ if(window.opener && window.opener.novaMessengerConnected) window.opener.novaMessengerConnected(P); }catch(e){}
};
<\/script>
</body></html>`;
}

/* modal & toast */
function modal(title,body,actions){
  const root=$('#modal-root');
  root.innerHTML=`<div class="overlay"><div class="modal"><h3>${title}</h3><div>${body}</div>
    <div class="modal-actions">${actions.map((a,i)=>`<button class="${a[1]}" data-mi="${i}">${a[0]}</button>`).join('')}</div></div></div>`;
  actions.forEach((a,i)=>$(`[data-mi="${i}"]`,root).onclick=a[2]);
  $('.overlay',root).onclick=e=>{if(e.target.classList.contains('overlay'))closeModal();};
}
function closeModal(){$('#modal-root').innerHTML='';}
let toastWrap;
function toast(msg,type='ok'){
  if(!toastWrap){toastWrap=document.createElement('div');toastWrap.className='toast-wrap';document.body.appendChild(toastWrap);}
  const t=document.createElement('div');t.className='toast '+type;t.textContent=msg;toastWrap.appendChild(t);
  setTimeout(()=>{t.style.opacity='0';t.style.transition='.3s';setTimeout(()=>t.remove(),300);},3400);
}
$('#login-id').value='admin';
