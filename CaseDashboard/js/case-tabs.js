'use strict';

// ===== Unified Members Hub =====
const MH_SVG = {
  check: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>',
  clock: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
  alert: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  pause: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 15V9M14 15V9"/></svg>',
  spark: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M12 17v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M3 12h4M17 12h4"/></svg>',
  box: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
  search: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  trendDown: '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>'
};

function mhStatusMeta(statusCode) {
  return ({
    active: { cls: 'active', label: 'ซื้อปกติ', svg: MH_SVG.check },
    warning: { cls: 'warning', label: 'เริ่มหาย', svg: MH_SVG.clock },
    overdue: { cls: 'overdue', label: 'หายผิดปกติ', svg: MH_SVG.alert },
    lapsed_1m: { cls: 'lapsed', label: 'ไม่ซื้อนาน', svg: MH_SVG.pause },
    lapsed_2m: { cls: 'lapsed', label: 'ไม่ซื้อนาน 2 ด.+', svg: MH_SVG.pause },
    new_or_sparse: { cls: 'sparse', label: 'ซื้อใหม่/ห่าง', svg: MH_SVG.spark }
  })[statusCode] || { cls: 'sparse', label: 'ติดตามทั่วไป', svg: MH_SVG.spark };
}

const bkkShortDateFormat = thShortDateFormat;

