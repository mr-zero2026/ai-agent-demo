/* ============================================================
   NOVA AGENTS DEMO — 데이터 레이어
   100개의 AI 에이전트(봇), 유저, 결제상태를 시뮬레이션합니다.
   ============================================================ */
function rand(a,b){return Math.random()*(b-a)+a;}
function ri(a,b){return Math.floor(rand(a,b+1));}
function pick(a){return a[ri(0,a.length-1)];}
function fmtInt(n){return Math.round(n).toLocaleString('ko-KR');}
function fmt(n,d=1){return Number(n).toLocaleString('ko-KR',{maximumFractionDigits:d,minimumFractionDigits:d});}

// 업무 대분류
const CATEGORIES = [
  {key:'CS상담', ico:'💬', color:'#60a5fa'},
  {key:'마케팅/카피', ico:'📣', color:'#ff7bd5'},
  {key:'데이터분석', ico:'📊', color:'#34d399'},
  {key:'코딩/개발', ico:'💻', color:'#9d7bff'},
  {key:'번역/통역', ico:'🌐', color:'#38e0e6'},
  {key:'문서요약', ico:'📝', color:'#fbbf24'},
  {key:'영업/세일즈', ico:'🤝', color:'#fb6f6f'},
  {key:'일정/비서', ico:'📅', color:'#a78bfa'},
  {key:'리서치', ico:'🔍', color:'#22d3ee'},
  {key:'SNS운영', ico:'📱', color:'#f472b6'},
];

const BOT_PREFIX = ['Nova','Echo','Atlas','Pixel','Quill','Orbit','Sage','Volt','Lumen','Cobalt','Iris','Zephyr','Onyx','Halo','Comet','Vega','Flux','Pulse','Drift','Nimbus'];
const BOT_SUFFIX = ['X','Pro','Mini','Neo','One','GT','Prime','Air','Max','Lite','Z','S','Plus','Core'];

