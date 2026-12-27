// Hadamoney - 관리자 기능 (app.js 위에 덧붙임)
// 로그인, 등록, 수정, 삭제(사유 입력 + 2단계 확인)

(function () {
  if (DEMO) {
    showBanner('관리자 기능을 쓰려면 config.js 에 Supabase 값을 넣어 주세요.');
    return;
  }

  let session = null;
  let editing = null; // 수정 중인 내역(없으면 신규 등록)
  let editBaseline = null;
  let formType = 'in';

  const wrap = document.querySelector('.wrap');
  const header = document.querySelector('.top');

  // ---------- 요소 만들기 (고정 문구만 innerHTML, 사용자 입력은 textContent 로 처리) ----------
  const login = el('section', 'login-card');
  login.innerHTML =
    '<button class="login-toggle" id="login-toggle" type="button" aria-expanded="false" aria-controls="login-content">' +
    '<span class="login-toggle-copy"><strong>관리자 로그인</strong><small>관리자 계정으로 로그인</small></span>' +
    '<span class="login-chevron" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>' +
    '</button>' +
    '<div class="login-content" id="login-content" hidden>' +
    '<form id="l-form">' +
    '<label>이메일<input id="l-email" type="email" autocomplete="username" required></label>' +
    '<label>비밀번호<input id="l-pw" type="password" autocomplete="current-password" required></label>' +
    '<p class="form-error" id="l-error" role="alert"></p>' +
    '<button class="primary" id="l-submit" type="submit">로그인</button>' +
    '</form>' +
    '</div>';
  header.after(login);

  gLoginToggleSetup();

  function gLoginToggleSetup() {
    const toggle = document.getElementById('login-toggle');
    const content = document.getElementById('login-content');
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      content.hidden = expanded;
    });
  }

  const bar = el('div', 'admin-bar');
  bar.innerHTML = '<span>관리자로 로그인됨</span><button type="button" id="logout">로그아웃</button>';
  bar.hidden = true;
  login.after(bar);

  const fab = el('button', 'fab', '＋');
  fab.type = 'button';
  fab.hidden = true;
  fab.setAttribute('aria-label', '내역 등록');
  document.body.append(fab);

  const aOver = el('div', 'overlay a-over');
  aOver.hidden = true;

  const formSheet = el('div', 'sheet a-sheet');
  formSheet.hidden = true;
  formSheet.setAttribute('role', 'dialog');
  formSheet.setAttribute('aria-modal', 'true');
  formSheet.innerHTML =
    '<div class="grip" aria-hidden="true"></div>' +
    '<h3 id="f-title">내역 등록</h3>' +
    '<p class="entry-intro">함께 쓰는 예산의 입금과 지출을 기록해요.</p>' +
    '<form id="f-form" novalidate>' +
    '<div class="seg" role="group" aria-label="거래 유형"><button type="button" class="seg-btn active" data-type="in" aria-pressed="true">입금</button><button type="button" class="seg-btn" data-type="out" aria-pressed="false">지출</button></div>' +
    '<label>금액 <span class="entry-required">(필수)</span><input id="f-amount" inputmode="numeric" autocomplete="off" placeholder="0" required></label>' +
    '<p class="hint" id="f-hint"></p>' +
    '<label><span id="f-name-label">입금자 이름</span> <span class="entry-required">(필수)</span><input id="f-name" maxlength="50" autocomplete="off" placeholder="예: 홍길동" required></label>' +
    '<label>날짜 <span class="entry-required">(필수)</span><input id="f-date" type="date" required></label>' +
    '<label>메모 (선택)<input id="f-memo" maxlength="200" autocomplete="off" placeholder="필요한 내용을 남겨 주세요"></label>' +
    '<p class="form-error" id="f-error" role="alert"></p>' +
    '<button class="primary" id="f-submit" type="submit">등록</button>' +
    '<button class="close" id="f-cancel" type="button">취소</button>' +
    '</form>';

  const delSheet = el('div', 'sheet a-sheet');
  delSheet.hidden = true;
  delSheet.setAttribute('role', 'dialog');
  delSheet.setAttribute('aria-modal', 'true');
  delSheet.innerHTML =
    '<div class="grip" aria-hidden="true"></div>' +
    '<h3>이 내역을 삭제할까요?</h3>' +
    '<p class="sheet-amount" id="d-summary"></p>' +
    '<p class="warn">삭제해도 내용은 \'삭제 기록\'에 그대로 공개됩니다. 단순 오타는 삭제 대신 수정해 주세요.</p>' +
    '<label>삭제 사유 (선택)<input id="d-reason" maxlength="100" autocomplete="off"></label>' +
    '<label>확인을 위해 금액을 직접 입력하세요<input id="d-confirm" inputmode="numeric" autocomplete="off"></label>' +
    '<p class="form-error" id="d-error" role="alert"></p>' +
    '<button class="danger" id="d-submit" type="button" disabled>삭제</button>' +
    '<button class="close" id="d-cancel" type="button">취소</button>';

  document.body.append(aOver, formSheet, delSheet);

  // 모바일 키보드가 열릴 때 관리자 시트를 보이는 화면 높이에 맞춘다.
  function syncVisualViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const bottomInset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    document.documentElement.style.setProperty('--visual-viewport-height', viewport.height + 'px');
    document.documentElement.style.setProperty('--visual-viewport-bottom', bottomInset + 'px');
  }

  syncVisualViewport();
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewport);
    window.visualViewport.addEventListener('scroll', syncVisualViewport);
  }
  window.addEventListener('resize', syncVisualViewport);


  const g = (id) => document.getElementById(id);

  // ---------- 로그인 상태 ----------
  function applyAuth(s) {
    session = s;
    login.hidden = !!s;
    bar.hidden = !s;
    fab.hidden = !s;
  }
  db.auth.getSession().then((r) => applyAuth(r.data.session));
  db.auth.onAuthStateChange((_e, s) => applyAuth(s));

  g('l-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = g('l-submit');
    btn.disabled = true;
    g('l-error').textContent = '';
    const { error } = await db.auth.signInWithPassword({
      email: g('l-email').value.trim(),
      password: g('l-pw').value
    });
    btn.disabled = false;
    if (error) g('l-error').textContent = '이메일 또는 비밀번호가 맞지 않습니다.';
    else g('l-pw').value = '';
  });

  g('logout').addEventListener('click', () => db.auth.signOut());

  // ---------- 상세 시트에 수정/삭제 버튼 붙이기 ----------
  const baseOpenSheet = openSheet;
  openSheet = function (r, isDeleted) {
    baseOpenSheet(r, isDeleted);
    const old = document.querySelector('#sheet .admin-actions');
    if (old) old.remove();
    if (!session) return;
    const box = el('div', 'admin-actions');
    if (isDeleted) {
      const restoreBtn = el('button', 'restore', '이 내역 복구');
      restoreBtn.type = 'button';
      restoreBtn.addEventListener('click', async () => {
        if (!window.confirm('이 삭제 내역을 장부에 복구할까요?')) return;
        restoreBtn.disabled = true;
        restoreBtn.textContent = '복구 중...';
        try {
          const { error } = await db.rpc('restore_transaction', { p_deleted_id: r.id });
          if (error) throw error;
          closeSheet();
          await load();
        } catch (error) {
          window.alert('복구하지 못했어요: ' + (error && error.message ? error.message : '잠시 후 다시 시도해 주세요.'));
          restoreBtn.disabled = false;
          restoreBtn.textContent = '이 내역 복구';
        }
      });
      box.append(restoreBtn);
    } else {
      const editBtn = el('button', 'edit', '수정');
      const delBtn = el('button', 'del', '삭제');
      editBtn.type = 'button';
      delBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(r));
      delBtn.addEventListener('click', () => openDelete(r));
      box.append(editBtn, delBtn);
    }
    g('sheet').insertBefore(box, g('sheet-close'));
  };

  // ---------- 공통 ----------
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  const digits = (v) => v.replace(/[^0-9]/g, '');

  function currentFormValues() {
    return {
      type: formType,
      amount: g('f-amount').value,
      name: g('f-name').value,
      date: g('f-date').value,
      memo: g('f-memo').value
    };
  }

  function closeAdmin(force = false) {
    if (!force && editBaseline) {
      const current = JSON.stringify(currentFormValues());
      const message = editing
        ? '수정한 내용이 아직 저장되지 않았어요. 변경 사항을 버리고 닫을까요?'
        : '작성 중인 내용이 아직 등록되지 않았어요. 입력한 내용을 버리고 닫을까요?';
      if (current !== editBaseline && !window.confirm(message)) return;
    }
    aOver.hidden = true;
    formSheet.hidden = true;
    delSheet.hidden = true;
    if (force || !editing) editBaseline = null;
  }
  aOver.addEventListener('click', () => closeAdmin());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAdmin(); });

  // ---------- 등록 / 수정 ----------
  function setType(t) {
    formType = t;
    formSheet.querySelectorAll('.seg-btn').forEach((b) => { b.classList.toggle('active', b.dataset.type === t); b.setAttribute('aria-pressed', String(b.dataset.type === t)); });
    g('f-name-label').textContent = t === 'in' ? '입금자 이름' : '사용처';
    g('f-name').placeholder = t === 'in' ? '예: 홍길동' : '예: 마트, 숙소';
  }
  formSheet.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));

  const amountField = g('f-amount');
  const maxAmount = 2000000000;
  let isSaving = false;
  function formatAmount(value) {
    return Number(value).toLocaleString('ko-KR');
  }
  amountField.addEventListener('input', () => {
    const raw = amountField.value;
    const pos = amountField.selectionStart;
    // 기호나 문자가 포함된 값은 그대로 두어 제출 시 명시적으로 거부한다.
    if (!/^[0-9,]*$/.test(raw)) {
      g('f-hint').textContent = '';
      return;
    }
    const digitsOnly = raw.replace(/,/g, '');
    const before = raw.slice(0, pos).replace(/,/g, '').length;
    const formatted = digitsOnly ? formatAmount(digitsOnly) : '';
    amountField.value = formatted;
    if (pos !== null) {
      let cursor = 0, count = 0;
      while (cursor < formatted.length && count < before) {
        if (/\d/.test(formatted[cursor])) count++;
        cursor++;
      }
      amountField.setSelectionRange(cursor, cursor);
    }
    g('f-hint').textContent = digitsOnly ? won(Number(digitsOnly)) : '';
  });

  function openForm(r) {
    editing = r || null;
    closeSheet(); // 상세 시트 닫기
    g('f-title').textContent = r ? '내역 수정' : '내역 등록';
    formSheet.querySelector('.entry-intro').textContent = r ? '기존 입금 또는 지출 내용을 수정해요.' : '함께 쓰는 예산의 입금과 지출을 기록해요.';
    g('f-submit').textContent = r ? '수정 저장' : '등록';
    g('f-error').textContent = '';
    setType(r ? r.type : 'in');
    g('f-amount').value = r ? formatAmount(r.amount) : '';
    g('f-hint').textContent = r ? won(r.amount) : '';
    g('f-name').value = r ? r.name : '';
    g('f-date').value = r ? r.date : todayStr();
    g('f-memo').value = r && r.memo ? r.memo : '';
    // 신규 등록과 기존 내역 수정 모두 입력 시작 시점의 값을 기준으로 변경 여부를 확인한다.
    editBaseline = JSON.stringify(currentFormValues());
    aOver.hidden = false;
    formSheet.hidden = false;
    g('f-amount').focus();
  }

  fab.addEventListener('click', () => openForm(null));
  g('f-cancel').addEventListener('click', () => closeAdmin());

  g('f-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const err = g('f-error');
    const amount = parseInt(digits(g('f-amount').value), 10);
    const name = g('f-name').value.trim();
    const date = g('f-date').value;
    const memo = g('f-memo').value.trim();

    if (!amount || amount < 1 || amount > 2000000000) { err.textContent = '금액을 올바르게 입력해 주세요.'; return; }
    if (!name) { err.textContent = formType === 'in' ? '입금자 이름을 입력해 주세요.' : '사용처를 입력해 주세요.'; g('f-name').focus(); return; }
    if (!date) { err.textContent = '날짜를 선택해 주세요.'; g('f-date').focus(); return; }

    const row = { type: formType, amount, name, date, memo: memo || null };
    const btn = g('f-submit');
    const originalLabel = btn.textContent;
    isSaving = true;
    btn.disabled = true;
    btn.textContent = '저장 중...';
    err.textContent = '';

    try {
      let res;
      if (editing) {
        // select() 를 붙여서, 권한 때문에 0건이 수정된 경우도 알아챈다
        res = await db.from('transactions').update(row).eq('id', editing.id).select();
        if (!res.error && (!res.data || res.data.length === 0)) res.error = { message: '수정 권한이 없거나 내역을 찾을 수 없어요.' };
      } else {
        res = await db.from('transactions').insert(row).select();
      }

      if (res.error) {
        err.textContent = '저장하지 못했어요: ' + res.error.message;
        return;
      }
      editing = null;
      editBaseline = null;
      closeAdmin(true);
      await load();
    } catch (error) {
      err.textContent = '저장하지 못했어요: ' + (error && error.message ? error.message : '잠시 후 다시 시도해 주세요.');
    } finally {
      isSaving = false;
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  });

  // ---------- 삭제 (사유 + 금액 입력 확인) ----------
  let deleting = null;
  let isDeleting = false;

  function openDelete(r) {
    deleting = r;
    closeSheet();
    g('d-summary').textContent = r.name + '  ' + signed(r);
    g('d-reason').value = '';
    g('d-confirm').value = '';
    g('d-error').textContent = '';
    g('d-submit').disabled = true;
    aOver.hidden = false;
    delSheet.hidden = false;
    g('d-reason').focus();
  }

  g('d-confirm').addEventListener('input', () => {
    g('d-submit').disabled = isDeleting || !(deleting && digits(g('d-confirm').value) === String(deleting.amount));
  });
  g('d-cancel').addEventListener('click', () => closeAdmin());

  g('d-submit').addEventListener('click', async () => {
    if (!deleting || isDeleting) return;
    const btn = g('d-submit');
    const originalLabel = btn.textContent;
    isDeleting = true;
    btn.disabled = true;
    btn.textContent = '삭제 중...';
    g('d-error').textContent = '';
    const reason = g('d-reason').value.trim();

    try {
      const { error } = await db.rpc('delete_transaction', { p_id: deleting.id, p_reason: reason || null });
      if (error) {
        g('d-error').textContent = '삭제하지 못했어요: ' + error.message;
        return;
      }
      deleting = null;
      closeAdmin();
      await load();
    } catch (error) {
      g('d-error').textContent = '삭제하지 못했어요: ' + (error && error.message ? error.message : '잠시 후 다시 시도해 주세요.');
    } finally {
      isDeleting = false;
      btn.textContent = originalLabel;
      btn.disabled = !(deleting && digits(g('d-confirm').value) === String(deleting.amount));
    }
  });
})();
