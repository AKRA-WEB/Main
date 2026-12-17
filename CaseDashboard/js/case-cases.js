'use strict';

// ===== Rendering User & Navigation =====
function renderUserChip() {
  const name = state.user?.name || 'พนักงาน AKRA';
  const roles = Array.isArray(state.user?.roles) ? state.user.roles : [];
  $('#user-name').textContent = name;
  $('#user-avatar').textContent = name.trim().slice(0, 1).toUpperCase() || 'A';
  $('#user-role').textContent = roles[0] || 'TEAM';
}

function syncTabVisibility() {
  const isStaff = isDashboardStaff(state.user);
  const isAdmin = hasAdminRole(state.user);
  $('#nav-tab-members').hidden = !isStaff;
  $('#nav-tab-low-stock').hidden = !isStaff;
  $('#nav-tab-damage-claims').hidden = !isStaff;
  $$('.cb-nav-item').forEach(btn => {
    if (btn.dataset.tab !== 'members' && btn.dataset.tab !== 'low-stock' && btn.dataset.tab !== 'damage-claims') btn.hidden = !isAdmin;
  });
  const botCap = $('#nav-caption-bot');
  const botNav = $('#nav-group-bot');
  if (botCap) botCap.hidden = !isAdmin;
  if (botNav) botNav.hidden = !isAdmin;
  if (!isAdmin && isStaff && state.activeTab !== 'members' && state.activeTab !== 'low-stock' && state.activeTab !== 'damage-claims') {
    switchTab('members', $('#app-shell').contains(document.activeElement));
  } else if (state.activeTab === 'members') {
    switchTab('members', false);
  } else if (state.activeTab === 'low-stock') {
    switchTab('low-stock', false);
  } else if (state.activeTab === 'damage-claims') {
    switchTab('damage-claims', false);
  }
  if (state.damageClaims.loaded || state.damageClaims.error) renderDamageClaims();
  syncDashboardHeader();
  const aiBtn = $('#btn-ai-verify');
  const aiNote = $('#ai-admin-note');
  if (aiBtn) aiBtn.hidden = !isAdmin;
  if (aiNote) aiNote.textContent = isAdmin ? '' : 'เฉพาะ ADMIN / SUPERVISOR / MANAGER สามารถสั่งทดสอบ AI ได้';
  const preBtn = $('#btn-preorder-create');
  if (preBtn) preBtn.hidden = !isAdmin;
  if (!isExactAdminUser(state.user)) {
    clearAdminDmState({ hidePanel: true });
    const hadAdminState = state.members.showAdminSpend
      || state.members.minMonthlyBaht != null
      || state.members.minDaysAbsent != null;
    state.members.showAdminSpend = false;
    state.members.minMonthlyBaht = null;
    state.members.minDaysAbsent = null;
    if (hadAdminState) {
      invalidateMembersCaches();
      if (state.members.detail && Object.hasOwn(state.members.detail, 'adminSpend')) {
        closeMemberDetailDrawer();
      }
    }
    if (Array.isArray(state.members.optionItems) && state.members.optionItems.length) {
      state.members.optionItems = [];
    }
    if (Array.isArray(state.members.items)) {
      state.members.items = state.members.items.map(it => {
        if (!it || !Object.hasOwn(it, 'adminMetrics')) return it;
        const { adminMetrics: _drop, ...rest } = it;
        return rest;
      });
    }
    if (Array.isArray(state.members.followupItems)) {
      state.members.followupItems = state.members.followupItems.map(it => {
        if (!it || !Object.hasOwn(it, 'adminMetrics')) return it;
        const { adminMetrics: _drop, ...rest } = it;
        return rest;
      });
    }
  }
  if (state.activeTab === 'members') {
    state.members.toolbarDirty = false;
    renderMembersAdminSpendToggle();
    renderMembersToolbar();
    if (state.members.loaded) renderMembersList();
  } else {
    state.members.toolbarDirty = true;
  }
  syncAdminDmPanelVisibility();
  if (state.activeTab === 'line' && isExactAdminUser(state.user) && !state.adminDm.loaded && !state.adminDm.loading && !state.adminDm.forbidden) {
    void loadAdminDmList();
  }
}

function syncDashboardHeader() {
  const isLegacyTab = state.activeTab !== 'members' && state.activeTab !== 'low-stock' && state.activeTab !== 'damage-claims' && hasAdminRole(state.user);
  const isCasesTab = state.activeTab === 'cases' && hasAdminRole(state.user);
  $('#dashboard-case-actions').hidden = !isCasesTab;
  $('#sync-status-pill').hidden = !isCasesTab;
  if (!isLegacyTab) $('#global-error').hidden = true;
}

