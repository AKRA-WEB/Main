(() => {
  'use strict';
  const api = 'https://hgxrrskztbpejirrdpbq.supabase.co/functions/v1/staff-silent-report';
  const bridge = window.AkraModule;
  const el = id => document.getElementById(id);
  const panels = ['access', 'draft', 'review', 'outcome', 'inbox'];
  let generation = 0;
  let owner = null;
  let preview = null;
  let submissionKey = '';
  let sending = false;
  let dispatched = false;
  let inboxPage = 0;
  let nextCursor = null;
  let expiryTimer;

  function clearInbox() {
    ++inboxPage;
    clearTimeout(expiryTimer);
    nextCursor = null;
    el('reports').textContent = '';
    el('inbox-status').textContent = '';
    el('more-reports').hidden = true;
  }

  function show(panel, focus) {
    for (const id of panels) el(id).hidden = id !== panel;
    if (focus) el(focus).focus();
  }

  function readToken() {
    try {
      if (!bridge || bridge.isMainSignedOut()) return '';
      return bridge.embedded ? bridge.getToken() : localStorage.getItem('akra_session_token') || '';
    } catch { return ''; }
  }

  function sameSession() {
    return owner && readToken() === owner.token && bridge.sessionStamp() === owner.stamp;
  }

  function clearReport() {
    preview = null;
    submissionKey = '';
    sending = false;
    dispatched = false;
    el('draft').reset();
    for (const prefix of ['show', 'saved']) {
      for (const field of ['time', 'topic', 'excerpt']) el(prefix + '-' + field).textContent = '';
    }
    el('error').textContent = '';
    el('result').textContent = '';
    el('receipt').hidden = true;
    el('edit-actions').hidden = false;
    el('cancel-review').hidden = false;
    el('confirm').textContent = 'ยืนยันส่งรายงาน';
    for (const button of el('review').querySelectorAll('button')) button.disabled = false;
  }

  function lock(message) {
    ++generation;
    bridge?.stopWatchingSession();
    owner = null;
    clearInbox();
    el('open-inbox').hidden = true;
    clearReport();
    el('access-message').textContent = message;
    el('check').disabled = false;
    show('access', 'access-message');
  }

  const changed = () => lock('เซสชันหรือสิทธิ์เปลี่ยนแล้ว กรุณาตรวจสิทธิ์อีกครั้ง');
  const denied = () => lock('กรุณาเข้าสู่ระบบ Main ด้วยบัญชีพนักงานที่ใช้งานได้');
  function requireCurrent() {
    if (sameSession()) return true;
    changed();
    return false;
  }

  async function request(token, payload, key, query = '') {
    const headers = { Authorization: 'Bearer ' + token };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Idempotency-Key'] = key;
    }
    const response = await fetch(api + query, {
      method: payload ? 'POST' : 'GET', headers, body: payload ? JSON.stringify(payload) : undefined,
      credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Object.assign(new Error('intake'), {status:response.status});
    return response.json();
  }

  async function checkAccess() {
    lock('กำลังตรวจสอบสิทธิ์ผ่าน BUYMORETH…');
    const current = generation;
    const token = readToken();
    if (!token) {
      lock('กรุณาเข้าสู่ระบบ BUYMORETH แล้วกลับมาตรวจสิทธิ์ที่หน้านี้');
      return;
    }
    const stamp = bridge.sessionStamp();
    el('check').disabled = true;
    try {
      const user = await bridge.verifySession('', token);
      if (current !== generation) return;
      if (!user?.identityId || !Number.isSafeInteger(user.sessionVersion) || user.sessionVersion < 1 || !user.authorizationRevision || user.mustChangePassword) {
        denied();
        return;
      }
      const access = await request(token);
      if (current !== generation) return;
      if (access.canReport !== true) { denied(); return; }
      if (!Number.isSafeInteger(access.keyTime) || access.keyTime < 1 || access.keyTime >= 2 ** 48) throw new Error('invalid_access');
      owner = {token, stamp, keyTime:access.keyTime};
      el('open-inbox').hidden = access.canReadReports !== true;
      if (!requireCurrent()) return;
      bridge.watchSession({appId:'', user, token, invalidated:changed, refreshed:(next, renewed) => {
        if (renewed.mustChangePassword || renewed.identityId !== user.identityId || renewed.sessionVersion !== user.sessionVersion || renewed.authorizationRevision !== user.authorizationRevision) { changed(); return; }
        owner = {...owner, token:next, stamp:bridge.sessionStamp()};
      }});
      if (current === generation) show('draft', 'time');
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 403) denied();
      else lock('ยังยืนยันสิทธิ์ไม่ได้ กรุณาตรวจสิทธิ์อีกครั้ง หรือเข้าสู่ระบบ BUYMORETH ใหม่');
    }
  }

  function renderReport(prefix, report) {
    el(prefix + '-time').textContent = report.approximateTime;
    el(prefix + '-topic').textContent = report.topic;
    el(prefix + '-excerpt').textContent = report.excerpt || 'ไม่ได้แนบข้อความ';
  }

  function showPreview() {
    if (!requireCurrent()) return;
    const data = {approximateTime:el('time').value.trim(), topic:el('topic').value.trim()};
    const excerpt = el('excerpt').value.trim();
    if (excerpt) data.excerpt = excerpt;
    preview = Object.freeze(data);
    // Stamp a UUIDv7 with the intake's clock so an expired retry cannot recreate a purged report.
    const time = owner.keyTime.toString(16).padStart(12, '0');
    const random = crypto.randomUUID();
    submissionKey = time.slice(0,8) + '-' + time.slice(8) + '-7' + random.slice(15);
    renderReport('show', preview);
    el('remove').hidden = !excerpt;
    el('error').textContent = '';
    show('review', 'review-title');
  }

  function finish(message, saved) {
    clearReport();
    el('result').textContent = message;
    if (saved) {
      renderReport('saved', saved);
      el('receipt').hidden = false;
    }
    show('outcome', 'result');
  }

  function matchesPreview(saved, expected) {
    return saved && Object.keys(saved).length === Object.keys(expected).length &&
      Object.entries(expected).every(([key, value]) => Object.hasOwn(saved, key) && saved[key] === value);
  }

  async function submit() {
    if (!preview || sending || !requireCurrent()) return;
    const current = generation;
    const expected = preview;
    sending = true;
    for (const button of el('review').querySelectorAll('button')) button.disabled = true;
    el('error').textContent = '';
    try {
      // The employee's current session may have been revoked since preview.
      const access = await request(owner.token);
      if (current !== generation || !requireCurrent()) return;
      if (access.canReport !== true) { denied(); return; }
      dispatched = true;
      const saved = await request(owner.token, expected, submissionKey);
      if (current !== generation || !requireCurrent()) return;
      if (saved.accepted !== true || !matchesPreview(saved.report, expected)) throw new Error('unconfirmed');
      finish('บันทึกรายงานแล้ว', saved.report);
    } catch (error) {
      if (current !== generation || !requireCurrent()) return;
      if (error.status === 401 || error.status === 403) { changed(); return; }
      if (error.status === 410) { finish('คำขอนี้หมดอายุแล้ว หากต้องการแจ้งอีกครั้งให้เริ่มรายงานใหม่'); return; }
      if (dispatched) {
        el('edit-actions').hidden = true;
        el('cancel-review').hidden = true;
        el('error').textContent = 'ยังยืนยันการบันทึกไม่ได้ กดตรวจผลอีกครั้งเพื่อตรวจรายงานเดิม';
        el('confirm').textContent = 'ตรวจผลอีกครั้ง';
      } else {
        el('error').textContent = 'ตรวจสิทธิ์ไม่สำเร็จ ยังไม่ได้ส่งรายงาน กรุณาลองอีกครั้ง';
      }
    } finally {
      if (current === generation) {
        sending = false;
        for (const button of el('review').querySelectorAll('button')) button.disabled = false;
      }
    }
  }

  function expireVisibleReports() {
    clearTimeout(expiryTimer);
    const list = el('reports');
    const now = Date.now();
    let earliest = Infinity;
    for (const row of Array.from(list.children)) {
      const expiry = Number(row.dataset.expiry);
      if (expiry <= now) row.remove();
      else earliest = Math.min(earliest, expiry);
    }
    if (!list.children.length) el('inbox-status').textContent = 'ไม่มีรายงานในช่วงนี้';
    if (Number.isFinite(earliest)) expiryTimer = setTimeout(expireVisibleReports, Math.min(earliest - now, 2147483647));
  }

  async function loadReports(more) {
    if (!requireCurrent() || el('open-inbox').hidden) return;
    if (!more) clearInbox();
    const current = ++inboxPage;
    show('inbox', more ? null : 'inbox-title');
    el('more-reports').hidden = true;
    el('inbox-status').textContent = 'กำลังโหลดรายงาน…';
    const query = '?view=reports' + (more && nextCursor ? '&cursor=' + encodeURIComponent(nextCursor) : '');
    try {
      const page = await request(owner.token, null, null, query);
      if (current !== inboxPage || !requireCurrent()) return;
      if (!Array.isArray(page.reports) || (page.nextCursor !== null && typeof page.nextCursor !== 'string')) throw new Error('invalid_page');
      const entries = document.createDocumentFragment();
      for (const item of page.reports) {
        const expiry = Date.parse(item.expiresAt);
        const accepted = new Date(item.acceptedAt);
        if (!Number.isFinite(expiry) || !Number.isFinite(accepted.getTime()) || typeof item.report?.topic !== 'string'
            || typeof item.report.approximateTime !== 'string') throw new Error('invalid_report');
        if (expiry <= Date.now()) continue;
        const row = document.createElement('li');
        row.dataset.expiry = String(expiry);
        for (const [tag, value] of [['h3',item.report.topic],['p','เวลาเกิดเหตุ ' + item.report.approximateTime],
          ['p',item.report.excerpt],['small','รับรายงาน ' + accepted.toLocaleString('th-TH', {timeZone:'Asia/Bangkok'})]]) {
          if (!value) continue;
          const field = document.createElement(tag);
          field.textContent = value;
          row.append(field);
        }
        entries.append(row);
      }
      el('reports').append(entries);
      nextCursor = page.nextCursor;
      el('more-reports').hidden = !nextCursor;
      el('inbox-status').textContent = '';
      expireVisibleReports();
    } catch (error) {
      if (current !== inboxPage || !requireCurrent()) return;
      if (error.status === 401 || error.status === 403) { changed(); return; }
      el('inbox-status').textContent = 'โหลดรายงานไม่ได้ กรุณาลองอีกครั้ง';
      el('more-reports').hidden = !nextCursor;
    }
  }

  el('open-inbox').onclick = () => loadReports(false);
  el('more-reports').onclick = () => loadReports(true);
  el('close-inbox').onclick = () => {
    clearInbox();
    if (requireCurrent()) show('draft', 'open-inbox');
  };

  el('draft').addEventListener('submit', event => {
    event.preventDefault();
    for (const id of ['time', 'topic']) {
      if (!el(id).value.trim()) { el(id).value = ''; el(id).reportValidity(); return; }
    }
    showPreview();
  });
  el('edit').onclick = () => {
    if (!requireCurrent() || dispatched || sending) return;
    preview = null;
    show('draft', 'time');
  };
  el('remove').onclick = () => {
    if (sending || dispatched) return;
    el('excerpt').value = '';
    showPreview();
  };
  for (const id of ['cancel-draft', 'cancel-review']) {
    el(id).onclick = () => { if (!dispatched && !sending && requireCurrent()) finish('ยกเลิกแล้ว ยังไม่ได้ส่งรายงาน'); };
  }
  el('again').onclick = el('check').onclick = checkAccess;
  el('confirm').onclick = submit;
  window.addEventListener('pagehide', changed);
  window.addEventListener('pageshow', event => { if (event.persisted) void checkAccess(); });
  void checkAccess();
})();
