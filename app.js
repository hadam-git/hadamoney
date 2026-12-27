// Hadamoney - 읽기 전용 화면
// config.js 에 값을 넣지 않으면 샘플 데이터로 화면만 미리 볼 수 있습니다.

const DEMO = !SUPABASE_URL || SUPABASE_URL.startsWith('YOUR');
const db = DEMO ? null : supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DEMO_TX = [
  { id: 4, type: 'out', date: '2026-12-15', amount: 8000, name: '인쇄비', memo: null, created_at: '2026-12-15T10:20:00+09:00', updated_at: '2026-12-15T10:20:00+09:00' },
  { id: 3, type: 'out', date: '2026-12-10', amount: 13500, name: '간식 구입', memo: '음료와 과자', created_at: '2026-12-10T18:02:00+09:00', updated_at: '2026-12-11T09:30:00+09:00' },
  { id: 2, type: 'in', date: '2026-12-02', amount: 20000, name: '김철수', memo: '12월 회비', created_at: '2026-12-02T21:10:00+09:00', updated_at: '2026-12-02T21:10:00+09:00' },
  { id: 1, type: 'in', date: '2026-12-01', amount: 20000, name: '홍길동', memo: '12월 회비', created_at: '2026-12-01T20:45:00+09:00', updated_at: '2026-12-01T20:45:00+09:00' }
];
const DEMO_DEL = [
  { id: 1, original_id: 9, type: 'out', date: '2026-12-12', amount: 5000, name: '중복 등록', memo: null, original_created_at: '2026-12-12T12:00:00+09:00', deleted_at: '2026-12-12T12:05:00+09:00', delete_reason: '같은 내역을 두 번 입력함' }
];

const state = { tx: [], deleted: [], filter: 'all', search: '', dateFrom: '', dateTo: '', loaded: false };

const $ = (id) => document.getElementById(id);

// ---------- 유틸 ----------
const won = (n) => Number(n).toLocaleString('ko-KR') + '원';
const signed = (r) => (r.type === 'in' ? '+' : '−') + won(r.amount);
const pad = (n) => String(n).padStart(2, '0');

function fmtDateShort(d) { // '2026-12-21' -> '12/21'
  const [, m, day] = d.split('-');
  return Number(m) + '/' + Number(day);
}
function fmtDateLong(d) {
  const [y, m, day] = d.split('-');
  return y + '년 ' + Number(m) + '월 ' + Number(day) + '일';
}
function fmtTime(iso) { // 기기의 현지 시간 기준
  const t = new Date(iso);
  return t.getFullYear() + '.' + pad(t.getMonth() + 1) + '.' + pad(t.getDate()) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
}
function fmtUpdated(date) {
  return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}
const isModified = (r) => new Date(r.updated_at) - new Date(r.created_at) > 2000;

// 텍스트는 항상 textContent 로 넣어서 이름·메모에 어떤 문자가 들어와도 안전하게 표시
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}

// ---------- 데이터 ----------
async function load() {
  const btn = $('refresh');
  btn.classList.add('spin');
  try {
    if (DEMO) {
      state.tx = DEMO_TX;
      state.deleted = DEMO_DEL;
    } else {
      const [t, d] = await Promise.all([
        db.from('transactions').select('*').order('date', { ascending: false }).order('id', { ascending: false }),
        db.from('deleted_log').select('*').order('deleted_at', { ascending: false })
      ]);
      if (t.error) throw t.error;
      if (d.error) throw d.error;
      state.tx = t.data;
      state.deleted = d.data.filter((row) => !row.restored_at);
    }
    state.loaded = true;
    showBanner(DEMO ? '샘플 데이터를 보고 있어요. config.js 에 Supabase 값을 넣으면 실제 내역이 표시됩니다.' : '');
  } catch (err) {
    console.error(err);
    showBanner('내역을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' + (state.loaded ? ' (이전에 불러온 내용을 보여주고 있어요)' : ''), true);
  } finally {
    btn.classList.remove('spin');
    render();
  }
}

function showBanner(msg, isError) {
  const b = $('banner');
  b.hidden = !msg;
  b.textContent = msg;
  b.className = 'banner' + (isError ? ' error' : '');
}