function switchTab(tab, moveFocus = false) {
  if (!state.user?.id) return;
  if (tab === 'directory') tab = 'members';
  if (!hasAdminRole(state.user) && tab !== 'low-stock' && tab !== 'damage-claims') tab = 'members';
  state.activeTab = tab;
  const titles = {
    cases: 'ภาพรวมและเคสทั้งหมด',
    sops: 'ฐานข้อมูลบอต (Bot KB)',
    line: 'คำสั่ง LINE & การเชื่อมต่อ',
    aliases: 'คำย่อสินค้าสำหรับค้นหาใน DATA',
    members: 'สมาชิกและศูนย์ลูกค้า',
    'low-stock': 'รายการสต็อกต่ำ (POSPOS)',
    'damage-claims': 'ของเสียและการเคลมสินค้า',
    review: 'คำถามที่บอตยังตอบไม่ได้ & บันทึกคำถาม'
  };
  $('#topbar-title').textContent = titles[tab] || titles.cases;
  Object.keys(titles).forEach(t => {
    const sec = $(`#tab-${t}`);
    if (sec) sec.hidden = t !== tab;
  });
  $$('.cb-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
    if (btn.dataset.tab === tab) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  syncDashboardHeader();
  const sidebarWasOpen = $('#cb-sidebar').classList.contains('is-open');
  closeMobileSidebar();
  if (moveFocus && tab === 'members') $('#member-search')?.focus();
  else if (moveFocus && tab === 'low-stock') $('#low-stock-search')?.focus();
  else if (moveFocus && tab === 'damage-claims') $('#dc-subtab-damaged')?.focus();
  else if (moveFocus && sidebarWasOpen) $('#main-workspace').focus();
  if (tab === 'cases' && hasAdminRole(state.user)) {
    if (!state.dashboard && !state.loading) void loadDashboard();
    else if (state.casesViewDirty && state.dashboard) {
      state.casesViewDirty = false;
      renderCasesPanel({ preserveWindow: true });
    }
  }
  if (tab === 'sops' && hasAdminRole(state.user) && !state.sops.loaded && !state.sops.loading) void loadSops();
  if (tab === 'aliases' && hasAdminRole(state.user)) {
    if (!state.aliases.loaded && !state.aliases.loading) void loadAliases();
  }
  if (tab === 'members' && isDashboardStaff(state.user)) {
    if (state.members.toolbarDirty) {
      state.members.toolbarDirty = false;
      renderMembersAdminSpendToggle();
      renderMembersToolbar();
      if (state.members.loaded && !state.members.loading) renderMembersList();
    }
    if (!state.members.loaded && !state.members.loading) void loadMembersTab();
  }
  if (tab === 'low-stock' && isDashboardStaff(state.user)) {
    if (state.lowStock.viewDirty && (state.lowStock.loaded || state.lowStock.error)) {
      state.lowStock.viewDirty = false;
      renderLowStockList();
    }
    if (!state.lowStock.loaded && !state.lowStock.loading) void loadLowStockTab();
  }
  if (tab === 'damage-claims' && isDashboardStaff(state.user)) {
    if (state.damageClaims.viewDirty && state.damageClaims.loaded && !state.damageClaims.error) {
      state.damageClaims.viewDirty = false;
      renderDamageClaims();
    }
    if (!state.damageClaims.loaded && !state.damageClaims.loading) void loadDamageClaimsTab();
  }
  if (tab === 'review' && hasAdminRole(state.user)) {
    if (!state.review.loaded && !state.review.loading) void refreshReviewTab();
  }
  if (tab === 'line') {
    syncAdminDmPanelVisibility();
    if (isExactAdminUser(state.user) && !state.adminDm.loaded && !state.adminDm.loading && !state.adminDm.forbidden) {
      void loadAdminDmList();
    }
  }
}

function openMobileSidebar() {
  $('#cb-sidebar').classList.add('is-open');
  $('#sidebar-backdrop').classList.add('is-open');
  $('#open-sidebar-btn').setAttribute('aria-expanded', 'true');
  $('.cb-nav-item.active:not([hidden])')?.focus();
}
function closeMobileSidebar(restoreFocus = false) {
  const wasOpen = $('#cb-sidebar').classList.contains('is-open');
  $('#cb-sidebar').classList.remove('is-open');
  $('#sidebar-backdrop').classList.remove('is-open');
  $('#open-sidebar-btn').setAttribute('aria-expanded', 'false');
  if (wasOpen && restoreFocus) $('#open-sidebar-btn').focus();
}

// ===== Load & Render Dashboard =====
function prepareCasesForFilter(cases) {
  if (!Array.isArray(cases)) return;
  for (let i = 0; i < cases.length; i++) {
    const item = cases[i];
    if (!item || typeof item !== 'object') continue;
    const peopleNames = Array.isArray(item.people) && item.people.length
      ? item.people.map(p => p?.name).filter(Boolean).join(' ')
      : '';
    item._searchText = [
      item.code, item.title, item.description, item.ownerName, item.warehouse,
      item.category, item.customerName, item.product, item.referenceCode, item.billRef,
      item.cashierName, item.pickerName, item.checkerName, item.rootCause, item.summary,
      item.resolution, item.prevention, item.waitingOn, peopleNames
    ].filter(Boolean).join(' ').toLocaleLowerCase('th');
    const uMs = item.updatedAt ? Date.parse(item.updatedAt) : 0;
    item._updatedMs = Number.isFinite(uMs) ? uMs : 0;
    const dMs = item.dueAt ? Date.parse(item.dueAt) : NaN;
    item._dueMs = Number.isFinite(dMs) ? dMs : null;
  }
}

function applyDashboardData(data) {
  if (data && Array.isArray(data.cases)) {
    prepareCasesForFilter(data.cases);
  }
  state.dashboard = data;
  state.refreshedAt = new Date().toISOString();
  state.error = null;
}

async function loadDashboard() {
  if (!hasAdminRole(state.user)) return;
  const generation = state.accessGeneration;
  const request = ++state.dashboardRequest;
  state.dashboardController?.abort();
  const controller = new AbortController();
  state.dashboardController = controller;
  const isCurrent = () => generation === state.accessGeneration && request === state.dashboardRequest;
  state.loading = true;
  $('#refresh-icon').classList.add('spin');
  $('#global-error').hidden = true;
  if (!state.dashboard) renderCasesPanel();

  try {
    const data = await adminPost('dashboard', {}, '', { signal: controller.signal });
    if (!isCurrent()) return;
    if (data.currentUser && typeof data.currentUser === 'object') {
      const rawCurrentId = String(data.currentUser.id || '').replace(/^akra:/, '');
      const user = {
        ...(state.user || {}),
        id: state.user?.id || rawCurrentId || data.currentUser.id,
        name: data.currentUser.name || state.user?.name,
        roles: Array.isArray(data.currentUser.roles) && data.currentUser.roles.length
          ? data.currentUser.roles
          : (state.user?.roles || [])
      };
      const accessChanged = dashboardAccessKey(user) !== dashboardAccessKey(state.user);
      if (accessChanged) clearDashboardAccess();
      state.user = user;
      renderUserChip();
      syncTabVisibility();
    }
    if (!hasAdminRole(state.user)) return;
    applyDashboardData(data);
    renderDashboard();
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (!isCurrent() || state.activeTab === 'directory') return;
    state.error = err.message || 'โหลดข้อมูลไม่สำเร็จ';
    $('#global-error-msg').textContent = state.error;
    $('#global-error').hidden = false;
    renderCasesPanel();
  } finally {
    if (isCurrent()) {
      if (state.dashboardController === controller) state.dashboardController = null;
      state.loading = false;
      $('#refresh-icon').classList.remove('spin');
    }
  }
}

function renderSyncPill() {
  const pill = $('#sync-status-pill');
  const txt = $('#sync-status-text');
  if (state.demo) {
    pill.classList.add('demo');
    txt.textContent = 'โหมดตัวอย่าง (Local Preview)';
  } else {
    pill.classList.remove('demo');
    txt.textContent = state.refreshedAt ? `อัปเดต ${formatDate(state.refreshedAt, true)} น.` : 'กำลังเชื่อมต่อ';
  }
}

function renderSystemStripAndLineTab() {
  const sys = state.dashboard?.system;
  const ai = aiStatusView(sys);

  const lineEl = $('#strip-line');
  const grpEl = $('#strip-group');
  const aiEl = $('#strip-ai');
  const remEl = $('#strip-reminders');

  lineEl.className = `status-pill-btn ${sys?.lineConnected ? 'ok' : 'warn'}`;
  lineEl.querySelector('span:last-child').textContent = `LINE @829dnwur · ${sys?.lineConnected ? 'เชื่อมต่อแล้ว' : 'รอเชื่อมต่อ'}`;

  grpEl.className = `status-pill-btn ${sys?.targetGroupJoined ? 'ok' : 'warn'}`;
  grpEl.querySelector('span:last-child').textContent = `กลุ่ม ${sys?.targetGroupName || 'Test case'} · ${sys?.targetGroupJoined ? 'พร้อมใช้' : 'รอยืนยัน'}`;

  aiEl.className = `status-pill-btn ${ai.ready ? 'ok' : sys?.aiLastErrorCode ? 'bad' : 'warn'}`;
  aiEl.querySelector('span:last-child').textContent = `AI: ${ai.label}`;

  remEl.className = `status-pill-btn ${sys?.remindersEnabled ? 'ok' : ''}`;
  remEl.querySelector('span:last-child').textContent = sys?.remindersEnabled ? 'เตือนตามกำหนด: เปิด' : 'เตือนตามกำหนด: ปิด';

  $('#strip-last-event').textContent = sys?.lastWebhookAt ? `LINE ล่าสุด ${formatDate(sys.lastWebhookAt)}` : '';
  $('#nav-dot-line').className = `cb-nav-dot ${sys?.lineConnected && sys?.targetGroupJoined ? 'ok' : 'warn'}`;

  // Tab 3 Connection details
  const lineOverall = $('#line-badge-overall');
  lineOverall.className = `badge ${sys?.lineConnected && sys?.targetGroupJoined ? 'badge-closed' : 'badge-open'}`;
  lineOverall.textContent = sys?.lineConnected && sys?.targetGroupJoined ? 'พร้อมรับงานในกลุ่ม' : 'รอตั้งค่า / ยืนยันกลุ่ม';

  $('#line-conn-status').textContent = sys ? (sys.lineConnected ? 'เชื่อมต่อแล้ว' : sys.lineConfigured ? 'ตั้งค่าแล้ว รอเหตุการณ์จากกลุ่ม' : 'ยังไม่ได้ตั้งค่า') : '—';
  $('#line-target-group').textContent = sys?.targetGroupName || 'Test case';
  $('#line-group-status').textContent = sys ? (sys.targetGroupJoined ? 'เข้าร่วมและยืนยันกลุ่มแล้ว' : 'ยังไม่ยืนยันกลุ่ม') : '—';
  $('#line-reminder-status').textContent = sys ? (sys.remindersEnabled ? 'เปิดแจ้งเตือนตามกำหนดเวลาไทย' : 'ปิดการแจ้งเตือนอัตโนมัติ') : '—';
  $('#line-last-webhook').textContent = sys?.lastWebhookAt ? formatLongDate(sys.lastWebhookAt) : 'ยังไม่มีข้อมูล';

  const pairingBox = $('#pairing-box');
  if (sys?.pairingCode && !sys.targetGroupJoined) {
    pairingBox.hidden = false;
    $('#pairing-cmd-text').textContent = `เชื่อมกลุ่ม ${sys.pairingCode}`;
  } else {
    pairingBox.hidden = true;
  }

  const aiBadge = $('#ai-badge-overall');
  aiBadge.className = `badge ${ai.ready ? 'badge-closed' : sys?.aiLastErrorCode ? 'badge-overdue' : 'badge-open'}`;
  aiBadge.textContent = ai.label;
  $('#ai-diag-text').textContent = ai.desc;
  $('#ai-provider-model').textContent = [ai.providerLabel, sys?.aiModel].filter(Boolean).join(' · ') || 'ยังไม่ได้ตั้งค่า';
  $('#ai-checked-at').textContent = sys?.aiVerifiedAt ? formatLongDate(sys.aiVerifiedAt) : sys?.aiLastCheckAt ? `ตรวจล่าสุด ${formatLongDate(sys.aiLastCheckAt)}` : 'ยังไม่เคยทดสอบ';
  if (ai.helpHref) {
    $('#ai-help-link').href = ai.helpHref;
    $('#ai-help-link-wrap').hidden = false;
  } else {
    $('#ai-help-link-wrap').hidden = true;
  }
  $('#btn-ai-verify').disabled = !sys?.aiConfigured;
}

function populateCaseFilterDropdowns() {
  const cases = state.dashboard?.cases || [];
  const whList = [...new Set([...WAREHOUSE_OPTIONS, ...(state.dashboard?.warehouses || []), ...cases.map(c => c.warehouse).filter(Boolean)])];
  const catList = [...new Set(cases.map(c => c.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'));

  const whSel = $('#filter-warehouse');
  const curWh = state.filters.warehouse;
  whSel.innerHTML = '<option value="all">ทุกคลัง/จุด</option>' + whList.map(w => `<option value="${escapeHtml(w)}">${escapeHtml(w)}</option>`).join('');
  whSel.value = whList.includes(curWh) ? curWh : 'all';

  const catSel = $('#filter-category');
  const curCat = state.filters.category;
  catSel.innerHTML = '<option value="all">ทุกหมวดหมู่</option>' + catList.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  catSel.value = catList.includes(curCat) ? curCat : 'all';
}

function renderKpis() {
  const cases = state.dashboard?.cases || [];
  const m = state.dashboard?.metrics || {
    open: cases.filter(c => c.status === 'open').length,
    in_progress: cases.filter(c => c.status === 'in_progress').length,
    closed: cases.filter(c => c.status === 'closed').length,
    overdue: cases.filter(isOverdue).length
  };
  const customerCount = cases.filter(c => (c.caseType || 'internal') === 'customer').length;
  const internalCount = cases.length - customerCount;

  $('#kpi-open').textContent = (m.open ?? 0).toLocaleString('th-TH');
  $('#kpi-progress').textContent = (m.in_progress ?? 0).toLocaleString('th-TH');
  $('#kpi-closed').textContent = (m.closed ?? 0).toLocaleString('th-TH');
  $('#kpi-overdue').textContent = (m.overdue ?? 0).toLocaleString('th-TH');
  $('#kpi-overdue-pulse').hidden = !(m.overdue > 0);
  $('#kpi-all').textContent = cases.length.toLocaleString('th-TH');
  $('#kpi-customer-count').textContent = customerCount.toLocaleString('th-TH');
  $('#kpi-internal-count').textContent = internalCount.toLocaleString('th-TH');

  const activeOpenCount = (m.open || 0) + (m.in_progress || 0);
  $('#nav-badge-cases').textContent = String(activeOpenCount);

  $$('[data-kpi-status]').forEach(btn => {
    const active = btn.dataset.kpiStatus === state.filters.status;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  $$('[data-status-chip]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.statusChip === state.filters.status));
  });
}

function getFilteredCases() {
  const cases = state.dashboard?.cases || [];
  const f = state.filters;
  const q = f.query.trim().toLocaleLowerCase('th');
  const nowMs = Date.now();
  const itemOverdue = (item) => Boolean(
    item && item.status !== 'closed' && item.caseMode !== 'record_only'
    && typeof item._dueMs === 'number' && item._dueMs < nowMs
  );

  const list = cases.filter(item => {
    if (f.status === 'overdue' && !(typeof item._dueMs === 'number' ? itemOverdue(item) : isOverdue(item))) return false;
    if (f.status !== 'all' && f.status !== 'overdue' && item.status !== f.status) return false;
    if (f.caseType !== 'all' && (item.caseType || 'internal') !== f.caseType) return false;
    if (f.caseMode !== 'all' && (item.caseMode || 'follow_up') !== f.caseMode) return false;
    if (f.warehouse !== 'all' && item.warehouse !== f.warehouse) return false;
    if (f.category !== 'all' && item.category !== f.category) return false;
    if (q) {
      const hay = typeof item._searchText === 'string'
        ? item._searchText
        : [
            item.code, item.title, item.description, item.ownerName, item.warehouse,
            item.category, item.customerName, item.product, item.referenceCode, item.billRef,
            item.cashierName, item.pickerName, item.checkerName, item.rootCause, item.summary,
            item.resolution, item.prevention, item.waitingOn,
            (item.people || []).map(p => p.name).join(' ')
          ].filter(Boolean).join(' ').toLocaleLowerCase('th');
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    const aUp = typeof a._updatedMs === 'number' ? a._updatedMs : (a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0);
    const bUp = typeof b._updatedMs === 'number' ? b._updatedMs : (b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0);
    if (f.sort === 'due_asc') {
      const aDue = typeof a._dueMs === 'number' ? a._dueMs : (a.dueAt ? Date.parse(a.dueAt) : NaN);
      const bDue = typeof b._dueMs === 'number' ? b._dueMs : (b.dueAt ? Date.parse(b.dueAt) : NaN);
      const aHasDue = Number.isFinite(aDue);
      const bHasDue = Number.isFinite(bDue);
      const ao = (a.status !== 'closed' && a.caseMode !== 'record_only' && aHasDue && aDue < nowMs) ? 0
        : (a.status !== 'closed' && aHasDue) ? 1
        : a.status !== 'closed' ? 2 : 3;
      const bo = (b.status !== 'closed' && b.caseMode !== 'record_only' && bHasDue && bDue < nowMs) ? 0
        : (b.status !== 'closed' && bHasDue) ? 1
        : b.status !== 'closed' ? 2 : 3;
      if (ao !== bo) return ao - bo;
      if (aHasDue && bHasDue) return aDue - bDue;
      return bUp - aUp;
    }
    if (f.sort === 'code_desc') return String(b.code).localeCompare(String(a.code), 'en', { numeric: true });
    if (f.sort === 'code_asc') return String(a.code).localeCompare(String(b.code), 'en', { numeric: true });
    return bUp - aUp;
  });

  return list;
}

function renderCasesMoreBarHtml(remaining) {
  if (remaining <= 0) return '';
  const nextChunk = Math.min(CASES_WINDOW_STEP, remaining);
  return `
    <div id="cases-window-more" style="padding:14px 20px;text-align:center;border-top:1px solid var(--border);background:var(--bg-soft)">
      <button class="btn btn-secondary btn-sm" type="button" data-action="cases-show-more">
        แสดงเพิ่มอีก ${nextChunk.toLocaleString('th-TH')} รายการ (เหลือ ${remaining.toLocaleString('th-TH')})
      </button>
    </div>`;
}

function renderCasesPanel({ preserveWindow = false } = {}) {
  const container = $('#cases-list-container');
  const allCases = state.dashboard?.cases || [];
  const filtered = getFilteredCases();
  const f = state.filters;
  const filterKey = JSON.stringify([f.query, f.status, f.caseType, f.caseMode, f.warehouse, f.category, f.sort]);
  if (!preserveWindow && filterKey !== state.casesFilterKey) {
    state.casesFilterKey = filterKey;
    state.casesVisibleLimit = CASES_WINDOW_STEP;
  }
  const hasFilters = Boolean(f.query.trim() || f.status !== 'all' || f.caseType !== 'all' || f.caseMode !== 'all' || f.warehouse !== 'all' || f.category !== 'all');
  const advCount = [f.caseType !== 'all', f.caseMode !== 'all', f.warehouse !== 'all', f.category !== 'all'].filter(Boolean).length;
  const filterBadge = $('#case-filter-count');
  const filterToggle = $('#btn-toggle-case-filters');
  if (filterBadge) {
    filterBadge.textContent = String(advCount);
    filterBadge.hidden = advCount === 0;
  }
  if (filterToggle) filterToggle.classList.toggle('is-active', advCount > 0);

  $('#btn-clear-filters').hidden = !hasFilters;
  $('#case-search-clear').hidden = !f.query;
  $('#case-total-badge').textContent = `${filtered.length.toLocaleString('th-TH')} / ${allCases.length.toLocaleString('th-TH')} เคส`;
  $('#view-table-btn').setAttribute('aria-pressed', String(state.viewMode === 'table'));
  $('#view-cards-btn').setAttribute('aria-pressed', String(state.viewMode === 'cards'));

  if (state.loading && !state.dashboard) {
    container.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><h3>กำลังโหลดรายการเคส...</h3><p>ดึงข้อมูลล่าสุดจาก Case-Bot</p></div>`;
    $('#case-footer-summary').textContent = 'กำลังโหลด...';
    return;
  }

  if (!state.dashboard) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon icon-lg" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></div><h3>ยังแสดงรายการเคสไม่ได้</h3><p>ตรวจสอบการเชื่อมต่อแล้วลองโหลดข้อมูลใหม่อีกครั้ง</p><button class="btn btn-secondary btn-sm" type="button" data-action="retry-load">โหลดข้อมูลอีกครั้ง</button></div>`;
    $('#case-footer-summary').textContent = 'ยังไม่ได้โหลดข้อมูล';
    return;
  }

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg class="icon icon-lg" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg></div><h3>${hasFilters ? 'ไม่พบเคสที่ตรงกับตัวกรอง' : 'ยังไม่มีเคสในระบบ'}</h3><p>${hasFilters ? 'ลองล้างตัวกรองหรือเปลี่ยนคำค้นหาใหม่' : 'เริ่มสร้างรายการแรกด้วยปุ่ม เปิดเคสติดตาม หรือ บันทึกเคสปิดจบ ด้านบน'}</p>${hasFilters ? '<button class="btn btn-secondary btn-sm" type="button" data-action="clear-filters">ล้างตัวกรองทั้งหมด</button>' : ''}</div>`;
    $('#case-footer-summary').textContent = `แสดง 0 จาก ${allCases.length} เคส`;
    return;
  }

  const visible = filtered.slice(0, state.casesVisibleLimit);
  const remaining = Math.max(0, filtered.length - visible.length);
  $('#case-footer-summary').textContent = remaining > 0
    ? `แสดง ${visible.length.toLocaleString('th-TH')} จาก ${filtered.length.toLocaleString('th-TH')} เคส (ทั้งหมด ${allCases.length.toLocaleString('th-TH')} เคส)`
    : `แสดง ${filtered.length.toLocaleString('th-TH')} จาก ${allCases.length.toLocaleString('th-TH')} เคส`;

  if (state.viewMode === 'cards') {
    container.innerHTML = `<div class="cards-grid">${visible.map(item => renderCaseCardHtml(item)).join('')}</div>${renderCasesMoreBarHtml(remaining)}`;
    return;
  }

  container.innerHTML = `
    <div class="table-wrap">
      <table class="case-table">
        <thead>
          <tr>
            <th scope="col">เคส / เรื่อง</th>
            <th scope="col">ประเภท / คลัง</th>
            <th scope="col">ผู้รับผิดชอบ</th>
            <th scope="col">สถานะ</th>
            <th scope="col">กำหนดติดตาม</th>
            <th scope="col" style="text-align:right">ดูข้อมูล</th>
          </tr>
        </thead>
        <tbody>${visible.map(item => renderCaseRowHtml(item)).join('')}</tbody>
      </table>
    </div>${renderCasesMoreBarHtml(remaining)}`;
}

function showMoreCases() {
  const container = $('#cases-list-container');
  const allCases = state.dashboard?.cases || [];
  const filtered = getFilteredCases();
  const prevLimit = state.casesVisibleLimit;
  state.casesVisibleLimit = prevLimit + CASES_WINDOW_STEP;
  const added = filtered.slice(prevLimit, state.casesVisibleLimit);
  const shownCount = Math.min(filtered.length, state.casesVisibleLimit);
  const remaining = Math.max(0, filtered.length - shownCount);
  const host = state.viewMode === 'cards'
    ? container?.querySelector('.cards-grid')
    : container?.querySelector('.case-table tbody');
  if (host && added.length) {
    const chunkHtml = state.viewMode === 'cards'
      ? added.map(item => renderCaseCardHtml(item)).join('')
      : added.map(item => renderCaseRowHtml(item)).join('');
    host.insertAdjacentHTML('beforeend', chunkHtml);
    const moreWrap = $('#cases-window-more');
    if (remaining > 0 && moreWrap) {
      const btn = moreWrap.querySelector('[data-action="cases-show-more"]');
      if (btn) {
        btn.textContent = `แสดงเพิ่มอีก ${Math.min(CASES_WINDOW_STEP, remaining).toLocaleString('th-TH')} รายการ (เหลือ ${remaining.toLocaleString('th-TH')})`;
      }
    } else {
      moreWrap?.remove();
    }
    $('#case-footer-summary').textContent = remaining > 0
      ? `แสดง ${shownCount.toLocaleString('th-TH')} จาก ${filtered.length.toLocaleString('th-TH')} เคส (ทั้งหมด ${allCases.length.toLocaleString('th-TH')} เคส)`
      : `แสดง ${filtered.length.toLocaleString('th-TH')} จาก ${allCases.length.toLocaleString('th-TH')} เคส`;
    if (state.detailCode) syncSelectedCaseHighlight(state.detailCode);
    return;
  }
  renderCasesPanel({ preserveWindow: true });
}

function renderCaseBadgesHtml(item) {
  const over = isOverdue(item);
  const typeCls = item.caseType === 'customer' ? 'badge-customer' : 'badge-internal';
  const typeTxt = item.caseType === 'customer' ? 'ลูกค้า' : 'ภายใน';
  const recHtml = item.caseMode === 'record_only' ? '<span class="badge badge-record">บันทึกเคสปิดจบ</span>' : '';
  const overHtml = over ? `<span class="badge badge-overdue">${escapeHtml(overdueDaysLabel(item))}</span>` : '';
  return `<span class="code-pill">${escapeHtml(item.code)}</span><button class="copy-mini" type="button" data-copy-code="${escapeHtml(item.code)}" title="คัดลอกเลขเคส" aria-label="คัดลอก ${escapeHtml(item.code)}"><svg class="icon icon-sm" style="width:12px;height:12px" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button><span class="badge ${typeCls}">${typeTxt}</span>${recHtml}${overHtml}`;
}

function renderCaseRowHtml(item) {
  const over = isOverdue(item);
  const sel = state.detailCode === item.code;
  const dueHtml = item.caseMode === 'record_only'
    ? `<span class="due-sub">ไม่มีงานค้าง · ปิดจบแล้ว</span>`
    : item.dueAt
    ? `<span class="due-text ${over ? 'overdue' : ''}">${escapeHtml(formatDate(item.dueAt))}</span>${item.followUpCondition ? `<span class="due-sub">${escapeHtml(item.followUpCondition)}</span>` : ''}`
    : `<span class="due-sub">${escapeHtml(item.followUpCondition || 'ยังไม่กำหนด')}</span>`;

  const ownerDisplay = item.ownerName || (item.caseMode === 'record_only' ? '—' : 'ยังไม่ระบุ');
  const ownerInit = item.ownerName ? item.ownerName.slice(0, 1).toUpperCase() : '?';

  const metaParts = [item.category || 'ทั่วไป', item.customerName, item.product, item.billRef ? `บิล ${item.billRef}` : null].filter(Boolean);
  const waitText = String(item.waitingOn || '').trim();
  const followText = String(item.followUpCondition || '').trim();
  const showWaitInline = Boolean(waitText && waitText !== followText);
  const subPlain = [metaParts.join(' · '), showWaitInline ? `รอ: ${waitText}` : ''].filter(Boolean).join(' · ');

  return `
    <tr class="${over ? 'is-overdue' : ''} ${sel ? 'is-selected' : ''}" data-open-case="${escapeHtml(item.code)}">
      <td>
        <div class="case-cell-top">${renderCaseBadgesHtml(item)}</div>
        <strong class="case-title-text">${escapeHtml(item.title || 'ยังไม่ระบุเรื่อง')}</strong>
        ${subPlain ? `<span class="case-sub-text case-sub-clamp" title="${escapeHtml(subPlain)}">${escapeHtml(metaParts.join(' · '))}${showWaitInline ? ` · <span class="waiting-inline">รอ: ${escapeHtml(waitText)}</span>` : ''}</span>` : ''}
      </td>
      <td>
        ${item.warehouse ? `<span class="badge badge-warehouse">${escapeHtml(item.warehouse)}</span>` : '<span class="case-sub-text">—</span>'}
      </td>
      <td>
        <div class="owner-pill">
          <span class="avatar-dot ${item.ownerName ? '' : 'unassigned'}">${escapeHtml(ownerInit)}</span>
          <span>${escapeHtml(ownerDisplay)}</span>
        </div>
      </td>
      <td><span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(caseStatusBadgeText(item))}</span></td>
      <td>${dueHtml}</td>
      <td style="text-align:right;white-space:nowrap">
        <button class="btn btn-secondary btn-xs" type="button" data-open-case="${escapeHtml(item.code)}" aria-label="เปิดรายละเอียด ${escapeHtml(item.code)}">เปิด ›</button>
      </td>
    </tr>`;
}

function renderCaseCardHtml(item) {
  const over = isOverdue(item);
  const sel = state.detailCode === item.code;
  const snippet = item.resolution || item.rootCause || item.description || '';
  const dueTxt = item.caseMode === 'record_only'
    ? 'บันทึกปิดจบแล้ว'
    : item.dueAt ? `กำหนด ${formatDate(item.dueAt)}` : (item.followUpCondition || 'ยังไม่กำหนด');

  return `
    <article class="case-card ${over ? 'is-overdue' : ''} ${sel ? 'is-selected' : ''}" data-open-case="${escapeHtml(item.code)}">
      <div class="case-card-head">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${renderCaseBadgesHtml(item)}</div>
        <span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(caseStatusBadgeText(item))}</span>
      </div>
      <h3 class="case-card-title">${escapeHtml(item.title || 'ยังไม่ระบุเรื่อง')}</h3>
      <div class="case-card-meta">
        ${item.warehouse ? `<span class="badge badge-warehouse">${escapeHtml(item.warehouse)}</span>` : ''}
        <span>${escapeHtml(item.category || 'ทั่วไป')}</span>
        ${item.customerName ? `<span>· ${escapeHtml(item.customerName)}</span>` : ''}
        ${item.product ? `<span>· ${escapeHtml(item.product)}</span>` : ''}
      </div>
      ${snippet ? `<p class="case-card-snippet">${escapeHtml(snippet)}</p>` : ''}
      <div class="case-card-foot">
        <span class="owner-pill" style="font-size:12px">
          <span class="avatar-dot ${item.ownerName ? '' : 'unassigned'}" style="width:22px;height:22px;font-size:10.5px">${escapeHtml(item.ownerName ? item.ownerName.slice(0, 1).toUpperCase() : '—')}</span>
          <span>${escapeHtml(item.ownerName || (item.caseMode === 'record_only' ? 'ปิดจบแล้ว' : 'ยังไม่ระบุ'))}</span>
        </span>
        <span style="display:inline-flex;align-items:center;gap:8px">
          <span class="due-text ${over ? 'overdue' : ''}" style="font-size:11.5px">${escapeHtml(dueTxt)}</span>
          <button class="btn btn-secondary btn-xs" type="button" data-open-case="${escapeHtml(item.code)}" aria-label="เปิดรายละเอียด ${escapeHtml(item.code)}">รายละเอียด</button>
        </span>
      </div>
    </article>`;
}

function renderDashboard() {
  renderSyncPill();
  renderSystemStripAndLineTab();
  populateCaseFilterDropdowns();
  renderKpis();
  renderCasesPanel();
}

// ===== CSV Export (UTF-8 BOM + Formula Guard) =====
function csvCell(val) {
  let s = String(val ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

function exportFilteredCasesCsv() {
  const list = getFilteredCases();
  if (!list.length) { toast('ไม่มีเคสในมุมมองปัจจุบันสำหรับส่งออก', 'warn'); return; }
  const headers = [
    'รหัสเคส', 'เรื่อง', 'ประเภทเคส', 'รูปแบบ', 'สถานะ', 'ลูกค้า/บิล', 'อ้างอิงบิล',
    'สินค้า', 'คลัง/จุด', 'หมวดหมู่', 'ผู้รับผิดชอบ', 'กำหนดติดตาม', 'สิ่งที่รอ',
    'สาเหตุ', 'ยืนยันสาเหตุ', 'การแก้ไข/ผล', 'แนวทางป้องกัน', 'วันที่เกิดเหตุ', 'อัปเดตล่าสุด'
  ];
  const rows = list.map(c => [
    c.code,
    c.title,
    CASE_TYPE_LABELS[c.caseType || 'internal'] || c.caseType,
    CASE_MODE_LABELS[c.caseMode || 'follow_up'] || c.caseMode,
    caseStatusBadgeText(c),
    c.customerName || '',
    c.billRef || '',
    c.product || '',
    c.warehouse || '',
    c.category || '',
    c.ownerName || '',
    c.dueAt ? formatLongDate(c.dueAt) : (c.followUpCondition || ''),
    c.waitingOn || '',
    c.rootCause || '',
    c.causeConfirmed ? 'ยืนยันแล้ว' : 'รอยืนยัน',
    c.resolution || '',
    c.prevention || '',
    c.occurredOn ? formatIncidentDate(c.occurredOn) : '',
    formatLongDate(c.updatedAt)
  ].map(csvCell).join(','));
  const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `akra-cases-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`ส่งออก ${list.length} เคสเป็นไฟล์ CSV แล้ว`, 'ok');
}

// ===== Slide-Over Case Detail Drawer =====
function syncSelectedCaseHighlight(caseCode) {
  const container = $('#cases-list-container');
  if (!container) return;
  container.querySelectorAll('.is-selected').forEach(el => el.classList.remove('is-selected'));
  if (!caseCode) return;
  const target = String(caseCode);
  container.querySelectorAll('tr[data-open-case], article[data-open-case]').forEach(el => {
    if (el.dataset.openCase === target) el.classList.add('is-selected');
  });
}

async function openCaseDrawer(code, { forceRefresh = false } = {}) {
  if (!code) return;
  const generation = state.accessGeneration;
  const seq = ++state.detailSeq;
  state.detailController?.abort();
  const controller = new AbortController();
  state.detailController = controller;

  state.lastFocused = document.activeElement;
  state.detailCode = code;
  state.detailError = null;
  $('#detail-drawer').hidden = false;
  document.body.classList.add('modal-open');
  syncSelectedCaseHighlight(code);

  const cached = !forceRefresh ? caseDetailCache.get(code) : null;
  const cacheAge = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && cacheAge < CASE_DETAIL_CACHE_TTL_MS) {
    state.detailData = cached.data;
    state.detailLoading = false;
    renderDrawer();
    $('.drawer-panel')?.focus();
    if (cacheAge < CASE_DETAIL_REVALIDATE_MS) {
      if (state.detailController === controller) state.detailController = null;
      return;
    }
  } else {
    state.detailData = null;
    state.detailLoading = true;
    renderDrawer();
    $('.drawer-panel')?.focus();
  }

  try {
    const res = await adminPost('case_detail', { code }, '', { signal: controller.signal });
    if (generation !== state.accessGeneration || seq !== state.detailSeq || state.detailCode !== code) return;
    const detailData = {
      case: res.case,
      updates: Array.isArray(res.updates) ? res.updates : [],
      people: Array.isArray(res.people) ? res.people : (res.case?.people || []),
      evidence: Array.isArray(res.evidence) ? res.evidence : []
    };
    mhCacheSet(caseDetailCache, 30, code, detailData);
    state.detailData = detailData;
    state.detailError = null;
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError') return;
    if (generation !== state.accessGeneration || seq !== state.detailSeq || state.detailCode !== code) return;
    if (!cached) {
      state.detailError = err.message || 'โหลดรายละเอียดเคสไม่สำเร็จ';
    }
  } finally {
    if (generation === state.accessGeneration && seq === state.detailSeq && state.detailCode === code) {
      if (state.detailController === controller) state.detailController = null;
      state.detailLoading = false;
      renderDrawer();
    }
  }
}

function closeCaseDrawer() {
  if ($('#detail-drawer').hidden) return;
  state.detailController?.abort();
  state.detailController = null;
  state.detailSeq++;
  $('#detail-drawer').hidden = true;
  state.detailCode = null;
  state.detailData = null;
  state.detailLoading = false;
  document.body.classList.remove('modal-open');
  syncSelectedCaseHighlight(null);
  state.lastFocused?.focus?.();
}

function updateTitleLabel(kind) {
  return ({
    created: 'เปิดเคส', create: 'เปิดเคส', recorded: 'บันทึกเคสปิดจบ',
    updated: 'อัปเดตข้อมูล', update: 'อัปเดตความคืบหน้า', status: 'เปลี่ยนสถานะ',
    closed: 'ปิดเคส', close: 'ปิดเคส', close_requested: 'ขอปิดเคส',
    reminder: 'เตือนตามกำหนด', rescheduled: 'เลื่อนกำหนดติดตาม', evidence: 'แนบหลักฐาน', comment: 'บันทึกเพิ่มเติม'
  })[kind] || 'บันทึกการติดตาม';
}

function formatAuditDiffs(update) {
  let changes = update.changes;
  if (!changes && update.before && update.after) {
    changes = {};
    for (const k of Object.keys(update.after)) {
      if (JSON.stringify(update.before[k]) !== JSON.stringify(update.after[k])) {
        changes[k] = { from: update.before[k], to: update.after[k] };
      }
    }
  }
  if (!changes || Array.isArray(changes)) return [];
  const map = {
    title: 'เรื่อง', description: 'รายละเอียด', warehouse: 'คลัง', category: 'หมวดหมู่',
    ownerName: 'ผู้รับผิดชอบ', dueAt: 'กำหนดติดตาม', status: 'สถานะ', waitingOn: 'สิ่งที่รอ',
    rootCause: 'สาเหตุ', causeConfirmed: 'ยืนยันสาเหตุ', resolution: 'ผลแก้ไข', prevention: 'แนวทางป้องกัน'
  };
  const fmt = (k, v) => {
    if (v === null || v === undefined || v === '') return 'ยังไม่ระบุ';
    if (k === 'status') return STATUS_LABELS[v] || String(v);
    if (k === 'causeConfirmed') return v === true ? 'ยืนยันแล้ว' : 'ยังไม่ยืนยัน';
    if (k === 'dueAt') return formatLongDate(String(v));
    return String(v);
  };
  const out = [];
  for (const [k, v] of Object.entries(changes)) {
    if (!map[k]) continue;
    if (v && typeof v === 'object' && 'from' in v && 'to' in v) out.push(`${map[k]}: ${fmt(k, v.from)} → ${fmt(k, v.to)}`);
    else if (v && typeof v === 'object' && 'old' in v && 'new' in v) out.push(`${map[k]}: ${fmt(k, v.old)} → ${fmt(k, v.new)}`);
    else out.push(`${map[k]}: ${fmt(k, v)}`);
  }
  return out;
}

function renderDrawer() {
  const body = $('#drawer-body');
  const foot = $('#drawer-foot');
  const badges = $('#drawer-badges');
  const copyBar = $('#drawer-copy-bar');

  if (state.detailLoading) {
    badges.innerHTML = `<span class="code-pill">${escapeHtml(state.detailCode)}</span>`;
    $('#drawer-case-title').textContent = 'กำลังโหลดรายละเอียด...';
    copyBar.innerHTML = '';
    body.innerHTML = `<div class="empty-state"><svg class="icon icon-lg spin" style="color:var(--accent)" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg><p>กำลังโหลดข้อมูลเคส...</p></div>`;
    foot.innerHTML = `<button class="btn btn-secondary btn-sm" type="button" data-action="close-drawer">ปิดหน้าต่าง</button>`;
    return;
  }

  if (state.detailError || !state.detailData?.case) {
    badges.innerHTML = `<span class="code-pill">${escapeHtml(state.detailCode)}</span>`;
    $('#drawer-case-title').textContent = 'โหลดข้อมูลไม่สำเร็จ';
    copyBar.innerHTML = '';
    body.innerHTML = `<div class="form-error-box">${escapeHtml(state.detailError || 'ไม่พบข้อมูลเคส')}</div>`;
    foot.innerHTML = `<button class="btn btn-secondary btn-sm" type="button" data-action="close-drawer">ปิดหน้าต่าง</button><button class="btn btn-primary btn-sm" type="button" data-action="retry-drawer">ลองโหลดใหม่</button>`;
    return;
  }

  const c = state.detailData.case;
  const updates = state.detailData.updates;
  const people = state.detailData.people;
  const evidence = state.detailData.evidence;
  const over = isOverdue(c);

  badges.innerHTML = `
    <span class="code-pill">${escapeHtml(c.code)}</span>
    <span class="badge badge-${escapeHtml(c.status)}">${escapeHtml(caseStatusBadgeText(c))}</span>
    <span class="badge ${c.caseType === 'customer' ? 'badge-customer' : 'badge-internal'}">${escapeHtml(CASE_TYPE_LABELS[c.caseType || 'internal'])}</span>
    ${c.caseMode === 'record_only' ? '<span class="badge badge-record">บันทึกเคสปิดจบ</span>' : ''}
    ${over ? `<span class="badge badge-overdue">${escapeHtml(overdueDaysLabel(c))}</span>` : ''}
  `;
  $('#drawer-case-title').textContent = c.title || c.code;
  copyBar.innerHTML = `
    <button class="btn btn-secondary btn-xs" type="button" data-copy-txt="ดูเคส ${escapeHtml(c.code)}">คัดลอก: ดูเคส ${escapeHtml(c.code)}</button>
    <button class="btn btn-secondary btn-xs" type="button" data-copy-txt="อัปเดต ${escapeHtml(c.code)} ">คัดลอก: อัปเดต ${escapeHtml(c.code)} ...</button>
    <button class="btn btn-ghost btn-xs" type="button" data-copy-txt="${escapeHtml(c.code)}">คัดลอกรหัส</button>
  `;

  const billPresent = BILL_STAGES.some(s => c[s.key]) || c.cashierName || c.pickerName || c.checkerName;

  body.innerHTML = `
    ${c.summary ? `<div class="detail-box ai-box"><h4>สรุปเคส</h4><p>${escapeHtml(c.summary)}</p></div>` : ''}

    <div class="facts-grid">
      ${c.customerName ? `<div class="fact-box"><span>ลูกค้า / บิล</span><strong>${escapeHtml(c.customerName)}</strong></div>` : ''}
      ${c.billRef ? `<div class="fact-box"><span>อ้างอิงบิล</span><strong>${escapeHtml(c.billRef)}</strong></div>` : ''}
      ${c.product ? `<div class="fact-box"><span>สินค้าในเคส</span><strong>${escapeHtml(c.product)}</strong></div>` : ''}
      ${c.warehouse ? `<div class="fact-box"><span>จุด / คลัง</span><strong>${escapeHtml(c.warehouse)}</strong></div>` : ''}
      <div class="fact-box"><span>หมวดหมู่ปัญหา</span><strong>${escapeHtml(c.category || 'ทั่วไป')}</strong></div>
      ${c.occurredOn ? `<div class="fact-box"><span>วันที่เกิดเหตุ</span><strong>${escapeHtml(formatIncidentDate(c.occurredOn))}</strong></div>` : ''}
      ${c.referenceCode ? `<div class="fact-box"><span>อ้างอิงเดิม</span><strong>${escapeHtml(c.referenceCode)}</strong></div>` : ''}
      ${(c.ownerName || c.caseMode !== 'record_only') ? `<div class="fact-box"><span>ผู้รับผิดชอบ</span><strong>${escapeHtml(c.ownerName || 'ยังไม่ระบุ')}</strong></div>` : ''}
      ${c.caseMode !== 'record_only' ? `<div class="fact-box"><span>กำหนดติดตาม</span><strong style="${over ? 'color:var(--rose-text)' : ''}">${escapeHtml(c.dueAt ? formatLongDate(c.dueAt) : (c.followUpCondition || 'ยังไม่กำหนด'))}</strong></div>` : ''}
      ${c.waitingOn && c.caseMode !== 'record_only' ? `<div class="fact-box"><span>สิ่งที่รอ / ค้าง</span><strong style="color:var(--amber-text)">${escapeHtml(c.waitingOn)}</strong></div>` : ''}
    </div>

    ${billPresent ? `
      <div class="detail-box">
        <h4>เส้นทางบิลและการตรวจสอบ 5 ขั้น</h4>
        <div class="bill-trace">
          ${BILL_STAGES.map((st, idx) => c[st.key] ? `
            <div class="bill-step">
              <span class="bill-step-label"><span class="bill-step-num">${idx + 1}</span>${escapeHtml(st.label)}</span>
              <div class="bill-step-val">${escapeHtml(c[st.key])}</div>
            </div>` : '').join('')}
        </div>
        ${(c.cashierName || c.pickerName || c.checkerName) ? `
          <div class="facts-grid" style="margin-top:6px">
            ${c.cashierName ? `<div class="fact-box"><span>แคชเชียร์เปิดบิล</span><strong>${escapeHtml(c.cashierName)}</strong></div>` : ''}
            ${c.pickerName ? `<div class="fact-box"><span>ผู้จัดสินค้า</span><strong>${escapeHtml(c.pickerName)}</strong></div>` : ''}
            ${c.checkerName ? `<div class="fact-box"><span>ผู้ตรวจเช็ค</span><strong>${escapeHtml(c.checkerName)}</strong></div>` : ''}
          </div>` : ''}
      </div>` : ''}

    ${c.rootCause ? `
      <div class="detail-box cause-box">
        <div class="detail-box-head">
          <h4>สาเหตุของปัญหา</h4>
          <span class="badge ${c.causeConfirmed ? 'badge-closed' : 'badge-open'}">${c.causeConfirmed ? 'ยืนยันสาเหตุแล้ว' : 'รอยืนยันสาเหตุ'}</span>
        </div>
        <p>${escapeHtml(c.rootCause)}</p>
      </div>` : ''}

    ${c.resolution ? `
      <div class="detail-box resolution-box">
        <div class="detail-box-head">
          <h4>${c.caseMode === 'record_only' ? 'การแก้ไข / ผลที่บันทึก' : 'ผลการปิดเคส'}</h4>
          ${c.closedAt ? `<span style="font-size:11.5px;color:var(--emerald-text);font-weight:700">${escapeHtml(formatLongDate(c.closedAt))}</span>` : ''}
        </div>
        <p>${escapeHtml(c.resolution)}</p>
        ${c.noPending ? '<span style="font-size:12px;font-weight:700;color:var(--emerald-text)">✓ ยืนยันไม่มีงานค้างแล้ว</span>' : ''}
      </div>` : ''}

    ${c.prevention ? `
      <div class="detail-box prevention-box">
        <h4>แนวทางป้องกัน / บทเรียน</h4>
        <p>${escapeHtml(c.prevention)}</p>
      </div>` : ''}

    <details class="orig-details" ${!c.summary ? 'open' : ''}>
      <summary>
        <span>ข้อความต้นฉบับ / รายละเอียดเต็ม</span>
        <span style="font-size:12px;color:var(--text-muted);font-weight:500">คลิกเพื่อพับ/กาง</span>
      </summary>
      <div class="orig-body">${escapeHtml(c.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</div>
    </details>

    ${people.length ? `
      <div class="detail-box">
        <h4>ผู้เกี่ยวข้องในเคส (${people.length})</h4>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          ${people.map(p => `<span class="badge badge-internal">${escapeHtml(p.name)} · ${escapeHtml(ROLE_LABELS[p.role] || 'ผู้เกี่ยวข้อง')}</span>`).join('')}
        </div>
      </div>` : ''}

    ${evidence.length ? `
      <div class="detail-box">
        <h4>หลักฐานแนบ (${evidence.length})</h4>
        <div class="evidence-grid">
          ${evidence.map(ev => {
            const safeUrl = safeHttpUrl(ev.url, true);
            return `
              <div class="evidence-row">
                <div>
                  <strong>${escapeHtml(ev.fileName || 'ไฟล์หลักฐาน')}</strong>
                  <span>${escapeHtml(ev.mimeType || 'ไฟล์แนบ')}</span>
                </div>
                ${safeUrl ? `<a class="btn btn-secondary btn-xs" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">เปิดดูไฟล์</a>` : '<span style="font-size:12px;color:var(--text-muted)">ลิงก์หมดอายุ</span>'}
              </div>`;
          }).join('')}
        </div>
      </div>` : ''}

    ${c.status !== 'closed' ? `
      <form id="quick-update-form" class="quick-update-box" novalidate>
        <h4>อัปเดตความคืบหน้าด่วน</h4>
        <div id="qu-error" class="form-error-box" hidden></div>
        <div class="form-grid">
          <label class="field">
            <span class="field-label">สถานะใหม่</span>
            <select id="qu-status">
              <option value="open" ${c.status === 'open' ? 'selected' : ''}>ยังไม่ดำเนินการ</option>
              <option value="in_progress" ${c.status === 'in_progress' ? 'selected' : ''}>กำลังดำเนินการ</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">เลื่อนกำหนดติดตาม (ถ้าเปลี่ยน)</span>
            <input id="qu-dueAt" type="datetime-local" value="${escapeHtml(toBangkokInputDate(c.dueAt))}">
          </label>
          <label class="field full">
            <span class="field-label">ความคืบหน้า / หมายเหตุ <span class="req">*</span></span>
            <input id="qu-note" type="text" maxlength="1000" required placeholder="เช่น โทรนัดลูกค้าวันพรุ่งนี้แล้ว / รอ Vendor ตอบ">
          </label>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button id="qu-submit" class="btn btn-primary btn-sm" type="submit">บันทึกอัปเดตด่วน</button>
        </div>
      </form>` : ''}

    <div class="detail-box">
      <h4>ประวัติการติดตามและแก้ไข (${updates.length})</h4>
      ${updates.length ? `
        <ol class="timeline">
          ${updates.map(u => {
            const diffs = formatAuditDiffs(u);
            return `
              <li>
                <span class="timeline-dot ${['closed', 'close', 'recorded'].includes(u.kind) ? 'closed' : ''}"></span>
                <div class="timeline-head">
                  <strong>${escapeHtml(updateTitleLabel(u.kind))}</strong>
                  <time>${escapeHtml(formatLongDate(u.createdAt))}</time>
                </div>
                <div class="timeline-actor">โดย ${escapeHtml(u.actorName || 'ไม่ระบุผู้บันทึก')}</div>
                ${u.note ? `<p class="timeline-note">${escapeHtml(u.note)}</p>` : ''}
                ${diffs.length ? `<ul class="diff-list">${diffs.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ul>` : ''}
              </li>`;
          }).join('')}
        </ol>` : '<p style="font-size:12.5px;color:var(--text-muted)">ยังไม่มีประวัติการอัปเดตเพิ่มเติม</p>'}
    </div>

    <div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--text-muted);flex-wrap:wrap">
      <span>สร้างเมื่อ ${escapeHtml(formatLongDate(c.createdAt))}</span>
      <span>อัปเดตล่าสุด ${escapeHtml(formatLongDate(c.updatedAt))}</span>
    </div>
  `;

  if (c.status !== 'closed') {
    foot.innerHTML = `
      <button class="btn btn-secondary btn-sm" type="button" data-action="close-drawer">ปิดหน้าต่าง</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-secondary btn-sm" type="button" data-action="focus-quick-update">อัปเดตความคืบหน้า</button>
        <button class="btn btn-secondary btn-sm" type="button" data-action="edit-current-case">แก้ไขข้อมูล</button>
        <button class="btn btn-emerald btn-sm" type="button" data-action="close-current-case">ปิดเคสพร้อมผล</button>
      </div>`;
    $('#quick-update-form')?.addEventListener('submit', handleQuickUpdateSubmit);
  } else {
    foot.innerHTML = `
      <button class="btn btn-secondary btn-sm" type="button" data-action="close-drawer">ปิดหน้าต่าง</button>
      <span class="badge badge-closed">เคสนี้ปิดจบเรียบร้อยแล้ว</span>`;
  }
}

async function handleQuickUpdateSubmit(e) {
  e.preventDefault();
  const c = state.detailData?.case;
  if (!c) return;
  const note = $('#qu-note').value.trim();
  const status = $('#qu-status').value;
  const dueInput = $('#qu-dueAt').value;
  const errEl = $('#qu-error');
  errEl.hidden = true;
  if (!note) {
    errEl.textContent = 'กรุณากรอกความคืบหน้าหรือเหตุผล';
    errEl.hidden = false;
    return;
  }
  const newDue = fromBangkokInputDate(dueInput);
  const origDue = toBangkokInputDate(c.dueAt);
  const payload = {
    code: c.code,
    status,
    note,
    reason: note,
    ...(dueInput !== origDue ? { dueAt: newDue, rescheduleReason: note } : {})
  };
  const btn = $('#qu-submit');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    await adminPost('update_case', payload);
    caseDetailCache.delete(c.code);
    toast(`อัปเดต ${c.code} แล้ว`, 'ok');
    await Promise.all([loadDashboard(), openCaseDrawer(c.code, { forceRefresh: true })]);
  } catch (err) {
    errEl.textContent = err.message || 'อัปเดตไม่สำเร็จ';
    errEl.hidden = false;
    btn.disabled = false;
    btn.textContent = 'บันทึกอัปเดตด่วน';
  }
}

// ===== Modals Management =====
function openModal(id) {
  state.lastFocused = document.activeElement;
  const el = $(`#${id}`);
  if (!el) return;
  el.hidden = false;
  document.body.classList.add('modal-open');
  window.requestAnimationFrame(() => {
    const target = el.querySelector('input:not([hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled])');
    target?.focus();
  });
}

function closeModal(id) {
  if (id === 'product-bills-modal') {
    closeProductBillsModal();
    return;
  }
  const el = $(`#${id}`);
  if (!el || el.hidden) return;
  el.hidden = true;
  if (id === 'confirm-modal') state.confirmAction = null;
  if (id === 'alias-modal') state.editingAlias = null;
  if (id === 'dm-pairing-modal') clearEphemeralDmPairing({ close: false });
  if (!$$('.modal-backdrop').some(m => !m.hidden) && $('#detail-drawer').hidden && (!$('#member-detail-drawer') || $('#member-detail-drawer').hidden)) {
    document.body.classList.remove('modal-open');
  }
  state.lastFocused?.focus?.();
}

function closeAllModalsAndDrawer() {
  clearEphemeralDmPairing({ close: false });
  closeProductBillsModal({ restoreFocus: false });
  $$('.modal-backdrop').forEach(m => { m.hidden = true; });
  $('#detail-drawer').hidden = true;
  const mDrawer = $('#member-detail-drawer');
  if (mDrawer) mDrawer.hidden = true;
  document.body.classList.remove('modal-open');
}

function fillSelectOptions(sel, options, placeholder, currentVal = '') {
  const list = [...new Set([...options, ...(currentVal ? [currentVal] : [])])];
  sel.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + list.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
  sel.value = currentVal || '';
}

// ===== Modal 1: Create Follow-Up / Edit Case =====
function openCaseModal(detail = null) {
  state.editingCase = detail;
  intents.caseForm.current = null;
  const c = detail?.case || null;
  const isEdit = Boolean(c);
  const isRecord = c?.caseMode === 'record_only';

  $('#case-modal-title').textContent = isEdit ? `แก้ไขเคส ${c.code}` : 'เปิดเคสติดตามใหม่';
  $('#case-modal-sub').textContent = isEdit ? 'บันทึกความคืบหน้าหรือปรับปรุงข้อมูลเคส' : 'แจ้งเรื่องที่ต้องติดตามต่อจนปิดจบงาน';
  $('#cf-submit-btn').textContent = isEdit ? 'บันทึกการแก้ไข' : 'เปิดเคสติดตาม';
  $('#case-form-error').hidden = true;
  $('#case-form').reset();

  const whOptions = [...new Set([...WAREHOUSE_OPTIONS, ...(state.dashboard?.warehouses || [])])];
  fillSelectOptions($('#cf-warehouse'), whOptions, 'เลือกจุดหรือคลัง', c?.warehouse || '');
  fillSelectOptions($('#cf-category'), CATEGORY_OPTIONS, 'เลือกหมวดหมู่ปัญหา', c?.category || '');

  $('#cf-caseType').value = c?.caseType || 'internal';
  $('#cf-caseType').disabled = isEdit;
  $('#cf-status').value = (c?.status === 'in_progress') ? 'in_progress' : 'open';
  $('#cf-status').disabled = isRecord;

  $('#cf-title').value = c?.title || '';
  $('#cf-description').value = c?.description || '';
  $('#cf-customerName').value = c?.customerName || '';
  $('#cf-product').value = c?.product || '';
  $('#cf-occurredOn').value = c?.occurredOn || '';
  $('#cf-referenceCode').value = c?.referenceCode || '';

  $('#cf-billRef').value = c?.billRef || '';
  $('#cf-orderItems').value = c?.orderItems || '';
  $('#cf-billItems').value = c?.billItems || '';
  $('#cf-pickedItems').value = c?.pickedItems || '';
  $('#cf-checkedItems').value = c?.checkedItems || '';
  $('#cf-deliveredItems').value = c?.deliveredItems || '';
  $('#cf-cashierName').value = c?.cashierName || '';
  $('#cf-pickerName').value = c?.pickerName || '';
  $('#cf-checkerName').value = c?.checkerName || '';

  $('#cf-ownerName').value = c?.ownerName || '';
  $('#cf-dueAt').value = toBangkokInputDate(c?.dueAt);
  $('#cf-followUpCondition').value = c?.followUpCondition || '';
  $('#cf-waitingOn').value = c?.waitingOn || '';
  $('#cf-rootCause').value = c?.rootCause || '';
  $('#cf-causeConfirmed').checked = c?.causeConfirmed === true;
  $('#cf-resolution').value = c?.resolution || '';
  $('#cf-prevention').value = c?.prevention || '';

  const people = detail?.people || c?.people || [];
  $('#cf-reportedActors').value = people.filter(p => p.role === 'reported_actor').map(p => p.name).join(', ');
  $('#cf-involved').value = people.filter(p => p.role === 'involved').map(p => p.name).join(', ');
  $('#cf-note').value = '';

  $('#cf-note-wrap').hidden = !isEdit;
  $('#cf-record-res-wrap').hidden = !isRecord;
  $('#cf-due-wrap').hidden = isRecord;
  $('#cf-cond-wrap').hidden = isRecord;
  $('#cf-wait-wrap').hidden = isRecord;

  syncCaseFormModeUI();
  openModal('case-modal');
}

function syncCaseFormModeUI() {
  const type = $('#cf-caseType').value;
  const isRecord = state.editingCase?.case?.caseMode === 'record_only';
  const isCustomer = type === 'customer';
  $('#cf-customer-wrap').hidden = !isCustomer;
  $('#cf-bill-section').hidden = !isCustomer;
  if (isCustomer && state.editingCase?.case && (state.editingCase.case.billRef || state.editingCase.case.orderItems)) {
    $('#cf-bill-section').open = true;
  }
  const whReq = type === 'internal' && !isRecord;
  $('#cf-wh-req').hidden = !whReq;
  $('#cf-owner-req').hidden = isRecord;
}

async function handleCaseFormSubmit(e) {
  e.preventDefault();
  const errEl = $('#case-form-error');
  errEl.hidden = true;
  const editing = state.editingCase;
  const orig = editing?.case || null;
  const isRecord = orig?.caseMode === 'record_only';

  const caseType = $('#cf-caseType').value;
  const status = $('#cf-status').value;
  const title = $('#cf-title').value.trim();
  const description = $('#cf-description').value.trim();
  const warehouse = $('#cf-warehouse').value || null;
  const category = $('#cf-category').value;
  const ownerName = $('#cf-ownerName').value.trim();
  const rootCause = $('#cf-rootCause').value.trim() || null;
  const causeConfirmed = Boolean(rootCause) && $('#cf-causeConfirmed').checked;
  const note = $('#cf-note').value.trim();

  const needsWh = caseType === 'internal' && !isRecord;
  if (!title || !description || !category || (needsWh && !warehouse)) {
    errEl.textContent = needsWh
      ? 'กรุณาระบุเรื่อง รายละเอียด จุด/คลัง และหมวดหมู่ให้ครบถ้วน'
      : 'กรุณาระบุเรื่อง รายละเอียด และหมวดหมู่ให้ครบถ้วน';
    errEl.hidden = false;
    return;
  }
  if (!isRecord && !ownerName) {
    errEl.textContent = 'กรุณาระบุผู้รับผิดชอบติดตาม (หากยังไม่ทราบให้พิมพ์ รอระบุ)';
    errEl.hidden = false;
    return;
  }
  if ($('#cf-causeConfirmed').checked && !rootCause) {
    errEl.textContent = 'กรุณาระบุสาเหตุที่พบก่อนกดยืนยันสาเหตุ';
    errEl.hidden = false;
    return;
  }
  if (orig && !note) {
    errEl.textContent = 'กรุณาระบุความคืบหน้าหรือเหตุผลในการแก้ไข';
    errEl.hidden = false;
    return;
  }

  const parseNames = (txt, role) => txt.split(/[,，\n]/).map(s => s.trim()).filter(Boolean).map(name => ({ role, name, lineUserId: null }));
  const namedOwner = ownerName && !['รอระบุ', 'ยังไม่มอบหมาย', 'ไม่ทราบ', 'ยังไม่ทราบ'].includes(ownerName);
  const origOtherPeople = (editing?.people || []).filter(p => !['owner', 'reported_actor', 'involved'].includes(p.role));
  const people = [
    ...parseNames($('#cf-reportedActors').value, 'reported_actor'),
    ...parseNames($('#cf-involved').value, 'involved'),
    ...(namedOwner ? [{ role: 'owner', name: ownerName, lineUserId: ownerName === orig?.ownerName ? (orig?.ownerLineId ?? null) : null }] : []),
    ...origOtherPeople
  ];

  const dueIso = isRecord ? null : fromBangkokInputDate($('#cf-dueAt').value);
  const payload = {
    title,
    description,
    warehouse,
    category,
    customerName: $('#cf-customerName').value.trim() || null,
    product: $('#cf-product').value.trim() || null,
    occurredOn: $('#cf-occurredOn').value || null,
    referenceCode: $('#cf-referenceCode').value.trim() || null,
    billRef: $('#cf-billRef').value.trim() || null,
    orderItems: $('#cf-orderItems').value.trim() || null,
    billItems: $('#cf-billItems').value.trim() || null,
    pickedItems: $('#cf-pickedItems').value.trim() || null,
    checkedItems: $('#cf-checkedItems').value.trim() || null,
    deliveredItems: $('#cf-deliveredItems').value.trim() || null,
    cashierName: $('#cf-cashierName').value.trim() || null,
    pickerName: $('#cf-pickerName').value.trim() || null,
    checkerName: $('#cf-checkerName').value.trim() || null,
    rootCause,
    causeConfirmed,
    ownerName: ownerName || null,
    ownerLineId: ownerName === orig?.ownerName ? (orig?.ownerLineId ?? null) : null,
    dueAt: dueIso,
    followUpCondition: isRecord ? null : ($('#cf-followUpCondition').value.trim() || null),
    waitingOn: isRecord ? null : ($('#cf-waitingOn').value.trim() || null),
    prevention: $('#cf-prevention').value.trim() || null,
    people
  };

  if (orig) {
    payload.code = orig.code;
    payload.note = note;
    payload.reason = note;
    if (!isRecord) payload.status = status;
    if (isRecord) payload.resolution = $('#cf-resolution').value.trim();
    if (dueIso !== (orig.dueAt || null)) payload.rescheduleReason = note;
  } else {
    payload.caseType = caseType;
    payload.caseMode = 'follow_up';
    payload.status = status;
  }

  const btn = $('#cf-submit-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    const res = await adminPost(orig ? 'update_case' : 'create_case', payload, makeIdempotencyKey(intents.caseForm, payload));
    const saved = res?.case;
    if (!saved?.code) throw new Error('ระบบตอบกลับข้อมูลไม่ครบ กรุณาโหลดรายการล่าสุดก่อนลองส่งซ้ำ');
    caseDetailCache.delete(saved.code);
    closeModal('case-modal');
    toast(orig ? `อัปเดต ${saved.code} แล้ว` : `เปิดเคส ${saved.code} แล้ว`, 'ok');
    await Promise.all([loadDashboard(), openCaseDrawer(saved.code, { forceRefresh: true })]);
  } catch (err) {
    errEl.textContent = err.message || 'บันทึกข้อมูลไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = orig ? 'บันทึกการแก้ไข' : 'เปิดเคสติดตาม';
  }
}

// ===== Modal 2: Fast 1-Step Closed Case Log (บันทึกเคสปิดจบ) =====
function openRecordModal(template = 'customer') {
  intents.recordForm.current = null;
  $('#record-form').reset();
  $('#record-form-error').hidden = true;
  $('#rf-pending-warn').hidden = true;
  const whOptions = [...new Set([...WAREHOUSE_OPTIONS, ...(state.dashboard?.warehouses || [])])];
  fillSelectOptions($('#rf-warehouse'), whOptions, 'ไม่ระบุ / ไม่เกี่ยวข้อง', '');
  fillSelectOptions($('#rf-category'), CATEGORY_OPTIONS, 'เลือกหมวดหมู่ปัญหา', '');
  $('#rf-occurredOn').value = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  $('#rf-noPending').checked = true;
  $('#rf-causeConfirmed').checked = true;
  applyRecordTemplate(template);
  openModal('record-modal');
}

function applyRecordTemplate(template) {
  state.recordTemplate = template;
  $$('[data-record-template]').forEach(b => b.classList.toggle('active', b.dataset.recordTemplate === template));
  if (template === 'customer') {
    $('#rf-caseType').value = 'customer';
    $('#rf-customer-wrap').hidden = false;
    if (!$('#rf-category').value || $('#rf-category').value === 'สต๊อก/จัดเก็บ') $('#rf-category').value = 'บริการลูกค้า';
    $('#rf-title').placeholder = 'เช่น เคสคืนสินค้า ลูกเกดแคนยอน แพ็คสุญญากาศไม่สนิท';
    $('#rf-resolution').placeholder = 'เช่น เปลี่ยนลูกเกดแคนยอนล็อตใหม่ให้ลูกค้าเรียบร้อยแล้ว และคืนส่วนต่างครบถ้วน';
  } else {
    $('#rf-caseType').value = 'internal';
    $('#rf-customer-wrap').hidden = true;
    if (!$('#rf-category').value || $('#rf-category').value === 'บริการลูกค้า') $('#rf-category').value = 'สต๊อก/จัดเก็บ';
    $('#rf-title').placeholder = 'เช่น วางกลิ่น สีสลับที่ บนชั้นวางคลัง W2';
    $('#rf-resolution').placeholder = 'เช่น ย้ายจัดเรียงกลับเข้าตำแหน่งที่ถูกต้องและติดป้ายสีชัดเจนเรียบร้อยแล้ว';
  }
}

function fillRecordSample() {
  if (state.recordTemplate === 'customer') {
    $('#rf-caseType').value = 'customer';
    $('#rf-customer-wrap').hidden = false;
    $('#rf-category').value = 'บริการลูกค้า';
    $('#rf-warehouse').value = 'W1';
    $('#rf-title').value = 'เคสคืนสินค้า ลูกเกดแคนยอน แพ็คซีลหลวม';
    $('#rf-customerName').value = 'ร้านขนมบ้านครู';
    $('#rf-product').value = 'ลูกเกดแคนยอน 500 กรัม (2 ถุง)';
    $('#rf-description').value = 'ลูกค้านำลูกเกดแคนยอน 2 ถุงที่ซีลหลวมมาขอเปลี่ยนที่หน้าร้าน';
    $('#rf-rootCause').value = 'ซีลถุงบางล็อตหลวมระหว่างขนส่ง';
    $('#rf-causeConfirmed').checked = true;
    $('#rf-resolution').value = 'เปลี่ยนลูกเกดแคนยอนล็อตใหม่ให้ลูกค้าครบ 2 ถุงเรียบร้อยแล้ว และคัดล็อตที่มีปัญหาออกจากชั้นวางทั้งหมด';
    $('#rf-prevention').value = 'ตรวจความแน่นของซีลถุงสุญญากาศในขั้น Checker ก่อนปล่อยสินค้าทุกครั้ง';
  } else {
    $('#rf-caseType').value = 'internal';
    $('#rf-customer-wrap').hidden = true;
    $('#rf-category').value = 'สต๊อก/จัดเก็บ';
    $('#rf-warehouse').value = 'W2';
    $('#rf-title').value = 'วางกลิ่น สีสลับที่ บนชั้นวางสินค้าเบเกอรี่ คลัง W2';
    $('#rf-product').value = 'กลิ่นวานิลลา / สีผสมอาหาร 30 มล.';
    $('#rf-description').value = 'พบขวดกลิ่นและสีผสมอาหารวางสลับช่องกันบนเชลฟ์ W2-B4 ระหว่างตรวจนับสต็อก';
    $('#rf-rootCause').value = 'ป้ายชื่อหน้ารางเล็กและไม่มีตัวกั้นช่องระหว่างกลิ่นกับสี';
    $('#rf-causeConfirmed').checked = true;
    $('#rf-resolution').value = 'ย้ายจัดเรียงกลับเข้าตำแหน่งที่ถูกต้อง ตรวจนับสต็อกตรงระบบทั้ง 2 SKU และติดป้ายสีแยกหมวดหมู่แล้ว';
    $('#rf-prevention').value = 'ติดตั้งตัวกั้นช่องพลาสติกและสแกนบาร์โค้ดยืนยันทุกครั้งที่เติมสินค้า';
  }
  checkRecordPendingHint();
}

function checkRecordPendingHint() {
  const text = [$('#rf-title').value, $('#rf-description').value, $('#rf-resolution').value].join('\n');
  const hasPending = /(?:ยังไม่(?:ได้)?(?:ส่ง|คืน|เปลี่ยน|จ่าย|โอน)|ยังค้าง|ค้างส่ง|ค้างคืน|รอลูกค้า|รอ\s*vendor|รอเวนเดอร์)/iu.test(text);
  $('#rf-pending-warn').hidden = !hasPending;
}

async function handleRecordFormSubmit(e) {
  e.preventDefault();
  const errEl = $('#record-form-error');
  errEl.hidden = true;

  const caseType = $('#rf-caseType').value;
  const category = $('#rf-category').value;
  const title = $('#rf-title').value.trim();
  const description = $('#rf-description').value.trim();
  const rootCause = $('#rf-rootCause').value.trim() || null;
  const causeConfirmed = Boolean(rootCause) && $('#rf-causeConfirmed').checked;
  const resolution = $('#rf-resolution').value.trim();
  const prevention = $('#rf-prevention').value.trim() || null;
  const noPending = $('#rf-noPending').checked;

  if (!title || !description || !category) {
    errEl.textContent = 'กรุณาระบุเรื่อง หมวดหมู่ และเหตุการณ์ที่เกิดขึ้นให้ครบถ้วน';
    errEl.hidden = false;
    return;
  }
  if (resolution.length < 5) {
    errEl.textContent = 'กรุณาระบุการแก้ไขและผลที่ทำเสร็จแล้วอย่างน้อย 5 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  if (!noPending) {
    errEl.textContent = 'หากยังมีงานค้าง กรุณาใช้ปุ่ม "+ เปิดเคสติดตาม" แทนการบันทึกปิดจบ';
    errEl.hidden = false;
    return;
  }

  const payload = {
    caseType,
    caseMode: 'record_only',
    title,
    description,
    category,
    warehouse: $('#rf-warehouse').value || null,
    customerName: caseType === 'customer' ? ($('#rf-customerName').value.trim() || null) : null,
    product: $('#rf-product').value.trim() || null,
    occurredOn: $('#rf-occurredOn').value || null,
    rootCause,
    causeConfirmed,
    resolution,
    prevention,
    noPending: true,
    ownerName: null,
    dueAt: null,
    waitingOn: null,
    followUpCondition: null
  };

  const btn = $('#rf-submit-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    const res = await adminPost('create_case', payload, makeIdempotencyKey(intents.recordForm, payload));
    const saved = res?.case;
    if (!saved?.code) throw new Error('ระบบตอบกลับข้อมูลไม่ครบ กรุณาโหลดรายการล่าสุดก่อนลองส่งซ้ำ');
    caseDetailCache.delete(saved.code);
    closeModal('record-modal');
    toast(`บันทึกเคสปิดจบ ${saved.code} แล้ว`, 'ok');
    await Promise.all([loadDashboard(), openCaseDrawer(saved.code, { forceRefresh: true })]);
  } catch (err) {
    errEl.textContent = err.message || 'บันทึกเคสปิดจบไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'บันทึกเคสปิดจบ';
  }
}

// ===== Modal 3: Two-Step Close Case =====
function openCloseModal(caseItem) {
  state.closingCase = caseItem;
  state.closeToken = null;
  state.closeResolution = '';
  intents.closeReq.current = null;
  intents.closeConfirm.current = null;
  $('#close-modal-sub').textContent = `${caseItem.code} · ${caseItem.title}`;
  $('#close-resolution-input').value = '';
  $('#close-confirm-check').checked = false;
  $('#close-error').hidden = true;
  syncCloseModalStep();
  openModal('close-modal');
}

function syncCloseModalStep() {
  const step2 = Boolean(state.closeToken);
  $('#close-step-1').className = `close-step ${step2 ? 'done' : 'active'}`;
  $('#close-step-2').className = `close-step ${step2 ? 'active' : ''}`;
  $('#close-step1-form').hidden = step2;
  $('#close-step2-view').hidden = !step2;
  $('#close-next-btn').hidden = step2;
  const confirmBtn = $('#close-confirm-btn');
  confirmBtn.hidden = !step2;
  confirmBtn.textContent = 'ยืนยันปิดเคส';
  confirmBtn.disabled = !$('#close-confirm-check').checked;
  $('#close-back-btn').textContent = step2 ? 'กลับไปแก้ไขผล' : 'ยกเลิก';
}

async function handleCloseStep1(e) {
  e.preventDefault();
  const c = state.closingCase;
  if (!c) return;
  const resolution = $('#close-resolution-input').value.trim();
  const errEl = $('#close-error');
  errEl.hidden = true;
  if (resolution.length < 5) {
    errEl.textContent = 'กรุณาระบุผลการแก้ไขและวิธีตรวจสอบอย่างน้อย 5 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  const btn = $('#close-next-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังตรวจสอบ...';
  try {
    const payload = { code: c.code, resolution };
    const res = await adminPost('request_close', payload, makeIdempotencyKey(intents.closeReq, payload));
    if (!res?.confirmationToken) throw new Error('ไม่ได้รับรหัสยืนยันปิดเคส');
    state.closeToken = res.confirmationToken;
    state.closeResolution = resolution;
    const previewCase = res.case || c;
    $('#close-diff-preview').innerHTML = `
      <div class="diff-row">
        <strong>${escapeHtml(previewCase.code)} · ${escapeHtml(previewCase.title)}</strong>
      </div>
      <div class="diff-row">
        <span>สถานะ</span>
        <span>
          <span class="badge badge-${escapeHtml(previewCase.status)}">${escapeHtml(STATUS_LABELS[previewCase.status] || previewCase.status)}</span>
          → <span class="badge badge-closed">ปิดแล้ว</span>
        </span>
      </div>
      ${previewCase.waitingOn ? `<div class="diff-row"><span>สิ่งที่รอ</span><span><s>${escapeHtml(previewCase.waitingOn)}</s> → ไม่มีงานค้าง</span></div>` : ''}
      <div class="detail-box resolution-box" style="margin-top:4px">
        <h4>ผลการแก้ไขที่จะบันทึก</h4>
        <p>${escapeHtml(resolution)}</p>
      </div>
    `;
    $('#close-confirm-check').checked = false;
    syncCloseModalStep();
  } catch (err) {
    errEl.textContent = err.message || 'ขอปิดเคสไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'ตรวจสอบก่อนปิด';
  }
}

async function handleCloseConfirm() {
  const c = state.closingCase;
  if (!c || !state.closeToken || !$('#close-confirm-check').checked) return;
  const errEl = $('#close-error');
  errEl.hidden = true;
  const btn = $('#close-confirm-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังปิดเคส...';
  try {
    const payload = { code: c.code, confirmationToken: state.closeToken };
    const res = await adminPost('confirm_close', payload, makeIdempotencyKey(intents.closeConfirm, payload));
    if (!res?.case?.code) throw new Error('ระบบตอบกลับข้อมูลไม่ครบ กรุณาโหลดรายละเอียดเคสใหม่เพื่อตรวจผล');
    btn.textContent = 'ยืนยันปิดเคส';
    btn.disabled = false;
    state.closingCase = null;
    state.closeToken = null;
    caseDetailCache.delete(c.code);
    closeModal('close-modal');
    toast(`ยืนยันปิดเคส ${res.case.code} แล้ว`, 'ok');
    await Promise.all([
      loadDashboard(),
      ...(state.detailCode === c.code ? [openCaseDrawer(c.code, { forceRefresh: true })] : [])
    ]);
  } catch (err) {
    errEl.textContent = err.message || 'ยืนยันปิดเคสไม่สำเร็จ';
    errEl.hidden = false;
  } finally {
    if (state.closingCase === c) {
      btn.textContent = 'ยืนยันปิดเคส';
      btn.disabled = !$('#close-confirm-check').checked;
    }
  }
}
