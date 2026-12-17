'use strict';

// ===== Tab 2: SOP Library =====
async function loadSops() {
  const generation = state.accessGeneration;
  const seq = ++state.sops.requestSeq;
  state.sops.controller?.abort();
  const controller = new AbortController();
  state.sops.controller = controller;
  state.sops.loading = true;
  state.sops.error = null;
  renderSopGrid();
  try {
    const q = state.sops.query.trim();
    const res = await adminPost(q ? 'sop_search' : 'sop_list', { query: q, status: state.sops.status }, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || seq !== state.sops.requestSeq) return;
    state.sops.items = Array.isArray(res.items) ? res.items : [];
    state.sops.total = Number(res.total ?? state.sops.items.length);
    state.sops.loaded = true;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.sops.requestSeq) return;
    state.sops.error = err.message || 'โหลดฐานข้อมูลบอต (Bot KB) ไม่สำเร็จ';
  } finally {
    if (generation === state.accessGeneration && seq === state.sops.requestSeq) {
      if (state.sops.controller === controller) state.sops.controller = null;
      state.sops.loading = false;
      renderSopGrid();
    }
  }
}

function renderSopGrid() {
  const container = $('#sop-grid-container');
  const items = state.sops.items || [];
  const cats = [...new Set(items.map(s => s.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'));

  const catSel = $('#sop-category-filter');
  const curCat = state.sops.category;
  catSel.innerHTML = '<option value="all">ทุกหมวดหมู่</option>' + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  catSel.value = cats.includes(curCat) ? curCat : 'all';
  state.sops.category = catSel.value;

  const displayed = items.filter(s => state.sops.category === 'all' || s.category === state.sops.category);
  $('#sop-total-badge').textContent = `${displayed.length} เรื่อง`;
  $('#nav-badge-sops').textContent = state.sops.loaded ? String(state.sops.total) : '';
  $$('[data-sop-status]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.sopStatus === state.sops.status)));

  if (state.sops.loading && !state.sops.loaded) {
    container.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><p>กำลังโหลดฐานข้อมูลบอต (Bot KB)...</p></div>`;
    return;
  }
  if (state.sops.error) {
    container.innerHTML = `<div class="empty-state"><div class="form-error-box">${escapeHtml(state.sops.error)}</div><button class="btn btn-secondary btn-sm" type="button" data-action="retry-sops">ลองอีกครั้ง</button></div>`;
    return;
  }
  if (!displayed.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon icon-lg" viewBox="0 0 24 24"><path d="M4 5.5c3-1.2 5.7-.5 8 1.5v12c-2.3-2-5-2.7-8-1.5zM20 5.5c-3-1.2-5.7-.5-8 1.5v12c2.3-2 5-2.7 8-1.5z"/></svg></div><h3>ไม่พบ SOP ในมุมมองนี้</h3><p>ลองเปลี่ยนคำค้น หรือกด "+ เพิ่ม SOP ใหม่" เพื่อสร้างขั้นตอนการทำงานของทีม</p></div>`;
    return;
  }

  container.innerHTML = `<div class="sop-grid">${displayed.map(sop => `
    <article class="sop-card" data-open-sop="${escapeHtml(sop.code)}" tabindex="0" role="button">
      <div class="sop-card-top">
        <span class="code-pill">${escapeHtml(sop.code)}</span>
        <span class="badge ${sop.status === 'active' ? 'badge-closed' : 'badge-internal'}">${sop.status === 'active' ? 'ใช้งานอยู่' : 'เก็บเข้าคลัง'}</span>
      </div>
      <div>
        <span style="font-size:11.5px;font-weight:700;color:var(--accent-hover)">${escapeHtml(sop.category || 'ทั่วไป')}</span>
        <h3>${escapeHtml(sop.title)}</h3>
      </div>
      <div class="sop-kw-list">
        ${(sop.keywords || []).slice(0, 4).map(kw => `<span class="sop-kw">${escapeHtml(kw)}</span>`).join('')}
      </div>
      <div class="sop-card-foot">
        <span>v${escapeHtml(sop.version)} · ${escapeHtml(formatDate(sop.updatedAt))}</span>
        <button class="btn btn-secondary btn-xs" type="button" data-copy-sop="${escapeHtml(sop.code)}">คัดลอก ดู ${escapeHtml(sop.code)}</button>
      </div>
    </article>`).join('')}</div>`;
}

function renderSopStepsHtml(content) {
  return `<div class="sop-steps">${String(content || '').split(/\r?\n/).map(line => {
    const trimmed = line.trim();
    if (!trimmed) return '<div style="height:6px"></div>';
    const step = line.match(/^\s*([0-9๐-๙]{1,3})[.)]\s*(.+)$/);
    if (step) return `<div class="sop-step-line"><span class="sop-step-num">${escapeHtml(step[1])}</span><div>${escapeHtml(step[2])}</div></div>`;
    const bullet = line.match(/^\s*[-•]\s+(.+)$/);
    if (bullet) return `<div style="padding-left:12px">• ${escapeHtml(bullet[1])}</div>`;
    return `<div style="${trimmed.endsWith(':') || trimmed.endsWith('：') ? 'font-weight:700;color:var(--navy)' : ''}">${escapeHtml(line)}</div>`;
  }).join('')}</div>`;
}

async function openSopDetail(code, { forceRefresh = false } = {}) {
  const generation = state.accessGeneration;
  const seq = ++state.sopDetailSeq;
  state.sopDetailController?.abort();
  const controller = new AbortController();
  state.sopDetailController = controller;
  state.sopHistoryController?.abort();
  state.sopHistoryController = null;
  state.sopHistorySeq++;

  state.sopDetailCode = code;
  state.sopDetailTab = 'content';
  state.sopHistoryData = null;

  const cached = !forceRefresh ? sopDetailCache.get(code) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAge < SOP_DETAIL_CACHE_TTL_MS) {
    state.sopDetailData = cached.data;
    openModal('sop-detail-modal');
    renderSopDetailModal();
    if (cacheAge < SOP_DETAIL_REVALIDATE_MS) {
      if (state.sopDetailController === controller) state.sopDetailController = null;
      return;
    }
  } else {
    state.sopDetailData = null;
    $('#sop-detail-title').textContent = code;
    $('#sop-detail-sub').textContent = 'กำลังโหลด...';
    $('#sop-detail-body').innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg></div>`;
    $('#sop-detail-foot').innerHTML = `<button class="btn btn-secondary btn-sm" type="button" data-close-modal="sop-detail-modal">ปิดหน้าต่าง</button>`;
    openModal('sop-detail-modal');
  }

  try {
    const res = await adminPost('sop_detail', { code }, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || seq !== state.sopDetailSeq || state.sopDetailCode !== code) return;
    if (res?.sop) mhCacheSet(sopDetailCache, 30, code, res.sop);
    state.sopDetailData = res.sop;
    renderSopDetailModal();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.sopDetailSeq || state.sopDetailCode !== code) return;
    if (!cached) {
      $('#sop-detail-body').innerHTML = `<div class="form-error-box">${escapeHtml(err.message || 'โหลด SOP ไม่สำเร็จ')}</div>`;
    }
  } finally {
    if (state.sopDetailController === controller) state.sopDetailController = null;
  }
}

async function loadSopHistory(code, { forceRefresh = false } = {}) {
  const generation = state.accessGeneration;
  const seq = ++state.sopHistorySeq;
  state.sopHistoryController?.abort();
  const controller = new AbortController();
  state.sopHistoryController = controller;

  const cached = !forceRefresh ? sopHistoryCache.get(code) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAge < SOP_DETAIL_CACHE_TTL_MS) {
    state.sopHistoryData = cached.data;
    renderSopDetailModal();
    if (cacheAge < SOP_DETAIL_REVALIDATE_MS) {
      if (state.sopHistoryController === controller) state.sopHistoryController = null;
      return;
    }
  }

  try {
    const res = await adminPost('sop_history', { code }, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || seq !== state.sopHistorySeq || state.sopDetailCode !== code) return;
    const revs = Array.isArray(res.revisions) ? res.revisions : [];
    mhCacheSet(sopHistoryCache, 30, code, revs);
    state.sopHistoryData = revs;
    renderSopDetailModal();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.sopHistorySeq || state.sopDetailCode !== code) return;
    if (!cached) toast(err.message || 'โหลดประวัติ SOP ไม่สำเร็จ', 'err');
  } finally {
    if (state.sopHistoryController === controller) state.sopHistoryController = null;
  }
}

function renderSopDetailModal() {
  const sop = state.sopDetailData;
  if (!sop) return;
  $('#sop-detail-title').textContent = `${sop.code} · ${sop.title}`;
  $('#sop-detail-sub').textContent = `${sop.category} · เวอร์ชัน ${sop.version}`;

  const body = $('#sop-detail-body');
  const safeSrc = safeHttpUrl(sop.sourceUrl);
  const tabBar = `
    <div class="status-chips">
      <button class="status-chip" type="button" data-sop-detail-tab="content" aria-pressed="${state.sopDetailTab === 'content'}">เนื้อหาปัจจุบัน</button>
      <button class="status-chip" type="button" data-sop-detail-tab="history" aria-pressed="${state.sopDetailTab === 'history'}">ประวัติเวอร์ชัน</button>
      <button class="btn btn-secondary btn-xs" style="margin-left:auto" type="button" data-copy-txt="ดู ${escapeHtml(sop.code)}">คัดลอกคำสั่ง: ดู ${escapeHtml(sop.code)}</button>
    </div>`;

  if (state.sopDetailTab === 'history') {
    const revs = state.sopHistoryData;
    body.innerHTML = tabBar + (!revs
      ? `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><p>กำลังโหลดประวัติ...</p></div>`
      : revs.length ? revs.map(r => `
        <div class="detail-box">
          <div class="detail-box-head">
            <strong>เวอร์ชัน ${escapeHtml(r.version)} · ${escapeHtml(r.actorName || 'ไม่ระบุ')}</strong>
            <span style="font-size:12px;color:var(--text-muted)">${escapeHtml(formatLongDate(r.createdAt))}</span>
          </div>
          ${renderSopStepsHtml(r.content)}
        </div>`).join('') : '<p style="color:var(--text-muted)">ยังไม่มีประวัติแก้ไข</p>');
  } else {
    body.innerHTML = tabBar + `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <span class="badge ${sop.status === 'active' ? 'badge-closed' : 'badge-internal'}">${sop.status === 'active' ? 'ใช้งานอยู่' : 'เก็บเข้าคลังแล้ว'}</span>
        ${(sop.keywords || []).map(k => `<span class="sop-kw">${escapeHtml(k)}</span>`).join('')}
      </div>
      <div class="detail-box">${renderSopStepsHtml(sop.content)}</div>
      ${safeSrc ? `<div><a class="btn btn-secondary btn-sm" href="${escapeHtml(safeSrc)}" target="_blank" rel="noopener noreferrer">เปิดเอกสารอ้างอิงภายนอก</a></div>` : ''}
      <div style="font-size:12px;color:var(--text-muted)">อัปเดตล่าสุดโดย ${escapeHtml(sop.updatedByName || 'ไม่ระบุ')} · ${escapeHtml(formatLongDate(sop.updatedAt))}</div>
    `;
  }

  const canArchive = hasAdminRole(state.user);
  $('#sop-detail-foot').innerHTML = `
    <button class="btn btn-secondary btn-sm" type="button" data-close-modal="sop-detail-modal">ปิดหน้าต่าง</button>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${canArchive ? `<button id="btn-sop-archive-toggle" class="btn btn-secondary btn-sm" type="button">${sop.status === 'archived' ? 'นำกลับมาใช้' : 'เก็บเข้าคลัง'}</button>` : ''}
      <button id="btn-sop-edit-open" class="btn btn-primary btn-sm" type="button">แก้ไข SOP</button>
    </div>
  `;
}

function openSopFormModal(sop = null) {
  state.editingSop = sop;
  intents.sopForm.current = null;
  $('#sop-form').reset();
  $('#sop-form-error').hidden = true;
  $('#sop-form-title').textContent = sop ? `แก้ไข ${sop.code}` : 'เพิ่ม SOP ใหม่';
  $('#sop-form-sub').textContent = sop ? `กำลังแก้ไขจากเวอร์ชัน ${sop.version}` : 'บันทึกขั้นตอนมาตรฐานการทำงานของทีม หรือเลือกเทมเพลตเริ่มต้นด้านบน';

  const starterSec = $('#sop-starter-section');
  if (starterSec) {
    starterSec.hidden = Boolean(sop);
    $$('[data-sop-template]').forEach(btn => btn.classList.remove('active'));
  }

  const cats = [...new Set([...(state.sops.items || []).map(s => s.category).filter(Boolean), 'ทั่วไป', 'บริการลูกค้า', 'สต๊อก/จัดเก็บ', 'จัดส่ง/จัดบิล'])];
  $('#sf-categories-list').innerHTML = cats.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');

  $('#sf-title').value = sop?.title || '';
  $('#sf-category').value = sop?.category || 'ทั่วไป';
  $('#sf-keywords').value = Array.isArray(sop?.keywords) ? sop.keywords.join(', ') : '';
  $('#sf-content').value = sop?.content || '';
  $('#sf-sourceUrl').value = sop?.sourceUrl || '';
  $('#sf-char-count').textContent = `${($('#sf-content').value || '').length.toLocaleString('th-TH')} / 12,000 ตัวอักษร`;
  openModal('sop-form-modal');
}

function applySopStarterTemplate(key) {
  const tpl = SOP_STARTER_TEMPLATES[key];
  if (!tpl) return;
  $('#sop-form-error').hidden = true;
  $$('[data-sop-template]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.sopTemplate === key);
  });
  $('#sf-title').value = tpl.title;
  $('#sf-category').value = tpl.category;
  $('#sf-keywords').value = tpl.keywords.join(', ');
  $('#sf-content').value = tpl.content;
  $('#sf-char-count').textContent = `${tpl.content.length.toLocaleString('th-TH')} / 12,000 ตัวอักษร`;
  toast(`เติมโครงร่าง "${tpl.title}" แล้ว — ตรวจสอบและปรับแก้ก่อนกดบันทึก`, 'ok');
  $('#sf-title').focus();
}

async function handleSopFormSubmit(e) {
  e.preventDefault();
  const errEl = $('#sop-form-error');
  errEl.hidden = true;
  const base = state.editingSop;
  const title = $('#sf-title').value.trim();
  const category = $('#sf-category').value.trim();
  const keywords = [...new Set($('#sf-keywords').value.split(/[,，\n]/).map(s => s.trim()).filter(Boolean))];
  const content = $('#sf-content').value.trim();
  const sourceUrlRaw = $('#sf-sourceUrl').value.trim();
  const sourceUrl = sourceUrlRaw ? safeHttpUrl(sourceUrlRaw) : null;

  if (!title || title.length > 160) { errEl.textContent = 'กรุณาระบุชื่อเรื่อง SOP ไม่เกิน 160 ตัวอักษร'; errEl.hidden = false; return; }
  if (!category || category.length > 80) { errEl.textContent = 'กรุณาระบุหมวดหมู่ไม่เกิน 80 ตัวอักษร'; errEl.hidden = false; return; }
  if (keywords.length > 12 || keywords.some(k => k.length > 80)) { errEl.textContent = 'ใส่คำค้นได้ไม่เกิน 12 คำ และคำละไม่เกิน 80 ตัวอักษร'; errEl.hidden = false; return; }
  if (content.length < 10 || content.length > 12000) { errEl.textContent = 'เนื้อหา SOP ต้องมี 10–12,000 ตัวอักษร'; errEl.hidden = false; return; }
  if (sourceUrlRaw && !sourceUrl) { errEl.textContent = 'ลิงก์อ้างอิงต้องขึ้นต้นด้วย https:// หรือ http://'; errEl.hidden = false; return; }

  const payload = {
    title, category, keywords, content, sourceUrl,
    ...(base ? { code: base.code, expectedVersion: base.version } : {})
  };
  const btn = $('#sf-submit-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    const res = await adminPost(base ? 'sop_update' : 'sop_create', payload, makeIdempotencyKey(intents.sopForm, payload));
    if (!res?.sop?.code) throw new Error('ระบบตอบกลับข้อมูลไม่ครบ กรุณารีเฟรชฐานข้อมูลบอต (Bot KB) แล้วตรวจผล');
    sopDetailCache.delete(res.sop.code);
    sopHistoryCache.delete(res.sop.code);
    closeModal('sop-form-modal');
    toast(base ? `อัปเดต ${res.sop.code} (v${res.sop.version}) แล้ว` : `เพิ่ม ${res.sop.code} แล้ว`, 'ok');
    await Promise.all([loadSops(), openSopDetail(res.sop.code, { forceRefresh: true })]);
  } catch (err) {
    errEl.textContent = err.message || 'บันทึก SOP ไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'บันทึก SOP';
  }
}

async function toggleSopArchive() {
  const sop = state.sopDetailData;
  if (!sop) return;
  const archived = sop.status !== 'archived';
  const btn = $('#btn-sop-archive-toggle');
  if (btn) btn.disabled = true;
  try {
    const payload = { code: sop.code, expectedVersion: sop.version, archived };
    const res = await adminPost('sop_archive', payload, makeIdempotencyKey(intents.sopArchive, payload));
    sopDetailCache.delete(sop.code);
    sopHistoryCache.delete(sop.code);
    if (res?.sop) mhCacheSet(sopDetailCache, 30, sop.code, res.sop);
    state.sopDetailData = res.sop;
    toast(archived ? `เก็บ ${sop.code} เข้าคลังแล้ว` : `นำ ${sop.code} กลับมาใช้แล้ว`, 'ok');
    renderSopDetailModal();
    await loadSops();
  } catch (err) {
    toast(err.message || 'เปลี่ยนสถานะ SOP ไม่สำเร็จ', 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ===== Tab 3: LINE Commands & AI Verify =====
function renderLineCommandsGrid() {
  $('#line-commands-grid').innerHTML = LINE_COMMANDS.map((item, idx) => `
    <article class="cmd-card">
      <div class="cmd-card-top">
        <span class="cmd-cat">${escapeHtml(item.cat)}</span>
        <button class="btn btn-secondary btn-xs" type="button" data-copy-cmd-idx="${idx}">คัดลอก</button>
      </div>
      <code class="cmd-code">${escapeHtml(item.cmd)}</code>
      <span class="cmd-desc">${escapeHtml(item.desc)}</span>
    </article>
  `).join('');
}

async function runAiVerify() {
  const btn = $('#btn-ai-verify');
  btn.disabled = true;
  btn.textContent = 'กำลังทดสอบ AI...';
  try {
    const res = await adminPost('ai_verify', { activate: true });
    toast(res.message || (res.ok ? 'ผู้ช่วย AI พร้อมใช้งานแล้ว' : 'AI ยังไม่พร้อม'), res.ok ? 'ok' : 'warn');
    await loadDashboard();
  } catch (err) {
    toast(err.message || 'ทดสอบ AI ไม่สำเร็จ', 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'ทดสอบและเปิดใช้ AI';
  }
}

// ===== Tab 3: Admin-Only 1:1 LINE DM Management =====
function syncAdminDmPanelVisibility() {
  const panel = $('#admin-dm-panel');
  if (!panel) return;
  const visible = isExactAdminUser(state.user) && !state.adminDm.forbidden;
  panel.hidden = !visible;
}

function clearEphemeralDmPairing({ close = true } = {}) {
  state.adminDm.generation++;
  if (state.adminDm.countdownTimer) {
    window.clearInterval(state.adminDm.countdownTimer);
    state.adminDm.countdownTimer = null;
  }
  state.adminDm.ephemeralPairing = null;
  const cmdEl = $('#dm-pairing-command');
  if (cmdEl) cmdEl.textContent = '';
  const subEl = $('#dm-pairing-sub');
  if (subEl) subEl.textContent = '';
  const countdownEl = $('#dm-pairing-countdown');
  if (countdownEl) countdownEl.textContent = '';
  const boxEl = $('#dm-pairing-countdown-box');
  if (boxEl) boxEl.classList.remove('is-urgent');
  const copyBtn = $('#btn-copy-dm-pairing');
  if (copyBtn) copyBtn.disabled = true;
  if (close) {
    const modal = $('#dm-pairing-modal');
    if (modal && !modal.hidden) {
      modal.hidden = true;
      if (!$$('.modal-backdrop').some(m => !m.hidden) && $('#detail-drawer').hidden && (!$('#member-detail-drawer') || $('#member-detail-drawer').hidden)) {
        document.body.classList.remove('modal-open');
      }
    }
  }
}

function clearAdminDmState({ hidePanel = true } = {}) {
  clearEphemeralDmPairing({ close: true });
  state.adminDm.controller?.abort();
  state.adminDm.controller = null;
  state.adminDm.requestSeq++;
  state.adminDm.actorUserId = null;
  state.adminDm.admins = [];
  state.adminDm.availableCapabilities = [];
  state.adminDm.serverNow = null;
  state.adminDm.clockOffsetMs = 0;
  state.adminDm.loading = false;
  state.adminDm.loaded = false;
  state.adminDm.error = null;
  state.adminDm.savingTargetIds.clear();
  const listEl = $('#admin-dm-list');
  if (listEl) listEl.replaceChildren();
  const errEl = $('#admin-dm-error');
  if (errEl) {
    errEl.textContent = '';
    errEl.hidden = true;
  }
  const badgeEl = $('#admin-dm-count-badge');
  if (badgeEl) badgeEl.textContent = '0 ADMIN';
  if (hidePanel) {
    const panel = $('#admin-dm-panel');
    if (panel) panel.hidden = true;
  }
}

function adminDmNowMs() {
  return Date.now() + (Number.isFinite(state.adminDm.clockOffsetMs) ? state.adminDm.clockOffsetMs : 0);
}

function isActiveDmPairing(pairing) {
  if (!pairing || !pairing.expiresAt) return false;
  const expMs = Date.parse(pairing.expiresAt);
  return Number.isFinite(expMs) && expMs > adminDmNowMs();
}

function normalizeAdminDmAvailableCaps(rawCaps) {
  if (!Array.isArray(rawCaps) || !rawCaps.length) {
    return ADMIN_DM_CAPABILITY_DEFS.map(c => c.key);
  }
  const keys = [];
  for (const item of rawCaps) {
    const key = typeof item === 'string' ? item.trim() : String(item?.key || '').trim();
    if (ADMIN_DM_CAPABILITY_ALLOWLIST.has(key) && !keys.includes(key)) {
      keys.push(key);
    }
  }
  return keys.length ? keys : ADMIN_DM_CAPABILITY_DEFS.map(c => c.key);
}

function adminDmStatusMeta(admin) {
  const b = admin?.dmBinding;
  if (b && b.bound !== false) {
    if (b.dmEnabled) {
      return { label: 'ผูกแล้ว / เปิดใช้งาน', badgeClass: 'badge-closed' };
    }
    return { label: 'ผูกแล้ว / พักใช้งาน', badgeClass: 'badge-open' };
  }
  if (isActiveDmPairing(admin?.activePairing)) {
    return { label: 'รอการยืนยัน', badgeClass: 'badge-in_progress' };
  }
  return { label: 'ยังไม่ผูก', badgeClass: 'badge-internal' };
}

function renderAdminDmPanel() {
  syncAdminDmPanelVisibility();
  const panel = $('#admin-dm-panel');
  if (!panel || panel.hidden) return;
  const listEl = $('#admin-dm-list');
  const errEl = $('#admin-dm-error');
  const countBadge = $('#admin-dm-count-badge');
  const refreshBtn = $('#btn-admin-dm-refresh');
  if (refreshBtn) refreshBtn.disabled = state.adminDm.loading;

  if (state.adminDm.error) {
    errEl.textContent = state.adminDm.error;
    errEl.hidden = false;
  } else {
    errEl.textContent = '';
    errEl.hidden = true;
  }

  const admins = Array.isArray(state.adminDm.admins) ? state.adminDm.admins : [];
  if (countBadge) {
    const boundCount = admins.filter(a => a?.dmBinding && a.dmBinding.bound !== false).length;
    countBadge.textContent = admins.length
      ? `${boundCount}/${admins.length} ผูกแล้ว`
      : '0 ADMIN';
  }

  if (state.adminDm.loading && !state.adminDm.loaded) {
    listEl.innerHTML = `<div class="empty-state" style="padding:24px 12px"><p style="margin:0;color:var(--text-muted)">กำลังโหลดรายชื่อผู้ดูแลระบบ (ADMIN)...</p></div>`;
    return;
  }
  if (!admins.length) {
    listEl.innerHTML = `<div class="empty-state" style="padding:24px 12px"><p style="margin:0;color:var(--text-muted)">ไม่พบบัญชี ADMIN ที่เปิดใช้งานอยู่</p></div>`;
    return;
  }

  const allowedKeys = normalizeAdminDmAvailableCaps(state.adminDm.availableCapabilities);
  const capDefs = ADMIN_DM_CAPABILITY_DEFS.filter(def => allowedKeys.includes(def.key));

  listEl.innerHTML = admins.map(admin => {
    const targetId = String(admin.mainUserId || '');
    const isSaving = state.adminDm.savingTargetIds.has(targetId);
    const status = adminDmStatusMeta(admin);
    const binding = admin?.dmBinding && admin.dmBinding.bound !== false ? admin.dmBinding : null;
    const activePairing = !binding && isActiveDmPairing(admin?.activePairing) ? admin.activePairing : null;
    const currentCaps = new Set(Array.isArray(binding?.capabilities) ? binding.capabilities : (binding ? ADMIN_DM_DEFAULT_CAPABILITIES : []));
    const disabledAttr = isSaving ? ' disabled' : '';

    const metaHtml = binding
      ? `
        <div class="admin-dm-meta">
          <span class="admin-dm-meta-item">LINE: <strong>${escapeHtml(binding.lineDisplayName || 'ไม่ระบุชื่อ LINE')}</strong></span>
          <span class="admin-dm-meta-item">ID: <code>${escapeHtml(binding.lineUserIdMasked || 'U…')}</code></span>
          <span class="admin-dm-meta-item">ยืนยันเมื่อ: <span>${escapeHtml(formatLongDate(binding.verifiedAt))}</span></span>
          <span class="admin-dm-meta-item">ใช้งานล่าสุด: <span>${escapeHtml(binding.lastActiveAt ? formatLongDate(binding.lastActiveAt) : 'ยังไม่มีประวัติใช้งาน')}</span></span>
        </div>
      `
      : activePairing
      ? `
        <div class="admin-dm-pending-note">
          มีรหัสยืนยันที่รอการส่งใน LINE · หมดอายุเวลา <b>${escapeHtml(formatDate(activePairing.expiresAt))}</b>
          ${activePairing.issuedByName ? ` · ออกโดย ${escapeHtml(activePairing.issuedByName)}` : ''}
          ${Number.isFinite(activePairing.attemptsUsed) && Number.isFinite(activePairing.maxAttempts)
            ? ` · ลองแล้ว ${activePairing.attemptsUsed}/${activePairing.maxAttempts} ครั้ง`
            : ''}
        </div>
      `
      : `
        <div class="admin-dm-meta">
          <span class="admin-dm-meta-item">ยังไม่ได้ผูกบัญชี LINE ส่วนตัวกับ Case-Bot</span>
        </div>
      `;

    const controlsHtml = binding
      ? `
        <div class="admin-dm-controls">
          <label class="admin-dm-switch">
            <input type="checkbox" data-dm-toggle-enabled="${escapeHtml(targetId)}"${binding.dmEnabled ? ' checked' : ''}${disabledAttr}>
            <span>${binding.dmEnabled ? 'เปิดรับแชต 1:1 (DM)' : 'พักการใช้งานแชต 1:1'}</span>
          </label>
          <div class="admin-dm-actions">
            <button class="btn btn-danger-soft btn-sm" type="button" data-dm-revoke="${escapeHtml(targetId)}"${disabledAttr}>ยกเลิกการเชื่อมต่อ</button>
          </div>
        </div>
        <div class="admin-dm-caps-wrap">
          <span class="admin-dm-caps-label">สิทธิ์ความสามารถในแชต 1:1 (Phase 1 Read-Only)</span>
          <div class="admin-dm-caps">
            ${capDefs.map(cap => {
              const checked = currentCaps.has(cap.key);
              const warnCls = cap.warningBadge ? ' is-warning' : '';
              return `
                <label class="admin-dm-cap-item${warnCls}">
                  <input type="checkbox" data-dm-cap="${escapeHtml(cap.key)}" data-dm-target="${escapeHtml(targetId)}"${checked ? ' checked' : ''}${disabledAttr}>
                  <span class="admin-dm-cap-body">
                    <span class="admin-dm-cap-title">
                      <span>${escapeHtml(cap.label)}</span>
                      ${cap.warningBadge ? `<span class="badge badge-overdue">${escapeHtml(cap.warningBadge)}</span>` : ''}
                    </span>
                    <span class="admin-dm-cap-desc">${escapeHtml(cap.desc)}</span>
                  </span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `
      : `
        <div class="admin-dm-controls">
          <div class="admin-dm-actions">
            <button class="btn btn-primary btn-sm" type="button" data-dm-issue="${escapeHtml(targetId)}"${disabledAttr}>
              ${activePairing ? 'ออกรหัสใหม่ (แทนรหัสเดิม)' : 'ออกรหัสยืนยัน 10 นาที'}
            </button>
            ${activePairing ? `<button class="btn btn-danger-soft btn-sm" type="button" data-dm-revoke="${escapeHtml(targetId)}"${disabledAttr}>ยกเลิกรหัสที่ค้างอยู่</button>` : ''}
          </div>
        </div>
      `;

    return `
      <article class="admin-dm-card${isSaving ? ' is-saving' : ''}" data-admin-dm-id="${escapeHtml(targetId)}">
        <div class="admin-dm-head">
          <div class="admin-dm-identity">
            <div class="admin-dm-name-row">
              <span class="admin-dm-name">${escapeHtml(admin.displayName || admin.username || targetId)}</span>
              ${admin.isSelf ? '<span class="badge badge-customer">คุณ</span>' : ''}
            </div>
            <span class="admin-dm-username">@${escapeHtml(admin.username || 'admin')}</span>
          </div>
          <span class="badge ${status.badgeClass}">${escapeHtml(status.label)}</span>
        </div>
        ${metaHtml}
        ${controlsHtml}
      </article>
    `;
  }).join('');
}

async function loadAdminDmList({ silent = false } = {}) {
  if (!isExactAdminUser(state.user) || state.adminDm.forbidden) {
    syncAdminDmPanelVisibility();
    return;
  }
  const accessGen = state.accessGeneration;
  const reqSeq = ++state.adminDm.requestSeq;
  state.adminDm.controller?.abort();
  const controller = new AbortController();
  state.adminDm.controller = controller;
  const isCurrent = () => accessGen === state.accessGeneration
    && reqSeq === state.adminDm.requestSeq
    && isExactAdminUser(state.user);

  state.adminDm.loading = true;
  if (!silent) {
    state.adminDm.error = null;
    renderAdminDmPanel();
  }
  try {
    const data = await adminDmPost({ action: 'list' }, { signal: controller.signal });
    if (!isCurrent()) return;
    state.adminDm.actorUserId = data.actorUserId || null;
    state.adminDm.admins = Array.isArray(data.admins) ? data.admins : [];
    state.adminDm.availableCapabilities = normalizeAdminDmAvailableCaps(data.availableCapabilities);
    state.adminDm.serverNow = data.serverNow || null;
    const serverMs = data.serverNow ? Date.parse(data.serverNow) : NaN;
    state.adminDm.clockOffsetMs = Number.isFinite(serverMs) ? (serverMs - Date.now()) : 0;
    state.adminDm.loaded = true;
    state.adminDm.error = null;
    renderAdminDmPanel();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!isCurrent()) return;
    if (err?.status === 403 || err?.code === 'admin_only') {
      return;
    }
    state.adminDm.error = err?.message || 'โหลดรายการ DM ส่วนตัวไม่สำเร็จ';
    renderAdminDmPanel();
  } finally {
    if (isCurrent()) {
      if (state.adminDm.controller === controller) state.adminDm.controller = null;
      state.adminDm.loading = false;
      renderAdminDmPanel();
    }
  }
}

function updateDmPairingCountdown() {
  const ep = state.adminDm.ephemeralPairing;
  if (!ep) {
    clearEphemeralDmPairing({ close: true });
    return;
  }
  const remainingMs = ep.expiresAtMs - Date.now();
  if (remainingMs <= 0) {
    clearEphemeralDmPairing({ close: true });
    toast('รหัสยืนยันตัวตนหมดอายุแล้ว และถูกล้างออกจากหน้าจอ', 'warn');
    if (state.activeTab === 'line' && isExactAdminUser(state.user)) {
      void loadAdminDmList({ silent: true });
    }
    return;
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const countdownEl = $('#dm-pairing-countdown');
  if (countdownEl) {
    countdownEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  const boxEl = $('#dm-pairing-countdown-box');
  if (boxEl) {
    boxEl.classList.toggle('is-urgent', totalSec <= 120);
  }
}

function openDmPairingModal(issued) {
  clearEphemeralDmPairing({ close: false });
  const pairingCode = String(issued?.pairingCode || '').trim();
  const redeemCommand = String(issued?.redeemCommand || (pairingCode ? `ยืนยันตัวตน ${pairingCode}` : '')).trim();
  if (!redeemCommand) return;
  const ttlSec = Number.isFinite(Number(issued?.ttlSeconds)) && Number(issued.ttlSeconds) > 0
    ? Number(issued.ttlSeconds)
    : 600;
  const parsedExp = issued?.expiresAt ? Date.parse(issued.expiresAt) : NaN;
  const expiresAtMs = Number.isFinite(parsedExp)
    ? Math.max(Date.now() + 1000, parsedExp - (Number.isFinite(state.adminDm.clockOffsetMs) ? state.adminDm.clockOffsetMs : 0))
    : (Date.now() + ttlSec * 1000);

  state.adminDm.ephemeralPairing = {
    pairingCode,
    redeemCommand,
    targetMainUserId: issued.targetMainUserId || '',
    targetDisplayName: issued.targetDisplayName || '',
    isSelf: Boolean(issued.isSelf),
    issuedAt: issued.issuedAt || new Date().toISOString(),
    expiresAtMs
  };

  const subEl = $('#dm-pairing-sub');
  if (subEl) {
    subEl.textContent = issued.targetDisplayName
      ? `สำหรับ ${issued.targetDisplayName}${issued.isSelf ? ' (คุณ)' : ' (ผู้ดูแลรายอื่น)'} · ใช้ได้ครั้งเดียว`
      : 'รหัสใช้ครั้งเดียว มีอายุ 10 นาที';
  }
  const cmdEl = $('#dm-pairing-command');
  if (cmdEl) cmdEl.textContent = redeemCommand;
  const copyBtn = $('#btn-copy-dm-pairing');
  if (copyBtn) copyBtn.disabled = false;

  updateDmPairingCountdown();
  state.adminDm.countdownTimer = window.setInterval(updateDmPairingCountdown, 1000);
  openModal('dm-pairing-modal');
}

async function executeIssueAdminDmCode(targetAdmin, { closeConfirmFirst = false } = {}) {
  const targetId = String(targetAdmin?.mainUserId || '');
  if (!targetId || state.adminDm.savingTargetIds.has(targetId)) return;
  const accessGen = state.accessGeneration;
  const dmGen = state.adminDm.generation;
  state.adminDm.savingTargetIds.add(targetId);
  renderAdminDmPanel();
  try {
    const issued = await adminDmPost({ action: 'issue_code', targetMainUserId: targetId });
    // Drop stale late response if session, role, or pairing generation changed while in flight.
    if (accessGen !== state.accessGeneration || dmGen !== state.adminDm.generation || !isExactAdminUser(state.user)) {
      return;
    }
    if (closeConfirmFirst) closeModal('confirm-modal');
    openDmPairingModal(issued);
    toast('ออกรหัสยืนยันตัวตน 10 นาทีแล้ว (แสดงเพียงครั้งเดียว)', 'ok');
    void loadAdminDmList({ silent: true });
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    toast(err?.message || 'ออกรหัสยืนยันตัวตนไม่สำเร็จ', 'err');
    throw err;
  } finally {
    state.adminDm.savingTargetIds.delete(targetId);
    if (accessGen === state.accessGeneration && isExactAdminUser(state.user)) {
      renderAdminDmPanel();
    }
  }
}

function requestIssueAdminDmCode(targetAdmin) {
  if (!targetAdmin || !isExactAdminUser(state.user)) return;
  const hasPending = isActiveDmPairing(targetAdmin.activePairing);
  const name = targetAdmin.displayName || targetAdmin.username || targetAdmin.mainUserId;
  if (!targetAdmin.isSelf) {
    openConfirmModal({
      title: 'ออกรหัสยืนยันให้ผู้ดูแลรายอื่น',
      sub: 'กรุณาส่งรหัสผ่านช่องทางที่ปลอดภัยเท่านั้น',
      message: hasPending
        ? `คุณกำลังจะออกรหัสยืนยันตัวตน 1:1 DM ใหม่ให้ ${name} ซึ่งจะยกเลิกรหัสเดิมที่ยังไม่ใช้งานทันที\n\nรหัสจะแสดงเพียงครั้งเดียวและมีอายุ 10 นาที`
        : `คุณกำลังจะออกรหัสยืนยันตัวตน 1:1 DM ให้ ${name} (บัญชีผู้ดูแลรายอื่น)\n\nกรุณาส่งรหัสผ่านช่องทางส่วนตัวที่เชื่อถือได้เท่านั้น รหัสจะแสดงเพียงครั้งเดียวและมีอายุ 10 นาที`,
      detail: `เป้าหมาย: ${name} (@${targetAdmin.username || 'admin'})`,
      confirmLabel: 'ยืนยันออกรหัส',
      confirmClass: 'btn-primary',
      onConfirm: () => executeIssueAdminDmCode(targetAdmin, { closeConfirmFirst: true })
    });
    return;
  }
  if (hasPending) {
    openConfirmModal({
      title: 'ออกรหัสยืนยันใหม่แทนรหัสเดิม',
      sub: 'รหัสเดิมที่ยังไม่ถูกใช้จะถูกยกเลิกทันที',
      message: `บัญชีของคุณมีรหัสยืนยันตัวตนที่ยังไม่หมดอายุอยู่แล้ว ต้องการสร้างรหัสใหม่แทนหรือไม่?`,
      detail: `เป้าหมาย: ${name} (คุณ)`,
      confirmLabel: 'ออกรหัสใหม่',
      confirmClass: 'btn-primary',
      onConfirm: () => executeIssueAdminDmCode(targetAdmin, { closeConfirmFirst: true })
    });
    return;
  }
  void executeIssueAdminDmCode(targetAdmin).catch(() => {});
}

async function handleAdminDmUpdateBinding(targetMainUserId, patch, successMsg) {
  const targetId = String(targetMainUserId || '');
  if (!targetId || state.adminDm.savingTargetIds.has(targetId) || !isExactAdminUser(state.user)) return;
  const accessGen = state.accessGeneration;
  state.adminDm.savingTargetIds.add(targetId);
  renderAdminDmPanel();
  try {
    const res = await adminDmPost({
      action: 'update_binding',
      targetMainUserId: targetId,
      ...patch
    });
    if (accessGen !== state.accessGeneration || !isExactAdminUser(state.user)) return;
    const idx = state.adminDm.admins.findIndex(a => a.mainUserId === targetId);
    if (idx >= 0 && state.adminDm.admins[idx].dmBinding) {
      const updatedBinding = res?.dmBinding || res?.binding || null;
      if (updatedBinding && typeof updatedBinding === 'object') {
        state.adminDm.admins[idx] = {
          ...state.adminDm.admins[idx],
          dmBinding: {
            ...state.adminDm.admins[idx].dmBinding,
            ...updatedBinding
          }
        };
      } else {
        state.adminDm.admins[idx] = {
          ...state.adminDm.admins[idx],
          dmBinding: {
            ...state.adminDm.admins[idx].dmBinding,
            ...(typeof patch.dmEnabled === 'boolean' ? { dmEnabled: patch.dmEnabled } : {}),
            ...(Array.isArray(patch.capabilities) ? { capabilities: [...patch.capabilities] } : {})
          }
        };
      }
    }
    toast(successMsg || 'บันทึกสิทธิ์ 1:1 DM แล้ว', 'ok');
    void loadAdminDmList({ silent: true });
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    toast(err?.message || 'อัปเดตสิทธิ์ 1:1 DM ไม่สำเร็จ', 'err');
  } finally {
    state.adminDm.savingTargetIds.delete(targetId);
    if (accessGen === state.accessGeneration && isExactAdminUser(state.user)) {
      renderAdminDmPanel();
    }
  }
}

function requestRevokeAdminDm(targetAdmin) {
  if (!targetAdmin || !isExactAdminUser(state.user)) return;
  const targetId = String(targetAdmin.mainUserId || '');
  const name = targetAdmin.displayName || targetAdmin.username || targetId;
  const isBound = Boolean(targetAdmin.dmBinding && targetAdmin.dmBinding.bound !== false);
  openConfirmModal({
    title: isBound ? 'ยกเลิกการเชื่อมต่อ 1:1 LINE DM' : 'ยกเลิกรหัสยืนยันตัวตนที่ค้างอยู่',
    sub: 'มีผลทันทีในข้อความถัดไปของ Case-Bot',
    message: isBound
      ? `ยืนยันยกเลิกการเชื่อมต่อแชต 1:1 กับ Case-Bot ของ ${name} หรือไม่?\n\nบอตจะหยุดตอบแชตส่วนตัวของบัญชีนี้ทันที และต้องออกรหัสยืนยันใหม่หากต้องการใช้งานอีกครั้ง`
      : `ยืนยันยกเลิกรหัสยืนยันตัวตนที่ยังไม่ได้ใช้งานของ ${name} หรือไม่?`,
    detail: isBound && targetAdmin.dmBinding?.lineUserIdMasked
      ? `${name} · LINE: ${targetAdmin.dmBinding.lineDisplayName || 'ไม่ระบุ'} (${targetAdmin.dmBinding.lineUserIdMasked})`
      : `${name} (@${targetAdmin.username || 'admin'})`,
    confirmLabel: isBound ? 'ยืนยันยกเลิกการเชื่อมต่อ' : 'ยืนยันยกเลิกรหัส',
    confirmClass: 'btn-danger-soft',
    onConfirm: async () => {
      const accessGen = state.accessGeneration;
      state.adminDm.savingTargetIds.add(targetId);
      renderAdminDmPanel();
      try {
        await adminDmPost({
          action: 'revoke',
          targetMainUserId: targetId,
          reason: isBound ? 'revoked_from_dashboard' : 'cancelled_pending_pairing'
        });
        if (accessGen !== state.accessGeneration || !isExactAdminUser(state.user)) return;
        if (state.adminDm.ephemeralPairing?.targetMainUserId === targetId) {
          clearEphemeralDmPairing({ close: true });
        }
        toast(isBound ? `ยกเลิกการเชื่อมต่อ 1:1 DM ของ ${name} แล้ว` : `ยกเลิกรหัสยืนยันของ ${name} แล้ว`, 'ok');
        await loadAdminDmList({ silent: true });
      } finally {
        state.adminDm.savingTargetIds.delete(targetId);
        if (accessGen === state.accessGeneration && isExactAdminUser(state.user)) {
          renderAdminDmPanel();
        }
      }
    }
  });
}

// ===== Tab 4 & 5: Product Aliases & Question Review (Admin) =====
function openConfirmModal({ title, sub = 'กรุณาตรวจสอบก่อนดำเนินการ', message, detail = '', confirmLabel = 'ยืนยันลบ', confirmClass = 'btn-danger-soft', onConfirm }) {
  state.confirmAction = onConfirm;
  $('#confirm-modal-title').textContent = title || 'ยืนยันการทำรายการ';
  $('#confirm-modal-sub').textContent = sub;
  $('#confirm-modal-msg').textContent = message || '';
  const detailEl = $('#confirm-modal-detail');
  if (detail) {
    detailEl.textContent = detail;
    detailEl.hidden = false;
  } else {
    detailEl.textContent = '';
    detailEl.hidden = true;
  }
  const okBtn = $('#confirm-modal-ok');
  okBtn.className = `btn ${confirmClass || 'btn-danger-soft'}`;
  okBtn.disabled = false;
  okBtn.textContent = confirmLabel;
  openModal('confirm-modal');
}

async function executeConfirmModal() {
  const action = state.confirmAction;
  if (typeof action !== 'function') { closeModal('confirm-modal'); return; }
  const okBtn = $('#confirm-modal-ok');
  const origLabel = okBtn.textContent;
  okBtn.disabled = true;
  okBtn.textContent = 'กำลังดำเนินการ...';
  try {
    await action();
    state.confirmAction = null;
    closeModal('confirm-modal');
  } catch (err) {
    toast(err?.message || 'ทำรายการไม่สำเร็จ', 'err');
  } finally {
    okBtn.disabled = false;
    okBtn.textContent = origLabel;
  }
}

let aliasReviewRequest = 0;
async function loadAliasSuggestions() {
  const generation = state.accessGeneration;
  const version = ++aliasReviewRequest;
  state.aliases.suggestController?.abort();
  const controller = new AbortController();
  state.aliases.suggestController = controller;
  const container = $('#alias-proposals');
  if (state.demo) { container.textContent = 'เข้าสู่ระบบเพื่อดูข้อเสนอจากกลุ่ม Test case'; return; }
  container.textContent = 'กำลังโหลดข้อเสนอ…';
  try {
    const result = await adminPost('list_alias_suggestions', {}, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || version !== aliasReviewRequest) return;
    container.replaceChildren();
    if (!result.items?.length) {
      container.textContent = 'ยังไม่มีคำย่อรอตรวจ';
      return;
    }
    for (const item of result.items) {
      const row = document.createElement('div');
      row.className = 'toolbar-row';
      const label = document.createElement('span');
      label.textContent = item.alias + ' → ' + item.target;
      row.append(label);
      for (const [action, title] of [['approve_alias_suggestion', 'อนุมัติ'], ['reject_alias_suggestion', 'ปฏิเสธ']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-secondary btn-sm';
        button.textContent = title;
        button.addEventListener('click', async () => {
          for (const member of row.querySelectorAll('button')) member.disabled = true;
          try {
            const response = await adminPost(action, { id: item.id });
            toast(response.status === 'approved' ? 'คำย่อนี้ผ่านการอนุมัติแล้ว' : 'ข้อเสนอนี้ถูกปฏิเสธแล้ว');
            await loadAliases();
          } catch (err) {
            toast('ตรวจสอบไม่สำเร็จ กรุณารีเฟรชข้อเสนอแล้วตรวจสินค้าอีกครั้ง', 'error');
            for (const member of row.querySelectorAll('button')) member.disabled = false;
          }
        });
        row.append(button);
      }
      container.append(row);
    }
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation === state.accessGeneration && version === aliasReviewRequest) {
      container.textContent = 'โหลดข้อเสนอไม่สำเร็จ กรุณากดรีเฟรชคำย่อ';
    }
  } finally {
    if (state.aliases.suggestController === controller) state.aliases.suggestController = null;
  }
}

async function loadAliases() {
  const generation = state.accessGeneration;
  const seq = ++state.aliases.requestSeq;
  state.aliases.controller?.abort();
  const controller = new AbortController();
  state.aliases.controller = controller;
  void loadAliasSuggestions();
  state.aliases.loading = true;
  state.aliases.error = null;
  renderAliasesList();
  try {
    const res = await adminPost('list_product_aliases', {}, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || seq !== state.aliases.requestSeq) return;
    state.aliases.items = Array.isArray(res.items) ? res.items : [];
    state.aliases.loaded = true;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.aliases.requestSeq) return;
    state.aliases.error = err.message || 'โหลดคำย่อสินค้าไม่สำเร็จ';
  } finally {
    if (generation === state.accessGeneration && seq === state.aliases.requestSeq) {
      if (state.aliases.controller === controller) state.aliases.controller = null;
      state.aliases.loading = false;
      renderAliasesList();
    }
  }
}

function getFilteredAliases() {
  const items = state.aliases.items || [];
  const q = (state.aliases.query || '').trim().toLocaleLowerCase('th');
  if (!q) return items;
  return items.filter(it => [it.alias, it.target, it.note, it.createdBy].filter(Boolean).join(' ').toLocaleLowerCase('th').includes(q));
}

function renderAliasesList() {
  const container = $('#alias-list-container');
  const allItems = state.aliases.items || [];
  const filtered = getFilteredAliases();
  const q = (state.aliases.query || '').trim();
  $('#alias-search-clear').hidden = !state.aliases.query;
  $('#alias-count-badge').textContent = q
    ? `${filtered.length.toLocaleString('th-TH')} / ${allItems.length.toLocaleString('th-TH')} คำย่อ`
    : `${allItems.length.toLocaleString('th-TH')} คำย่อ`;
  const navBadge = $('#nav-badge-aliases');
  if (navBadge) navBadge.textContent = state.aliases.loaded ? String(allItems.length) : '';

  if (state.aliases.loading && !state.aliases.loaded) {
    container.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><h3>กำลังโหลดรายการคำย่อสินค้า...</h3></div>`;
    return;
  }
  if (state.aliases.error) {
    container.innerHTML = `<div class="empty-state"><div class="form-error-box">${escapeHtml(state.aliases.error)}</div><button class="btn btn-secondary btn-sm" type="button" data-action="retry-aliases">ลองอีกครั้ง</button></div>`;
    return;
  }
  if (!allItems.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon icon-lg" viewBox="0 0 24 24"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></svg></div><h3>ยังไม่มีคำย่อสินค้า</h3><p>กด "+ เพิ่มคำย่อใหม่" เพื่อให้ Case-Bot ค้นหาชื่อเรียกสั้นๆ ใน BUYMORETH DATA ได้แม่นยำขึ้น</p></div>`;
    return;
  }
  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon icon-lg" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg></div><h3>ไม่พบคำย่อที่ตรงกับ "${escapeHtml(q)}"</h3><p>ลองเปลี่ยนคำค้น หรือกด "+ เพิ่มคำย่อใหม่" เพื่อเพิ่มคำนี้เข้าระบบ</p><button class="btn btn-secondary btn-sm" type="button" data-action="clear-alias-search">ล้างคำค้น</button></div>`;
    return;
  }

  container.innerHTML = `
    <div class="alias-table-row head">
      <span>คำย่อ</span><span>คำค้นจริงใน DATA</span><span>หมายเหตุ</span><span>อัปเดตล่าสุด</span><span style="text-align:right">จัดการ</span>
    </div>
    ${filtered.map(it => `
      <div class="alias-table-row">
        <div><span class="code-pill">${escapeHtml(it.alias)}</span></div>
        <strong style="overflow-wrap:anywhere">${escapeHtml(it.target)}</strong>
        <span style="color:var(--text-muted);overflow-wrap:anywhere">${escapeHtml(it.note || '—')}</span>
        <div class="alias-meta">
          <span>${escapeHtml(formatDate(it.updatedAt))}</span>
          ${it.createdBy ? `<span>โดย ${escapeHtml(it.createdBy)}</span>` : ''}
        </div>
        <div class="alias-actions">
          <button class="btn btn-secondary btn-xs" type="button" data-edit-alias="${escapeHtml(it.alias)}">แก้ไข</button>
          <button class="btn btn-danger-soft btn-xs" type="button" data-delete-alias="${escapeHtml(it.alias)}">ลบ</button>
        </div>
      </div>
    `).join('')}
  `;
}

function openAliasModal(options = {}) {
  const { existing = null, prefillAlias = '', sourceQuestion = '' } = options;
  state.editingAlias = existing;
  $('#alias-form').reset();
  $('#alias-error').hidden = true;

  const aliasInput = $('#alias-input');
  const targetInput = $('#alias-target');
  const noteInput = $('#alias-note');
  const ctxBox = $('#alias-context-box');

  if (existing) {
    $('#alias-modal-title').textContent = `แก้ไขคำย่อ "${existing.alias}"`;
    $('#alias-modal-sub').textContent = 'ปรับปรุงคำค้นจริงใน BUYMORETH DATA หรือหมายเหตุ';
    aliasInput.value = existing.alias || '';
    aliasInput.readOnly = true;
    $('#alias-input-hint').textContent = 'คำย่อเดิมใช้เป็นรหัสอ้างอิง (หากต้องการเปลี่ยนคำย่อให้ลบแล้วเพิ่มใหม่)';
    targetInput.value = existing.target || '';
    noteInput.value = existing.note || '';
    ctxBox.hidden = true;
  } else {
    $('#alias-modal-title').textContent = prefillAlias ? 'สร้างคำย่อจากคำถาม' : 'เพิ่มคำย่อสินค้าใหม่';
    $('#alias-modal-sub').textContent = 'ผูกคำเรียกสั้นๆ กับชื่อสินค้าจริงใน BUYMORETH DATA';
    aliasInput.value = prefillAlias;
    aliasInput.readOnly = false;
    $('#alias-input-hint').textContent = 'ความยาว 1–80 ตัวอักษร ระบบจะบันทึกเป็นตัวพิมพ์เล็กอัตโนมัติ';
    targetInput.value = '';
    noteInput.value = '';
    if (sourceQuestion) {
      $('#alias-context-text').textContent = sourceQuestion;
      ctxBox.hidden = false;
    } else {
      ctxBox.hidden = true;
    }
  }
  openModal('alias-modal');
  window.requestAnimationFrame(() => {
    (existing || prefillAlias ? targetInput : aliasInput).focus();
  });
}

async function handleAliasSubmit(e) {
  e.preventDefault();
  const alias = $('#alias-input').value.replace(/\s+/g, ' ').trim().toLowerCase();
  const target = $('#alias-target').value.replace(/\s+/g, ' ').trim();
  const note = $('#alias-note').value.replace(/\s+/g, ' ').trim();
  const errEl = $('#alias-error');
  errEl.hidden = true;
  if (!alias || [...alias].length > 80) {
    errEl.textContent = 'กรุณาระบุคำย่อสินค้า 1–80 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  if (!target || [...target].length > 160) {
    errEl.textContent = 'กรุณาระบุคำค้นจริงใน DATA 1–160 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  if ([...note].length > 200) {
    errEl.textContent = 'หมายเหตุคำย่อยาวเกิน 200 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  const btn = $('#btn-alias-save');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    await adminPost('upsert_product_alias', { alias, target, note: note || null });
    closeModal('alias-modal');
    toast(`บันทึกคำย่อ "${alias}" แล้ว`, 'ok');
    await loadAliases();
  } catch (err) {
    errEl.textContent = err.message || 'บันทึกคำย่อไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'บันทึกคำย่อ';
  }
}

function confirmDeleteAlias(alias) {
  const found = (state.aliases.items || []).find(x => x.alias === alias);
  openConfirmModal({
    title: 'ลบคำย่อสินค้า',
    sub: 'การลบจะมีผลกับการค้นหาสินค้าของ Case-Bot ทันที',
    message: `ต้องการลบคำย่อ "${alias}" ออกจากระบบหรือไม่?`,
    detail: found ? `${found.alias} → ${found.target}${found.note ? ` (${found.note})` : ''}` : '',
    confirmLabel: 'ยืนยันลบคำย่อ',
    onConfirm: async () => {
      await adminPost('delete_product_alias', { alias });
      toast(`ลบคำย่อ "${alias}" แล้ว`, 'ok');
      await loadAliases();
    }
  });
}

function suggestAliasFromQuestion(question) {
  let q = String(question || '')
    .replace(/^\s*@(?:case-?bot|bot)\b[:\s]*/i, '')
    .replace(/^(?:สอบถาม|ขอราคา|เช็[กค]ราคา|เช็[กค]สต[๊อ็]อก|ค้นหา|อยากทราบว่า|ถามเรื่อง)\s+/u, '')
    .replace(/\s*(?:แบบ(?:แพ[็็]ค|ลัง|ถุง|กล่อง|ขวด|ชิ้น)\s*)?(?:ราคา)?(?:กี่บาท|เท่า(?:ไหร่|ไร)|อยู่คลังไหน|อยู่ไหน|คลังไหน|มี(?:ของ|สต[๊อ็]อก|แบบลัง|ขาย)?ไหม|มั้ย|ไหม)(?:\s*(?:ครับ|ค่ะ|คะ|นะคะ|นะ))?\s*[?？]*$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q) {
    q = String(question || '').replace(/^\s*@(?:case-?bot|bot)\b[:\s]*/i, '').replace(/\s+/g, ' ').trim();
  }
  return q.toLowerCase().slice(0, 80);
}

function isAnswerUnanswered(answer) {
  const txt = String(answer || '').trim();
  if (!txt) return true;
  return /(?:ยัง)?ไม่พบ(?:สินค้า|ข้อมูล|บาร์โค้ด|เอกสาร|ราย(?:การ|ชื่อ)|SKU|จำนวนบรรจุ)|ไม่พบสินค้า|ยังไม่ยืนยัน|ยังยืนยัน[^\n]{0,40}ไม่ได้|ยังสรุป[^\n]{0,40}ไม่ได้|ยังเปิดข้อมูล[^\n]{0,40}ไม่ได้|ยังอ่าน[^\n]{0,30}ไม่ได้|ยังตอบคำถามนี้ไม่ได้|ไม่มีข้อมูลเพียงพอ/u.test(txt);
}

async function loadReviewSummary() {
  const generation = state.accessGeneration;
  state.review.summaryController?.abort();
  const controller = new AbortController();
  state.review.summaryController = controller;
  try {
    const res = await adminPost('unanswered_review_summary', { limit: 50 }, '', { signal: controller.signal });
    if (generation !== state.accessGeneration) return;
    state.review.summary = res;
    renderReviewSummaryStrip();
  } catch (_) {
    // Summary strip is supplementary; list view handles primary errors.
  } finally {
    if (state.review.summaryController === controller) state.review.summaryController = null;
  }
}

async function refreshReviewTab() {
  if (state.review.mode === 'unanswered') {
    await loadReviews();
    return;
  }
  await Promise.all([loadReviews(), loadReviewSummary()]);
}

function formatReviewDisplayText(raw) {
  const s = String(raw || '').trim();
  if (!s.startsWith('[ai-router-clarify]')) return s;
  const rest = s.slice('[ai-router-clarify]'.length).trim();
  if (rest.startsWith('{') && rest.endsWith('}')) {
    try {
      const parsed = JSON.parse(rest);
      const picked = parsed?.question || parsed?.reply || parsed?.text || parsed?.message || parsed?.clarify || parsed?.summary;
      if (typeof picked === 'string' && picked.trim()) return picked.trim();
    } catch (_) {}
  }
  return rest || s;
}

function makeAnswerPreview(text, maxLen = 110) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  return flat.length > maxLen ? `${flat.slice(0, maxLen - 1).trimEnd()}…` : flat;
}

function renderReviewItemHtml(it, idx) {
  const unans = isAnswerUnanswered(it.answer);
  const displayQuestion = formatReviewDisplayText(it.question);
  const displayAnswer = formatReviewDisplayText(it.answer);
  const answerPreview = makeAnswerPreview(displayAnswer);
  const routes = { deterministic: 'คำสั่งตรง', voice: 'ข้อความเสียง', thai_planner: 'คำถามหลายเรื่อง' };
  const tools = { product: 'สินค้า', warehouse: 'คลัง', sop: 'คู่มือ', case: 'เคส', transcribe: 'ถอดเสียง' };
  const reasons = { voice_unavailable: 'เปิดหรือถอดคลิปไม่ได้', review_requested: 'รอตรวจคำตอบ' };
  const diagnostic = [
    Object.hasOwn(routes, it.route) ? routes[it.route] : '',
    Array.isArray(it.toolCalls) ? it.toolCalls.filter(name => Object.hasOwn(tools, name)).map(name => tools[name]).join(', ') : '',
    Number.isInteger(it.latencyMs) && it.latencyMs >= 0 ? it.latencyMs.toLocaleString('th-TH') + ' มิลลิวินาที' : '',
    Object.hasOwn(reasons, it.fallbackReason) ? reasons[it.fallbackReason] : '',
  ].filter(Boolean).join(' · ');
  return `
    <div class="review-item ${it.marked ? 'is-marked' : ''}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <span style="font-size:12px;color:var(--text-muted)">${escapeHtml(formatLongDate(it.createdAt))}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          ${unans ? '<span class="badge badge-overdue">บอตยังตอบไม่ได้</span>' : '<span class="badge badge-closed">ตอบแล้ว</span>'}
          ${it.marked ? '<span class="badge badge-open">★ ปักหมุดแล้ว</span>' : ''}
        </div>
      </div>
      <strong style="font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(displayQuestion)}</strong>
      ${diagnostic ? `<p style="margin:0;font-size:12px;color:var(--text-muted)">${escapeHtml(diagnostic)}</p>` : ''}
      <details class="orig-details" ${unans ? 'open' : ''}>
        <summary class="orig-summary">
          <span class="orig-summary-main">
            <span class="orig-summary-label">คำตอบของ Case-Bot</span>
            <span class="orig-summary-preview">${escapeHtml(answerPreview)}</span>
          </span>
          <span class="orig-summary-chevron" aria-hidden="true">▾</span>
        </summary>
        <div class="orig-body">${escapeHtml(displayAnswer)}</div>
      </details>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <button class="btn btn-xs btn-star ${it.marked ? 'is-marked' : ''}" type="button" data-review-mark="${escapeHtml(it.id)}" data-marked="${String(!it.marked)}">
          ${it.marked ? '★ เลิกปักหมุด' : '☆ ปักหมุด'}
        </button>
        <button class="btn btn-secondary btn-xs" type="button" data-prefill-review-idx="${idx}">
          + สร้างคำย่อจากคำถามนี้
        </button>
        <button class="btn btn-danger-soft btn-xs" type="button" data-review-clear="${escapeHtml(it.id)}">ลบรายการ</button>
      </div>
    </div>
  `;
}

async function loadReviews(appendBefore = null) {
  const generation = state.accessGeneration;
  const seq = ++state.review.requestSeq;
  const requestedMode = state.review.mode;
  state.review.controller?.abort();
  const controller = new AbortController();
  state.review.controller = controller;
  state.review.loading = true;
  state.review.error = null;
  if (appendBefore) {
    const moreBtn = $('#btn-review-more');
    if (moreBtn) {
      moreBtn.disabled = true;
      moreBtn.textContent = 'กำลังโหลด...';
    }
  } else {
    renderReviewList();
  }
  let appendedInPlace = false;
  try {
    if (requestedMode === 'unanswered') {
      const res = await adminPost('unanswered_review_summary', {
        ...(appendBefore ? { before: appendBefore } : {}),
        limit: 50
      }, '', { signal: controller.signal });
      if (generation !== state.accessGeneration || seq !== state.review.requestSeq) return;
      state.review.summary = res;
      state.review.nextCursor = res.nextCursor || null;
      state.review.loaded = true;
    } else {
      const res = await adminPost('question_review_list', {
        markedOnly: requestedMode === 'marked',
        ...(appendBefore ? { before: appendBefore } : {}),
        limit: 30
      }, '', { signal: controller.signal });
      if (generation !== state.accessGeneration || seq !== state.review.requestSeq) return;
      const incoming = Array.isArray(res.items) ? res.items : [];
      const prevLen = state.review.items.length;
      state.review.items = appendBefore ? [...state.review.items, ...incoming] : incoming;
      state.review.nextCursor = res.nextCursor || null;
      state.review.loaded = true;

      if (appendBefore) {
        const container = $('#review-list-container');
        const existingItems = container?.querySelector('.review-item');
        if (container && existingItems) {
          const newValid = incoming
            .map((item, i) => ({ item, index: prevLen + i }))
            .filter(({ item }) => typeof item?.question === 'string' && item.question.trim() && typeof item.answer === 'string' && item.answer.trim());
          const chunkHtml = newValid.map(({ item, index }) => renderReviewItemHtml(item, index)).join('');
          const moreWrap = $('#review-more-wrap');
          if (chunkHtml) {
            if (moreWrap) moreWrap.insertAdjacentHTML('beforebegin', chunkHtml);
            else container.insertAdjacentHTML('beforeend', chunkHtml);
          }
          if (state.review.nextCursor) {
            const btn = $('#btn-review-more');
            if (btn) {
              btn.disabled = false;
              btn.textContent = 'โหลดรายการก่อนหน้า';
            }
          } else {
            moreWrap?.remove();
          }
          const totalValid = state.review.items.filter(item =>
            typeof item?.question === 'string' && item.question.trim() && typeof item.answer === 'string' && item.answer.trim()
          ).length;
          syncReviewSummaryBadge(totalValid);
          appendedInPlace = true;
        }
      }
    }
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.review.requestSeq) return;
    if (appendBefore) {
      const moreBtn = $('#btn-review-more');
      if (moreBtn) {
        moreBtn.disabled = false;
        moreBtn.textContent = 'โหลดรายการก่อนหน้า';
      }
      toast(err.message || 'โหลดบันทึกคำถามเพิ่มเติมไม่สำเร็จ', 'err');
      appendedInPlace = true;
    } else {
      state.review.error = err.message || 'โหลดบันทึกคำถามไม่สำเร็จ';
    }
  } finally {
    if (generation === state.accessGeneration && seq === state.review.requestSeq) {
      if (state.review.controller === controller) state.review.controller = null;
      state.review.loading = false;
      renderReviewSummaryStrip();
      if (!appendedInPlace) renderReviewList();
    }
  }
}

function syncReviewSummaryBadge(loadedCount) {
  const badge = $('#review-summary-badge');
  if (!badge) return;
  const sumTotal = Number(state.review.summary?.total || 0);
  badge.textContent = state.review.mode === 'all' && sumTotal > loadedCount
    ? `แสดง ${loadedCount.toLocaleString('th-TH')} จาก ${sumTotal.toLocaleString('th-TH')} รายการล่าสุด`
    : `${loadedCount.toLocaleString('th-TH')} รายการ`;
}

function renderReviewSummaryStrip() {
  const strip = $('#review-summary-strip');
  const sum = state.review.summary;
  const navBadge = $('#nav-badge-review');
  if (!sum) {
    if (strip) strip.hidden = true;
    return;
  }
  if (state.review.loaded && state.review.mode !== 'unanswered') {
    const validCount = (state.review.items || []).filter(item =>
      typeof item?.question === 'string' && item.question.trim() && typeof item.answer === 'string' && item.answer.trim()
    ).length;
    syncReviewSummaryBadge(validCount);
  }
  const unansTopics = Array.isArray(sum.items) ? sum.items.filter(x => x.unanswered).length : 0;
  const markedTotal = Array.isArray(sum.items) ? sum.items.reduce((acc, x) => acc + (Number(x.markedCount) || 0), 0) : 0;
  if (navBadge) {
    navBadge.textContent = sum.unansweredCount > 0 ? String(sum.unansweredCount) : '0';
  }
  if (strip) {
    strip.hidden = false;
    strip.innerHTML = `
      <div class="review-stat-card">
        <span>คำถามล่าสุดที่บันทึก</span>
        <strong>${escapeHtml((sum.total ?? 0).toLocaleString('th-TH'))}</strong>
      </div>
      <div class="review-stat-card danger">
        <span>บอตยังตอบไม่ได้</span>
        <strong>${escapeHtml((sum.unansweredCount ?? 0).toLocaleString('th-TH'))} <small style="font-size:12px;font-weight:600">ครั้ง</small></strong>
      </div>
      <div class="review-stat-card warn">
        <span>เรื่องที่รอเติมข้อมูล/คำย่อ</span>
        <strong>${escapeHtml(unansTopics.toLocaleString('th-TH'))} <small style="font-size:12px;font-weight:600">เรื่อง</small></strong>
      </div>
      <div class="review-stat-card">
        <span>ปักหมุดติดตาม</span>
        <strong>${escapeHtml(markedTotal.toLocaleString('th-TH'))}</strong>
      </div>
    `;
  }
}

function renderReviewList() {
  const container = $('#review-list-container');
  $$('[data-review-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.reviewMode === state.review.mode)));

  if (state.review.mode === 'unanswered') {
    const sum = state.review.summary;
    const unans = (sum?.items || []).filter(i => i.unanswered);
    $('#review-summary-badge').textContent = sum ? `ตอบไม่ได้ ${sum.unansweredCount} ครั้ง (${unans.length} เรื่อง)` : 'สรุปคำถามที่ตอบไม่ได้';
    if (state.review.loading && !sum) { container.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><p>กำลังวิเคราะห์คำถามที่ตอบไม่ได้...</p></div>`; return; }
    if (state.review.error) { container.innerHTML = `<div class="empty-state"><div class="form-error-box">${escapeHtml(state.review.error)}</div><button class="btn btn-secondary btn-sm" type="button" data-action="retry-reviews">ลองอีกครั้ง</button></div>`; return; }
    if (!unans.length) {
      container.innerHTML = `<div class="empty-state"><h3>ยังไม่พบคำถามที่ตอบไม่ได้</h3><p>จากบันทึกล่าสุด ${escapeHtml(sum?.total || 0)} รายการ บอตตอบได้ครบถ้วน</p></div>`;
      return;
    }
    container.innerHTML = unans.map((it, idx) => `
      <div class="review-item">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <strong style="font-size:14.5px;overflow-wrap:anywhere">${escapeHtml(it.question)}</strong>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <span class="badge badge-overdue">ตอบไม่ได้ ${escapeHtml(it.unansweredCount)} ครั้ง</span>
            ${it.markedCount > 0 ? `<span class="badge badge-open">★ ปักหมุด ${escapeHtml(it.markedCount)}</span>` : ''}
            <span style="font-size:11.5px;color:var(--text-muted)">${escapeHtml(formatDate(it.latestAt))}</span>
          </div>
        </div>
        <p style="margin:0;font-size:12.5px;color:var(--text-muted);overflow-wrap:anywhere">คำตอบล่าสุด: ${escapeHtml(it.sampleAnswer)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary btn-xs" type="button" data-prefill-summary-idx="${idx}">
            <svg class="icon icon-sm" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
            สร้างคำย่อจากคำถามนี้
          </button>
        </div>
      </div>
    `).join('');
    return;
  }

  const items = (state.review.items || []).map((item, index) => ({ item, index })).filter(({ item }) =>
    typeof item?.question === 'string' && item.question.trim() && typeof item.answer === 'string' && item.answer.trim());
  syncReviewSummaryBadge(items.length);
  if (state.review.loading && !items.length) { container.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><p>กำลังโหลดบันทึกคำถาม...</p></div>`; return; }
  if (state.review.error) { container.innerHTML = `<div class="empty-state"><div class="form-error-box">${escapeHtml(state.review.error)}</div><button class="btn btn-secondary btn-sm" type="button" data-action="retry-reviews">ลองอีกครั้ง</button></div>`; return; }
  if (!items.length) {
    container.innerHTML = `<div class="empty-state"><h3>${state.review.mode === 'marked' ? 'ยังไม่มีคำถามที่ปักหมุดไว้' : 'ยังไม่มีรายการคำถามในระบบ'}</h3><p>${state.review.mode === 'marked' ? 'กดปุ่ม "ปักหมุด" ที่คำถามที่ต้องการติดตามเพื่อรวมไว้ในมุมมองนี้' : 'เมื่อมีคำถามสินค้าหรือคำถามที่บอตยังตอบไม่ได้ในกลุ่ม ระบบจะบันทึกไว้ที่นี่'}</p></div>`;
    return;
  }

  container.innerHTML = items.map(({ item: it, index: idx }) => renderReviewItemHtml(it, idx)).join('') + (state.review.nextCursor ? `
    <div id="review-more-wrap" style="padding:16px;text-align:center;border-top:1px solid var(--border);background:var(--bg-soft)">
      <button id="btn-review-more" class="btn btn-secondary btn-sm" type="button" ${state.review.loading ? 'disabled' : ''}>${state.review.loading ? 'กำลังโหลด...' : 'โหลดรายการก่อนหน้า'}</button>
    </div>` : '');
}

function confirmClearReview(id) {
  const found = (state.review.items || []).find(x => x.id === id);
  openConfirmModal({
    title: 'ลบบันทึกคำถามนี้',
    sub: 'ลบรายการคำถามและคำตอบออกจาก Log การตรวจสอบ',
    message: 'ต้องการลบคำถามและคำตอบรายการนี้ออกจากบันทึกหรือไม่?',
    detail: found ? found.question : '',
    confirmLabel: 'ยืนยันลบรายการ',
    onConfirm: async () => {
      await adminPost('question_review_clear', { id });
      toast('ลบรายการคำถามแล้ว', 'ok');
      await refreshReviewTab();
    }
  });
}