// ---------- 화면 ----------
function render() {
  const live = state.tx;
  const totalIn = live.filter((r) => r.type === 'in').reduce((s, r) => s + r.amount, 0);
  const totalOut = live.filter((r) => r.type === 'out').reduce((s, r) => s + r.amount, 0);

  $('balance').textContent = state.loaded ? won(totalIn - totalOut) : '-';
  $('total-in').textContent = state.loaded ? won(totalIn) : '-';
  $('total-out').textContent = state.loaded ? won(totalOut) : '-';

  const people = Math.max(1, Math.min(999, Math.floor(Number($('people-count').value) || 9)));
  $('per-person-balance').textContent = state.loaded ? won(Math.round((totalIn - totalOut) / people)) : '-';
  $('per-person-out').textContent = state.loaded ? won(Math.round(totalOut / people)) : '-';

  // 마지막 업데이트 = 데이터가 마지막으로 바뀐 시각(등록·수정·삭제 중 가장 늦은 것)
  const stamps = [
    ...state.tx.map((r) => new Date(r.updated_at)),
    ...state.tx.map((r) => new Date(r.created_at)),
    ...state.deleted.map((r) => new Date(r.deleted_at))
  ];
  $('updated').textContent = stamps.length
    ? '마지막 업데이트 ' + fmtUpdated(new Date(Math.max(...stamps)))
    : (state.loaded ? '아직 등록된 내역이 없어요' : '불러오는 중…');

  renderList();
  renderDeleted();
  $('deleted-link').textContent = '삭제 기록 ' + state.deleted.length + '건 보기';
}

function getFilteredTransactions() {
  const query = state.search.trim().toLocaleLowerCase('ko-KR');
  return state.tx.filter((r) => {
    if (state.filter !== 'all' && r.type !== state.filter) return false;
    if (query) {
      const searchable = [r.name, r.memo || ''].join(' ').toLocaleLowerCase('ko-KR');
      if (!searchable.includes(query)) return false;
    }
    if (state.dateFrom && r.date < state.dateFrom) return false;
    if (state.dateTo && r.date > state.dateTo) return false;
    return true;
  });
}

function getRunningBalances() {
  // 전체 거래를 날짜와 등록 ID 오름차순으로 계산해 거래 직후 잔액을 구합니다.
  // 화면 필터와 관계없이 항상 전체 거래 내역을 기준으로 계산합니다.
  const chronological = [...state.tx].sort((a, b) =>
    a.date.localeCompare(b.date) || Number(a.id) - Number(b.id)
  );
  const balances = new Map();
  let balance = 0;

  chronological.forEach((r) => {
    balance += r.type === 'in' ? Number(r.amount) : -Number(r.amount);
    balances.set(r.id, balance);
  });

  return balances;
}

function renderList() {
  const ul = $('list');
  ul.replaceChildren();

  const rows = getFilteredTransactions();
  const balances = getRunningBalances();

  $('result-count').textContent = state.loaded ? rows.length + '건 표시' : '';
  $('reset-filters').hidden = !(state.filter !== 'all' || state.search || state.dateFrom || state.dateTo);

  if (!rows.length) {
    const message = !state.loaded
      ? '불러오는 중…'
      : state.tx.length
        ? '검색 조건에 맞는 내역이 없어요'
        : '아직 등록된 내역이 없어요';
    ul.append(el('li', 'empty', message));
    return;
  }
  rows.forEach((r) => ul.append(rowItem(r, () => openSheet(r, false), false, balances.get(r.id))));
}

function renderDeleted() {
  const ul = $('deleted-list');
  ul.replaceChildren();
  if (!state.deleted.length) {
    ul.append(el('li', 'empty', '삭제된 내역이 없어요'));
    return;
  }
  state.deleted.forEach((r) => ul.append(rowItem(r, () => openSheet(r, true), true)));
}

function rowItem(r, onClick, isDeleted, runningBalance) {
  const li = el('li');
  const btn = el('button', 'row');
  btn.type = 'button';

  const main = el('div', 'row-main');
  const nameLine = el('div', 'row-name');
  nameLine.append(el('span', 't', r.name));
  if (!isDeleted && isModified(r)) nameLine.append(el('span', 'badge', '수정됨'));
  main.append(nameLine);

  const sub = fmtDateShort(r.date) + (r.memo ? ' · ' + r.memo : '');
  main.append(el('div', 'row-sub', isDeleted ? sub + ' · ' + fmtTime(r.deleted_at) + ' 삭제' : sub));

  const amountWrap = el('div', 'row-amount-wrap');
  amountWrap.append(el('div', 'row-amount ' + r.type, signed(r)));
  if (!isDeleted && runningBalance !== undefined) {
    amountWrap.append(el('div', 'row-balance', '잔액 ' + won(runningBalance)));
  }

  btn.append(main, amountWrap);
  btn.addEventListener('click', onClick);
  li.append(btn);
  return li;
}