// 결정적 SVG 아바타 (로봇 얼굴) — 시드 기반
function botAvatar(seed){
  const hues=[265,210,330,160,190,45,0,280,300,120];
  const h=hues[seed%hues.length];
  const h2=(h+40)%360;
  const eyeShapes=['<circle cx="35" cy="46" r="6"/><circle cx="65" cy="46" r="6"/>',
    '<rect x="29" y="42" width="12" height="9" rx="2"/><rect x="59" y="42" width="12" height="9" rx="2"/>',
    '<circle cx="35" cy="46" r="7"/><circle cx="65" cy="46" r="7"/><circle cx="35" cy="46" r="3" fill="#fff"/><circle cx="65" cy="46" r="3" fill="#fff"/>',
    '<path d="M29 46 h12 M59 46 h12" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'];
  const mouths=['<rect x="34" y="64" width="32" height="6" rx="3" fill="#fff"/>',
    '<path d="M36 64 q14 10 28 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>',
    '<rect x="38" y="63" width="24" height="8" rx="2" fill="#fff"/><line x1="44" y1="63" x2="44" y2="71" stroke="'+`hsl(${h},60%,30%)`+'" stroke-width="2"/><line x1="50" y1="63" x2="50" y2="71" stroke="'+`hsl(${h},60%,30%)`+'" stroke-width="2"/><line x1="56" y1="63" x2="56" y2="71" stroke="'+`hsl(${h},60%,30%)`+'" stroke-width="2"/>',
    '<circle cx="50" cy="67" r="5" fill="#fff"/>'];
  const ant = seed%3===0?'<line x1="50" y1="14" x2="50" y2="6" stroke="#fff" stroke-width="3"/><circle cx="50" cy="5" r="4" fill="#fff"/>':'';
  return `data:image/svg+xml,`+encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>
      <defs><linearGradient id='g${seed}' x1='0' y1='0' x2='1' y2='1'>
        <stop offset='0' stop-color='hsl(${h},70%,58%)'/><stop offset='1' stop-color='hsl(${h2},65%,46%)'/></linearGradient></defs>
      <rect width='100' height='100' rx='22' fill='hsl(${h},35%,16%)'/>
      ${ant}
      <rect x='20' y='20' width='60' height='58' rx='16' fill='url(#g${seed})'/>
      <g fill='hsl(${h},80%,18%)'>${eyeShapes[seed%eyeShapes.length]}</g>
      ${mouths[seed%mouths.length]}
      <circle cx='15' cy='50' r='4' fill='hsl(${h},70%,58%)'/><circle cx='85' cy='50' r='4' fill='hsl(${h},70%,58%)'/>
    </svg>`);
}

// 봇에 탑재되는 언어모델 (가중치)
const MODELS = [
  { name:'Claude Opus 4.8',   tag:'최상위 추론',  w:3 },
  { name:'Claude Sonnet 4.6', tag:'균형형',       w:5 },
  { name:'Claude Haiku 4.5',  tag:'경량·고속',    w:3 },
  { name:'GPT-4o',            tag:'범용',         w:2 },
  { name:'Gemini 2.0 Pro',    tag:'멀티모달',     w:2 },
];
const MODEL_POOL=[]; MODELS.forEach(m=>{ for(let i=0;i<m.w;i++) MODEL_POOL.push(m); });
function pickModel(){ return pick(MODEL_POOL); }

// 분양자(유저) 이름/회사 생성기
const SURNAMES='김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허남심노하곽성차주우구민'.split('');
const GIVEN=['민준','서연','도윤','하은','지호','수아','예준','지유','시우','하윤','주원','지민','건우','서윤','현우','채원','우진','다은','선우','지아','준서','은서','유준','소율','정우','예린','지훈','수빈','동현','가은'];
const COMPANY_SUFFIX=['커머스','스튜디오','랩스','테크','AI','솔루션','마케팅','컴퍼니','크리에이티브','에이전시','네트웍스','디자인'];
function genName(){ return pick(SURNAMES)+pick(GIVEN); }
function genCompany(name){ return name.slice(1)+pick(COMPANY_SUFFIX); }
function randPayDay(){ return Math.random()<0.6 ? '2026-06-'+String(ri(18,30)).padStart(2,'0') : '2026-07-'+String(ri(1,12)).padStart(2,'0'); }

// 로그인 가능한 데모 계정 (botCount=분양 봇 수, 기본 1인 1봇 / 일부 다봇 분양 시연)
const LOGIN_USERS = [
  { id:'user1', pw:'demo', name:'김도윤', company:'(주)테크브릿지', plan:'Business', email:'doyun@techbridge.io', nextPayDay:'2026-06-30', overdue:0, monthlyFee:890000, joined:'2025-11-02', botCount:3 },
  { id:'user2', pw:'demo', name:'박서아', company:'서아커머스',     plan:'Pro',      email:'seoa@seoamall.com',   nextPayDay:'2026-06-20', overdue:3, monthlyFee:390000, joined:'2026-01-15', botCount:1 },
  { id:'user3', pw:'demo', name:'이준호', company:'준호스튜디오',   plan:'Starter',  email:'junho@studio.kr',     nextPayDay:'2026-06-22', overdue:1, monthlyFee:150000, joined:'2026-03-08', botCount:1 },
  { id:'user4', pw:'demo', name:'최유나', company:'유나랩스',       plan:'Pro',      email:'yuna@yunalabs.com',   nextPayDay:'2026-07-05', overdue:0, monthlyFee:390000, joined:'2025-09-21', botCount:1 },
  { id:'user5', pw:'demo', name:'정민재', company:'민재AI',         plan:'Business', email:'minjae@ai.kr',        nextPayDay:'2026-06-18', overdue:5, monthlyFee:890000, joined:'2025-12-30', botCount:2 },
];

let BOT_SEQ=0;
function makeBot(i){
  BOT_SEQ++;
  const name = pick(BOT_PREFIX)+'-'+pick(BOT_SUFFIX);
  const cats=[...CATEGORIES].sort(()=>Math.random()-0.5).slice(0,3).map((c,idx)=>({ ...c, weight:[50,30,20][idx]+ri(-8,8) }));
  const m=pickModel();
  return {
    id:'BOT-'+String(i+1).padStart(3,'0'),
    name, avatar:botAvatar(i), seed:i,
    owner:null, online:false, level:ri(1,9),
    model:m.name, modelTag:m.tag,
    tokensToday:0, tokensMonth:0, tokensLive:0, reqToday:0,
    cats, topTask:cats[0].key, uptime:0, lastActive:'-',
  };
}

const DB = {
  admin:{ id:'admin', pw:'demo', name:'운영 관리자' },
  users: [],
  bots: Array.from({length:100},(_,i)=>makeBot(i)),
  loggedAdmin:false,
};

const TARGET_ASSIGNED = 74;   // 70~80 사이 분양 목표
const PLAN_POOL=[['Starter',150000],['Pro',390000],['Pro',390000],['Business',890000]];

// 분양자 명단 구성: 로그인 5명 + 단일봇 분양자 다수
function buildDistributors(){
  const users=[];
  LOGIN_USERS.forEach(u=> users.push({ ...u, connections:{} }));
  const loginBots = LOGIN_USERS.reduce((s,u)=>s+u.botCount,0);
  const extra = TARGET_ASSIGNED - loginBots;
  for(let i=0;i<extra;i++){
    const name=genName(); const [plan,fee]=pick(PLAN_POOL);
    const od = Math.random()<0.12 ? ri(1,6) : 0;
    users.push({ id:'u'+(101+i), pw:'demo', name, company:genCompany(name), plan,
      email:'user'+(101+i)+'@mail.com', nextPayDay:randPayDay(), overdue:od, monthlyFee:fee,
      joined:'2026-0'+ri(1,6)+'-'+String(ri(1,28)).padStart(2,'0'), botCount:1, connections:{} });
  }
  DB.users=users;
}

// 1인당 botCount만큼 봇 할당 (앞에서부터 순서대로)
function assignBots(){
  let idx=0;
  DB.users.forEach(u=>{
    for(let k=0;k<u.botCount && idx<DB.bots.length;k++){
      const b=DB.bots[idx++];
      b.owner=u.id; b.online=Math.random()<0.82;
      b.tokensToday=ri(8000,140000); b.tokensMonth=ri(200000,4200000); b.reqToday=ri(20,900);
      b.uptime=rand(95,99.99); b.lastActive=pick(['방금 전','2분 전','11분 전','1시간 전','오늘 09:12']);
    }
  });
}
buildDistributors();
assignBots();

// 유저별 봇
function botsOf(uid){ return DB.bots.filter(b=>b.owner===uid); }

// 결제 상태 → 정책
function payPolicy(overdue){
  if(overdue>=5) return {label:'회수', tag:'bad', desc:'5일 초과 — 봇 회수(서비스 정지)'};
  if(overdue>=3) return {label:'기능제한', tag:'warn', desc:'3일 초과 — 기능 제한'};
  if(overdue>=1) return {label:'연체경고', tag:'warn', desc:'1일 초과 — 경고 발송'};
  return {label:'정상', tag:'ok', desc:'결제 정상'};
}

// 작업 히스토리 (유저용)
const TASK_VERBS=['고객 문의 응대','블로그 글 초안','매출 데이터 요약','파이썬 스크립트 작성','영문 계약서 번역','회의록 정리','리드 이메일 발송','경쟁사 리서치','인스타 캡션 생성','주간 리포트 작성'];
function makeHistory(uid){
  const out=[];
  const bots=botsOf(uid);
  for(let i=0;i<14;i++){
    const b=bots.length?pick(bots):pick(DB.bots);
    out.push({
      at:`06/${String(23-Math.floor(i/2)).padStart(2,'0')} ${String(ri(8,20)).padStart(2,'0')}:${String(ri(0,59)).padStart(2,'0')}`,
      bot:b.name, botId:b.id, task:pick(TASK_VERBS), cat:pick(CATEGORIES).key,
      tokens:ri(800,42000), status:pick(['완료','완료','완료','진행중','완료'])
    });
  }
  return out;
}

// 실시간 틱
function tickBots(){
  DB.bots.forEach(b=>{
    if(!b.online) return;
    const burst=ri(20,400);
    b.tokensLive += burst;
    b.tokensToday += burst;
    b.tokensMonth += burst;
    if(Math.random()<0.1) b.reqToday++;
  });
}