function mhFormatThaiDate(iso) {
  if (!iso || typeof iso !== 'string') return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  const d = m ? new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00+07:00`) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return bkkShortDateFormat.format(d);
}

function mhFormatThaiDateTime(ts) {
  if (!ts) return '—';
  const parsed = Date.parse(ts);
  if (!Number.isFinite(parsed)) return '—';
  return `${bkkDateTimeFormat.format(parsed)} น.`;
}

function mhRenderDotBadge(meta, extraText = '') {
  return `<span class="mh-dot-badge ${meta.cls}">${escapeHtml(extraText || meta.label)}</span>`;
}

function renderMembersAdminSpendToggle() {
  const btn = $('#btn-toggle-admin-spend');
  if (!btn) return;
  const canToggle = isExactAdminUser(state.user);
  btn.hidden = !canToggle;
  if (!canToggle) {
    state.members.showAdminSpend = false;
    btn.setAttribute('aria-pressed', 'false');
    btn.dataset.renderKey = 'hidden';
    return;
  }
  const on = state.members.showAdminSpend === true;
  const nextKey = on ? 'on' : 'off';
  if (btn.dataset.renderKey === nextKey) return;
  btn.dataset.renderKey = nextKey;
  btn.setAttribute('aria-pressed', String(on));
  btn.innerHTML = on
    ? `<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg><span>ซ่อนยอดเงิน (฿)</span>`
    : `<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg><span>แสดงยอดเงิน (฿)</span>`;
}

function toggleAdminSpendVisibility() {
  if (!isExactAdminUser(state.user)) {
    state.members.showAdminSpend = false;
    renderMembersAdminSpendToggle();
    renderMembersList();
    return;
  }
  state.members.showAdminSpend = !state.members.showAdminSpend;
  renderMembersAdminSpendToggle();
  renderMembersList();
  if (!$('#member-detail-drawer').hidden && state.members.detail) {
    renderMemberDrawer(state.members.detail);
  }
  if (!$('#product-bills-modal').hidden && state.members.productBills.open) {
    renderProductBillsModal();
  }
}

function renderMembersCoverageBar() {
  const bar = $('#mh-coverage-bar');
  if (!bar) return;
  const cov = state.members.dataCoverage;
  if (!cov) {
    bar.hidden = true;
    bar.dataset.renderKey = '';
    bar.replaceChildren();
    return;
  }
  const stale = cov.pointsBalanceStale === true || state.members.freshness === 'stale';
  const covKey = `${cov.billsFrom || ''}|${cov.billsTo || ''}|${cov.billsCount || 0}|${cov.pointsHistoryFrom || ''}|${cov.pointsHistoryTo || ''}|${cov.billsSyncedAt || ''}|${cov.pointsBalanceAt || ''}|${stale ? 1 : 0}`;
  if (!bar.hidden && bar.dataset.renderKey === covKey) return;
  bar.dataset.renderKey = covKey;
  const billsRange = cov.billsFrom && cov.billsTo
    ? `${mhFormatThaiDate(cov.billsFrom)} – ${mhFormatThaiDate(cov.billsTo)}`
    : 'ยังไม่มีข้อมูลบิล';
  const ptsRange = cov.pointsHistoryFrom && cov.pointsHistoryTo
    ? `${mhFormatThaiDate(cov.pointsHistoryFrom)} – ${mhFormatThaiDate(cov.pointsHistoryTo)}`
    : 'ยังไม่มีประวัติแต้ม';
  const billsSync = cov.billsSyncedAt ? mhFormatThaiDateTime(cov.billsSyncedAt) : '—';
  const ptsSync = cov.pointsBalanceAt ? mhFormatThaiDateTime(cov.pointsBalanceAt) : '—';
  bar.hidden = false;
  bar.innerHTML = `
    <div class="mh-coverage-items">
      <span class="mh-cov-item">
        <span class="mh-cov-dot" aria-hidden="true"></span>
        <span class="mh-cov-label">ข้อมูลบิล &amp; สินค้า:</span>
        <span class="mh-cov-val">${escapeHtml(billsRange)}</span>
        ${Number(cov.billsCount) > 0 ? `<span class="mh-cov-sub tabular">(${Number(cov.billsCount).toLocaleString('th-TH')} บิล)</span>` : ''}
      </span>
      <span class="mh-cov-item">
        <span class="mh-cov-dot points" aria-hidden="true"></span>
        <span class="mh-cov-label">ประวัติแต้มสะสม:</span>
        <span class="mh-cov-val">${escapeHtml(ptsRange)}</span>
      </span>
    </div>
    <div class="mh-coverage-items">
      <span class="mh-cov-item">
        <span class="mh-cov-label">ซิงก์บิลล่าสุด:</span>
        <span class="mh-cov-val">${escapeHtml(billsSync)}</span>
      </span>
      <span class="mh-cov-item">
        <span class="mh-cov-dot ${stale ? 'stale' : ''}" aria-hidden="true"></span>
        <span class="mh-cov-label">แต้มคงเหลือ:</span>
        <span class="mh-cov-val">${escapeHtml(ptsSync)}</span>
        ${stale ? '<span class="mh-cov-stale-tag">ข้อมูลล่าช้า</span>' : ''}
      </span>
    </div>
  `;
}

function mhTrendMeta(trendTag) {
  return ({
    regular: { cls: 'active', label: 'ซื้อประจำ', svg: MH_SVG.check },
    dropped: { cls: 'overdue', label: 'เคยสั่งแต่หยุดสั่ง', svg: MH_SVG.alert },
    declining: { cls: 'warning', label: 'ยอดลดลง', svg: MH_SVG.trendDown },
    new: { cls: 'sparse', label: 'สินค้าใหม่', svg: MH_SVG.spark }
  })[trendTag] || { cls: 'lapsed', label: 'ทั่วไป', svg: MH_SVG.box };
}

function mhPreorderMeta(status) {
  return ({
    open: { cls: 'preorder', label: 'ค้างรับ', svg: MH_SVG.clock },
    picked_up: { cls: 'active', label: 'รับของแล้ว', svg: MH_SVG.check },
    cancelled: { cls: 'overdue', label: 'ยกเลิก', svg: MH_SVG.alert }
  })[status] || { cls: 'lapsed', label: status || '—', svg: MH_SVG.box };
}

function mhInquiryMeta(status) {
  return ({
    open: { cls: 'warning', label: 'รอหาของ', svg: MH_SVG.search },
    sourced: { cls: 'active', label: 'หาได้แล้ว', svg: MH_SVG.check },
    converted_to_preorder: { cls: 'preorder', label: 'เปลี่ยนเป็นฝากสั่ง', svg: MH_SVG.clock },
    closed: { cls: 'lapsed', label: 'ปิดรายการ', svg: MH_SVG.pause }
  })[status] || { cls: 'lapsed', label: status || '—', svg: MH_SVG.box };
}

function mhRenderPill(meta, extraText = '') {
  return `<span class="mh-status-pill ${meta.cls}">${meta.svg}<span>${escapeHtml(extraText || meta.label)}</span></span>`;
}

function mhFormatPoints(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
  return `${thPointsFormat.format(Number(val))} แต้ม`;
}

function mhFormatBahtFromSatang(satang) {
  if (satang === null || satang === undefined || !Number.isFinite(Number(satang))) return '—';
  return `${thBahtFormat.format(Number(satang) / 100)} บาท`;
}

function mhFormatMomDelta(pct) {
  if (pct === null || pct === undefined || pct === '' || !Number.isFinite(Number(pct))) {
    return { text: 'ไม่มีฐานเดือนก่อน', cls: 'neutral', hasBase: false };
  }
  const num = Number(pct);
  const sign = num > 0 ? '+' : '';
  return {
    text: `${sign}${num.toFixed(1)}%`,
    cls: num > 0 ? 'up' : num < 0 ? 'down' : 'flat',
    hasBase: true
  };
}

function mhRenderMomBadge(pct, prefix = '') {
  const info = mhFormatMomDelta(pct);
  const label = prefix ? `${prefix} ${info.text}` : info.text;
  return `<span class="mh-mom-badge ${info.cls}">${escapeHtml(label)}</span>`;
}

function mhMemberDisplayName(m) {
  return m?.displayName || m?.name || m?.memberLabel || 'สมาชิก';
}

function mhMemberCode(m) {
  return m?.memberCode || m?.code || '—';
}

function mhMemberId(m) {
  return m?.memberId || m?.id || '';
}

function mhCacheSet(map, maxEntries, key, data) {
  if (map.has(key)) map.delete(key);
  map.set(key, { data, fetchedAt: Date.now() });
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

function sanitizeMemberItemsForRole(items) {
  const list = Array.isArray(items) ? items : [];
  if (isExactAdminUser(state.user)) return list;
  return list.map(it => {
    if (!it || typeof it !== 'object' || !Object.hasOwn(it, 'adminMetrics')) return it;
    const { adminMetrics: _drop, ...rest } = it;
    return rest;
  });
}

function sanitizeMemberDetailForRole(detail) {
  if (!detail || typeof detail !== 'object' || isExactAdminUser(state.user)) return detail;
  if (!Object.hasOwn(detail, 'adminSpend')) return detail;
  const { adminSpend: _drop, ...rest } = detail;
  return rest;
}

function applyMembersHubResponse(view, res) {
  if (view === 'preorders') {
    state.members.preorders = Array.isArray(res?.items) ? res.items : [];
  } else if (view === 'inquiries') {
    state.members.inquiries = Array.isArray(res?.items) ? res.items : [];
  } else if (view === 'followup') {
    state.members.followupItems = sanitizeMemberItemsForRole(res?.items);
    if (res?.counts) state.members.counts = res.counts;
    if (Array.isArray(res?.availableCustomerTags)) state.members.availableTags = res.availableCustomerTags;
  } else {
    state.members.items = sanitizeMemberItemsForRole(res?.items);
    if (res?.counts) state.members.counts = res.counts;
    if (Array.isArray(res?.availableCustomerTags)) state.members.availableTags = res.availableCustomerTags;
    if (Number.isFinite(res?.counts?.all)) state.members.allTotal = res.counts.all;
    else state.members.allTotal = Number(res?.total ?? state.members.items.length);
  }
  state.members.total = Number(res?.total ?? 0);
  state.members.nextOffset = Number.isSafeInteger(res?.nextOffset) ? res.nextOffset : null;
  if (res?.lastSyncedAt) state.members.lastSyncedAt = res.lastSyncedAt;
  if (res?.freshness) state.members.freshness = res.freshness;
  if (res?.dataCoverage) state.members.dataCoverage = res.dataCoverage;
  state.members.loaded = true;
  state.members.loadedView = state.members.view;
}

function syncChurnBarControls() {
  const churnBar = $('#mh-admin-churn-bar');
  const toggleBtn = $('#btn-mh-toggle-churn');
  const countBadge = $('#mh-churn-count');
  if (!churnBar) return;
  const showChurn = isExactAdminUser(state.user) && state.members.view === 'all';
  if (!showChurn) {
    churnBar.hidden = true;
    churnBar.replaceChildren();
    if (toggleBtn) {
      toggleBtn.hidden = true;
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.classList.remove('is-active');
    }
    if (countBadge) {
      countBadge.hidden = true;
      countBadge.textContent = '0';
    }
    return;
  }
  const minBaht = state.members.minMonthlyBaht;
  const minDays = state.members.minDaysAbsent;
  const activeCount = (minBaht != null ? 1 : 0) + (minDays != null ? 1 : 0);
  const expanded = Boolean(state.members.churnBarOpen || activeCount > 0);
  if (toggleBtn) {
    toggleBtn.hidden = false;
    toggleBtn.setAttribute('aria-expanded', String(expanded));
    toggleBtn.classList.toggle('is-active', activeCount > 0);
  }
  if (countBadge) {
    countBadge.textContent = String(activeCount);
    countBadge.hidden = activeCount === 0;
  }
  churnBar.hidden = !expanded;
  if (!churnBar.querySelector('#mh-min-baht-input')) {
    churnBar.innerHTML = `
      <span class="mh-admin-churn-label">ยอดซื้อสูง / เสี่ยงหาย (ADMIN)</span>
      <div class="mh-admin-churn-presets" role="group" aria-label="ตัวกรองยอดซื้อเฉลี่ยต่อเดือน">
        <button class="mh-chip" type="button" data-mh-min-baht="" aria-pressed="true">ทั้งหมด</button>
        <button class="mh-chip" type="button" data-mh-min-baht="20000" aria-pressed="false">≥ ฿20,000/เดือน</button>
        <button class="mh-chip" type="button" data-mh-min-baht="50000" aria-pressed="false">≥ ฿50,000/เดือน</button>
        <button class="mh-chip mh-chip-danger" type="button" data-mh-min-days="30" aria-pressed="false">หาย ≥ 30 วัน</button>
      </div>
      <div class="mh-admin-churn-inputs">
        <label class="mh-admin-num-field">
          <span>ขั้นต่ำ/เดือน (฿)</span>
          <input id="mh-min-baht-input" class="mh-admin-num-input" type="number" min="1" max="100000000" step="1000" inputmode="numeric" placeholder="เช่น 20000" aria-label="ยอดซื้อเฉลี่ยต่อเดือนขั้นต่ำ (บาท)">
        </label>
        <label class="mh-admin-num-field">
          <span>หายอย่างน้อย (วัน)</span>
          <input id="mh-min-days-input" class="mh-admin-num-input days" type="number" min="1" max="3650" step="1" inputmode="numeric" placeholder="เช่น ≥ 30" aria-label="จำนวนวันที่ไม่ซื้ออย่างน้อย (วัน)">
        </label>
        <button class="btn btn-ghost btn-xs" type="button" data-mh-churn-reset="1" hidden>ล้างตัวกรองยอดสูง</button>
      </div>
    `;
  }
  churnBar.querySelectorAll('[data-mh-min-baht]').forEach(btn => {
    const raw = btn.dataset.mhMinBaht;
    const target = raw ? Number(raw) : null;
    const pressed = target === null ? minBaht == null : minBaht === target;
    btn.setAttribute('aria-pressed', String(pressed));
  });
  const daysBtn = churnBar.querySelector('[data-mh-min-days="30"]');
  if (daysBtn) daysBtn.setAttribute('aria-pressed', String(minDays === 30));
  const bahtInp = churnBar.querySelector('#mh-min-baht-input');
  if (bahtInp && document.activeElement !== bahtInp) {
    bahtInp.value = minBaht != null ? String(minBaht) : '';
  }
  const daysInp = churnBar.querySelector('#mh-min-days-input');
  if (daysInp && document.activeElement !== daysInp) {
    daysInp.value = minDays != null ? String(minDays) : '';
  }
  const resetBtn = churnBar.querySelector('[data-mh-churn-reset]');
  if (resetBtn) resetBtn.hidden = minBaht == null && minDays == null;
}

function renderMembersToolbar() {
  const view = state.members.view;
  const chipsHost = $('#mh-filter-chips');
  const tagSel = $('#member-tag-filter');
  const mobileSortSel = $('#mh-mobile-sort');
  const searchInp = $('#member-search');
  const clearBtn = $('#member-search-clear');
  if (clearBtn) clearBtn.hidden = !state.members.query;

  if (mobileSortSel) {
    mobileSortSel.parentElement.hidden = view !== 'all';
    if (view === 'all') {
      const cur = `${state.members.sortBy || 'default'}:${state.members.sortDir || 'asc'}`;
      const valid = [...mobileSortSel.options].some(o => o.value === cur);
      mobileSortSel.value = valid ? cur : 'default:asc';
    }
  }

  if (view === 'all') {
    if (searchInp) searchInp.placeholder = 'ค้นหาชื่อสมาชิก ชื่อร้าน ชื่อเล่น หรือรหัสสมาชิก...';
    if (tagSel) {
      tagSel.hidden = false;
      const tags = [...new Set(['Baker', 'Re-seller', ...(state.members.availableTags || [])])];
      const prev = state.members.customerTag || 'all';
      tagSel.innerHTML = '<option value="all">ทุกกลุ่มลูกค้า</option>' +
        tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
      tagSel.value = tags.includes(prev) ? prev : 'all';
    }
    if (chipsHost) {
      const counts = state.members.counts || {};
      const defs = [
        { id: 'all', label: 'ทั้งหมด', count: counts.all },
        { id: 'active', label: 'ซื้อปกติ', count: counts.active },
        { id: 'warning', label: 'เริ่มหาย', count: counts.warning },
        { id: 'overdue', label: 'หายผิดปกติ', count: counts.overdue, danger: true },
        { id: 'lapsed', label: 'ไม่ซื้อนาน', count: (counts.lapsed_1m ?? 0) + (counts.lapsed_2m ?? 0) || undefined },
        { id: 'has_preorder', label: 'มีฝากสั่ง', count: counts.withPreorder },
        { id: 'has_inquiry', label: 'เคยถามหา', count: counts.withInquiry }
      ];
      chipsHost.hidden = false;
      chipsHost.innerHTML = defs.map(d => `
        <button class="mh-chip ${d.danger ? 'mh-chip-danger' : ''}" type="button" data-mh-status-chip="${d.id}" aria-pressed="${String(state.members.statusTag === d.id)}">
          <span>${d.label}</span>
          ${Number.isFinite(d.count) ? `<span class="tabular" style="opacity:.75">${Number(d.count).toLocaleString('th-TH')}</span>` : ''}
        </button>
      `).join('');
    }
  } else if (view === 'preorders') {
    if (searchInp) searchInp.placeholder = 'ค้นหารหัสฝากสั่ง ชื่อลูกค้า ชื่อสินค้า หรือรหัส SKU...';
    if (tagSel) tagSel.hidden = true;
    if (chipsHost) {
      const defs = [
        { id: 'open', label: 'ค้างรับ' },
        { id: 'closed', label: 'รับของแล้ว / ยกเลิก' },
        { id: 'all', label: 'ทั้งหมด' }
      ];
      chipsHost.hidden = false;
      chipsHost.innerHTML = defs.map(d => `
        <button class="mh-chip" type="button" data-mh-preorder-chip="${d.id}" aria-pressed="${String(state.members.preorderStatus === d.id)}">${d.label}</button>
      `).join('');
    }
  } else if (view === 'inquiries') {
    if (searchInp) searchInp.placeholder = 'ค้นหาสินค้าที่ถามหา สเปค ชื่อลูกค้า หรือหมายเหตุ...';
    if (tagSel) tagSel.hidden = true;
    if (chipsHost) {
      const defs = [
        { id: 'all', label: 'ทั้งหมด' },
        { id: 'open', label: 'รอหาของ' },
        { id: 'sourced', label: 'หาได้แล้ว' },
        { id: 'converted_to_preorder', label: 'เปลี่ยนเป็นฝากสั่ง' },
        { id: 'closed', label: 'ปิดรายการ' }
      ];
      chipsHost.hidden = false;
      chipsHost.innerHTML = defs.map(d => `
        <button class="mh-chip" type="button" data-mh-inquiry-chip="${d.id}" aria-pressed="${String(state.members.inquiryStatus === d.id)}">${d.label}</button>
      `).join('');
    }
  } else if (view === 'followup') {
    if (searchInp) searchInp.placeholder = 'กรองรายชื่อลูกค้าที่ต้องติดตาม...';
    if (tagSel) tagSel.hidden = true;
    if (chipsHost) {
      chipsHost.hidden = true;
      chipsHost.replaceChildren();
    }
  }

  syncChurnBarControls();
}

async function loadMembersTab({ resetOffset = false, forceRefresh = false } = {}) {
  if (!isDashboardStaff(state.user)) return;
  if (resetOffset) state.members.offset = 0;
  const view = state.members.view;
  const st = state.members.statusTag || 'all';
  let endpoint = CASEBOT_MEMBERS_HUB_URL;
  let endpointKey = 'members-hub';
  let payload;
  if (view === 'inquiries') {
    endpoint = CASEBOT_MEMBER_INQUIRIES_URL;
    endpointKey = 'member-inquiries';
    payload = {
      action: 'list',
      status: state.members.inquiryStatus || 'all',
      query: (state.members.query || '').trim() || undefined,
      limit: MEMBERS_PAGE_SIZE,
      offset: state.members.offset
    };
  } else if (view === 'preorders') {
    payload = {
      view: 'preorders',
      query: (state.members.query || '').trim(),
      preorderStatus: state.members.preorderStatus || 'open',
      limit: MEMBERS_PAGE_SIZE,
      offset: state.members.offset
    };
  } else if (view === 'followup') {
    payload = {
      view: 'followup',
      query: (state.members.query || '').trim(),
      limit: MEMBERS_PAGE_SIZE,
      offset: state.members.offset
    };
  } else {
    payload = {
      view: 'members',
      query: (state.members.query || '').trim(),
      statusTag: st === 'has_preorder' || st === 'has_inquiry' ? 'all' : st,
      customerTag: state.members.customerTag && state.members.customerTag !== 'all' ? state.members.customerTag : '',
      hasPreorder: st === 'has_preorder' ? true : null,
      hasInquiry: st === 'has_inquiry' ? true : null,
      sortBy: state.members.sortBy || 'default',
      sortDir: state.members.sortDir || 'asc',
      limit: MEMBERS_PAGE_SIZE,
      offset: state.members.offset
    };
    if (isExactAdminUser(state.user)) {
      const minBaht = Number(state.members.minMonthlyBaht);
      const minDays = Number(state.members.minDaysAbsent);
      if (Number.isFinite(minBaht) && minBaht >= 1) {
        payload.minMonthlyBaht = Math.min(100000000, Math.round(minBaht));
      }
      if (Number.isFinite(minDays) && minDays >= 1) {
        payload.minDaysAbsent = Math.min(3650, Math.round(minDays));
      }
    }
    state.members.lastFetchedChurnKey = `${payload.minMonthlyBaht ?? ''}|${payload.minDaysAbsent ?? ''}`;
  }

  const cacheKey = `${endpointKey}:${JSON.stringify(payload)}`;
  if (forceRefresh) {
    invalidateMembersCaches();
  }
  const container = $('#members-list-container');
  const cached = !forceRefresh ? memberHubCache.get(cacheKey) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAge < MEMBERS_HUB_CACHE_TTL_MS) {
    applyMembersHubResponse(view, cached.data);
    state.members.loading = false;
    state.members.error = null;
    container?.classList.remove('is-refreshing');
    container?.removeAttribute('aria-busy');
    renderMembersToolbar();
    renderMembersList();
    if (cacheAge < MEMBERS_HUB_REVALIDATE_MS) return;
  }

  const generation = state.accessGeneration;
  const reqSeq = ++state.members.requestSeq;
  state.members.hubController?.abort();
  const controller = new AbortController();
  state.members.hubController = controller;
  const silentBg = Boolean(cached && cacheAge < MEMBERS_HUB_CACHE_TTL_MS);
  const canDimExisting = !silentBg && state.members.loadedView === view
    && Boolean(container && container.children.length && !container.querySelector('.mh-skeleton-wrap'));
  if (!silentBg) {
    state.members.loading = true;
    state.members.error = null;
    if (canDimExisting) {
      container.classList.add('is-refreshing');
      container.setAttribute('aria-busy', 'true');
      renderMembersToolbar();
    } else {
      state.members.loadedView = null;
      container?.classList.remove('is-refreshing');
      container?.removeAttribute('aria-busy');
      renderMembersToolbar();
      renderMembersList();
    }
  }

  try {
    const networkPayload = forceRefresh && endpointKey === 'members-hub'
      ? { ...payload, forceRefresh: true }
      : payload;
    const res = await membersHubPost(endpoint, endpointKey, networkPayload, { controller });
    if (generation !== state.accessGeneration || reqSeq !== state.members.requestSeq) return;
    mhCacheSet(memberHubCache, 50, cacheKey, res);
    applyMembersHubResponse(view, res);
    state.members.error = null;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!silentBg && generation === state.accessGeneration && reqSeq === state.members.requestSeq) {
      state.members.error = err?.message || 'โหลดข้อมูลสมาชิกไม่สำเร็จ';
    }
  } finally {
    if (generation === state.accessGeneration && reqSeq === state.members.requestSeq) {
      state.members.loading = false;
      container?.classList.remove('is-refreshing');
      container?.removeAttribute('aria-busy');
      renderMembersToolbar();
      renderMembersList();
    }
  }
}

function mhSortIcon(colKey) {
  const active = state.members.sortBy === colKey;
  if (!active) {
    return '<svg class="icon icon-sm" style="opacity:.45" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
  }
  return state.members.sortDir === 'desc'
    ? '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>'
    : '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
}

const MH_FUNNEL_SVG = '<svg class="icon icon-sm" style="width:13px;height:13px" viewBox="0 0 24 24" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>';
const MH_CHECK_SVG = '<svg class="icon icon-sm" style="width:13px;height:13px" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

function mhRenderColPopover(col) {
  if (state.members.openHeaderFilter !== col) return '';
  const st = state.members.statusTag || 'all';
  const ct = state.members.customerTag || 'all';
  const sb = state.members.sortBy || 'default';
  const sd = state.members.sortDir || 'asc';

  if (col === 'member') {
    const statuses = [
      { id: 'all', label: 'ทุกสถานะ' },
      { id: 'active', label: 'ซื้อปกติ' },
      { id: 'warning', label: 'เริ่มหาย' },
      { id: 'overdue', label: 'หายผิดปกติ' },
      { id: 'lapsed', label: 'ไม่ซื้อนาน' },
      { id: 'new_or_sparse', label: 'ซื้อใหม่/ห่าง' }
    ];
    const tags = [...new Set(['Baker', 'Re-seller', ...(state.members.availableTags || [])])];
    return `
      <div class="mh-col-popover" role="menu" aria-label="ตัวกรองสมาชิกและสถานะ">
        <div class="mh-pop-title">กรองสถานะลูกค้า</div>
        ${statuses.map(s => `<button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(st === s.id)}" data-mh-pop-status="${s.id}"><span>${s.label}</span>${st === s.id ? MH_CHECK_SVG : ''}</button>`).join('')}
        <div class="mh-pop-divider"></div>
        <div class="mh-pop-title">กรองกลุ่มลูกค้า</div>
        <button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(ct === 'all')}" data-mh-pop-tag="all"><span>ทุกกลุ่มลูกค้า</span>${ct === 'all' ? MH_CHECK_SVG : ''}</button>
        ${tags.map(t => `<button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(ct === t)}" data-mh-pop-tag="${escapeHtml(t)}"><span>${escapeHtml(t)}</span>${ct === t ? MH_CHECK_SVG : ''}</button>`).join('')}
      </div>
    `;
  }

  if (col === 'cadence') {
    const sorts = [
      { by: 'days_absent', dir: 'desc', label: 'เรียง: หายไปนานสุดก่อน' },
      { by: 'last_purchase', dir: 'desc', label: 'เรียง: ซื้อล่าสุด (ใหม่ → เก่า)' },
      { by: 'status', dir: 'asc', label: 'เรียง: ความเร่งด่วนสถานะ' },
      { by: 'default', dir: 'asc', label: 'ค่าเริ่มต้น' }
    ];
    const quicks = [
      { id: 'dropped_sku', label: 'เคยสั่งแต่หยุดสั่งสินค้า' },
      { id: 'overdue', label: 'เฉพาะหายผิดปกติ' },
      { id: 'warning', label: 'เฉพาะเริ่มหาย' },
      { id: 'all', label: 'แสดงทั้งหมด' }
    ];
    return `
      <div class="mh-col-popover" role="menu" aria-label="เรียงและกรองจังหวะการซื้อ">
        <div class="mh-pop-title">จัดเรียงจังหวะการซื้อ</div>
        ${sorts.map(s => {
          const active = sb === s.by && (s.by === 'default' || sd === s.dir);
          return `<button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(active)}" data-mh-pop-sort="${s.by}:${s.dir}"><span>${s.label}</span>${active ? MH_CHECK_SVG : ''}</button>`;
        }).join('')}
        <div class="mh-pop-divider"></div>
        <div class="mh-pop-title">กรองความเคลื่อนไหว</div>
        ${quicks.map(q => `<button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(st === q.id)}" data-mh-pop-status="${q.id}"><span>${q.label}</span>${st === q.id ? MH_CHECK_SVG : ''}</button>`).join('')}
      </div>
    `;
  }

  if (col === 'actions') {
    return `
      <div class="mh-col-popover align-right" role="menu" aria-label="ตัวกรองรายการค้างจัดการ">
        <div class="mh-pop-title">ตัวกรองรายการติดตาม</div>
        <button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(st === 'has_preorder')}" data-mh-pop-status="has_preorder"><span>เฉพาะมีฝากสั่ง</span>${st === 'has_preorder' ? MH_CHECK_SVG : ''}</button>
        <button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(st === 'has_inquiry')}" data-mh-pop-status="has_inquiry"><span>เฉพาะมีสินค้าถามหา</span>${st === 'has_inquiry' ? MH_CHECK_SVG : ''}</button>
        <button class="mh-pop-opt" type="button" role="menuitemradio" aria-checked="${String(sb === 'pending_actions')}" data-mh-pop-sort="pending_actions:desc"><span>เรียง: มีงานค้างจัดการขึ้นก่อน</span>${sb === 'pending_actions' ? MH_CHECK_SVG : ''}</button>
        <div class="mh-pop-divider"></div>
        <button class="mh-pop-opt" type="button" data-mh-pop-reset="1"><span>ล้างตัวกรอง &amp; การเรียงทั้งหมด</span></button>
      </div>
    `;
  }
  return '';
}

function mhRenderDesktopHeader(showAdminMetrics = false) {
  const st = state.members.statusTag || 'all';
  const ct = state.members.customerTag || 'all';
  const sb = state.members.sortBy || 'default';
  const memberFiltered = ['active', 'warning', 'overdue', 'lapsed', 'new_or_sparse'].includes(st) || (ct && ct !== 'all');
  const cadenceFiltered = st === 'dropped_sku' || ['days_absent', 'last_purchase', 'status'].includes(sb);
  const actionsFiltered = ['has_preorder', 'has_inquiry'].includes(st) || sb === 'pending_actions';
  return `
    <thead>
      <tr>
        <th>
          <div class="mh-th-inner">
            <button class="mh-th-sort-btn" type="button" data-mh-sort="name" data-active="${String(sb === 'name')}">
              <span>สมาชิก / ร้าน / สถานะ</span>
              ${mhSortIcon('name')}
            </button>
            <button class="mh-th-filter-btn" type="button" data-mh-col-filter="member" data-filtered="${String(memberFiltered)}" aria-expanded="${String(state.members.openHeaderFilter === 'member')}" aria-label="กรองสมาชิกและสถานะ">
              ${MH_FUNNEL_SVG}
            </button>
          </div>
          ${mhRenderColPopover('member')}
        </th>
        <th>
          <div class="mh-th-inner">
            <button class="mh-th-sort-btn" type="button" data-mh-sort="days_absent" data-active="${String(['days_absent', 'last_purchase', 'status'].includes(sb))}">
              <span>จังหวะการซื้อ &amp; ความเคลื่อนไหว</span>
              ${mhSortIcon(sb === 'last_purchase' || sb === 'status' ? sb : 'days_absent')}
            </button>
            <button class="mh-th-filter-btn" type="button" data-mh-col-filter="cadence" data-filtered="${String(cadenceFiltered)}" aria-expanded="${String(state.members.openHeaderFilter === 'cadence')}" aria-label="เรียงและกรองจังหวะการซื้อ">
              ${MH_FUNNEL_SVG}
            </button>
          </div>
          ${mhRenderColPopover('cadence')}
        </th>
        <th class="num">
          <div class="mh-th-inner">
            <button class="mh-th-sort-btn" type="button" data-mh-sort="points" data-active="${String(sb === 'points')}">
              <span>แต้มคงเหลือ</span>
              ${mhSortIcon('points')}
            </button>
          </div>
        </th>
        ${showAdminMetrics ? '<th class="num"><span>ยอดซื้อเฉลี่ย / เดือนนี้ (ADMIN)</span></th>' : ''}
        <th class="num">
          <div class="mh-th-inner">
            <button class="mh-th-sort-btn" type="button" data-mh-sort="pending_actions" data-active="${String(sb === 'pending_actions')}">
              <span>จัดการ</span>
              ${mhSortIcon('pending_actions')}
            </button>
            <button class="mh-th-filter-btn" type="button" data-mh-col-filter="actions" data-filtered="${String(actionsFiltered)}" aria-expanded="${String(state.members.openHeaderFilter === 'actions')}" aria-label="กรองรายการจัดการ">
              ${MH_FUNNEL_SVG}
            </button>
          </div>
          ${mhRenderColPopover('actions')}
        </th>
      </tr>
    </thead>
  `;
}

function syncMembersHeaderPopover() {
  const container = $('#members-list-container');
  if (!container) return;
  container.querySelectorAll('.mh-col-popover').forEach(el => el.remove());
  const openCol = state.members.openHeaderFilter;
  container.querySelectorAll('[data-mh-col-filter]').forEach(btn => {
    btn.setAttribute('aria-expanded', String(btn.dataset.mhColFilter === openCol));
  });
  if (!openCol) return;
  const btn = container.querySelector(`[data-mh-col-filter="${openCol}"]`);
  const th = btn?.closest('th');
  if (!th) return;
  const popHtml = mhRenderColPopover(openCol);
  if (popHtml) th.insertAdjacentHTML('beforeend', popHtml);
}

function updateMembersLiveStatus(text) {
  const el = $('#members-live-status');
  if (el && el.textContent !== text) el.textContent = text;
}

function renderMembersList() {
  const container = $('#members-list-container');
  if (!container) return;
  if (!state.members.loading) {
    container.classList.remove('is-refreshing');
    container.removeAttribute('aria-busy');
  }

  renderMembersAdminSpendToggle();
  renderMembersCoverageBar();

  $$('[data-member-view]').forEach(b => {
    b.setAttribute('aria-selected', String(b.dataset.memberView === state.members.view));
  });

  const counts = state.members.counts || {};
  if ($('#mh-tab-badge-all')) $('#mh-tab-badge-all').textContent = Number(counts.all ?? state.members.allTotal ?? state.members.items.length ?? 0).toLocaleString('th-TH');
  if ($('#mh-tab-badge-preorders')) $('#mh-tab-badge-preorders').textContent = Number(counts.withPreorder ?? (state.members.preorders || []).filter(p => p.status === 'open').length).toLocaleString('th-TH');
  if ($('#mh-tab-badge-inquiries')) $('#mh-tab-badge-inquiries').textContent = Number(counts.withInquiry ?? (state.members.inquiries || []).filter(i => i.status === 'open' || i.status === 'sourced').length).toLocaleString('th-TH');
  if ($('#mh-tab-badge-followup')) $('#mh-tab-badge-followup').textContent = Number(counts.followup ?? (state.members.followupItems || []).length).toLocaleString('th-TH');

  const navBadge = $('#nav-badge-members');
  if (navBadge) {
    const urgent = Number(counts.followup ?? 0);
    navBadge.textContent = state.members.loaded ? String(urgent > 0 ? urgent : (counts.all ?? state.members.items.length ?? 0)) : '';
  }

  const syncNote = $('#members-sync-note');
  if (syncNote) {
    syncNote.hidden = true;
    syncNote.textContent = '';
  }

  const pag = $('#members-pagination');
  if (pag) pag.hidden = true;

  if (state.members.loading && state.members.loadedView !== state.members.view) {
    container.innerHTML = `<div class="mh-skeleton-wrap" aria-busy="true" aria-label="กำลังโหลดข้อมูลสมาชิก"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>`;
    return;
  }
  if (state.members.error) {
    container.innerHTML = `<div class="empty-state"><div class="form-error-box">${escapeHtml(state.members.error)}</div><button class="btn btn-secondary mh-btn-touch" type="button" data-action="retry-members">ลองอีกครั้ง</button></div>`;
    updateMembersLiveStatus(state.members.error);
    return;
  }

  const view = state.members.view;
  const canManagePre = hasAdminRole(state.user);
  const showAdminMetrics = isExactAdminUser(state.user) && state.members.showAdminSpend === true;
  const renderCardAdminMetrics = (m) => {
    if (!showAdminMetrics) return '';
    const am = m?.adminMetrics && typeof m.adminMetrics === 'object' ? m.adminMetrics : null;
    if (!am) return '';
    return `
      <div class="mh-admin-metrics-card" data-admin-metrics-card="1">
        <div class="mh-card-stat">
          <span>เฉลี่ย/เดือน</span>
          <strong>${escapeHtml(mhFormatBahtFromSatang(am.avgMonthlyNetSatang90d))}</strong>
        </div>
        <div class="mh-card-stat">
          <span>เดือนนี้</span>
          <strong>${escapeHtml(mhFormatBahtFromSatang(am.currentMonthNetSatang))}</strong>
        </div>
        <div class="mh-card-stat" style="grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <span>MoM %</span>
          ${mhRenderMomBadge(am.momMtdDeltaPct)}
        </div>
      </div>
    `;
  };

  if (view === 'preorders') {
    const list = state.members.preorders || [];
    $('#members-count-badge').textContent = `${Number(state.members.total || list.length).toLocaleString('th-TH')} รายการ`;
    if (!list.length) {
      container.innerHTML = `<div class="empty-state"><h3>ยังไม่มีรายการฝากสั่งในมุมมองนี้</h3><p>กดปุ่ม "+ บันทึกฝากสั่ง" หรือเลือกแท็บ "สินค้าที่ลูกค้าถามหา" เพื่อดูคำขอสินค้า</p></div>`;
      return;
    }
    container.innerHTML = `<div class="mh-list-stack">` + list.map(po => {
      const qty = [po.quantity, po.unit].filter(Boolean).join(' ');
      const isOpen = po.status === 'open';
      const meta = mhPreorderMeta(po.status);
      return `
        <article class="mh-item-card">
          <div class="mh-item-top">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span class="code-pill tabular">${escapeHtml(po.code)}</span>
              ${mhRenderPill(meta)}
              <strong>${escapeHtml(po.memberName || po.memberLabel || 'สมาชิก')}</strong>
              ${po.memberCode ? `<span class="tabular" style="font-size:12.5px;color:var(--text-muted)">(${escapeHtml(po.memberCode)})</span>` : ''}
            </div>
            <div class="mh-item-actions">
              <button class="btn btn-secondary mh-btn-touch" type="button" data-open-member="${escapeHtml(po.memberId)}">ดูรายละเอียด</button>
              ${isOpen && canManagePre ? `<button class="btn btn-emerald mh-btn-touch" type="button" data-close-preorder="${escapeHtml(po.code)}">รับของแล้ว</button>` : ''}
            </div>
          </div>
          <div style="font-size:14.5px;font-weight:700;color:var(--text)">
            ${escapeHtml(po.itemName)}${qty ? ` · <span class="tabular">${escapeHtml(qty)}</span>` : ''}
            ${po.sku ? `<span class="code-pill tabular" style="margin-left:6px">${escapeHtml(po.sku)}</span>` : ''}
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);display:flex;gap:14px;flex-wrap:wrap">
            <span class="tabular">สั่งเมื่อ: ${escapeHtml(formatDate(po.orderedAt))}</span>
            ${isOpen && po.nextRemindAt ? `<span class="tabular">แจ้งเตือนรอบถัดไป: ${escapeHtml(formatDate(po.nextRemindAt))} น.</span>` : ''}
            ${po.note ? `<span>หมายเหตุ: ${escapeHtml(po.note)}</span>` : ''}
          </div>
        </article>
      `;
    }).join('') + `</div>`;
  } else if (view === 'inquiries') {
    const list = state.members.inquiries || [];
    $('#members-count-badge').textContent = `${Number(state.members.total || list.length).toLocaleString('th-TH')} รายการ`;
    if (!list.length) {
      container.innerHTML = `<div class="empty-state"><h3>ยังไม่มีรายการสินค้าที่ลูกค้าถามหา</h3><p>กดปุ่ม "+ บันทึกสินค้าถามหา" เพื่อบันทึกสินค้าที่ยังไม่มีในร้าน</p></div>`;
      return;
    }
    container.innerHTML = `<div class="mh-list-stack">` + list.map(iq => {
      const meta = mhInquiryMeta(iq.status);
      const isActionable = iq.status === 'open' || iq.status === 'sourced';
      return `
        <article class="mh-item-card">
          <div class="mh-item-top">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${mhRenderPill(meta)}
              <strong>${escapeHtml(iq.itemName)}</strong>
              ${iq.qtyNote ? `<span class="mh-tag-pill tabular">${escapeHtml(iq.qtyNote)}</span>` : ''}
            </div>
            <div class="mh-item-actions">
              <button class="btn btn-secondary mh-btn-touch" type="button" data-open-member="${escapeHtml(iq.memberId)}">ดูรายละเอียดลูกค้า</button>
              ${iq.status === 'open' ? `<button class="btn btn-emerald mh-btn-touch" type="button" data-inq-action="sourced" data-inq-id="${escapeHtml(iq.id)}">หาได้แล้ว</button>` : ''}
              ${isActionable ? `<button class="btn btn-primary mh-btn-touch" type="button" data-inq-action="convert_to_preorder" data-inq-id="${escapeHtml(iq.id)}">เปลี่ยนเป็นฝากสั่ง</button>` : ''}
              ${isActionable ? `<button class="btn btn-ghost mh-btn-touch" type="button" data-inq-action="close" data-inq-id="${escapeHtml(iq.id)}">ปิดรายการ</button>` : ''}
            </div>
          </div>
          <div style="font-size:13px;color:var(--text-secondary);display:flex;gap:12px;flex-wrap:wrap">
            <span>ลูกค้า: <b>${escapeHtml(iq.memberName || iq.memberLabel || '—')}</b>${iq.memberCode ? ` <span class="tabular">(${escapeHtml(iq.memberCode)})</span>` : ''}</span>
            ${iq.specNote ? `<span>สเปค: ${escapeHtml(iq.specNote)}</span>` : ''}
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);display:flex;gap:14px;flex-wrap:wrap">
            <span class="tabular">อัปเดตล่าสุด: ${escapeHtml(formatDate(iq.updatedAt || iq.createdAt))}</span>
            ${iq.notes ? `<span>หมายเหตุ: ${escapeHtml(iq.notes)}</span>` : ''}
          </div>
        </article>
      `;
    }).join('') + `</div>`;
  } else if (view === 'followup') {
    const list = state.members.followupItems || [];
    $('#members-count-badge').textContent = `${Number(state.members.total || list.length).toLocaleString('th-TH')} ราย`;
    const overdueCount = counts.overdue ?? list.filter(m => m.cadence?.statusCode === 'overdue').length;
    const warningCount = counts.warning ?? list.filter(m => m.cadence?.statusCode === 'warning').length;
    const droppedCount = counts.droppedSku ?? list.filter(m => m.hasDroppedSku).length;
    const stripHtml = `
      <div class="mh-followup-strip">
        <div class="mh-summary-tile danger"><span>หายผิดปกติ (เร่งด่วน)</span><strong>${Number(overdueCount).toLocaleString('th-TH')} ราย</strong></div>
        <div class="mh-summary-tile warn"><span>เริ่มหาย (ควรทักทาย)</span><strong>${Number(warningCount).toLocaleString('th-TH')} ราย</strong></div>
        <div class="mh-summary-tile"><span>เคยสั่งแต่หยุดสั่งสินค้า</span><strong>${Number(droppedCount).toLocaleString('th-TH')} ราย</strong></div>
      </div>
    `;
    if (!list.length) {
      container.innerHTML = stripHtml + `<div class="empty-state"><h3>ยังไม่มีลูกค้าที่ต้องติดตามเร่งด่วน</h3><p>ลูกค้าประจำทุกรายยังซื้อตามรอบปกติ</p></div>`;
      return;
    }
    container.innerHTML = stripHtml + `<div class="mh-list-stack">` + list.map(m => {
      const id = mhMemberId(m);
      const name = mhMemberDisplayName(m);
      const code = mhMemberCode(m);
      const cad = m.cadence || {};
      const meta = mhStatusMeta(cad.statusCode);
      const urgentCls = cad.statusCode === 'overdue' ? 'urgent' : cad.statusCode === 'warning' ? 'warning' : '';
      const droppedPreview = Array.isArray(m.droppedSkusPreview) ? m.droppedSkusPreview : [];
      const droppedText = droppedPreview.length
        ? `เคยสั่งแต่หยุดสั่ง: ${droppedPreview.map(p => p.productName).filter(Boolean).join(', ')}`
        : '';
      return `
        <article class="mh-item-card ${urgentCls}">
          <div class="mh-item-top">
            <div style="min-width:0">
              <div class="mh-member-head">
                <span class="mh-member-name">${escapeHtml(name)}</span>
                ${mhRenderPill(meta)}
                ${(m.customerTags || []).map(t => `<span class="mh-tag-pill">${escapeHtml(t)}</span>`).join('')}
              </div>
              <div class="mh-member-meta">
                <span class="code-pill tabular">${escapeHtml(code)}</span>
                ${m.storeName ? `<span>${escapeHtml(m.storeName)}</span>` : ''}
                <span class="tabular">แต้มคงเหลือ: <b>${escapeHtml(mhFormatPoints(m.pointsBalance))}</b></span>
              </div>
            </div>
            <div class="mh-item-actions">
              <button class="btn btn-primary mh-btn-touch" type="button" data-open-member="${escapeHtml(id)}">ดูรายละเอียด</button>
            </div>
          </div>
          <div style="font-size:13.5px;font-weight:700;color:var(--text)">${escapeHtml(cad.statusSummary || 'ติดตามจังหวะการซื้อ')}</div>
          ${droppedText ? `<div style="font-size:12.5px;color:#9f1239;font-weight:600">${escapeHtml(droppedText)}</div>` : ''}
          ${renderCardAdminMetrics(m)}
        </article>
      `;
    }).join('') + `</div>`;
  } else {
    const members = state.members.items || [];
    $('#members-count-badge').textContent = `${Number(state.members.total || members.length).toLocaleString('th-TH')} ราย`;
    const hasAnyFilter = Boolean(
      state.members.query
      || state.members.statusTag !== 'all'
      || (state.members.customerTag && state.members.customerTag !== 'all')
      || (isExactAdminUser(state.user) && (state.members.minMonthlyBaht != null || state.members.minDaysAbsent != null))
    );

    if (mobileMq.matches) {
      const mobileCards = members.length
        ? members.map(m => {
            const id = mhMemberId(m);
            const name = mhMemberDisplayName(m);
            const code = mhMemberCode(m);
            const cad = m.cadence || {};
            const meta = mhStatusMeta(cad.statusCode);
            const isUrgent = cad.statusCode === 'overdue';
            const tagsInline = (m.customerTags || []).join(' · ');
            return `
              <article class="mh-card mh-member-card ${isUrgent ? 'is-urgent' : ''}">
                <div class="mh-member-head">
                  <span class="mh-member-name">${escapeHtml(name)}</span>
                  ${mhRenderDotBadge(meta)}
                </div>
                <div class="mh-member-meta">
                  <span class="code-pill tabular">${escapeHtml(code)}</span>
                  ${m.storeName ? `<span>${escapeHtml(m.storeName)}</span>` : ''}
                  ${tagsInline ? `<span style="color:var(--text-secondary);font-weight:600">${escapeHtml(tagsInline)}</span>` : ''}
                </div>
                <div class="mh-card-grid">
                  <div class="mh-card-stat">
                    <span>จังหวะการซื้อ</span>
                    <strong>${escapeHtml(cad.statusSummary || '—')}</strong>
                  </div>
                  <div class="mh-card-stat">
                    <span>แต้มคงเหลือ</span>
                    <strong>${escapeHtml(mhFormatPoints(m.pointsBalance))}</strong>
                  </div>
                </div>
                ${renderCardAdminMetrics(m)}
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  ${(m.openPreorderCount || 0) > 0 ? `<span class="mh-flag-link tabular">ฝากสั่ง ${Number(m.openPreorderCount)}</span>` : ''}
                  ${(m.openInquiryCount || 0) > 0 ? `<span class="mh-flag-link inquiry tabular">ถามหา ${Number(m.openInquiryCount)}</span>` : ''}
                </div>
                <button class="btn btn-secondary mh-btn-touch" style="width:100%" type="button" data-open-member="${escapeHtml(id)}">ดูรายละเอียด</button>
              </article>
            `;
          }).join('')
        : `<div class="empty-state"><h3>ไม่พบสมาชิกตรงเงื่อนไข</h3><p>ลองล้างตัวกรองหรือค้นหาด้วยชื่อ ชื่อร้าน ชื่อเล่น หรือรหัสสมาชิก</p>${hasAnyFilter ? '<button class="btn btn-secondary mh-btn-touch" type="button" data-action="reset-members-filters">ล้างตัวกรองทั้งหมด</button>' : ''}</div>`;

      container.innerHTML = `<div class="mh-mobile-cards">${mobileCards}</div>`;
    } else {
      const tableRows = members.length
        ? members.map(m => {
            const id = mhMemberId(m);
            const name = mhMemberDisplayName(m);
            const code = mhMemberCode(m);
            const cad = m.cadence || {};
            const meta = mhStatusMeta(cad.statusCode);
            const tagsInline = (m.customerTags || []).join(' · ');
            const extraFlags = [
              (m.openPreorderCount || 0) > 0 ? `<span class="mh-flag-link tabular">ฝากสั่ง ${Number(m.openPreorderCount)}</span>` : '',
              (m.openInquiryCount || 0) > 0 ? `<span class="mh-flag-link inquiry tabular">ถามหา ${Number(m.openInquiryCount)}</span>` : ''
            ].filter(Boolean).join('');
            const am = showAdminMetrics && m?.adminMetrics && typeof m.adminMetrics === 'object' ? m.adminMetrics : null;
            const adminCell = showAdminMetrics
              ? `<td class="num">
                  ${am ? `<div class="mh-admin-metrics-cell tabular" data-admin-metrics-row="1">
                    <div><span style="color:var(--text-muted)">เฉลี่ย/เดือน:</span> <b>${escapeHtml(mhFormatBahtFromSatang(am.avgMonthlyNetSatang90d))}</b></div>
                    <div><span style="color:var(--text-muted)">เดือนนี้:</span> <b>${escapeHtml(mhFormatBahtFromSatang(am.currentMonthNetSatang))}</b></div>
                    <div style="display:inline-flex;align-items:center;gap:5px"><span style="color:var(--text-muted)">MoM %:</span>${mhRenderMomBadge(am.momMtdDeltaPct)}</div>
                  </div>` : '<span style="color:var(--text-muted)">—</span>'}
                </td>`
              : '';
            return `
              <tr data-row-member="${escapeHtml(id)}" class="${cad.statusCode === 'overdue' ? 'is-overdue' : ''}">
                <td>
                  <div class="mh-member-head">
                    <span class="mh-member-name">${escapeHtml(name)}</span>
                    ${mhRenderDotBadge(meta)}
                  </div>
                  <div class="mh-member-meta">
                    <span class="code-pill tabular">${escapeHtml(code)}</span>
                    ${m.storeName ? `<span>${escapeHtml(m.storeName)}</span>` : ''}
                    ${tagsInline ? `<span style="color:var(--text-secondary);font-weight:600">${escapeHtml(tagsInline)}</span>` : ''}
                    ${Array.isArray(m.aliases) && m.aliases.length ? `<span>ชื่อเรียก: ${escapeHtml(m.aliases.join(', '))}</span>` : ''}
                    ${extraFlags}
                  </div>
                </td>
                <td>
                  <div style="font-weight:600;color:var(--text)">${escapeHtml(cad.statusSummary || 'ยังไม่มีประวัติบิล')}</div>
                  <div class="tabular" style="font-size:12px;color:var(--text-muted);margin-top:2px">
                    ${cad.lastPurchaseDate ? `ซื้อล่าสุด ${escapeHtml(mhFormatThaiDate(cad.lastPurchaseDate))}` : 'ยังไม่มีข้อมูลวันซื้อล่าสุด'}
                    ${m.hasDroppedSku ? ` · <span style="color:#be123c;font-weight:600">หยุดสั่ง ${Number(m.droppedSkuCount || 0)} สินค้า</span>` : ''}
                  </div>
                </td>
                <td class="num">
                  <div class="mh-points-val"${m.pointsStale ? ' title="ข้อมูลแต้มล่าช้า"' : ''}>${escapeHtml(mhFormatPoints(m.pointsBalance))}</div>
                  ${m.pointsStale && !(state.members.dataCoverage && (state.members.dataCoverage.pointsBalanceStale === true || state.members.freshness === 'stale')) ? `<div style="font-size:11.5px;color:var(--amber-text);font-weight:600">ข้อมูลแต้มล่าช้า</div>` : ''}
                </td>
                ${adminCell}
                <td class="num">
                  <button class="btn btn-ghost btn-sm" type="button" data-open-member="${escapeHtml(id)}" style="color:var(--text-secondary)">รายละเอียด ›</button>
                </td>
              </tr>
            `;
          }).join('')
        : `<tr><td colspan="${showAdminMetrics ? 5 : 4}"><div class="empty-state"><h3>ไม่พบสมาชิกตรงเงื่อนไข</h3><p>ลองล้างตัวกรองหรือค้นหาด้วยชื่อ ชื่อร้าน ชื่อเล่น หรือรหัสสมาชิก</p>${hasAnyFilter ? '<button class="btn btn-secondary btn-sm" type="button" data-action="reset-members-filters">ล้างตัวกรองทั้งหมด</button>' : ''}</div></td></tr>`;

      container.innerHTML = `
        <div class="mh-desktop-table-wrap">
          <table class="mh-table">
            ${mhRenderDesktopHeader(showAdminMetrics)}
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      `;
    }
  }

  const total = Number(state.members.total || 0);
  const count = (view === 'preorders' ? state.members.preorders : view === 'inquiries' ? state.members.inquiries : view === 'followup' ? state.members.followupItems : state.members.items).length;
  updateMembersLiveStatus(
    count > 0
      ? (state.members.offset > 0
          ? `แสดง ${(state.members.offset + 1).toLocaleString('th-TH')}–${(state.members.offset + count).toLocaleString('th-TH')} จาก ${Math.max(total, count).toLocaleString('th-TH')} รายการ`
          : `แสดง ${count.toLocaleString('th-TH')} จาก ${Math.max(total, count).toLocaleString('th-TH')} รายการ`)
      : 'ไม่พบรายการที่ตรงเงื่อนไข'
  );

  if (pag && (state.members.offset > 0 || state.members.nextOffset !== null)) {
    pag.hidden = false;
    $('#members-page-info').textContent = `แสดง ${(state.members.offset + 1).toLocaleString('th-TH')}–${(state.members.offset + count).toLocaleString('th-TH')} จาก ${total.toLocaleString('th-TH')}`;
    $('#members-prev-btn').disabled = state.members.offset <= 0;
    $('#members-next-btn').disabled = state.members.nextOffset === null;
  }
}

async function openMemberDrawer(memberId, innerTab = null, { forceRefresh = false } = {}) {
  if (!isDashboardStaff(state.user) || !memberId) return;
  const generation = state.accessGeneration;
  const seq = ++state.members.detailSeq;
  state.members.detailController?.abort();
  const controller = new AbortController();
  state.members.detailController = controller;
  const isSameMember = state.members.detailId === memberId;
  state.members.detailId = memberId;
  state.members.detailError = null;
  if (innerTab) state.members.detailTab = innerTab;
  else if (!['overview', 'products', 'orders_inquiries', 'profile'].includes(state.members.detailTab)) {
    state.members.detailTab = 'overview';
  }
  if (!isSameMember || !forceRefresh) {
    state.members.productFilter = 'all';
    state.members.productSearch = '';
    state.members.productVisibleLimit = MEMBER_PRODUCTS_WINDOW_STEP;
    state.members.productFilterKey = '';
  }
  state.lastFocused = document.activeElement;

  const cached = !forceRefresh ? memberDetailCache.get(memberId) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAge < MEMBERS_HUB_CACHE_TTL_MS) {
    const safeCached = sanitizeMemberDetailForRole(cached.data);
    state.members.detail = safeCached;
    state.members.detailLoading = false;
    $('#member-detail-drawer').hidden = false;
    document.body.classList.add('modal-open');
    renderMemberDrawer(safeCached);
    if (cacheAge < MEMBERS_HUB_REVALIDATE_MS) return;
  } else {
    state.members.detail = null;
    state.members.detailLoading = true;
    $('#md-title').textContent = 'กำลังโหลดข้อมูลสมาชิก...';
    $('#md-subtitle').textContent = 'กำลังตรวจสอบสิทธิ์และดึงข้อมูลล่าสุด';
    $('#md-badges').replaceChildren();
    $('#btn-member-profile-save').hidden = true;
    $('#md-body').innerHTML = `<div class="mh-skeleton-wrap" aria-busy="true"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>`;
    $('#member-detail-drawer').hidden = false;
    document.body.classList.add('modal-open');
    renderMemberDetailTabs();
  }

  try {
    const rawDetail = await membersHubPost(CASEBOT_MEMBER_DETAIL_URL, 'member-detail', { memberId }, { controller });
    if (generation !== state.accessGeneration || seq !== state.members.detailSeq) return;
    const detail = sanitizeMemberDetailForRole(rawDetail);
    mhCacheSet(memberDetailCache, 30, memberId, detail);
    state.members.detail = detail;
    renderMemberDrawer(detail);
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!cached && generation === state.accessGeneration && seq === state.members.detailSeq) {
      state.members.detailError = err?.message || 'โหลดข้อมูลสมาชิกไม่สำเร็จ';
      $('#md-body').innerHTML = `<div class="form-error-box">${escapeHtml(state.members.detailError)}</div>`;
    }
  } finally {
    if (generation === state.accessGeneration && seq === state.members.detailSeq) {
      state.members.detailLoading = false;
    }
  }
}

function renderMemberDetailTabs() {
  $$('[data-md-tab]').forEach(btn => {
    btn.setAttribute('aria-selected', String(btn.dataset.mdTab === state.members.detailTab));
  });
}

function renderMemberDrawer(detail) {
  if (!detail) return;
  const m = detail.member || {};
  const p = detail.profile || {};
  const cad = detail.cadence || {};
  const pts = detail.points || {};
  const perms = detail.permissions || {};
  const adminSpend = detail.adminSpend && typeof detail.adminSpend === 'object' ? detail.adminSpend : null;
  const canToggleSpend = Boolean(adminSpend && perms.canViewAdminSpend === true && isExactAdminUser(state.user));
  const showSpend = Boolean(canToggleSpend && state.members.showAdminSpend === true);
  const products = Array.isArray(detail.productHistory) ? detail.productHistory : Array.isArray(detail.products) ? detail.products : [];
  const preorders = Array.isArray(detail.preorders) ? detail.preorders : [];
  const inquiries = Array.isArray(detail.inquiries) ? detail.inquiries : [];
  const casesList = Array.isArray(detail.cases) ? detail.cases : [];

  const displayName = mhMemberDisplayName(m);
  const memberCode = mhMemberCode(m);
  const statusMeta = mhStatusMeta(cad.statusCode);

  $('#md-title').textContent = displayName;
  $('#md-subtitle').textContent = [memberCode, m.storeName, m.memberType, m.priceLevel].filter(Boolean).join(' · ') || 'ข้อมูลสมาชิก';
  $('#md-badges').innerHTML = mhRenderDotBadge(statusMeta) + (m.customerTags || []).map(t => `<span class="mh-tag-pill">${escapeHtml(t)}</span>`).join('');

  const canEditProfile = Boolean(perms.canEditProfile && hasAdminRole(state.user));
  const canManagePre = Boolean(perms.canManagePreorders || hasAdminRole(state.user));
  $('#btn-md-add-preorder').hidden = !canManagePre;
  $('#btn-member-profile-save').hidden = !(state.members.detailTab === 'profile' && canEditProfile);

  renderMemberDetailTabs();
  const body = $('#md-body');
  const tab = state.members.detailTab;

  if (tab === 'overview') {
    const fetchedTime = pts.balanceFetchedAt ? Date.parse(pts.balanceFetchedAt) : NaN;
    const fetchedText = Number.isFinite(fetchedTime)
      ? `อัปเดตเมื่อ ${bkkDateTimeFormat.format(fetchedTime)} น. (เวลาไทย)`
      : 'ยังไม่พบเวลาซิงก์ยอดแต้มคงเหลือ';
    const byYear = Array.isArray(pts.byYear) ? pts.byYear : [];
    const byMonth = Array.isArray(pts.byMonth) ? pts.byMonth : [];
    const spendByYear = new Map((adminSpend?.byYear || []).map(r => [String(r.year), r.netSatang]));
    const spendByMonth = new Map((adminSpend?.byMonth || []).map(r => [String(r.month), r.netSatang]));
    const nowDate = new Date();
    const currentBkkYear = Number(bkkYearFormat.format(nowDate));
    const currentBkkMonth = bkkYearMonthFormat.format(nowDate);
    const thisYearPts = byYear.find(y => Number(y.year) === currentBkkYear)?.earnedPoints ?? 0;
    const thisMonthPts = byMonth.find(mo => String(mo.month) === currentBkkMonth)?.earnedPoints ?? 0;

    const monthRows = byMonth.length
      ? byMonth.map(mo => {
          const satang = spendByMonth.get(String(mo.month));
          return `<tr>
            <td class="tabular">${escapeHtml(mo.month)}</td>
            <td class="num tabular">${Number(mo.bills || 0).toLocaleString('th-TH')}</td>
            <td class="num tabular"><b>${Number(mo.earnedPoints || 0).toLocaleString('th-TH')}</b></td>
            ${showSpend ? `<td class="num tabular">${escapeHtml(mhFormatBahtFromSatang(satang))}</td>` : ''}
          </tr>`;
        }).join('')
      : `<tr><td colspan="${showSpend ? 4 : 3}" style="text-align:center;color:var(--text-muted)">ยังไม่มีประวัติบิลรายเดือน</td></tr>`;

    const yearRows = byYear.length
      ? byYear.map(y => {
          const satang = spendByYear.get(String(y.year));
          return `<tr>
            <td class="tabular">${escapeHtml(y.year)}</td>
            <td class="num tabular">${Number(y.bills || 0).toLocaleString('th-TH')}</td>
            <td class="num tabular"><b>${Number(y.earnedPoints || 0).toLocaleString('th-TH')}</b></td>
            ${showSpend ? `<td class="num tabular">${escapeHtml(mhFormatBahtFromSatang(satang))}</td>` : ''}
          </tr>`;
        }).join('')
      : `<tr><td colspan="${showSpend ? 4 : 3}" style="text-align:center;color:var(--text-muted)">ยังไม่มีประวัติบิลรายปี</td></tr>`;

    const spendToggleHtml = canToggleSpend
      ? `<button class="btn btn-xs ${showSpend ? 'btn-secondary' : 'btn-ghost'}" type="button" data-action="toggle-admin-spend" aria-pressed="${String(showSpend)}" style="border:1px solid var(--border-strong)">${showSpend ? 'ซ่อนยอดเงิน (฿)' : 'แสดงยอดเงิน (฿)'}</button>`
      : '';

    const covRangeText = pts.coverageFrom && pts.coverageTo
      ? ` · ช่วงข้อมูลบิล ${mhFormatThaiDate(pts.coverageFrom)} – ${mhFormatThaiDate(pts.coverageTo)}`
      : '';

    const mom = showSpend && adminSpend?.momComparison && typeof adminSpend.momComparison === 'object'
      ? adminSpend.momComparison
      : null;
    const momPanelHtml = showSpend ? `
      <div class="mh-mom-panel" data-admin-spend-panel="1">
        <div class="mh-mom-head">
          <strong style="font-size:13px;color:#92400e">สรุปยอดซื้อ &amp; เปรียบเทียบ MoM % (ADMIN)</strong>
          ${mom && (mom.currentMonth || mom.prevMonth)
            ? `<span class="mh-tag-pill tabular" style="background:#fff;border-color:#fcd34d;color:#92400e">${escapeHtml(mom.currentMonth || 'เดือนนี้')} เทียบ ${escapeHtml(mom.prevMonth || 'เดือนก่อน')}${mom.mtdCutoffDay ? ` (วันที่ 1–${Number(mom.mtdCutoffDay)})` : ''}</span>`
            : ''}
        </div>
        ${mom ? `<div class="mh-mom-grid">
          <div class="mh-mom-card">
            <span class="mh-mom-card-label">เดือนนี้เทียบช่วงเดียวกันเดือนก่อน</span>
            <div class="mh-mom-card-val">${mhRenderMomBadge(mom.momMtdDeltaPct)}</div>
            <span class="mh-mom-card-sub">เดือนนี้ ${escapeHtml(mhFormatBahtFromSatang(mom.currentMonthNetSatang))} · ช่วงเดียวกันเดือนก่อน ${escapeHtml(mhFormatBahtFromSatang(mom.prevMonthMtdNetSatang))}</span>
          </div>
          <div class="mh-mom-card">
            <span class="mh-mom-card-label">เดือนนี้เทียบทั้งเดือนก่อน</span>
            <div class="mh-mom-card-val">${mhRenderMomBadge(mom.momFullDeltaPct)}</div>
            <span class="mh-mom-card-sub">ทั้งเดือนก่อน ${escapeHtml(mhFormatBahtFromSatang(mom.prevMonthNetSatang))}</span>
          </div>
          <div class="mh-mom-card">
            <span class="mh-mom-card-label">เฉลี่ย 3 เดือน (90 วัน)</span>
            <div class="mh-mom-card-val">${escapeHtml(mhFormatBahtFromSatang(mom.avgMonthlyNetSatang90d))}</div>
            <span class="mh-mom-card-sub">ยอดเฉลี่ยต่อเดือนย้อนหลัง 90 วัน</span>
          </div>
        </div>` : '<div style="font-size:12.5px;color:#92400e">ยังไม่มีข้อมูลเปรียบเทียบเดือนต่อเดือน (MoM)</div>'}
      </div>
    ` : '';

    body.innerHTML = `
      <div class="detail-box">
        <div class="detail-box-head">
          <h4>จังหวะการซื้อล่าสุด</h4>
          ${mhRenderDotBadge(statusMeta)}
        </div>
        <p style="font-weight:700;color:var(--text)">${escapeHtml(cad.statusSummary || 'ยังไม่มีประวัติการซื้อจากบิล')}</p>
        <div class="facts-grid">
          <div class="fact-box"><span>ซื้อล่าสุด</span><strong class="tabular">${escapeHtml(cad.lastPurchaseDate ? mhFormatThaiDate(cad.lastPurchaseDate) : '—')}</strong></div>
          <div class="fact-box"><span>จำนวนวันที่ซื้อ</span><strong class="tabular">${Number(cad.distinctShoppingDays || 0).toLocaleString('th-TH')} วัน</strong></div>
          <div class="fact-box"><span>ความถี่เฉลี่ย</span><strong class="tabular">${cad.typicalGapDays != null ? `ทุก ${cad.typicalGapDays} วัน` : '—'}</strong></div>
        </div>
      </div>

      <div class="detail-box">
        <div class="detail-box-head">
          <h4>แต้มคงเหลือ &amp; แต้มสะสม (25 บาท = 1 แต้ม)</h4>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            ${pts.balanceStale ? '<span class="mh-status-pill warning">ข้อมูลแต้มล่าช้า</span>' : ''}
            ${spendToggleHtml}
          </div>
        </div>
        <div class="mh-kpi-row">
          <div class="mh-summary-tile">
            <span>แต้มคงเหลือล่าสุด</span>
            <strong class="tabular">${escapeHtml(mhFormatPoints(pts.balance))}</strong>
          </div>
          <div class="mh-summary-tile">
            <span>แต้มสะสมเดือนนี้</span>
            <strong class="tabular">${Number(thisMonthPts).toLocaleString('th-TH')} แต้ม</strong>
          </div>
          <div class="mh-summary-tile">
            <span>แต้มสะสมปีนี้</span>
            <strong class="tabular">${Number(thisYearPts).toLocaleString('th-TH')} แต้ม</strong>
          </div>
          <div class="mh-summary-tile">
            <span>แต้มสะสมรวมทั้งหมด</span>
            <strong class="tabular">${Number(pts.totalEarnedPoints || 0).toLocaleString('th-TH')} แต้ม</strong>
          </div>
          ${showSpend ? `
          <div class="mh-summary-tile">
            <span>ยอดซื้อสุทธิรวม (ADMIN)</span>
            <strong class="tabular">${escapeHtml(mhFormatBahtFromSatang(adminSpend.totalNetSatang))}</strong>
          </div>` : ''}
        </div>
        ${momPanelHtml}
        <p style="font-size:12.5px;color:var(--text-muted)">${escapeHtml(fetchedText)}${escapeHtml(covRangeText)}</p>
      </div>

      <div class="detail-box">
        <h4>สรุปแต้มแยกตามเดือน</h4>
        <div class="mh-breakdown-wrap">
          <table class="mh-breakdown-table">
            <thead>
              <tr>
                <th>เดือน</th>
                <th class="num">จำนวนบิล</th>
                <th class="num">แต้มที่ได้รับ</th>
                ${showSpend ? '<th class="num">ยอดซื้อสุทธิ (บาท)</th>' : ''}
              </tr>
            </thead>
            <tbody>${monthRows}</tbody>
          </table>
        </div>
      </div>

      <div class="detail-box">
        <h4>สรุปแต้มแยกตามปี</h4>
        <div class="mh-breakdown-wrap">
          <table class="mh-breakdown-table">
            <thead>
              <tr>
                <th>ปี</th>
                <th class="num">จำนวนบิล</th>
                <th class="num">แต้มที่ได้รับ</th>
                ${showSpend ? '<th class="num">ยอดซื้อสุทธิ (บาท)</th>' : ''}
              </tr>
            </thead>
            <tbody>${yearRows}</tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'products') {
    let searchInp = $('#md-product-search');
    let chipsHost = $('#md-products-chips');
    let listHost = $('#md-products-list');
    if (!searchInp || !chipsHost || !listHost) {
      body.innerHTML = `
        <div id="md-product-search-bar" class="md-prod-search-bar">
          <div class="mh-search-wrap" style="flex:1 1 auto">
            <svg class="icon icon-sm icon-search" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="md-product-search" class="mh-search-input" type="search" placeholder="ค้นหาชื่อสินค้า หรือ รหัส SKU ที่เคยซื้อ..." autocomplete="off">
            <button id="md-product-search-clear" class="mh-search-clear" type="button" aria-label="ล้างคำค้นหาสินค้า" hidden>
              <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
        <div id="md-products-chips" class="mh-chips-row" role="group" aria-label="กรองประวัติสินค้า"></div>
        <div id="md-products-list" class="md-products-list"></div>
      `;
      searchInp = $('#md-product-search');
    }
    if (searchInp && document.activeElement !== searchInp) {
      searchInp.value = state.members.productSearch || '';
    }
    renderMemberProductsContent(products);
  } else if (tab === 'orders_inquiries') {
    const preHtml = preorders.length
      ? preorders.map(po => {
          const isOpen = po.status === 'open';
          const pm = mhPreorderMeta(po.status);
          const qty = [po.quantity, po.unit].filter(Boolean).join(' ');
          return `
            <div class="mh-item-card">
              <div class="mh-item-top">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  <span class="code-pill tabular">${escapeHtml(po.code)}</span>
                  ${mhRenderPill(pm)}
                  <strong>${escapeHtml(po.itemName)}${qty ? ` (${escapeHtml(qty)})` : ''}</strong>
                </div>
                ${isOpen && canManagePre ? `<button class="btn btn-emerald mh-btn-touch" type="button" data-close-preorder="${escapeHtml(po.code)}">รับของแล้ว</button>` : ''}
              </div>
              <div class="tabular" style="font-size:12px;color:var(--text-muted)">สั่งเมื่อ: ${escapeHtml(formatDate(po.orderedAt))}${po.note ? ` · ${escapeHtml(po.note)}` : ''}</div>
            </div>
          `;
        }).join('')
      : '<p style="margin:4px 0 0;font-size:13px;color:var(--text-muted)">ยังไม่มีรายการฝากสั่ง</p>';

    const inqHtml = inquiries.length
      ? inquiries.map(iq => {
          const im = mhInquiryMeta(iq.status);
          const isActionable = iq.status === 'open' || iq.status === 'sourced';
          return `
            <div class="mh-item-card">
              <div class="mh-item-top">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  ${mhRenderPill(im)}
                  <strong>${escapeHtml(iq.itemName)}</strong>
                  ${iq.qtyNote ? `<span class="mh-tag-pill tabular">${escapeHtml(iq.qtyNote)}</span>` : ''}
                </div>
                <div class="mh-item-actions">
                  ${iq.status === 'open' ? `<button class="btn btn-emerald mh-btn-touch" type="button" data-inq-action="sourced" data-inq-id="${escapeHtml(iq.id)}">หาได้แล้ว</button>` : ''}
                  ${isActionable ? `<button class="btn btn-primary mh-btn-touch" type="button" data-inq-action="convert_to_preorder" data-inq-id="${escapeHtml(iq.id)}">เปลี่ยนเป็นฝากสั่ง</button>` : ''}
                  ${isActionable ? `<button class="btn btn-ghost mh-btn-touch" type="button" data-inq-action="close" data-inq-id="${escapeHtml(iq.id)}">ปิดรายการ</button>` : ''}
                </div>
              </div>
              <div style="font-size:12.5px;color:var(--text-muted)">${[iq.specNote, iq.notes].filter(Boolean).map(escapeHtml).join(' · ') || 'ไม่มีหมายเหตุเพิ่มเติม'}</div>
            </div>
          `;
        }).join('')
      : '<p style="margin:4px 0 0;font-size:13px;color:var(--text-muted)">ยังไม่มีรายการสินค้าที่ถามหา</p>';

    const caseHtml = casesList.length
      ? `<div class="detail-box"><h4>เคสที่เกี่ยวข้อง (${casesList.length})</h4>` +
        casesList.map(c => `<div class="conn-row"><button class="btn btn-ghost mh-btn-touch" type="button" data-jump-case="${escapeHtml(c.code)}">${escapeHtml(c.code)} · ${escapeHtml(c.title)}</button><span class="badge badge-open">${escapeHtml(STATUS_LABELS[c.status] || c.status)}</span></div>`).join('') +
        `</div>`
      : '';

    body.innerHTML = `
      <div class="detail-box">
        <div class="detail-box-head">
          <h4>รายการฝากสั่ง (${preorders.length})</h4>
          ${canManagePre ? `<button class="btn btn-primary mh-btn-touch" type="button" data-action="md-quick-preorder">+ บันทึกฝากสั่ง</button>` : ''}
        </div>
        <div style="display:grid;gap:8px">${preHtml}</div>
      </div>
      <div class="detail-box">
        <div class="detail-box-head">
          <h4>สินค้าที่ลูกค้าถามหา (${inquiries.length})</h4>
          <button class="btn btn-navy mh-btn-touch" type="button" data-action="md-quick-inquiry">+ บันทึกสินค้าถามหา</button>
        </div>
        <div style="display:grid;gap:8px">${inqHtml}</div>
      </div>
      ${caseHtml}
    `;
  } else if (tab === 'profile') {
    const safeMaps = safeHttpUrl(p.mapsUrl);
    if (canEditProfile) {
      body.innerHTML = `
        <div id="member-profile-error" class="form-error-box" role="alert" hidden></div>
        <form id="member-profile-form" class="form-grid" novalidate>
          <label class="field full">
            <span class="field-label">ชื่อเล่น / ชื่อร้านที่ใช้เรียก (คั่นด้วยเครื่องหมาย ,)</span>
            <input id="mp-aliases" type="text" value="${escapeHtml((p.aliases || []).join(', '))}" placeholder="เช่น พี่นนท์, ร้านเค้กหน้าตลาด">
          </label>
          <label class="field full">
            <span class="field-label">โลเคชั่น / ที่อยู่จัดส่งต่างจังหวัด</span>
            <input id="mp-address" type="text" maxlength="500" value="${escapeHtml(p.deliveryAddress || m.address || '')}" placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด">
          </label>
          <label class="field">
            <span class="field-label">จังหวัด</span>
            <input id="mp-province" type="text" maxlength="80" value="${escapeHtml(p.province || '')}" placeholder="เช่น ชลบุรี">
          </label>
          <label class="field">
            <span class="field-label">ขนส่งประจำ / รถส่ง</span>
            <input id="mp-carrier" type="text" maxlength="120" value="${escapeHtml(p.carrier || '')}" placeholder="เช่น รถคอก / ขนส่ง PL">
          </label>
          <label class="field full">
            <span class="field-label">ลิงก์ Google Maps ${safeMaps ? `<a href="${escapeHtml(safeMaps)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue-text);margin-left:6px">เปิดแผนที่</a>` : ''}</span>
            <input id="mp-mapsUrl" type="url" maxlength="1000" value="${escapeHtml(p.mapsUrl || '')}" placeholder="https://maps.app.goo.gl/...">
          </label>
          <label class="field full">
            <span class="field-label">หมายเหตุพิเศษของลูกค้า</span>
            <textarea id="mp-notes" rows="3" maxlength="1000" placeholder="เช่น ขอใบกำกับภาษีทุกครั้ง / ไม่รับของวันอาทิตย์">${escapeHtml(p.notes || '')}</textarea>
          </label>
        </form>
      `;
      const form = $('#member-profile-form');
      if (form) form.addEventListener('submit', handleMemberProfileSave);
    } else {
      body.innerHTML = `
        <div class="detail-box">
          <div class="detail-box-head">
            <h4>ข้อมูลโปรไฟล์และหมายเหตุจัดส่ง</h4>
            <span class="mh-tag-pill">อ่านอย่างเดียว</span>
          </div>
          <div class="mh-ro-grid">
            <div class="fact-box"><span>ชื่อเล่น / ชื่อเรียก</span><strong>${escapeHtml((p.aliases || []).join(', ') || '—')}</strong></div>
            <div class="fact-box"><span>กลุ่มลูกค้า</span><strong>${escapeHtml((m.customerTags || []).join(', ') || '—')}</strong></div>
            <div class="fact-box"><span>จังหวัด</span><strong>${escapeHtml(p.province || '—')}</strong></div>
            <div class="fact-box"><span>ขนส่งประจำ</span><strong>${escapeHtml(p.carrier || '—')}</strong></div>
          </div>
          <div class="fact-box"><span>หมายเหตุพิเศษ</span><strong>${escapeHtml(p.notes || '—')}</strong></div>
          <p style="font-size:12px;color:var(--text-muted)">เฉพาะ ADMIN / MANAGER / SUPERVISOR ที่แก้ไขโปรไฟล์และดูข้อมูลติดต่อส่วนตัวได้</p>
        </div>
      `;
    }
  }
}