// ---------- 상세 시트 ----------
function openSheet(r, isDeleted) {
  $('sheet-title').textContent = r.name;
  const amt = $('sheet-amount');
  amt.textContent = signed(r);
  amt.className = 'sheet-amount ' + r.type;

  const dl = $('sheet-body');
  dl.replaceChildren();
  const add = (k, v) => {
    if (v === null || v === undefined || v === '') return;
    const row = el('div', 'drow');
    row.append(el('dt', null, k), el('dd', null, v));
    dl.append(row);
  };
  add('구분', r.type === 'in' ? '입금' : '지출');
  add('날짜', fmtDateLong(r.date));
  add('메모', r.memo);
  if (isDeleted) {
    add('등록 시각', fmtTime(r.original_created_at));
    add('삭제 시각', fmtTime(r.deleted_at));
    add('삭제 사유', r.delete_reason || '사유 없음');
  } else {
    add('등록 시각', fmtTime(r.created_at));
    if (isModified(r)) add('수정 시각', fmtTime(r.updated_at));
  }

  $('overlay').hidden = false;
  $('sheet').hidden = false;
  $('sheet-close').focus();
}

function closeSheet() {
  $('overlay').hidden = true;
  $('sheet').hidden = true;
}

// ---------- 라우팅(해시) ----------
function route() {
  const deleted = location.hash === '#/deleted';
  $('view-home').hidden = deleted;
  $('view-deleted').hidden = !deleted;
  closeSheet();
  window.scrollTo(0, 0);
}

// ---------- 이벤트 ----------
document.querySelectorAll('.tab').forEach((t) => {
  t.addEventListener('click', () => {
    state.filter = t.dataset.filter;
    document.querySelectorAll('.tab').forEach((x) => {
      const on = x === t;
      x.classList.toggle('active', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderList();
  });
});

$('overlay').addEventListener('click', closeSheet);
$('sheet-close').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
$('refresh').addEventListener('click', load);
$('people-count').addEventListener('input', render);
$('search-input').addEventListener('input', (e) => {
  state.search = e.target.value;
  renderList();
});
$('date-from').addEventListener('change', (e) => {
  state.dateFrom = e.target.value;
  renderList();
});
$('date-to').addEventListener('change', (e) => {
  state.dateTo = e.target.value;
  renderList();
});
$('reset-filters').addEventListener('click', () => {
  state.filter = 'all';
  state.search = '';
  state.dateFrom = '';
  state.dateTo = '';
  $('search-input').value = '';
  $('date-from').value = '';
  $('date-to').value = '';
  document.querySelectorAll('.tab').forEach((tab) => {
    const active = tab.dataset.filter === 'all';
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  renderList();
});
$('download-csv').addEventListener('click', () => {
  const rows = getFilteredTransactions();
  if (!rows.length) {
    window.alert('다운로드할 거래 내역이 없어요.');
    return;
  }

  const balances = getRunningBalances();
  const columns = ['날짜', '구분', '금액', '거래 후 잔액', '이름/사용처', '메모'];
  const escapeCsv = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const lines = [
    columns.map(escapeCsv).join(','),
    ...rows.map((r) => [
      r.date,
      r.type === 'in' ? '입금' : '지출',
      r.amount,
      balances.get(r.id) ?? '',
      r.name,
      r.memo || ''
    ].map(escapeCsv).join(','))
  ];
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date();
  const stamp = today.getFullYear() + pad(today.getMonth() + 1) + pad(today.getDate());
  link.href = url;
  link.download = 'hadamoney-transactions-' + stamp + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

window.addEventListener('hashchange', route);

// 갱신: 열 때, 화면으로 돌아올 때, 열려 있는 동안 60초마다
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (!document.hidden) load(); }, 60000);

route();
render();
load();