function pbNormalizeProductName(val) {
  return String(val || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function pbIsTargetProduct(item, pb) {
  const targetSku = String(pb?.sku || '').trim().toUpperCase();
  const itemSku = String(item?.sku || '').trim().toUpperCase();
  if (targetSku) {
    if (itemSku) return targetSku === itemSku;
    const targetName = pbNormalizeProductName(pb?.productName);
    const itemName = pbNormalizeProductName(item?.productName);
    return Boolean(targetName && itemName && targetName === itemName);
  }
  const targetName = pbNormalizeProductName(pb?.productName);
  const itemName = pbNormalizeProductName(item?.productName);
  return Boolean(targetName && itemName && targetName === itemName);
}

function renderMemberProductCardHtml(it) {
  const tm = mhTrendMeta(it.trendTag);
  return `
    <article class="mh-item-card md-product-card" data-open-product-bills="1" data-sku="${escapeHtml(it.sku || '')}" data-product-name="${escapeHtml(it.productName || '')}" data-unit="${escapeHtml(it.unit || '')}" role="button" tabindex="0" aria-label="ดูบิลที่สั่ง ${escapeHtml(it.productName || '')}">
      <div class="mh-item-top">
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>${escapeHtml(it.productName)}</strong>
            ${mhRenderPill(tm)}
          </div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:3px">
            ${it.sku ? `<span class="code-pill tabular">${escapeHtml(it.sku)}</span>` : ''}
            ${it.unit ? `<span>หน่วย: ${escapeHtml(it.unit)}</span>` : ''}
          </div>
        </div>
        <div style="text-align:right">
          <div class="tabular" style="font-weight:800;font-size:14px">${Number(it.totalQty ?? it.lastQty ?? 0).toLocaleString('th-TH')} ${escapeHtml(it.unit || '')}</div>
          <div class="tabular" style="font-size:12px;color:var(--text-muted)">${Number(it.billCount ?? it.orderCount ?? 0).toLocaleString('th-TH')} บิล</div>
        </div>
      </div>
      <div class="md-prod-foot tabular">
        <div style="display:flex;gap:14px;flex-wrap:wrap">
          <span>ซื้อล่าสุด: ${escapeHtml(mhFormatThaiDate(it.lastBoughtDate))}</span>
          ${it.recent30dQty !== undefined ? `<span>30 วันล่าสุด: ${Number(it.recent30dQty || 0).toLocaleString('th-TH')} (ก่อนหน้าเฉลี่ย ${Number(it.prev60dAvg30dQty || 0).toLocaleString('th-TH')})</span>` : ''}
        </div>
        <span class="md-prod-bills-hint">ดูบิลที่สั่ง ›</span>
      </div>
    </article>
  `;
}

function computeMemberProductsFiltered(products) {
  const list = Array.isArray(products) ? products : [];
  const rawQuery = String(state.members.productSearch || '');
  const q = rawQuery.trim().toLowerCase();
  const pf = state.members.productFilter || 'all';
  const countsByTrend = { all: 0, regular: 0, dropped: 0, declining: 0 };
  const filtered = [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (q) {
      const hay = `${it.productName || ''} ${it.sku || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    countsByTrend.all++;
    if (it.trendTag === 'regular') countsByTrend.regular++;
    else if (it.trendTag === 'dropped') countsByTrend.dropped++;
    else if (it.trendTag === 'declining') countsByTrend.declining++;
    if (pf === 'all' || it.trendTag === pf) filtered.push(it);
  }
  return { rawQuery, q, pf, countsByTrend, filtered };
}

function renderMemberProductsContent(products, { preserveWindow = false } = {}) {
  const chipsHost = $('#md-products-chips');
  const listHost = $('#md-products-list');
  const clearBtn = $('#md-product-search-clear');
  if (!chipsHost || !listHost) return;
  const { rawQuery, q, pf, countsByTrend, filtered } = computeMemberProductsFiltered(products);
  if (clearBtn) clearBtn.hidden = !rawQuery;

  const filterKey = `${state.members.detailId || ''}|${q}|${pf}`;
  if (!preserveWindow && filterKey !== state.members.productFilterKey) {
    state.members.productFilterKey = filterKey;
    state.members.productVisibleLimit = MEMBER_PRODUCTS_WINDOW_STEP;
  }

  const chipDefs = [
    { id: 'all', label: `ทั้งหมด (${countsByTrend.all})` },
    { id: 'regular', label: `ซื้อประจำ (${countsByTrend.regular})` },
    { id: 'dropped', label: `เคยสั่งแต่หยุดสั่ง (${countsByTrend.dropped})` },
    { id: 'declining', label: `ยอดลดลง (${countsByTrend.declining})` }
  ];
  chipsHost.innerHTML = chipDefs.map(c => `<button class="mh-chip" type="button" data-md-prod-filter="${c.id}" aria-pressed="${String(pf === c.id)}">${escapeHtml(c.label)}</button>`).join('');

  if (!filtered.length) {
    listHost.innerHTML = `<div class="empty-state"><h3>${q ? 'ไม่พบสินค้าที่ตรงกับคำค้นหา' : 'ไม่มีสินค้าในตัวกรองนี้'}</h3>${q ? '<button class="btn btn-secondary btn-sm" type="button" data-action="clear-md-product-search">ล้างคำค้นหา</button>' : ''}</div>`;
    return;
  }
  const visible = filtered.slice(0, state.members.productVisibleLimit);
  const remaining = Math.max(0, filtered.length - visible.length);
  const moreHtml = remaining > 0
    ? `<div id="md-products-more-wrap" style="text-align:center;padding-top:4px"><button class="btn btn-secondary btn-sm" type="button" data-action="md-products-show-more">แสดงสินค้าเพิ่มอีก ${Math.min(MEMBER_PRODUCTS_WINDOW_STEP, remaining).toLocaleString('th-TH')} รายการ (เหลือ ${remaining.toLocaleString('th-TH')})</button></div>`
    : '';
  listHost.innerHTML = visible.map(it => renderMemberProductCardHtml(it)).join('') + moreHtml;
}

function showMoreMemberProducts(products) {
  const listHost = $('#md-products-list');
  if (!listHost) return;
  const { filtered } = computeMemberProductsFiltered(products);
  const prevLimit = state.members.productVisibleLimit;
  state.members.productVisibleLimit = prevLimit + MEMBER_PRODUCTS_WINDOW_STEP;
  const added = filtered.slice(prevLimit, state.members.productVisibleLimit);
  const remaining = Math.max(0, filtered.length - state.members.productVisibleLimit);
  const moreWrap = $('#md-products-more-wrap');
  if (added.length && moreWrap) {
    moreWrap.insertAdjacentHTML('beforebegin', added.map(it => renderMemberProductCardHtml(it)).join(''));
    if (remaining > 0) {
      const btn = moreWrap.querySelector('[data-action="md-products-show-more"]');
      if (btn) {
        btn.textContent = `แสดงสินค้าเพิ่มอีก ${Math.min(MEMBER_PRODUCTS_WINDOW_STEP, remaining).toLocaleString('th-TH')} รายการ (เหลือ ${remaining.toLocaleString('th-TH')})`;
      }
    } else {
      moreWrap.remove();
    }
    return;
  }
  renderMemberProductsContent(products, { preserveWindow: true });
}

async function openProductBillsModal({ sku = null, productName = '', unit = null } = {}) {
  if (!isDashboardStaff(state.user)) return;
  const member = state.members.detail?.member || {};
  const memberId = mhMemberId(member) || state.members.detailId;
  if (!memberId) return;
  const cleanSku = sku ? String(sku).trim() : null;
  const cleanName = String(productName || '').trim();
  if (!cleanSku && !cleanName) return;

  pbReturnFocus = document.activeElement;
  state.members.pbListController?.abort();
  state.members.pbDetailController?.abort();
  const mLabel = `${mhMemberDisplayName(member)}${mhMemberCode(member) !== '—' ? ` (${mhMemberCode(member)})` : ''}`;
  state.members.productBills = {
    ...createEmptyProductBillsState(),
    open: true,
    view: 'list',
    memberId,
    memberLabel: mLabel,
    sku: cleanSku || null,
    productName: cleanName || cleanSku || 'สินค้า',
    unit: unit ? String(unit).trim() : null,
    canViewAdminSpend: Boolean(isExactAdminUser(state.user) && state.members.detail?.permissions?.canViewAdminSpend),
    loading: true
  };

  const modal = $('#product-bills-modal');
  if (modal) {
    modal.hidden = false;
    document.body.classList.add('modal-open');
    renderProductBillsModal();
    window.requestAnimationFrame(() => {
      const card = modal.querySelector('.modal-card');
      card?.focus?.();
    });
  }
  await loadProductBillsList({ offset: 0, append: false });
}

function renderProductBillRowHtml(b, pb, showSpend) {
  const billTime = b.soldAt ? mhFormatThaiDateTime(b.soldAt) : mhFormatThaiDate(b.soldDateBkk);
  const qtyLabel = `${Number(b.itemQty ?? 0).toLocaleString('th-TH')} ${escapeHtml(b.itemUnit || pb.unit || '')}`.trim();
  const totalLines = Number(b.totalLines ?? b.lineCount ?? 0);
  const pts = Number(b.earnedPoints ?? 0).toLocaleString('th-TH');
  return `
    <div class="pb-bill-row" data-open-bill-detail="${escapeHtml(b.billCode)}" role="button" tabindex="0" aria-label="ดูรายละเอียดบิล ${escapeHtml(b.billCode)}">
      <div class="pb-bill-row-top">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="code-pill tabular">${escapeHtml(b.billCode)}</span>
          <span class="tabular" style="font-size:12.5px;color:var(--text-secondary);font-weight:600">${escapeHtml(billTime)}</span>
        </div>
        <div style="text-align:right">
          <div class="pb-bill-qty tabular">${qtyLabel}</div>
          ${showSpend ? `<div class="pb-bill-amount tabular">${escapeHtml(mhFormatBahtFromSatang(b.netSatang))}</div>` : ''}
        </div>
      </div>
      <div class="pb-bill-row-meta tabular">
        <div class="pb-bill-row-stats">
          <span>ทั้งบิล ${totalLines.toLocaleString('th-TH')} รายการ</span>
          <span>แต้มจากบิล ${pts} แต้ม</span>
        </div>
        <span class="md-prod-bills-hint">ดูทั้งบิล ›</span>
      </div>
    </div>
  `;
}

async function loadProductBillsList({ offset = 0, append = false, forceRefresh = false } = {}) {
  const pb = state.members.productBills;
  if (!pb?.open || !pb.memberId) return;
  const generation = state.accessGeneration;
  const seq = ++state.members.pbListSeq;
  state.members.pbListController?.abort();
  const controller = new AbortController();
  state.members.pbListController = controller;

  const cacheKey = `${pb.memberId}::${String(pb.sku || '').trim().toUpperCase()}::${pbNormalizeProductName(pb.productName)}::${offset}::${pb.limit}::${isExactAdminUser(state.user) ? 'admin' : 'staff'}`;
  const cached = !forceRefresh && !append && offset === 0 ? memberProductBillsCache.get(cacheKey) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;

  if (cached && cacheAge < MEMBERS_HUB_CACHE_TTL_MS) {
    const data = cached.data;
    pb.items = Array.isArray(data.items) ? data.items : [];
    pb.total = Number(data.total ?? pb.items.length);
    pb.offset = Number(data.offset ?? 0);
    pb.nextOffset = Number.isSafeInteger(data.nextOffset) ? data.nextOffset : null;
    if (typeof data.canViewAdminSpend === 'boolean') pb.canViewAdminSpend = data.canViewAdminSpend;
    pb.loading = false;
    pb.error = null;
    renderProductBillsModal();
    if (cacheAge < MEMBERS_HUB_REVALIDATE_MS) return;
  } else if (append) {
    pb.loading = true;
    pb.error = null;
    const moreBtn = $('#pb-modal-body')?.querySelector('[data-action="pb-load-more"]');
    if (moreBtn) {
      moreBtn.disabled = true;
      moreBtn.textContent = 'กำลังโหลดเพิ่ม...';
    }
  } else {
    pb.loading = true;
    pb.error = null;
    renderProductBillsModal();
  }

  try {
    const payload = {
      action: 'product_bills',
      memberId: pb.memberId,
      ...(pb.sku ? { sku: pb.sku } : {}),
      ...(pb.productName ? { productName: pb.productName } : {}),
      limit: pb.limit,
      offset
    };
    const res = await membersHubPost(CASEBOT_MEMBER_PRODUCT_BILLS_URL, 'member-product-bills', payload, { controller });
    if (generation !== state.accessGeneration || seq !== state.members.pbListSeq || !state.members.productBills.open) return;
    const incoming = Array.isArray(res?.items) ? res.items : [];
    let addedRows = [];
    if (!append && offset === 0) {
      mhCacheSet(memberProductBillsCache, 40, cacheKey, res);
      pb.items = incoming;
    } else {
      const seen = new Set(pb.items.map(x => x.billCode));
      const merged = [...pb.items];
      for (const row of incoming) {
        if (!seen.has(row.billCode)) {
          seen.add(row.billCode);
          merged.push(row);
          addedRows.push(row);
        }
      }
      pb.items = merged;
    }
    pb.total = Number(res?.total ?? pb.items.length);
    pb.offset = Number(res?.offset ?? offset);
    pb.nextOffset = Number.isSafeInteger(res?.nextOffset) ? res.nextOffset : null;
    if (typeof res?.canViewAdminSpend === 'boolean') pb.canViewAdminSpend = res.canViewAdminSpend;
    pb.loading = false;
    pb.error = null;

    if (append && pb.view === 'list') {
      const listEl = $('#pb-modal-body')?.querySelector('.pb-bills-list');
      if (listEl) {
        const showSpend = Boolean(isExactAdminUser(state.user) && pb.canViewAdminSpend && state.members.showAdminSpend === true);
        if (addedRows.length) {
          listEl.insertAdjacentHTML('beforeend', addedRows.map(b => renderProductBillRowHtml(b, pb, showSpend)).join(''));
        }
        const moreBtn = $('#pb-modal-body')?.querySelector('[data-action="pb-load-more"]');
        if (pb.nextOffset !== null) {
          if (moreBtn) {
            moreBtn.disabled = false;
            moreBtn.textContent = 'โหลดบิลเพิ่ม';
          }
        } else if (moreBtn) {
          moreBtn.parentElement?.remove();
        }
        const footSummary = $('#pb-modal-foot')?.querySelector('[data-pb-foot-summary]');
        if (footSummary) {
          footSummary.textContent = `แสดง ${pb.items.length.toLocaleString('th-TH')} จาก ${pb.total.toLocaleString('th-TH')} บิล`;
        }
        const totalPill = $('#pb-modal-head')?.querySelector('[data-pb-total-pill]');
        if (totalPill && pb.total > 0) {
          totalPill.textContent = `${Number(pb.total).toLocaleString('th-TH')} บิล`;
        }
        return;
      }
    }
    renderProductBillsModal();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!cached && generation === state.accessGeneration && seq === state.members.pbListSeq && state.members.productBills.open) {
      pb.loading = false;
      pb.error = err?.message || 'โหลดรายการบิลไม่สำเร็จ';
      if (append && pb.view === 'list') {
        const moreBtn = $('#pb-modal-body')?.querySelector('[data-action="pb-load-more"]');
        if (moreBtn) {
          moreBtn.disabled = false;
          moreBtn.textContent = 'โหลดบิลเพิ่ม';
        }
        toast(pb.error, 'err');
      } else {
        renderProductBillsModal();
      }
    }
  }
}

async function openBillDetailView(billCode, { forceRefresh = false } = {}) {
  const pb = state.members.productBills;
  if (!pb?.open || !pb.memberId || !billCode) return;
  const cleanCode = String(billCode).trim();
  if (!cleanCode) return;
  const generation = state.accessGeneration;
  const seq = ++state.members.pbDetailSeq;
  state.members.pbDetailController?.abort();
  const controller = new AbortController();
  state.members.pbDetailController = controller;

  pb.view = 'detail';
  pb.billCode = cleanCode;
  pb.detailError = null;

  const cacheKey = `${pb.memberId}::${cleanCode}::${isExactAdminUser(state.user) ? 'admin' : 'staff'}`;
  const cached = !forceRefresh ? memberBillDetailCache.get(cacheKey) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;

  if (cached && cacheAge < MEMBER_BILL_DETAIL_CACHE_TTL_MS) {
    pb.billDetail = cached.data.bill || cached.data;
    if (typeof cached.data.canViewAdminSpend === 'boolean') pb.canViewAdminSpend = cached.data.canViewAdminSpend;
    pb.detailLoading = false;
    renderProductBillsModal();
    return;
  } else {
    pb.billDetail = null;
    pb.detailLoading = true;
    renderProductBillsModal();
  }

  try {
    const res = await membersHubPost(CASEBOT_MEMBER_PRODUCT_BILLS_URL, 'member-product-bills', {
      action: 'bill_detail',
      memberId: pb.memberId,
      billCode: cleanCode
    }, { controller });
    if (generation !== state.accessGeneration || seq !== state.members.pbDetailSeq || !state.members.productBills.open || state.members.productBills.view !== 'detail' || state.members.productBills.billCode !== cleanCode) return;
    mhCacheSet(memberBillDetailCache, 50, cacheKey, res);
    pb.billDetail = res?.bill || res;
    if (typeof res?.canViewAdminSpend === 'boolean') pb.canViewAdminSpend = res.canViewAdminSpend;
    pb.detailLoading = false;
    pb.detailError = null;
    renderProductBillsModal();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!cached && generation === state.accessGeneration && seq === state.members.pbDetailSeq && state.members.productBills.open && state.members.productBills.view === 'detail') {
      pb.detailLoading = false;
      pb.detailError = err?.message || 'โหลดรายละเอียดบิลไม่สำเร็จ';
      renderProductBillsModal();
    }
  }
}

function renderProductBillsModal() {
  const modal = $('#product-bills-modal');
  const head = $('#pb-modal-head');
  const body = $('#pb-modal-body');
  const foot = $('#pb-modal-foot');
  if (!modal || !head || !body || !foot) return;

  const pb = state.members.productBills;
  if (!pb.open) return;

  const isAdmin = isExactAdminUser(state.user);
  const canToggleSpend = Boolean(isAdmin && pb.canViewAdminSpend);
  const showSpend = Boolean(canToggleSpend && state.members.showAdminSpend === true);
  const spendToggleBtn = canToggleSpend
    ? `<button class="btn btn-xs ${showSpend ? 'btn-secondary' : 'btn-ghost'}" type="button" data-action="toggle-admin-spend" aria-pressed="${String(showSpend)}" style="border:1px solid var(--border-strong);min-height:36px">${showSpend ? 'ซ่อนยอดเงิน (฿)' : 'แสดงยอดเงิน (฿)'}</button>`
    : '';
  const closeBtn = `<button class="btn btn-ghost mh-btn-icon-touch" type="button" data-close-modal="product-bills-modal" aria-label="ปิดหน้าต่าง"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;

  if (pb.view === 'detail') {
    const bill = pb.billDetail || {};
    const items = Array.isArray(bill.items) ? [...bill.items].sort((a, b) => Number(a.lineNo ?? 0) - Number(b.lineNo ?? 0)) : [];
    head.innerHTML = `
      <div class="pb-modal-head-wrap">
        <div class="pb-modal-head-main">
          <div class="pb-modal-head-top">
            <button class="btn btn-secondary btn-xs" type="button" data-action="pb-back-list" style="min-height:32px">← กลับไปรายการบิล</button>
            <span class="code-pill tabular">${escapeHtml(pb.billCode || '—')}</span>
          </div>
          <h2 id="pb-modal-title">รายละเอียดบิล ${escapeHtml(pb.billCode || '')}</h2>
          <p>${escapeHtml(pb.memberLabel || 'สมาชิก')}${pb.productName ? ` · สินค้าที่เลือก: ${escapeHtml(pb.productName)}` : ''}</p>
        </div>
        <div class="pb-modal-head-actions">
          ${spendToggleBtn}
          ${closeBtn}
        </div>
      </div>
    `;

    if (pb.detailLoading && !pb.billDetail) {
      body.innerHTML = `<div class="mh-skeleton-wrap" style="padding:0" aria-busy="true"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>`;
    } else if (pb.detailError && !pb.billDetail) {
      body.innerHTML = `
        <div class="form-error-box" role="alert">${escapeHtml(pb.detailError)}</div>
        <div><button class="btn btn-secondary btn-sm" type="button" data-action="pb-retry-detail">ลองโหลดใหม่</button></div>
      `;
    } else {
      const billTime = bill.soldAt ? mhFormatThaiDateTime(bill.soldAt) : mhFormatThaiDate(bill.soldDateBkk);
      const lineCount = Number(bill.lineCount ?? items.length);
      const rowsHtml = items.length
        ? items.map((it, idx) => {
            const isTarget = pbIsTargetProduct(it, pb);
            const qtyStr = `${Number(it.qty ?? 0).toLocaleString('th-TH')} ${escapeHtml(it.unit || '')}`.trim();
            return `
              <tr class="${isTarget ? 'is-target-product' : ''}">
                <td class="tabular" style="color:var(--text-muted);width:44px">${Number(it.lineNo ?? idx + 1)}</td>
                <td>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <strong style="font-size:13px">${escapeHtml(it.productName || '—')}</strong>
                    ${isTarget ? '<span class="pb-target-tag">สินค้านี้</span>' : ''}
                  </div>
                  ${it.sku ? `<div style="margin-top:3px"><span class="code-pill tabular">${escapeHtml(it.sku)}</span></div>` : ''}
                </td>
                <td class="num tabular"><strong>${qtyStr}</strong></td>
              </tr>
            `;
          }).join('')
        : `<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">ไม่พบรายการสินค้าในบิลนี้</td></tr>`;

      body.innerHTML = `
        <div class="detail-box">
          <div class="pb-detail-summary">
            <div class="fact-box"><span>เลขที่บิล</span><strong class="tabular">${escapeHtml(bill.billCode || pb.billCode || '—')}</strong></div>
            <div class="fact-box"><span>วันเวลาที่ขาย</span><strong class="tabular">${escapeHtml(billTime)}</strong></div>
            <div class="fact-box"><span>จำนวนรายการ</span><strong class="tabular">${lineCount.toLocaleString('th-TH')} รายการ</strong></div>
            <div class="fact-box"><span>แต้มที่ได้รับ</span><strong class="tabular">${Number(bill.earnedPoints ?? 0).toLocaleString('th-TH')} แต้ม</strong></div>
            ${showSpend ? `<div class="fact-box"><span>ยอดสุทธิ (ADMIN)</span><strong class="tabular" style="color:#92400e">${escapeHtml(mhFormatBahtFromSatang(bill.netSatang))}</strong></div>` : ''}
          </div>
        </div>
        <div class="pb-items-wrap">
          <table class="pb-items-table">
            <thead>
              <tr>
                <th>#</th>
                <th>สินค้า / รหัส SKU</th>
                <th class="num">จำนวน</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }

    foot.innerHTML = `
      <button class="btn btn-secondary mh-btn-touch" type="button" data-action="pb-back-list">← กลับไปรายการบิล</button>
      <button class="btn btn-secondary mh-btn-touch" type="button" data-close-modal="product-bills-modal">ปิด</button>
    `;
    return;
  }

  // View 1: Bills List
  head.innerHTML = `
    <div class="pb-modal-head-wrap">
      <div class="pb-modal-head-main">
        <div class="pb-modal-head-top">
          ${pb.sku ? `<span class="code-pill tabular">${escapeHtml(pb.sku)}</span>` : ''}
          ${pb.total > 0 ? `<span class="mh-tag-pill tabular" data-pb-total-pill="1">${Number(pb.total).toLocaleString('th-TH')} บิล</span>` : ''}
        </div>
        <h2 id="pb-modal-title">${escapeHtml(pb.productName || 'รายการบิลที่สั่งซื้อ')}</h2>
        <p>${escapeHtml(pb.memberLabel || 'สมาชิก')}</p>
      </div>
      <div class="pb-modal-head-actions">
        ${spendToggleBtn}
        ${closeBtn}
      </div>
    </div>
  `;

  if (pb.loading && pb.items.length === 0) {
    body.innerHTML = `<div class="mh-skeleton-wrap" style="padding:0" aria-busy="true"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>`;
  } else if (pb.error && pb.items.length === 0) {
    body.innerHTML = `
      <div class="form-error-box" role="alert">${escapeHtml(pb.error)}</div>
      <div><button class="btn btn-secondary btn-sm" type="button" data-action="pb-retry-list">ลองโหลดใหม่</button></div>
    `;
  } else if (!pb.items.length) {
    body.innerHTML = `<div class="empty-state"><h3>ไม่พบบิลที่สั่งซื้อสินค้านี้</h3><p>อาจเป็นรายการที่ยังไม่มีข้อมูลหัวบิลหรือถูกยกเลิกแล้ว</p></div>`;
  } else {
    const cardsHtml = pb.items.map(b => renderProductBillRowHtml(b, pb, showSpend)).join('');

    const loadMoreHtml = pb.nextOffset !== null
      ? `<div style="text-align:center;padding-top:4px"><button class="btn btn-secondary btn-sm" type="button" data-action="pb-load-more" ${pb.loading ? 'disabled' : ''}>${pb.loading ? 'กำลังโหลดเพิ่ม...' : 'โหลดบิลเพิ่ม'}</button></div>`
      : '';

    body.innerHTML = `
      ${pb.error ? `<div class="form-error-box" role="alert">${escapeHtml(pb.error)}</div>` : ''}
      <div class="pb-bills-list">${cardsHtml}</div>
      ${loadMoreHtml}
    `;
  }

  foot.innerHTML = `
    <span class="tabular" data-pb-foot-summary="1" style="font-size:12px;color:var(--text-muted)">${pb.items.length ? `แสดง ${pb.items.length.toLocaleString('th-TH')} จาก ${pb.total.toLocaleString('th-TH')} บิล` : 'คลิกที่บิลเพื่อดูรายการสินค้าทั้งหมดในบิล'}</span>
    <button class="btn btn-secondary mh-btn-touch" type="button" data-close-modal="product-bills-modal">ปิด</button>
  `;
}

async function handleMemberProfileSave(e) {
  e.preventDefault();
  if (!hasAdminRole(state.user)) return;
  const memberId = mhMemberId(state.members.detail?.member) || state.members.detailId;
  if (!memberId) return;
  const errEl = $('#member-profile-error');
  if (errEl) errEl.hidden = true;
  const aliases = ($('#mp-aliases')?.value || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 15);
  const deliveryAddress = $('#mp-address')?.value?.trim() || null;
  const province = $('#mp-province')?.value?.trim() || null;
  const carrier = $('#mp-carrier')?.value?.trim() || null;
  const mapsUrl = $('#mp-mapsUrl')?.value?.trim() || null;
  const notes = $('#mp-notes')?.value?.trim() || null;
  const btn = $('#btn-member-profile-save');
  btn.disabled = true;
  try {
    await adminPost('member_upsert_profile', { memberId, aliases, deliveryAddress, province, carrier, mapsUrl, notes });
    invalidateMembersAfterMutation(memberId);
    toast('บันทึกข้อมูลสมาชิกแล้ว', 'ok');
    await Promise.all([openMemberDrawer(memberId, 'profile', { forceRefresh: true }), loadMembersTab()]);
  } catch (err) {
    if (errEl) { errEl.textContent = err.message || 'บันทึกไม่สำเร็จ'; errEl.hidden = false; }
  } finally {
    btn.disabled = false;
  }
}

async function ensureMembersOptionsLoaded() {
  if (Array.isArray(state.members.optionItems) && state.members.optionItems.length) {
    return state.members.optionItems;
  }
  try {
    const res = await membersHubPost(CASEBOT_MEMBERS_HUB_URL, 'members-hub', { view: 'members', query: '', limit: 50, offset: 0 });
    if (Array.isArray(res?.items) && res.items.length) {
      state.members.optionItems = sanitizeMemberItemsForRole(res.items);
      return state.members.optionItems;
    }
  } catch (_) {}
  return Array.isArray(state.members.items) ? state.members.items : [];
}

async function openPreorderModal(preselectedMemberId = '') {
  if (!hasAdminRole(state.user)) {
    toast('เฉพาะ ADMIN / MANAGER / SUPERVISOR ที่สร้างฝากสั่งได้', 'warn');
    return;
  }
  $('#preorder-error').hidden = true;
  $('#po-itemName').value = '';
  $('#po-qty').value = '';
  $('#po-unit').value = '';
  $('#po-sku').value = '';
  $('#po-note').value = '';
  const list = await ensureMembersOptionsLoaded();
  const sel = $('#po-memberId');
  sel.innerHTML = list.map(m => `<option value="${escapeHtml(mhMemberId(m))}">${escapeHtml(mhMemberDisplayName(m))} (${escapeHtml(mhMemberCode(m))})</option>`).join('');
  if (preselectedMemberId && list.some(m => mhMemberId(m) === preselectedMemberId)) sel.value = preselectedMemberId;
  openModal('preorder-modal');
}

async function handlePreorderSubmit(e) {
  e.preventDefault();
  const errEl = $('#preorder-error');
  errEl.hidden = true;
  const memberId = $('#po-memberId').value;
  const itemName = $('#po-itemName').value.trim();
  const qtyRaw = $('#po-qty').value.trim();
  const unit = $('#po-unit').value.trim();
  const sku = $('#po-sku').value.trim();
  const note = $('#po-note').value.trim();
  if (!memberId || !itemName) {
    errEl.textContent = 'กรุณาเลือกสมาชิกและระบุชื่อสินค้าที่ฝากสั่ง';
    errEl.hidden = false;
    return;
  }
  const quantity = qtyRaw ? Number(qtyRaw) : undefined;
  if (qtyRaw && (!Number.isFinite(quantity) || quantity <= 0)) {
    errEl.textContent = 'จำนวนต้องเป็นตัวเลขมากกว่า 0';
    errEl.hidden = false;
    return;
  }
  const btn = $('#btn-preorder-save');
  btn.disabled = true;
  try {
    const created = await adminPost('member_preorder_create', { memberId, itemName, ...(quantity ? { quantity } : {}), ...(unit ? { unit } : {}), ...(sku ? { sku } : {}), ...(note ? { note } : {}) });
    invalidateMembersAfterMutation(memberId);
    closeModal('preorder-modal');
    toast(`บันทึกรายการฝากสั่ง ${created.code || ''} แล้ว`, 'ok');
    const refreshes = [loadMembersTab()];
    if (!$('#member-detail-drawer').hidden && state.members.detailId) {
      refreshes.push(openMemberDrawer(state.members.detailId, state.members.detailTab, { forceRefresh: true }));
    }
    await Promise.all(refreshes);
  } catch (err) {
    errEl.textContent = err.message || 'บันทึกรายการฝากสั่งไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
  }
}

async function openInquiryModal(preselectedMemberId = '') {
  $('#inquiry-error').hidden = true;
  $('#inq-itemName').value = '';
  $('#inq-specNote').value = '';
  $('#inq-qtyNote').value = '';
  $('#inq-notes').value = '';
  const list = await ensureMembersOptionsLoaded();
  const sel = $('#inq-memberId');
  sel.innerHTML = list.map(m => `<option value="${escapeHtml(mhMemberId(m))}">${escapeHtml(mhMemberDisplayName(m))} (${escapeHtml(mhMemberCode(m))})</option>`).join('');
  if (preselectedMemberId && list.some(m => mhMemberId(m) === preselectedMemberId)) sel.value = preselectedMemberId;
  openModal('inquiry-modal');
}

async function handleInquirySubmit(e) {
  e.preventDefault();
  const errEl = $('#inquiry-error');
  errEl.hidden = true;
  const memberId = $('#inq-memberId').value;
  const itemName = $('#inq-itemName').value.trim();
  const specNote = $('#inq-specNote').value.trim();
  const qtyNote = $('#inq-qtyNote').value.trim();
  const notes = $('#inq-notes').value.trim();
  if (!memberId || !itemName) {
    errEl.textContent = 'กรุณาเลือกลูกค้าสมาชิกและระบุชื่อสินค้าที่ถามหา';
    errEl.hidden = false;
    return;
  }
  const btn = $('#btn-inquiry-save');
  btn.disabled = true;
  try {
    await membersHubPost(CASEBOT_MEMBER_INQUIRIES_URL, 'member-inquiries', {
      action: 'create',
      memberId,
      itemName,
      ...(specNote ? { specNote } : {}),
      ...(qtyNote ? { qtyNote } : {}),
      ...(notes ? { notes } : {})
    });
    invalidateMembersAfterMutation(memberId);
    closeModal('inquiry-modal');
    toast('บันทึกสินค้าที่ลูกค้าถามหาแล้ว', 'ok');
    const refreshes = [loadMembersTab()];
    if (!$('#member-detail-drawer').hidden && state.members.detailId) {
      refreshes.push(openMemberDrawer(state.members.detailId, state.members.detailTab, { forceRefresh: true }));
    }
    await Promise.all(refreshes);
  } catch (err) {
    if (err?.status === 401) return;
    errEl.textContent = err.message || 'บันทึกรายการไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
  }
}

async function handleInquiryAction(id, actionName) {
  if (!id || !actionName) return;
  try {
    await membersHubPost(CASEBOT_MEMBER_INQUIRIES_URL, 'member-inquiries', {
      action: actionName === 'sourced' ? 'update' : actionName,
      id,
      ...(actionName === 'sourced' ? { status: 'sourced' } : {})
    });
    invalidateMembersAfterMutation();
    const msg = actionName === 'sourced' ? 'อัปเดตสถานะ: หาได้แล้ว'
      : actionName === 'convert_to_preorder' ? 'เปลี่ยนเป็นรายการฝากสั่งแล้ว'
      : 'ปิดรายการสินค้าถามหาแล้ว';
    toast(msg, 'ok');
    const refreshes = [loadMembersTab()];
    if (!$('#member-detail-drawer').hidden && state.members.detailId) {
      refreshes.push(openMemberDrawer(state.members.detailId, state.members.detailTab, { forceRefresh: true }));
    }
    await Promise.all(refreshes);
  } catch (err) {
    if (err?.status === 401) return;
    toast(err?.message || 'อัปเดตรายการไม่สำเร็จ', 'err');
  }
}

// ===== Low-Stock Read-Only Tab (Phase 4) =====
function formatLowStockTime(iso) {
  if (!iso) return 'ไม่ทราบเวลาอัปเดต';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ไม่ทราบเวลาอัปเดต';
  const formatted = thLongDateTimeFormat.format(d);
  return formatted.endsWith('น.') ? formatted : `${formatted} น.`;
}

function formatExactDecimal(val) {
  if (val === null || val === undefined || val === '') return '—';
  let raw = typeof val === 'number'
    ? (Number.isFinite(val) ? String(val) : '')
    : String(val).trim();
  if (!raw) return '—';
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return raw;
  const sign = match[1] === '-' ? '-' : '';
  const intPart = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fracPart = match[3] !== undefined ? `.${match[3]}` : '';
  return `${sign}${intPart}${fracPart}`;
}

function formatQtyWithUnit(val, unit) {
  const num = formatExactDecimal(val);
  if (num === '—') return '—';
  const cleanUnit = unit ? String(unit).trim() : '';
  return cleanUnit ? `${num} ${cleanUnit}` : num;
}

function lowStockStatusMeta(status) {
  return LOW_STOCK_STATUS_META[status] || { label: status || 'รอตรวจสอบ', tone: 'unresolved' };
}

function lowStockReasonLabel(reason) {
  if (!reason) return '';
  return LOW_STOCK_REASON_LABELS[reason] || String(reason);
}

function renderLowStockStatusBadge(status, reason) {
  const meta = lowStockStatusMeta(status);
  const reasonText = lowStockReasonLabel(reason);
  return `
    <div>
      <span class="ls-status-badge ${escapeHtml(meta.tone)}">${escapeHtml(meta.label)}</span>
      ${reasonText ? `<div class="ls-reason-note">${escapeHtml(reasonText)}</div>` : ''}
    </div>
  `;
}

function renderLowStockHeaderAndFilters() {
  const ls = state.lowStock;
  const counts = ls.counts || createEmptyLowStockCounts();
  const showCounts = ls.loaded && !ls.error;
  const countBadge = $('#low-stock-count-badge');
  if (countBadge) {
    countBadge.textContent = showCounts ? `${Number(ls.total || 0).toLocaleString('th-TH')} รายการ` : '—';
  }
  const navBadge = $('#nav-badge-low-stock');
  if (navBadge) {
    if (showCounts) {
      const urgent = Number(counts.out || 0) + Number(counts.low || 0);
      navBadge.textContent = String(urgent > 0 ? urgent : Number(counts.all || 0));
    } else {
      navBadge.textContent = '';
    }
  }
  LOW_STOCK_STATUS_KEYS.forEach(key => {
    const pill = $(`[data-ls-status="${key}"]`);
    if (pill) pill.setAttribute('aria-pressed', String(ls.status === key));
    const countEl = $(`[data-ls-count="${key}"]`);
    if (countEl) {
      countEl.textContent = showCounts ? Number(counts[key] ?? 0).toLocaleString('th-TH') : '—';
    }
  });

  const cutoffBar = $('#low-stock-cutoff-bar');
  const cutoffEl = $('#low-stock-cutoff');
  if (cutoffBar && cutoffEl) {
    if (!showCounts) {
      cutoffBar.hidden = true;
      cutoffEl.className = 'ls-cutoff-pill';
      cutoffEl.replaceChildren();
    } else {
      cutoffBar.hidden = false;
      const hasTimestamp = Boolean(ls.sourceSyncedAt && !Number.isNaN(new Date(ls.sourceSyncedAt).getTime()));
      const formatted = hasTimestamp ? formatLowStockTime(ls.sourceSyncedAt) : '';
      let cls = 'unknown';
      let text = 'ไม่ทราบเวลาอัปเดต';
      if (ls.sourceFresh === false) {
        cls = 'stale';
        text = hasTimestamp
          ? `ข้อมูลเก่ากว่ากำหนด · อัปเดตล่าสุด ${formatted}`
          : 'ข้อมูลเก่ากว่ากำหนด · ไม่ทราบเวลาอัปเดต';
      } else if (hasTimestamp) {
        cls = 'fresh';
        text = `อัปเดตล่าสุด ${formatted}`;
      }
      cutoffEl.className = `ls-cutoff-pill ${cls}`;
      cutoffEl.innerHTML = `<span class="ls-cutoff-dot" aria-hidden="true"></span><span>${escapeHtml(text)}</span>`;
    }
  }

  const clearBtn = $('#low-stock-search-clear');
  if (clearBtn) clearBtn.hidden = !ls.query;
}

function renderLowStockList() {
  const container = $('#low-stock-list-container');
  if (!container) return;
  const ls = state.lowStock;
  const pag = $('#low-stock-pagination');
  const liveStatus = $('#low-stock-live-status');
  renderLowStockHeaderAndFilters();

  if (pag) pag.hidden = true;

  if (ls.loading && !ls.loaded) {
    container.classList.remove('is-refreshing');
    container.setAttribute('aria-busy', 'true');
    container.innerHTML = `<div class="mh-skeleton-wrap" aria-label="กำลังโหลดรายการสต็อกต่ำ"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>`;
    return;
  }

  if (ls.error) {
    container.classList.remove('is-refreshing');
    container.removeAttribute('aria-busy');
    const isForbidden = ls.errorKind === 'forbidden';
    const title = isForbidden ? 'ไม่มีสิทธิ์เข้าถึงข้อมูลสต็อกต่ำ' : 'ไม่สามารถโหลดรายการสต็อกต่ำได้';
    const bannerClass = isForbidden ? 'alert-banner' : 'alert-banner warn';
    const retryHtml = isForbidden
      ? ''
      : `<button class="btn btn-secondary btn-sm" type="button" data-action="retry-low-stock">ลองอีกครั้ง</button>`;
    container.innerHTML = `
      <div class="ls-banner-wrap">
        <div class="${bannerClass}" role="alert" data-ls-error-kind="${escapeHtml(ls.errorKind || 'unavailable')}">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <p>${escapeHtml(ls.error)}</p>
          </div>
          ${retryHtml}
        </div>
      </div>
    `;
    if (liveStatus) liveStatus.textContent = `${title}: ${ls.error}`;
    return;
  }

  const items = Array.isArray(ls.items) ? ls.items : [];
  const total = Number(ls.total || 0);
  const page = Math.max(1, Number(ls.page || 1));
  const pageSize = Math.max(1, Number(ls.pageSize || LOW_STOCK_PAGE_SIZE));
  const hasFilter = Boolean(ls.query || ls.status !== 'all');

  if (!items.length) {
    const emptyMsg = hasFilter
      ? 'ลองเปลี่ยนสถานะที่เลือกหรือล้างคำค้นหาเพื่อดูรายการทั้งหมด'
      : 'ยังไม่มีรายการสต็อกต่ำที่ต้องติดตามในขณะนี้';
    container.innerHTML = `
      <div class="empty-state">
        <h3>ไม่พบรายการสต็อกตรงเงื่อนไข</h3>
        <p>${escapeHtml(emptyMsg)}</p>
        ${hasFilter ? '<button class="btn btn-secondary mh-btn-touch" type="button" data-action="reset-low-stock-filters">ล้างตัวกรองทั้งหมด</button>' : ''}
      </div>
    `;
    if (liveStatus) liveStatus.textContent = 'ไม่พบรายการสต็อกตรงเงื่อนไข';
    return;
  }

  if (mobileMq.matches) {
    const cardsHtml = items.map(item => {
      const meta = lowStockStatusMeta(item.status);
      const qtyLabel = formatQtyWithUnit(item.qty, item.stockUnit);
      const thresholdLabel = formatQtyWithUnit(item.threshold, item.ruleUnit);
      const timeLabel = formatLowStockTime(item.sourceSyncedAt || ls.sourceSyncedAt);
      const oversoldHtml = item.oversold === true
        ? `<span class="ls-oversold-tag">ขายเกินสต็อก</span>`
        : '';
      return `
        <article class="ls-card is-${escapeHtml(meta.tone)}" data-ls-rule-id="${escapeHtml(item.ruleId || '')}" data-ls-status-row="${escapeHtml(item.status || '')}">
          <div class="ls-card-head">
            <div class="ls-card-name">${escapeHtml(item.name || '—')}</div>
            ${renderLowStockStatusBadge(item.status, item.reason)}
          </div>
          <div class="ls-card-meta">
            <span class="code-pill tabular">${escapeHtml(item.sku || '—')}</span>
            ${item.scopeLabel ? `<span>${escapeHtml(item.scopeLabel)}</span>` : ''}
          </div>
          <div class="mh-card-grid">
            <div class="mh-card-stat">
              <span>คงเหลือ</span>
              <strong>${escapeHtml(qtyLabel)}</strong>
              ${oversoldHtml}
            </div>
            <div class="mh-card-stat">
              <span>เกณฑ์เตือน</span>
              <strong>${escapeHtml(thresholdLabel)}</strong>
            </div>
          </div>
          <div class="ls-card-foot">
            <span>เวลาข้อมูล</span>
            <span class="tabular">${escapeHtml(timeLabel)}</span>
          </div>
        </article>
      `;
    }).join('');
    container.innerHTML = `<div class="ls-mobile-cards">${cardsHtml}</div>`;
  } else {
    const rowsHtml = items.map(item => {
      const meta = lowStockStatusMeta(item.status);
      const qtyLabel = formatQtyWithUnit(item.qty, item.stockUnit);
      const thresholdLabel = formatQtyWithUnit(item.threshold, item.ruleUnit);
      const timeLabel = formatLowStockTime(item.sourceSyncedAt || ls.sourceSyncedAt);
      const oversoldHtml = item.oversold === true
        ? `<div><span class="ls-oversold-tag">ขายเกินสต็อก</span></div>`
        : '';
      return `
        <tr class="is-${escapeHtml(meta.tone)}" data-ls-rule-id="${escapeHtml(item.ruleId || '')}" data-ls-status-row="${escapeHtml(item.status || '')}">
          <td><span class="code-pill tabular">${escapeHtml(item.sku || '—')}</span></td>
          <td style="font-weight:700;color:var(--text)">${escapeHtml(item.name || '—')}</td>
          <td style="color:var(--text-secondary)">${escapeHtml(item.scopeLabel || '—')}</td>
          <td class="num">
            <div style="font-weight:700;color:var(--text)">${escapeHtml(qtyLabel)}</div>
            ${oversoldHtml}
          </td>
          <td class="num" style="color:var(--text-secondary);font-weight:600">${escapeHtml(thresholdLabel)}</td>
          <td>${renderLowStockStatusBadge(item.status, item.reason)}</td>
          <td class="tabular" style="font-size:12.5px;color:var(--text-muted);white-space:nowrap">${escapeHtml(timeLabel)}</td>
        </tr>
      `;
    }).join('');
    container.innerHTML = `
      <div class="ls-desktop-table-wrap">
        <table class="ls-table" aria-label="ตารางรายการสต็อกต่ำ">
          <thead>
            <tr>
              <th scope="col">SKU</th>
              <th scope="col">สินค้า</th>
              <th scope="col">กลุ่ม/ขอบเขต</th>
              <th scope="col" class="num">คงเหลือ</th>
              <th scope="col" class="num">เกณฑ์เตือน</th>
              <th scope="col">สถานะ</th>
              <th scope="col">เวลาข้อมูล</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (pag && (total > pageSize || page > 1)) {
    pag.hidden = false;
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(total, start + items.length - 1);
    $('#low-stock-page-info').textContent = `แสดง ${start.toLocaleString('th-TH')}–${end.toLocaleString('th-TH')} จาก ${total.toLocaleString('th-TH')} รายการ (หน้า ${page.toLocaleString('th-TH')} / ${totalPages.toLocaleString('th-TH')})`;
    $('#low-stock-prev-btn').disabled = page <= 1 || ls.loading;
    $('#low-stock-next-btn').disabled = page >= totalPages || ls.loading;
  }
  if (liveStatus) {
    liveStatus.textContent = `แสดง ${items.length.toLocaleString('th-TH')} จาก ${total.toLocaleString('th-TH')} รายการสต็อก`;
  }
}

async function loadLowStockTab({ resetPage = false } = {}) {
  if (!isDashboardStaff(state.user)) return;
  if (resetPage) state.lowStock.page = 1;

  const generation = state.accessGeneration;
  const reqSeq = ++state.lowStock.requestSeq;
  state.lowStock.controller?.abort();
  const controller = new AbortController();
  state.lowStock.controller = controller;

  const container = $('#low-stock-list-container');
  const canDim = state.lowStock.loaded && !state.lowStock.error && Boolean(container && container.children.length);
  state.lowStock.loading = true;
  state.lowStock.error = null;
  state.lowStock.errorKind = null;
  if (canDim) {
    container.classList.add('is-refreshing');
    container.setAttribute('aria-busy', 'true');
    renderLowStockHeaderAndFilters();
  } else {
    renderLowStockList();
  }

  const payload = {
    status: state.lowStock.status || 'all',
    query: (state.lowStock.query || '').trim(),
    page: Math.max(1, Number(state.lowStock.page || 1)),
    pageSize: state.lowStock.pageSize || LOW_STOCK_PAGE_SIZE
  };

  try {
    const res = await lowStockPost(payload, { controller });
    if (generation !== state.accessGeneration || reqSeq !== state.lowStock.requestSeq) return;
    const counts = res?.counts && typeof res.counts === 'object' ? res.counts : {};
    state.lowStock.readOnly = res?.readOnly !== false;
    state.lowStock.sourceSyncedAt = typeof res?.sourceSyncedAt === 'string' && res.sourceSyncedAt.trim()
      ? res.sourceSyncedAt.trim()
      : null;
    state.lowStock.sourceFresh = typeof res?.sourceFresh === 'boolean' ? res.sourceFresh : null;
    state.lowStock.maxAgeMinutes = Number.isFinite(Number(res?.maxAgeMinutes)) ? Number(res.maxAgeMinutes) : null;
    state.lowStock.counts = {
      all: Number(counts.all || 0),
      out: Number(counts.out || 0),
      low: Number(counts.low || 0),
      clear: Number(counts.clear || 0),
      unresolved: Number(counts.unresolved || 0)
    };
    state.lowStock.page = Math.max(1, Number(res?.page || payload.page || 1));
    state.lowStock.pageSize = Math.max(1, Number(res?.pageSize || payload.pageSize || LOW_STOCK_PAGE_SIZE));
    state.lowStock.total = Math.max(0, Number(res?.total ?? (Array.isArray(res?.items) ? res.items.length : 0)));
    state.lowStock.items = Array.isArray(res?.items) ? res.items : [];
    state.lowStock.loaded = true;
    state.lowStock.error = null;
    state.lowStock.errorKind = null;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError' || err?.status === 401) return;
    if (generation !== state.accessGeneration || reqSeq !== state.lowStock.requestSeq) return;
    resetLowStockResultsOnly();
    state.lowStock.error = err?.message || 'ขณะนี้ไม่สามารถตรวจสอบรายการสต็อกต่ำได้ กรุณาลองใหม่อีกครั้ง';
    state.lowStock.errorKind = err?.status === 403 || err?.kind === 'forbidden' ? 'forbidden' : 'unavailable';
  } finally {
    if (generation === state.accessGeneration && reqSeq === state.lowStock.requestSeq) {
      state.lowStock.loading = false;
      if (state.lowStock.controller === controller) state.lowStock.controller = null;
      container?.classList.remove('is-refreshing');
      container?.removeAttribute('aria-busy');
      renderLowStockList();
    }
  }
}

// ===== Damage / Claim Follow-up Tab: rendering + actions (Plan 20261207-009) =====
const dcDateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const DAMAGE_CLAIM_EVENT_LABELS = {
  created: 'เปิดใบเคลม',
  claim_created: 'เปิดใบเคลม',
  delivery_scheduled: 'Vendor นัดส่งของเปลี่ยน',
  vendor_response: 'บันทึกผล Vendor',
  follow_up: 'บันทึกการติดตาม',
  note: 'บันทึกการติดตาม',
  discount_pending: 'รอหักส่วนลด / CN',
  received: 'รับของเปลี่ยนคืนแล้ว',
  mark_received: 'รับของเปลี่ยนคืนแล้ว',
  closed: 'ปิดงาน'
};

function dcText(value) {
  return String(value ?? '').trim();
}

function dcList(value) {
  return Array.isArray(value) ? value.map(dcText).filter(Boolean) : [];
}

function dcCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function formatDcDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dcText(value));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

function formatDcDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return dcDateTimeFormat.format(d).replace(',', '');
}

function dcMatches(query, fields) {
  const needle = dcText(query).toLowerCase();
  if (!needle) return true;
  return fields.some(f => String(f ?? '').toLowerCase().includes(needle));
}

function damageClaimsCanWrite() {
  const dc = state.damageClaims;
  return dc.canWrite === true && dc.loaded && !dc.error && hasAdminRole(state.user);
}

function damageClaimCategory(bill) {
  const status = dcText(bill?.status);
  const resolution = dcText(bill?.expectedResolution);
  const discountRe = /ส่วนลด|CN|ลดหนี้|หักใบ|หักบิล/i;
  const closed = bill?.isClosed === true || /ปิดงาน|ปิดแล้ว|เสร็จสิ้น|รับของครบ|รับสินค้าครบ|ยกเลิก/.test(status);
  const scheduled = !closed && (/รอรับสินค้า|นัดรับ|นัดส่ง|รอเปลี่ยน/.test(status)
    || (!discountRe.test(status) && /เปลี่ยนสินค้า|รับสินค้าใหม่/.test(resolution)));
  const discount = !closed && !scheduled && discountRe.test(`${status} ${resolution}`);
  const overdue = !closed && bill?.isOverdue === true;
  const tone = closed ? 'emerald' : overdue ? 'rose' : scheduled ? 'blue' : discount ? 'amber' : 'indigo';
  return { closed, scheduled, discount, overdue, tone };
}

function countDamageClaimFilters(bills) {
  const counts = { all: 0, scheduled: 0, discount: 0, overdue: 0, closed: 0 };
  bills.forEach(bill => {
    const cat = damageClaimCategory(bill);
    counts.all++;
    if (cat.scheduled) counts.scheduled++;
    if (cat.discount) counts.discount++;
    if (cat.overdue) counts.overdue++;
    if (cat.closed) counts.closed++;
  });
  return counts;
}

function filteredDamagedItems() {
  const dc = state.damageClaims;
  return dc.damagedItems.filter(item => {
    if (dc.damagedStatus !== 'all' && dcText(item.status) !== dc.damagedStatus) return false;
    if (dc.damagedVendor && dcText(item.vendorName) !== dc.damagedVendor) return false;
    return dcMatches(dc.damagedQuery, [item.sku, item.productName, item.vendorName, item.warehouse, item.remark]);
  });
}

function filteredClaimBills() {
  const dc = state.damageClaims;
  return dc.claimBills.filter(bill => {
    if (dc.claimFilter !== 'all' && !damageClaimCategory(bill)[dc.claimFilter]) return false;
    const items = Array.isArray(bill.items) ? bill.items : [];
    return dcMatches(dc.claimsQuery, [
      bill.claimNumber, bill.vendorName, bill.status, bill.warehouse, bill.expectedResolution, bill.vendorNote,
      ...items.flatMap(it => [it?.sku, it?.productName])
    ]);
  });
}

function filteredVendorPolicies() {
  const dc = state.damageClaims;
  return dc.vendorPolicies.filter(p => dcMatches(dc.policyQuery, [p.vendorName, ...dcList(p.aliases), p.notes]));
}

function renderDcDaysBadge(days) {
  const n = Number(days);
  if (days === null || days === undefined || days === '' || !Number.isFinite(n) || n < 0) return '';
  const d = Math.floor(n);
  const tone = d >= 14 ? 'rose' : d >= 7 ? 'amber' : '';
  return `<span class="dc-badge ${tone}">${d === 0 ? 'เข้าวันนี้' : `ค้าง ${escapeHtml(d.toLocaleString('th-TH'))} วัน`}</span>`;
}

function renderDcDamagedStatusBadge(status) {
  const text = dcText(status) || 'ไม่ระบุสถานะ';
  const tone = text === 'รอเคลม' ? 'amber' : text === 'เข้าคลังของเสีย - ไม่เคลม' ? 'indigo' : '';
  return `<span class="dc-badge ${tone}">${escapeHtml(text)}</span>`;
}

function renderDamageClaimsHeader() {
  const dc = state.damageClaims;
  const show = dc.loaded && !dc.error;
  const kpi = show && dc.kpi ? dc.kpi : null;
  const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  const fmt = v => dcCount(v).toLocaleString('th-TH');
  setText('#dc-kpi-damaged', kpi ? fmt(kpi.openDamagedRows) : '—');
  setText('#dc-kpi-damaged-foot', kpi ? `จำนวนรวม ${formatExactDecimal(dcCount(kpi.openDamagedQty))} (คละหน่วย)` : 'ค้างอยู่ในคลังของเสีย');
  setText('#dc-kpi-scheduled', kpi ? fmt(kpi.scheduledReplacementCount) : '—');
  setText('#dc-kpi-discount', kpi ? fmt(kpi.pendingDiscountCount) : '—');
  setText('#dc-kpi-overdue', kpi ? fmt(kpi.overdueCount) : '—');
  setText('#nav-badge-damage-claims', kpi ? String(dcCount(kpi.openDamagedRows)) : '');
  const asOf = show ? formatDcDateTime(dc.asOfBkk) : '';
  setText('#dc-asof', show ? (asOf ? `ข้อมูล ณ ${asOf} น.` : 'ไม่ทราบเวลาข้อมูล') : '—');
  const canWrite = damageClaimsCanWrite();
  setText('#dc-access-text', canWrite
    ? 'บันทึกผลได้ (หัวหน้า/ผู้ดูแล) · ไม่แสดงราคา/ต้นทุน'
    : 'อ่านอย่างเดียว · ไม่แสดงราคา/ต้นทุน');
  const addBtn = $('#btn-dc-policy-add');
  if (addBtn) {
    addBtn.hidden = !canWrite;
    addBtn.disabled = dc.saving;
  }
  DAMAGE_CLAIMS_SUBTABS.forEach(key => {
    const selected = dc.subtab === key;
    const btn = $(`[data-dc-subtab="${key}"]`);
    if (btn) {
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    }
    const panel = $(`#dc-panel-${key}`);
    if (panel) panel.hidden = !selected;
  });
  const counts = show ? countDamageClaimFilters(dc.claimBills) : null;
  setText('[data-dc-subcount="damaged"]', show ? dc.damagedItems.length.toLocaleString('th-TH') : '—');
  setText('[data-dc-subcount="claims"]', counts ? (counts.all - counts.closed).toLocaleString('th-TH') : '—');
  setText('[data-dc-subcount="policies"]', show ? dc.vendorPolicies.length.toLocaleString('th-TH') : '—');
  $$('[data-dc-dstatus]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.dcDstatus === dc.damagedStatus)));
  DAMAGE_CLAIM_FILTERS.forEach(key => {
    const btn = $(`[data-dc-cfilter="${key}"]`);
    if (btn) btn.setAttribute('aria-pressed', String(dc.claimFilter === key));
    setText(`[data-dc-ccount="${key}"]`, counts ? counts[key].toLocaleString('th-TH') : '—');
  });
  $$('[data-dc-kpi]').forEach(card => {
    const key = card.dataset.dcKpi;
    const active = show && (key === 'damaged' ? dc.subtab === 'damaged' : dc.subtab === 'claims' && dc.claimFilter === key);
    card.classList.toggle('active', active);
    card.setAttribute('aria-pressed', String(active));
  });
}

function renderDcVendorOptions() {
  const sel = $('#dc-damaged-vendor');
  if (!sel) return;
  const dc = state.damageClaims;
  const vendors = [...new Set(dc.damagedItems.map(i => dcText(i?.vendorName)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'));
  if (dc.damagedVendor && !vendors.includes(dc.damagedVendor)) dc.damagedVendor = '';
  sel.innerHTML = `<option value="">ทุก Vendor (${escapeHtml(vendors.length.toLocaleString('th-TH'))})</option>`
    + vendors.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
  sel.value = dc.damagedVendor;
}

function renderDcEmpty(title, message, resetAction) {
  return `
    <div class="empty-state">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      ${resetAction ? `<button class="btn btn-secondary mh-btn-touch" type="button" data-dc-action="${escapeHtml(resetAction)}">ล้างตัวกรองทั้งหมด</button>` : ''}
    </div>
  `;
}

function renderDcDamaged() {
  const container = $('#dc-damaged-list');
  if (!container) return;
  const dc = state.damageClaims;
  const items = filteredDamagedItems();
  const hasFilter = Boolean(dcText(dc.damagedQuery) || dc.damagedVendor || dc.damagedStatus !== 'all');
  const live = $('#dc-live-status');
  if (!items.length) {
    container.innerHTML = hasFilter
      ? renderDcEmpty('ไม่พบของเสียตรงเงื่อนไข', 'ลองเปลี่ยน Vendor สถานะ หรือล้างคำค้นหา', 'reset-damaged')
      : renderDcEmpty('ไม่มีของเสียค้างคลัง', 'ยังไม่มีรายการของเสียที่ต้องติดตามในขณะนี้', '');
    if (live) live.textContent = 'ไม่พบของเสียตรงเงื่อนไข';
    return;
  }
  if (mobileMq.matches) {
    container.innerHTML = `<div class="dc-cards">${items.map(item => {
      const statusText = dcText(item.status);
      const tone = statusText === 'รอเคลม' ? 'amber' : 'indigo';
      const intake = formatDcDate(item.intakeDate);
      return `
        <article class="dc-card tone-${tone}" data-dc-damaged-id="${escapeHtml(item.id || '')}">
          <div class="dc-card-head">
            <div>
              <div class="dc-card-title">${escapeHtml(item.productName || '—')}</div>
              <div class="dc-meta"><span class="code-pill tabular">${escapeHtml(item.sku || '—')}</span><span>${escapeHtml(item.vendorName || 'ไม่ระบุ Vendor')}</span></div>
            </div>
            <div class="dc-badges">${renderDcDamagedStatusBadge(item.status)}${renderDcDaysBadge(item.daysOpen)}</div>
          </div>
          <div class="mh-card-grid">
            <div class="mh-card-stat"><span>จำนวนของเสีย</span><strong>${escapeHtml(formatQtyWithUnit(item.damagedQty, item.unit))}</strong></div>
            <div class="mh-card-stat"><span>ยังไม่เปิดเคลม</span><strong>${escapeHtml(formatQtyWithUnit(item.availableQty, item.unit))}</strong></div>
            <div class="mh-card-stat"><span>คลัง</span><strong>${escapeHtml(item.warehouse || '—')}</strong></div>
            <div class="mh-card-stat"><span>รับเข้า (ว/ด/ป ค.ศ.)</span><strong>${escapeHtml(intake || '—')}</strong></div>
          </div>
          ${dcText(item.remark) ? `<div class="dc-meta">หมายเหตุ: ${escapeHtml(item.remark)}</div>` : ''}
        </article>
      `;
    }).join('')}</div>`;
  } else {
    const rowsHtml = items.map(item => `
      <tr data-dc-damaged-id="${escapeHtml(item.id || '')}">
        <td><span class="code-pill tabular">${escapeHtml(item.sku || '—')}</span></td>
        <td style="font-weight:700;color:var(--text)">${escapeHtml(item.productName || '—')}${dcText(item.remark) ? `<div class="ls-reason-note">${escapeHtml(item.remark)}</div>` : ''}</td>
        <td style="color:var(--text-secondary)">${escapeHtml(item.vendorName || '—')}</td>
        <td>${escapeHtml(item.warehouse || '—')}</td>
        <td class="num"><div style="font-weight:700;color:var(--text)">${escapeHtml(formatQtyWithUnit(item.damagedQty, item.unit))}</div>${dcCount(item.allocatedQty) > 0 ? `<div class="ls-reason-note">เปิดเคลมแล้ว ${escapeHtml(formatExactDecimal(item.allocatedQty))}</div>` : ''}</td>
        <td class="tabular" style="white-space:nowrap">${escapeHtml(formatDcDate(item.intakeDate) || '—')}</td>
        <td>${renderDcDaysBadge(item.daysOpen) || '—'}</td>
        <td>${renderDcDamagedStatusBadge(item.status)}</td>
      </tr>
    `).join('');
    container.innerHTML = `
      <div class="dc-table-wrap">
        <table class="ls-table" aria-label="ตารางของเสียค้างคลัง">
          <thead>
            <tr>
              <th scope="col">SKU</th>
              <th scope="col">สินค้า</th>
              <th scope="col">Vendor</th>
              <th scope="col">คลัง</th>
              <th scope="col" class="num">จำนวน</th>
              <th scope="col">รับเข้า (ว/ด/ป ค.ศ.)</th>
              <th scope="col">ค้าง</th>
              <th scope="col">สถานะ</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }
  if (live) live.textContent = `แสดงของเสีย ${items.length.toLocaleString('th-TH')} จาก ${dc.damagedItems.length.toLocaleString('th-TH')} รายการ`;
}

function renderDcFollowUpForm(bill) {
  const id = dcText(bill.id);
  const dateValue = /^\d{4}-\d{2}-\d{2}/.test(dcText(bill.expectedActionDate)) ? dcText(bill.expectedActionDate).slice(0, 10) : '';
  return `
    <form class="dc-inline-form dc-form" data-dc-form="followup" data-dc-bill="${escapeHtml(id)}" novalidate>
      <h4>บันทึกผล Vendor · ${escapeHtml(bill.claimNumber || '')}</h4>
      <div class="form-grid">
        <label class="field full">
          <span class="field-label">ผลการติดต่อ / ข้อความจาก Vendor <span class="req">*</span></span>
          <textarea name="note" rows="3" maxlength="1000" required placeholder="เช่น ขนส่งจะนำสินค้ามาเปลี่ยนให้วันศุกร์"></textarea>
        </label>
        <label class="field">
          <span class="field-label">วันนัด / ติดตามครั้งถัดไป</span>
          <input type="date" name="expectedActionDate" value="${escapeHtml(dateValue)}">
        </label>
        <label class="field">
          <span class="field-label">ผลที่คาดว่าจะได้รับ</span>
          <input type="text" name="expectedResolution" maxlength="200" value="${escapeHtml(bill.expectedResolution || '')}">
        </label>
      </div>
      <div class="form-error-box" role="alert" data-dc-form-error hidden></div>
      <div class="dc-form-actions">
        <button class="btn btn-secondary" type="button" data-dc-action="cancel-form">ยกเลิก</button>
        <button class="btn btn-primary" type="submit">บันทึกผล Vendor</button>
      </div>
    </form>
  `;
}

function renderDcReceiveForm(bill) {
  const id = dcText(bill.id);
  return `
    <form class="dc-inline-form dc-form" data-dc-form="receive" data-dc-bill="${escapeHtml(id)}" novalidate>
      <h4>ยืนยันรับของเปลี่ยนคืนครบ · ${escapeHtml(bill.claimNumber || '')}</h4>
      <div class="form-grid">
        <label class="field">
          <span class="field-label">เก็บสินค้าที่คลัง / ตำแหน่ง <span class="req">*</span></span>
          <input type="text" name="receiptLocation" maxlength="120" required value="${escapeHtml(bill.warehouse || '')}">
        </label>
        <label class="field full">
          <span class="field-label">หมายเหตุ</span>
          <textarea name="note" rows="2" maxlength="1000" placeholder="เช่น รับครบตามจำนวนเคลม"></textarea>
        </label>
      </div>
      <div class="form-error-box" role="alert" data-dc-form-error hidden></div>
      <div class="dc-form-actions">
        <button class="btn btn-secondary" type="button" data-dc-action="cancel-form">ยกเลิก</button>
        <button class="btn btn-primary" type="submit">ยืนยันรับของครบแล้ว</button>
      </div>
    </form>
  `;
}

function renderDcClaims() {
  const container = $('#dc-claims-list');
  if (!container) return;
  const dc = state.damageClaims;
  const bills = filteredClaimBills();
  const live = $('#dc-live-status');
  const hasFilter = Boolean(dcText(dc.claimsQuery) || dc.claimFilter !== 'all');
  if (!bills.length) {
    container.innerHTML = hasFilter
      ? renderDcEmpty('ไม่พบใบเคลมตรงเงื่อนไข', 'ลองเปลี่ยนตัวกรองหรือล้างคำค้นหา', 'reset-claims')
      : renderDcEmpty('ยังไม่มีใบเคลม', 'เมื่อเปิดใบเคลมใน Returnitem หรือผ่าน Case-Bot รายการจะแสดงที่นี่', '');
    if (live) live.textContent = 'ไม่พบใบเคลมตรงเงื่อนไข';
    return;
  }
  const canWrite = damageClaimsCanWrite();
  container.innerHTML = `<div class="dc-cards">${bills.map(bill => {
    const id = dcText(bill.id);
    const cat = damageClaimCategory(bill);
    const followUps = (Array.isArray(bill.followUps) ? bill.followUps.filter(f => f && typeof f === 'object') : [])
      .slice()
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
    const latestNote = dcText(bill.vendorNote) || dcText(followUps.find(f => dcText(f.note))?.note);
    const due = formatDcDate(bill.expectedActionDate);
    const items = Array.isArray(bill.items) ? bill.items.filter(it => it && typeof it === 'object') : [];
    const statusText = dcText(bill.status) || 'ไม่ระบุสถานะ';
    const itemsHtml = items.length
      ? `<ul class="dc-items">${items.map(it => {
        const resolved = dcCount(it.resolvedQty);
        return `<li><span><span class="code-pill tabular">${escapeHtml(it.sku || '—')}</span> ${escapeHtml(it.productName || '')}</span><span>${escapeHtml(formatQtyWithUnit(it.claimQty, it.unit))}${resolved > 0 ? ` · ได้รับแล้ว ${escapeHtml(formatExactDecimal(it.resolvedQty))}` : ''}</span></li>`;
      }).join('')}</ul>`
      : '<p class="dc-meta" style="margin:0">ไม่มีรายการสินค้าในใบเคลม</p>';
    const timelineHtml = followUps.length
      ? `<details class="dc-timeline" data-dc-timeline="${escapeHtml(id)}"${dc.expanded.has(id) ? ' open' : ''}>
          <summary>ประวัติการติดตาม (${escapeHtml(followUps.length.toLocaleString('th-TH'))})</summary>
          <ol>${followUps.map(f => {
            const fDue = formatDcDate(f.expectedActionDate);
            const fRes = dcText(f.expectedResolution);
            const label = DAMAGE_CLAIM_EVENT_LABELS[dcText(f.eventType)] || dcText(f.eventType) || 'บันทึกการติดตาม';
            const when = formatDcDateTime(f.createdAt);
            return `<li>
              <div class="dc-tl-head"><strong>${escapeHtml(label)}</strong>${when ? `<time>${escapeHtml(when)} น.</time>` : ''}</div>
              ${dcText(f.actorName) ? `<div class="dc-tl-actor">โดย ${escapeHtml(f.actorName)}</div>` : ''}
              ${dcText(f.note) ? `<div class="dc-tl-note">${escapeHtml(f.note)}</div>` : ''}
              ${fDue || fRes ? `<div class="dc-tl-actor">${fDue ? `นัด/ติดตาม ${escapeHtml(fDue)}` : ''}${fDue && fRes ? ' · ' : ''}${escapeHtml(fRes)}</div>` : ''}
            </li>`;
          }).join('')}</ol>
        </details>`
      : '';
    let formHtml = '';
    if (canWrite && dc.openForm?.billId === id) {
      formHtml = dc.openForm.kind === 'receive' ? renderDcReceiveForm(bill) : renderDcFollowUpForm(bill);
    }
    const actionsHtml = canWrite ? `
      <div class="dc-actions">
        ${!cat.closed ? `<button class="btn btn-secondary btn-sm mh-btn-touch" type="button" data-dc-action="open-followup" data-dc-bill="${escapeHtml(id)}">บันทึกผล Vendor</button>` : ''}
        ${statusText === 'รอรับสินค้าใหม่' ? `<button class="btn btn-primary btn-sm mh-btn-touch" type="button" data-dc-action="open-receive" data-dc-bill="${escapeHtml(id)}">ยืนยันรับของครบแล้ว</button>` : ''}
        <a class="btn btn-ghost btn-sm mh-btn-touch" href="${escapeHtml(RETURNITEM_APP_URL)}" target="_blank" rel="noopener noreferrer">เปิด Returnitem (พิมพ์ / ยอด CN)</a>
      </div>
    ` : '';
    return `
      <article class="dc-card tone-${cat.tone}" data-dc-claim-id="${escapeHtml(id)}">
        <div class="dc-card-head">
          <div>
            <div class="dc-meta"><span class="code-pill tabular">${escapeHtml(bill.claimNumber || '—')}</span>${formatDcDate(bill.claimDate) ? `<span>เปิดเคลม ${escapeHtml(formatDcDate(bill.claimDate))}</span>` : ''}${dcText(bill.warehouse) ? `<span>คลัง ${escapeHtml(bill.warehouse)}</span>` : ''}</div>
            <div class="dc-card-title">${escapeHtml(bill.vendorName || 'ไม่ระบุ Vendor')}</div>
          </div>
          <div class="dc-badges">
            <span class="dc-badge ${cat.tone}">${escapeHtml(statusText)}</span>
            ${cat.overdue ? '<span class="dc-badge rose">เลยกำหนด</span>' : ''}
            ${renderDcDaysBadge(bill.daysOpen)}
          </div>
        </div>
        <div class="dc-info-grid">
          <div class="dc-info due${cat.overdue ? ' overdue' : ''}">
            <span>วันนัด / กำหนดติดตาม</span>
            <strong class="tabular">${escapeHtml(due || 'ยังไม่กำหนด')}</strong>
            ${due ? '<small>รูปแบบ วัน/เดือน/ปี ค.ศ.</small>' : ''}
          </div>
          <div class="dc-info">
            <span>ผลที่คาดว่าจะได้รับ</span>
            <strong>${escapeHtml(dcText(bill.expectedResolution) || '—')}</strong>
          </div>
          <div class="dc-info">
            <span>ข้อความล่าสุดจาก Vendor</span>
            <strong>${escapeHtml(latestNote || '—')}</strong>
          </div>
        </div>
        <div>
          <p class="dc-section-label">รายการเคลม (${escapeHtml(items.length.toLocaleString('th-TH'))})</p>
          ${itemsHtml}
        </div>
        ${timelineHtml}
        ${formHtml}
        ${actionsHtml}
      </article>
    `;
  }).join('')}</div>`;
  if (live) live.textContent = `แสดงใบเคลม ${bills.length.toLocaleString('th-TH')} จาก ${dc.claimBills.length.toLocaleString('th-TH')} ใบ`;
}

function renderDcPolicies() {
  const container = $('#dc-policies-list');
  if (!container) return;
  const dc = state.damageClaims;
  const policies = filteredVendorPolicies();
  const live = $('#dc-live-status');
  if (!policies.length) {
    container.innerHTML = dcText(dc.policyQuery)
      ? renderDcEmpty('ไม่พบเงื่อนไข Vendor ตรงคำค้น', 'ลองค้นด้วยชื่อเรียกอื่นหรือล้างคำค้นหา', 'reset-policies')
      : renderDcEmpty('ยังไม่มีเงื่อนไข Vendor', 'เพิ่มเงื่อนไขการเคลมเพื่อให้ทีมตอบลูกค้าและ Vendor ได้ตรงกัน', '');
    if (live) live.textContent = 'ไม่พบเงื่อนไข Vendor';
    return;
  }
  const canWrite = damageClaimsCanWrite();
  container.innerHTML = `<div class="dc-policy-grid">${policies.map(p => {
    const aliases = dcList(p.aliases);
    const allowed = dcList(p.allowedResolutions);
    const excluded = dcList(p.excludedConditions);
    const steps = dcList(p.claimSteps);
    const accepts = p.acceptsClaim === true ? 'yes' : p.acceptsClaim === false ? 'no' : 'unknown';
    const days = Number(p.defaultFollowupDays);
    const updated = formatDcDateTime(p.updatedAt);
    return `
      <article class="dc-card tone-${accepts === 'yes' ? 'emerald' : accepts === 'no' ? 'rose' : 'indigo'}" data-dc-policy-id="${escapeHtml(p.id || '')}">
        <div class="dc-card-head">
          <div>
            <div class="dc-card-title">${escapeHtml(p.vendorName || '—')}</div>
            ${aliases.length ? `<div class="dc-meta">ชื่อเรียก: ${escapeHtml(aliases.join(', '))}</div>` : ''}
          </div>
          <div class="dc-badges">
            <span class="dc-badge ${accepts === 'yes' ? 'emerald' : accepts === 'no' ? 'rose' : ''}">${accepts === 'yes' ? 'รับเคลม' : accepts === 'no' ? 'ไม่รับเคลม' : 'ยังไม่ระบุ'}</span>
            ${Number.isFinite(days) && days > 0 ? `<span class="dc-badge blue">ติดตามทุก ${escapeHtml(days.toLocaleString('th-TH'))} วัน</span>` : ''}
          </div>
        </div>
        <div>
          <p class="dc-section-label">วิธีชดเชยที่รับ</p>
          <div class="dc-chip-list">${allowed.length ? allowed.map(a => `<span class="dc-chip">${escapeHtml(a)}</span>`).join('') : '<span class="dc-chip muted">ไม่ระบุ</span>'}</div>
        </div>
        ${excluded.length ? `<div>
          <p class="dc-section-label">ไม่รับเคลมกรณี</p>
          <div class="dc-chip-list">${excluded.map(x => `<span class="dc-chip warn">⚠ ${escapeHtml(x)}</span>`).join('')}</div>
        </div>` : ''}
        <div>
          <p class="dc-section-label">ขั้นตอนการเคลม</p>
          ${steps.length ? `<ol class="dc-steps">${steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>` : '<p class="dc-meta" style="margin:0">ยังไม่ระบุขั้นตอน</p>'}
        </div>
        ${dcText(p.notes) ? `<div class="dc-info"><span>หมายเหตุ</span><strong>${escapeHtml(p.notes)}</strong></div>` : ''}
        ${updated || dcText(p.updatedBy) ? `<div class="dc-meta">อัปเดต${updated ? ` ${escapeHtml(updated)} น.` : ''}${dcText(p.updatedBy) ? ` · โดย ${escapeHtml(p.updatedBy)}` : ''}</div>` : ''}
        ${canWrite ? `<div class="dc-actions"><button class="btn btn-secondary btn-sm mh-btn-touch" type="button" data-dc-action="edit-policy" data-dc-policy="${escapeHtml(p.id || '')}">แก้ไขเงื่อนไข</button></div>` : ''}
      </article>
    `;
  }).join('')}</div>`;
  if (live) live.textContent = `แสดงเงื่อนไข Vendor ${policies.length.toLocaleString('th-TH')} รายการ`;
}

function renderDamageClaims() {
  const dc = state.damageClaims;
  renderDamageClaimsHeader();
  const statusEl = $('#dc-status-container');
  const panels = $('#dc-panels');
  const live = $('#dc-live-status');
  if (!statusEl || !panels) return;
  if (dc.loading && !dc.loaded) {
    panels.hidden = true;
    statusEl.setAttribute('aria-busy', 'true');
    statusEl.innerHTML = '<div class="mh-skeleton-wrap" aria-label="กำลังโหลดข้อมูลของเสียและเคลม"><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div><div class="mh-skeleton-row"></div></div>';
    return;
  }
  statusEl.removeAttribute('aria-busy');
  if (dc.error) {
    panels.hidden = true;
    const isForbidden = dc.errorKind === 'forbidden';
    const title = isForbidden ? 'ไม่มีสิทธิ์เข้าถึงข้อมูลของเสียและเคลม' : 'ไม่สามารถโหลดข้อมูลของเสียและเคลมได้';
    statusEl.innerHTML = `
      <div class="dc-status-wrap">
        <div class="${isForbidden ? 'alert-banner' : 'alert-banner warn'}" role="alert" data-dc-error-kind="${escapeHtml(dc.errorKind || 'unavailable')}">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <p>${escapeHtml(dc.error)}</p>
          </div>
          ${isForbidden ? '' : '<button class="btn btn-secondary btn-sm" type="button" data-dc-action="retry">ลองอีกครั้ง</button>'}
        </div>
      </div>
    `;
    if (live) live.textContent = `${title}: ${dc.error}`;
    return;
  }
  statusEl.replaceChildren();
  if (!dc.loaded) {
    panels.hidden = true;
    return;
  }
  panels.hidden = false;
  renderDcVendorOptions();
  if (dc.subtab === 'claims') renderDcClaims();
  else if (dc.subtab === 'policies') renderDcPolicies();
  else renderDcDamaged();
}

function applyDamageClaimsResponse(res) {
  const dc = state.damageClaims;
  const kpi = res?.kpi && typeof res.kpi === 'object' ? res.kpi : {};
  const objects = value => (Array.isArray(value) ? value.filter(x => x && typeof x === 'object') : []);
  dc.kpi = {
    openDamagedRows: dcCount(kpi.openDamagedRows),
    openDamagedQty: dcCount(kpi.openDamagedQty),
    scheduledReplacementCount: dcCount(kpi.scheduledReplacementCount),
    pendingDiscountCount: dcCount(kpi.pendingDiscountCount),
    overdueCount: dcCount(kpi.overdueCount),
    policyCount: dcCount(kpi.policyCount)
  };
  dc.asOfBkk = typeof res?.asOfBkk === 'string' && res.asOfBkk.trim() ? res.asOfBkk.trim() : null;
  dc.canWrite = res?.canWrite === true;
  dc.damagedItems = objects(res?.damagedItems);
  dc.claimBills = objects(res?.claimBills);
  dc.vendorPolicies = objects(res?.vendorPolicies);
  dc.loaded = true;
  dc.error = null;
  dc.errorKind = null;
  if (dc.openForm && !dc.claimBills.some(b => dcText(b.id) === dc.openForm.billId)) dc.openForm = null;
}

async function loadDamageClaimsTab() {
  if (!isDashboardStaff(state.user)) return;
  const dc = state.damageClaims;
  const generation = state.accessGeneration;
  const reqSeq = ++dc.requestSeq;
  dc.controller?.abort();
  const controller = new AbortController();
  dc.controller = controller;
  const lists = $$('#tab-damage-claims .dc-list');
  const canDim = dc.loaded && !dc.error;
  dc.loading = true;
  dc.error = null;
  dc.errorKind = null;
  if (canDim) {
    lists.forEach(el => { el.classList.add('is-refreshing'); el.setAttribute('aria-busy', 'true'); });
  } else {
    renderDamageClaims();
  }
  try {
    const res = await damageClaimsPost({ action: 'read' }, { controller });
    if (generation !== state.accessGeneration || reqSeq !== dc.requestSeq) return;
    applyDamageClaimsResponse(res);
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError' || err?.handled || err?.status === 401) return;
    if (generation !== state.accessGeneration || reqSeq !== dc.requestSeq) return;
    resetDamageClaimsResultsOnly();
    dc.error = err?.message || 'ขณะนี้ไม่สามารถโหลดข้อมูลของเสียและเคลมได้ กรุณาลองใหม่อีกครั้ง';
    dc.errorKind = 'unavailable';
  } finally {
    if (generation === state.accessGeneration && reqSeq === dc.requestSeq) {
      dc.loading = false;
      if (dc.controller === controller) dc.controller = null;
      lists.forEach(el => { el.classList.remove('is-refreshing'); el.removeAttribute('aria-busy'); });
      renderDamageClaims();
    }
  }
}

function setDcSavingUi(saving) {
  $$('#tab-damage-claims .dc-inline-form button, #tab-damage-claims [data-dc-action^="open-"], #tab-damage-claims [data-dc-action="edit-policy"], #btn-dc-policy-save, #btn-dc-policy-add')
    .forEach(btn => { btn.disabled = saving; });
}

async function submitDamageClaimsWrite(payload, successMessage) {
  const dc = state.damageClaims;
  if (!damageClaimsCanWrite() || dc.saving) return false;
  const generation = state.accessGeneration;
  const epoch = dc.epoch;
  dc.saving = true;
  setDcSavingUi(true);
  try {
    await damageClaimsPost(payload);
    if (generation !== state.accessGeneration || epoch !== dc.epoch) return false;
    toast(successMessage, 'ok');
    return true;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError' || err?.handled || err?.status === 401) return false;
    if (generation !== state.accessGeneration || epoch !== dc.epoch) return false;
    throw err;
  } finally {
    if (generation === state.accessGeneration && epoch === dc.epoch) {
      dc.saving = false;
      setDcSavingUi(false);
    }
  }
}

async function handleDcInlineFormSubmit(form) {
  const dc = state.damageClaims;
  const kind = form.dataset.dcForm;
  const billId = form.dataset.dcBill || '';
  const errBox = form.querySelector('[data-dc-form-error]');
  const showErr = msg => { if (errBox) { errBox.textContent = msg; errBox.hidden = !msg; } };
  showErr('');
  if (!dc.claimBills.some(b => dcText(b.id) === billId)) {
    showErr('ไม่พบใบเคลมนี้แล้ว กรุณารีเฟรช');
    return;
  }
  let payload;
  let successMessage;
  if (kind === 'followup') {
    const note = form.elements.note.value.trim();
    const expectedActionDate = form.elements.expectedActionDate.value.trim();
    const expectedResolution = form.elements.expectedResolution.value.trim();
    if (!note) {
      showErr('กรุณากรอกผลการติดต่อ Vendor');
      form.elements.note.focus();
      return;
    }
    if (expectedActionDate && !/^\d{4}-\d{2}-\d{2}$/.test(expectedActionDate)) {
      showErr('รูปแบบวันนัดไม่ถูกต้อง');
      form.elements.expectedActionDate.focus();
      return;
    }
    payload = { action: 'add_follow_up', claimBillId: billId, note, expectedActionDate: expectedActionDate || null, expectedResolution };
    successMessage = 'บันทึกผล Vendor แล้ว';
  } else if (kind === 'receive') {
    const receiptLocation = form.elements.receiptLocation.value.trim();
    const note = form.elements.note.value.trim();
    if (!receiptLocation) {
      showErr('กรุณาระบุคลังหรือตำแหน่งที่เก็บสินค้า');
      form.elements.receiptLocation.focus();
      return;
    }
    payload = { action: 'mark_received', claimBillId: billId, receiptLocation, note };
    successMessage = 'ยืนยันรับของครบแล้ว';
  } else {
    return;
  }
  try {
    const ok = await submitDamageClaimsWrite(payload, successMessage);
    if (!ok) return;
    dc.openForm = null;
    await loadDamageClaimsTab();
  } catch (err) {
    showErr(err?.message || 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
  }
}

function openDcPolicyModal(policyId = '') {
  if (!damageClaimsCanWrite()) return;
  const dc = state.damageClaims;
  const policy = policyId ? dc.vendorPolicies.find(p => dcText(p.id) === policyId) : null;
  dc.editingPolicyId = policy ? dcText(policy.id) : null;
  $('#dc-policy-form').reset();
  $('#dc-policy-error').hidden = true;
  $('#dc-policy-modal-title').textContent = policy ? 'แก้ไขเงื่อนไข Vendor' : 'เพิ่ม / แก้ไขเงื่อนไข Vendor';
  $('#dc-policy-vendor').value = dcText(policy?.vendorName);
  $('#dc-policy-aliases').value = dcList(policy?.aliases).join(', ');
  $('#dc-policy-accepts').value = policy?.acceptsClaim === false ? 'false' : 'true';
  const days = Number(policy?.defaultFollowupDays);
  $('#dc-policy-days').value = policy && Number.isFinite(days) ? String(days) : '';
  $('#dc-policy-resolutions').value = dcList(policy?.allowedResolutions).join('\n');
  $('#dc-policy-excluded').value = dcList(policy?.excludedConditions).join('\n');
  $('#dc-policy-steps').value = dcList(policy?.claimSteps).join('\n');
  $('#dc-policy-notes').value = dcText(policy?.notes);
  $('#btn-dc-policy-save').disabled = dc.saving;
  openModal('dc-policy-modal');
}

async function handleDcPolicySubmit(e) {
  e.preventDefault();
  const errEl = $('#dc-policy-error');
  const showErr = msg => { errEl.textContent = msg; errEl.hidden = !msg; };
  showErr('');
  const lines = value => String(value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const vendorName = $('#dc-policy-vendor').value.trim();
  if (!vendorName) {
    showErr('กรุณาระบุชื่อ Vendor');
    $('#dc-policy-vendor').focus();
    return;
  }
  const daysRaw = $('#dc-policy-days').value.trim();
  let defaultFollowupDays = null;
  if (daysRaw) {
    const n = Number(daysRaw);
    if (!Number.isInteger(n) || n < 1 || n > 90) {
      showErr('จำนวนวันติดตามต้องเป็นจำนวนเต็ม 1–90');
      $('#dc-policy-days').focus();
      return;
    }
    defaultFollowupDays = n;
  }
  const payload = {
    action: 'upsert_policy',
    vendorName,
    aliases: $('#dc-policy-aliases').value.split(/[,\n]/).map(s => s.trim()).filter(Boolean),
    acceptsClaim: $('#dc-policy-accepts').value === 'true',
    allowedResolutions: lines($('#dc-policy-resolutions').value),
    excludedConditions: lines($('#dc-policy-excluded').value),
    claimSteps: lines($('#dc-policy-steps').value),
    notes: $('#dc-policy-notes').value.trim(),
    defaultFollowupDays
  };
  try {
    const ok = await submitDamageClaimsWrite(payload, 'บันทึกเงื่อนไข Vendor แล้ว');
    if (!ok) return;
    state.damageClaims.editingPolicyId = null;
    closeModal('dc-policy-modal');
    await loadDamageClaimsTab();
  } catch (err) {
    showErr(err?.message || 'บันทึกเงื่อนไขไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
  }
}

function setDcSubtab(key, moveFocus = false) {
  if (!DAMAGE_CLAIMS_SUBTABS.includes(key)) return;
  state.damageClaims.subtab = key;
  renderDamageClaims();
  if (moveFocus) $(`[data-dc-subtab="${key}"]`)?.focus();
}
