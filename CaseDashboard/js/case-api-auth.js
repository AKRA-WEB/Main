'use strict';

// ===== Toast & Clipboard =====
function toast(message, kind = 'ok') {
  const host = $('#toast-host');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast-item ${kind}`;
  const iconSvg = kind === 'err'
    ? '<svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/></svg>'
    : kind === 'warn'
    ? '<svg class="icon icon-sm" viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>'
    : '<svg class="icon icon-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>';
  el.innerHTML = iconSvg;
  const span = document.createElement('span');
  span.textContent = message;
  el.appendChild(span);
  host.appendChild(el);
  window.setTimeout(() => { el.remove(); }, 4200);
}

async function copyText(text, successMsg = 'คัดลอกข้อความแล้ว') {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(successMsg, 'ok');
    return true;
  } catch (_) {
    toast('คัดลอกอัตโนมัติไม่สำเร็จ กรุณาเลือกข้อความเพื่อคัดลอก', 'warn');
    return false;
  }
}

// ===== API Clients =====
async function authApiPost(payload) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(AUTH_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.status === 'error' || data?.valid === false) {
      const err = new Error(data?.reason || data?.message || 'auth_failed');
      err.code = data?.reason || 'auth_failed';
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

async function adminPost(action, payload = {}, idempotencyKey = '', opts = {}) {
  if (!hasAdminRole(state.user)) {
    throw Object.assign(new Error(CASE_DASHBOARD_FORBIDDEN), { code: 'forbidden', status: 403 });
  }
  let idemKey = idempotencyKey;
  let externalSignal = opts?.signal || null;
  if (idempotencyKey && typeof idempotencyKey === 'object') {
    externalSignal = idempotencyKey.signal || null;
    idemKey = idempotencyKey.idempotencyKey || '';
  }
  if (externalSignal?.aborted) {
    throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
  }
  const accessGeneration = state.accessGeneration;
  if (state.demo) {
    const store = await ensureDemoStore();
    await new Promise(r => window.setTimeout(r, 120));
    if (accessGeneration !== state.accessGeneration || externalSignal?.aborted) {
      throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
    }
    return store.handleAdmin(action, payload, {
      id: state.user?.id || 'demo',
      name: state.user?.name || 'Demo',
      roles: state.user?.roles || ['ADMIN']
    });
  }
  const token = window.AkraModule?.embedded ? window.AkraModule.getToken() : state.token;
  if (!token) {
    const err = new Error('กรุณาเข้าสู่ระบบก่อนใช้งาน');
    err.status = 401;
    throw err;
  }
  const isMutation = ['create_case', 'update_case', 'request_close', 'confirm_close', 'sop_create', 'sop_update', 'sop_archive', 'upsert_product_alias', 'delete_product_alias', 'approve_alias_suggestion', 'reject_alias_suggestion', 'question_review_mark', 'question_review_clear'].includes(action);
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
  if (idemKey) headers['Idempotency-Key'] = idemKey;
  else if (isMutation) headers['Idempotency-Key'] = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const run = async () => {
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(CASEBOT_ADMIN_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          payload,
          actor: {
            id: state.user?.id
              ? (String(state.user.id).startsWith('akra:') ? String(state.user.id) : `akra:${state.user.id}`)
              : 'akra-web',
            name: state.user?.name || 'พนักงาน AKRA'
          }
        }),
        cache: 'no-store',
        signal: controller.signal
      });
      const data = await res.json().catch(() => null);
      if (accessGeneration !== state.accessGeneration) {
        throw Object.assign(new Error('เซสชัน AKRA Main เปลี่ยนแล้ว'), { name: 'AbortError', aborted: true });
      }
      if (res.status === 401) {
        handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
        throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
      }
      if (res.status === 403 && data?.error === 'forbidden') {
        denyDashboardAccess();
      }
      if (!res.ok) {
        const msg = data?.message || data?.error || (res.status === 403 ? 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้' : 'ติดต่อระบบ Case-Bot ไม่สำเร็จ');
        const err = new Error(msg);
        err.code = data?.error || 'request_failed';
        err.status = res.status;
        throw err;
      }
      return data || {};
    } catch (err) {
      if (externalSignal?.aborted || err?.aborted) {
        throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  if (isMutation && window.AkraModule?.runMutation) {
    return window.AkraModule.runMutation(run);
  }
  return run();
}

function adminDmErrorMessage(code, status, fallback) {
  const map = {
    admin_only: 'เฉพาะบัญชี ADMIN เท่านั้นที่จัดการ DM ส่วนตัวได้',
    already_bound: 'ผู้ดูแลรายนี้เชื่อมต่อ LINE DM อยู่แล้ว กรุณายกเลิกสิทธิ์เดิมก่อนออกรหัสใหม่',
    target_not_active_admin: 'ไม่พบบัญชี ADMIN ที่เปิดใช้งานอยู่',
    rate_limited: 'ออกรหัสยืนยันถี่เกินกำหนด กรุณารอสักครู่แล้วลองใหม่',
    invalid_capabilities: 'สิทธิ์ความสามารถที่เลือกไม่ถูกต้อง',
    binding_not_found: 'ไม่พบการเชื่อมต่อ DM ของผู้ดูแลรายนี้',
    unauthorized: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง'
  };
  if (code && Object.hasOwn(map, code)) return map[code];
  if (status === 403) return map.admin_only;
  if (status === 401) return map.unauthorized;
  return fallback || 'ติดต่อระบบจัดการ DM ส่วนตัวไม่สำเร็จ';
}

async function adminDmPost(body = {}, options = {}) {
  if (!isExactAdminUser(state.user)) {
    throw Object.assign(new Error(adminDmErrorMessage('admin_only', 403)), {
      code: 'admin_only',
      status: 403
    });
  }
  const externalSignal = options?.signal || null;
  if (externalSignal?.aborted) {
    throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
  }
  const accessGeneration = state.accessGeneration;
  const action = String(body?.action || '').trim();
  const isMutation = action !== '' && action !== 'list';

  if (state.demo) {
    const store = await ensureDemoStore();
    await new Promise(r => window.setTimeout(r, 100));
    if (accessGeneration !== state.accessGeneration || externalSignal?.aborted) {
      throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
    }
    try {
      return store.handleAdminDm(body, {
        id: state.user?.id || 'DEMO01',
        name: state.user?.name || 'Demo',
        roles: state.user?.roles || []
      });
    } catch (demoErr) {
      const code = demoErr?.code || demoErr?.error || 'request_failed';
      const status = demoErr?.status || 400;
      if (status === 403) {
        state.adminDm.forbidden = true;
        clearAdminDmState({ hidePanel: true });
      }
      const err = new Error(adminDmErrorMessage(code, status, demoErr?.message));
      err.code = code;
      err.status = status;
      throw err;
    }
  }

  const token = dashboardToken();
  if (!token) {
    clearEphemeralDmPairing({ close: true });
    handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    throw Object.assign(new Error(adminDmErrorMessage('unauthorized', 401)), {
      code: 'unauthorized',
      status: 401
    });
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
  if (options?.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  } else if (isMutation) {
    headers['Idempotency-Key'] = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `dm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  const run = async () => {
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = window.setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch(CASEBOT_ADMIN_DM_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: controller.signal
      });
      const data = await res.json().catch(() => null);
      if (accessGeneration !== state.accessGeneration) {
        throw Object.assign(new Error('เซสชัน AKRA Main เปลี่ยนแล้ว'), { name: 'AbortError', aborted: true });
      }
      if (res.status === 401) {
        clearEphemeralDmPairing({ close: true });
        handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
        throw Object.assign(new Error(adminDmErrorMessage('unauthorized', 401)), {
          code: 'unauthorized',
          status: 401
        });
      }
      if (res.status === 403) {
        // NEVER call denyDashboardAccess() on 403 admin_only; hide Admin DM panel cleanly.
        state.adminDm.forbidden = true;
        clearAdminDmState({ hidePanel: true });
        const code = data?.error || 'admin_only';
        throw Object.assign(new Error(adminDmErrorMessage(code, 403, data?.message)), {
          code,
          status: 403
        });
      }
      if (!res.ok) {
        const code = data?.error || 'request_failed';
        throw Object.assign(new Error(adminDmErrorMessage(code, res.status, data?.message)), {
          code,
          status: res.status
        });
      }
      return data || {};
    } catch (err) {
      if (externalSignal?.aborted || err?.aborted) {
        throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  };

  if (isMutation && window.AkraModule?.runMutation) {
    return window.AkraModule.runMutation(run);
  }
  return run();
}

const bkkDateTimeFormat = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short'
});
const MEMBERS_PAGE_SIZE = 20;

function dashboardToken() {
  return window.AkraModule?.embedded ? window.AkraModule.getToken() : state.token;
}

let pbReturnFocus = null;

function createEmptyProductBillsState() {
  return {
    open: false,
    view: 'list',
    memberId: null,
    memberLabel: '',
    sku: null,
    productName: '',
    unit: null,
    items: [],
    total: 0,
    offset: 0,
    limit: 50,
    nextOffset: null,
    loading: false,
    error: null,
    canViewAdminSpend: false,
    billCode: null,
    billDetail: null,
    detailLoading: false,
    detailError: null
  };
}

function closeProductBillsModal({ restoreFocus = true } = {}) {
  state.members.pbListController?.abort();
  state.members.pbListController = null;
  state.members.pbDetailController?.abort();
  state.members.pbDetailController = null;
  state.members.pbListSeq++;
  state.members.pbDetailSeq++;
  state.members.productBills = createEmptyProductBillsState();
  const modal = $('#product-bills-modal');
  const wasOpen = Boolean(modal && !modal.hidden);
  if (modal) modal.hidden = true;
  const head = $('#pb-modal-head');
  if (head) head.replaceChildren();
  const body = $('#pb-modal-body');
  if (body) body.replaceChildren();
  const foot = $('#pb-modal-foot');
  if (foot) foot.replaceChildren();
  if (!$$('.modal-backdrop').some(m => !m.hidden) && $('#detail-drawer').hidden && (!$('#member-detail-drawer') || $('#member-detail-drawer').hidden)) {
    document.body.classList.remove('modal-open');
  }
  if (wasOpen && restoreFocus && pbReturnFocus?.isConnected) {
    pbReturnFocus.focus?.();
  }
  pbReturnFocus = null;
}

function closeMemberDetailDrawer() {
  closeProductBillsModal({ restoreFocus: false });
  state.members.detailController?.abort();
  state.members.detailController = null;
  state.members.detailId = null;
  state.members.detail = null;
  state.members.detailLoading = false;
  window.clearTimeout(mdProductSearchTimer);
  state.members.detailError = null;
  state.members.productSearch = '';
  state.members.productVisibleLimit = MEMBER_PRODUCTS_WINDOW_STEP;
  state.members.productFilterKey = '';
  const drawer = $('#member-detail-drawer');
  if (drawer && !drawer.hidden) {
    drawer.hidden = true;
    if (!$$('.modal-backdrop').some(m => !m.hidden) && $('#detail-drawer').hidden) {
      document.body.classList.remove('modal-open');
    }
    state.lastFocused?.focus?.();
  }
  const body = $('#md-body');
  if (body) body.replaceChildren();
  const badges = $('#md-badges');
  if (badges) badges.replaceChildren();
  const title = $('#md-title');
  if (title) title.textContent = 'ข้อมูลสมาชิก';
  const sub = $('#md-subtitle');
  if (sub) sub.textContent = '';
  const saveBtn = $('#btn-member-profile-save');
  if (saveBtn) saveBtn.hidden = true;
}

const MEMBERS_HUB_CACHE_TTL_MS = 60000;
const MEMBERS_HUB_REVALIDATE_MS = 20000;
const MEMBER_BILL_DETAIL_CACHE_TTL_MS = 600000;
const CASE_DETAIL_CACHE_TTL_MS = 30000;
const CASE_DETAIL_REVALIDATE_MS = 10000;
const SOP_DETAIL_CACHE_TTL_MS = 60000;
const SOP_DETAIL_REVALIDATE_MS = 20000;
const memberHubCache = new Map();
const memberDetailCache = new Map();
const memberProductBillsCache = new Map();
const memberBillDetailCache = new Map();
const caseDetailCache = new Map();
const sopDetailCache = new Map();
const sopHistoryCache = new Map();

function invalidateAdminDetailCaches() {
  caseDetailCache.clear();
  sopDetailCache.clear();
  sopHistoryCache.clear();
}

function invalidateMembersCaches() {
  memberHubCache.clear();
  memberDetailCache.clear();
  memberProductBillsCache.clear();
  memberBillDetailCache.clear();
  if (state.members) state.members.optionItems = [];
}

function invalidateMembersAfterMutation(memberId = null) {
  memberHubCache.clear();
  if (Array.isArray(memberId)) {
    memberId.filter(Boolean).forEach(id => memberDetailCache.delete(id));
  } else if (memberId) {
    memberDetailCache.delete(memberId);
  } else {
    memberDetailCache.clear();
  }
}

function clearMembersHub({ clearQuery = true, keepError = false } = {}) {
  window.clearTimeout(mdProductSearchTimer);
  window.clearTimeout(memberSearchTimer);
  window.clearTimeout(memberChurnTimer);
  state.members.hubController?.abort();
  state.members.hubController = null;
  state.members.requestSeq++;
  state.members.detailSeq++;
  invalidateMembersCaches();
  closeMemberDetailDrawer();
  state.members.productSearch = '';
  state.members.productBills = createEmptyProductBillsState();
  if (clearQuery) {
    state.members.query = '';
    const inp = $('#member-search');
    if (inp) inp.value = '';
  }
  state.members.sortBy = 'default';
  state.members.sortDir = 'asc';
  state.members.openHeaderFilter = null;
  state.members.dataCoverage = null;
  state.members.showAdminSpend = false;
  state.members.minMonthlyBaht = null;
  state.members.minDaysAbsent = null;
  state.members.lastFetchedChurnKey = '|';
  state.members.toolbarDirty = false;
  state.members.items = [];
  state.members.optionItems = [];
  state.members.followupItems = [];
  state.members.preorders = [];
  state.members.inquiries = [];
  state.members.total = 0;
  state.members.allTotal = 0;
  state.members.nextOffset = null;
  state.members.loaded = false;
  state.members.loadedView = null;
  state.members.loading = false;
  if (!keepError) state.members.error = null;
  const container = $('#members-list-container');
  if (container) {
    container.classList.remove('is-refreshing');
    container.removeAttribute('aria-busy');
    container.replaceChildren();
  }
  const liveStatus = $('#members-live-status');
  if (liveStatus) liveStatus.textContent = '';
  state.members.churnBarOpen = false;
  const churnBar = $('#mh-admin-churn-bar');
  if (churnBar) { churnBar.hidden = true; churnBar.replaceChildren(); }
  const churnBtn = $('#btn-mh-toggle-churn');
  if (churnBtn) {
    churnBtn.hidden = true;
    churnBtn.setAttribute('aria-expanded', 'false');
    churnBtn.classList.remove('is-active');
  }
  const churnCount = $('#mh-churn-count');
  if (churnCount) { churnCount.hidden = true; churnCount.textContent = '0'; }
  const pag = $('#members-pagination');
  if (pag) pag.hidden = true;
  const sync = $('#members-sync-note');
  if (sync) { sync.hidden = true; sync.textContent = ''; }
  const cov = $('#mh-coverage-bar');
  if (cov) { cov.hidden = true; cov.dataset.renderKey = ''; cov.replaceChildren(); }
  const spendBtn = $('#btn-toggle-admin-spend');
  if (spendBtn) spendBtn.dataset.renderKey = '';
  renderMembersAdminSpendToggle();
}

async function membersHubPost(url, endpointKey, payload = {}, { controller = null } = {}) {
  const generation = state.accessGeneration;
  if (state.demo) {
    const store = await ensureDemoStore();
    await new Promise(r => window.setTimeout(r, 90));
    if (generation !== state.accessGeneration || controller?.signal?.aborted) {
      throw Object.assign(new Error('aborted'), { aborted: true });
    }
    return store.handleHub(endpointKey, payload, state.user);
  }
  let token = '';
  try { token = dashboardToken(); } catch (_) { token = ''; }
  if (!state.user?.id || !token) {
    handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    throw Object.assign(new Error('unauthorized'), { status: 401 });
  }
  const activeController = controller || new AbortController();
  const timeout = window.setTimeout(() => activeController.abort(), 20000);
  const hasSameSession = () => {
    try {
      return generation === state.accessGeneration && dashboardToken() === token && Boolean(state.user?.id);
    } catch (_) {
      return false;
    }
  };
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: activeController.signal
    });
    const data = await response.json().catch(() => null);
    if (!hasSameSession()) {
      throw Object.assign(new Error('session_changed'), { aborted: true });
    }
    if (response.status === 401) {
      clearMembersHub({ clearQuery: true });
      handleSessionInvalid('เซสชันหมดอายุหรือถูกถอน กรุณาเข้าสู่ระบบใหม่');
      throw Object.assign(new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'), { status: 401 });
    }
    if (response.status === 403) {
      clearMembersHub({ clearQuery: false, keepError: true });
      const msg = data?.message || 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้';
      throw Object.assign(new Error(msg), { status: 403, code: data?.error || 'forbidden' });
    }
    if (!response.ok) {
      throw Object.assign(new Error(data?.message || data?.error || 'โหลดข้อมูลไม่สำเร็จ'), { status: response.status });
    }
    return data || {};
  } finally {
    window.clearTimeout(timeout);
  }
}

const LOW_STOCK_PAGE_SIZE = 20;
const LOW_STOCK_STATUS_KEYS = ['all', 'out', 'low', 'clear', 'unresolved'];
const LOW_STOCK_STATUS_META = {
  out: { label: 'หมดสต็อก', tone: 'out' },
  low: { label: 'ใกล้หมด', tone: 'low' },
  clear: { label: 'ปกติ', tone: 'clear' },
  unresolved: { label: 'รอตรวจสอบ', tone: 'unresolved' }
};
const LOW_STOCK_REASON_LABELS = {
  stale_stock: 'ข้อมูลสต็อกเก่ากว่ากำหนด',
  missing_stock: 'ไม่พบข้อมูลสต็อก',
  unit_mismatch: 'หน่วยนับไม่ตรงกัน',
  missing_unit: 'ไม่ระบุหน่วยนับ'
};

function createEmptyLowStockCounts() {
  return { all: 0, out: 0, low: 0, clear: 0, unresolved: 0 };
}

function resetLowStockResultsOnly() {
  state.lowStock.total = 0;
  state.lowStock.sourceSyncedAt = null;
  state.lowStock.sourceFresh = null;
  state.lowStock.maxAgeMinutes = null;
  state.lowStock.counts = createEmptyLowStockCounts();
  state.lowStock.items = [];
  state.lowStock.loaded = false;
}

function clearLowStock({ clearQuery = true, keepError = false } = {}) {
  window.clearTimeout(lowStockSearchTimer);
  state.lowStock.controller?.abort();
  state.lowStock.controller = null;
  state.lowStock.requestSeq++;
  resetLowStockResultsOnly();
  state.lowStock.page = 1;
  state.lowStock.loading = false;
  if (clearQuery) {
    state.lowStock.status = 'all';
    state.lowStock.query = '';
    const inp = $('#low-stock-search');
    if (inp) inp.value = '';
    const clearBtn = $('#low-stock-search-clear');
    if (clearBtn) clearBtn.hidden = true;
  }
  if (!keepError) {
    state.lowStock.error = null;
    state.lowStock.errorKind = null;
  }
  const container = $('#low-stock-list-container');
  if (container) {
    container.classList.remove('is-refreshing');
    container.removeAttribute('aria-busy');
    container.replaceChildren();
  }
  const liveStatus = $('#low-stock-live-status');
  if (liveStatus) liveStatus.textContent = '';
  const pag = $('#low-stock-pagination');
  if (pag) pag.hidden = true;
  const pageInfo = $('#low-stock-page-info');
  if (pageInfo) pageInfo.textContent = '';
  const cutoffBar = $('#low-stock-cutoff-bar');
  if (cutoffBar) cutoffBar.hidden = true;
  const cutoffEl = $('#low-stock-cutoff');
  if (cutoffEl) {
    cutoffEl.className = 'ls-cutoff-pill';
    cutoffEl.replaceChildren();
  }
  const countBadge = $('#low-stock-count-badge');
  if (countBadge) countBadge.textContent = '—';
  const navBadge = $('#nav-badge-low-stock');
  if (navBadge) navBadge.textContent = '';
  $$('[data-ls-count]').forEach(el => { el.textContent = '—'; });
  $$('[data-ls-status]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lsStatus === state.lowStock.status));
  });
}

async function lowStockPost(payload = {}, { controller = null } = {}) {
  const generation = state.accessGeneration;
  if (state.demo) {
    await new Promise(r => window.setTimeout(r, 80));
    if (generation !== state.accessGeneration || controller?.signal?.aborted) {
      throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
    }
    return {
      ok: true,
      readOnly: true,
      sourceSyncedAt: new Date().toISOString(),
      sourceFresh: true,
      maxAgeMinutes: 60,
      counts: { all: 0, out: 0, low: 0, clear: 0, unresolved: 0 },
      page: payload.page || 1,
      pageSize: payload.pageSize || LOW_STOCK_PAGE_SIZE,
      total: 0,
      items: []
    };
  }
  let token = '';
  try { token = dashboardToken(); } catch (_) { token = ''; }
  if (!state.user?.id || !token) {
    clearLowStock({ clearQuery: true });
    handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    throw Object.assign(new Error('unauthorized'), { status: 401 });
  }
  const activeController = controller || new AbortController();
  const timeout = window.setTimeout(() => activeController.abort(), 20000);
  const hasSameSession = () => {
    try {
      return generation === state.accessGeneration && dashboardToken() === token && Boolean(state.user?.id);
    } catch (_) {
      return false;
    }
  };
  try {
    const response = await fetch(CASEBOT_LOW_STOCK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: activeController.signal
    });
    const data = await response.json().catch(() => null);
    if (!hasSameSession()) {
      throw Object.assign(new Error('session_changed'), { name: 'AbortError', aborted: true });
    }
    if (response.status === 401) {
      clearLowStock({ clearQuery: true });
      handleSessionInvalid('เซสชันหมดอายุหรือถูกถอน กรุณาเข้าสู่ระบบใหม่');
      throw Object.assign(new Error('เซสชันหมดอายุหรือถูกถอน กรุณาเข้าสู่ระบบใหม่'), { status: 401 });
    }
    if (response.status === 403) {
      const msg = data?.message || 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงรายการสต็อกต่ำ';
      throw Object.assign(new Error(msg), { status: 403, code: data?.error || 'forbidden', kind: 'forbidden' });
    }
    if (!response.ok) {
      const msg = data?.message || 'ขณะนี้ไม่สามารถตรวจสอบรายการสต็อกต่ำได้ กรุณาลองใหม่อีกครั้ง';
      throw Object.assign(new Error(msg), { status: response.status, code: data?.error || 'unavailable', kind: 'unavailable' });
    }
    return data || {};
  } catch (err) {
    if (err?.aborted || err?.name === 'AbortError' || err?.status === 401 || err?.status === 403 || err?.kind) {
      throw err;
    }
    throw Object.assign(new Error('เชื่อมต่อระบบสต็อกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'), { status: 0, kind: 'unavailable' });
  } finally {
    window.clearTimeout(timeout);
  }
}

// ===== Damage / Claim Follow-up: state + API client (Plan 20261207-009) =====
const DAMAGE_CLAIMS_SUBTABS = ['damaged', 'claims', 'policies'];
const DAMAGE_CLAIM_FILTERS = ['all', 'scheduled', 'discount', 'overdue', 'closed'];
const DAMAGE_STATUS_FILTERS = ['all', 'รอเคลม', 'เข้าคลังของเสีย - ไม่เคลม'];
const RETURNITEM_APP_URL = 'https://akra-web.github.io/Returnitem/';

function resetDamageClaimsResultsOnly() {
  const dc = state.damageClaims;
  dc.asOfBkk = null;
  dc.canWrite = false;
  dc.kpi = null;
  dc.damagedItems = [];
  dc.claimBills = [];
  dc.vendorPolicies = [];
  dc.loaded = false;
  dc.openForm = null;
  dc.expanded = new Set();
}

function clearDamageClaims({ clearQuery = true } = {}) {
  const dc = state.damageClaims;
  dc.controller?.abort();
  dc.controller = null;
  dc.requestSeq++;
  dc.epoch++;
  resetDamageClaimsResultsOnly();
  dc.loading = false;
  dc.saving = false;
  dc.error = null;
  dc.errorKind = null;
  dc.editingPolicyId = null;
  if (clearQuery) {
    dc.subtab = 'damaged';
    dc.damagedQuery = '';
    dc.damagedVendor = '';
    dc.damagedStatus = 'all';
    dc.claimsQuery = '';
    dc.claimFilter = 'all';
    dc.policyQuery = '';
    ['#dc-damaged-search', '#dc-claims-search', '#dc-policy-search'].forEach(sel => {
      const el = $(sel);
      if (el) el.value = '';
    });
    $$('[data-dc-clear]').forEach(btn => { btn.hidden = true; });
  }
  ['#dc-damaged-list', '#dc-claims-list', '#dc-policies-list', '#dc-status-container'].forEach(sel => {
    const el = $(sel);
    if (!el) return;
    el.classList.remove('is-refreshing');
    el.removeAttribute('aria-busy');
    el.replaceChildren();
  });
  const vendorSel = $('#dc-damaged-vendor');
  if (vendorSel) vendorSel.innerHTML = '<option value="">ทุก Vendor</option>';
  const panels = $('#dc-panels');
  if (panels) panels.hidden = true;
  const live = $('#dc-live-status');
  if (live) live.textContent = '';
  const policyModal = $('#dc-policy-modal');
  if (policyModal && !policyModal.hidden) closeModal('dc-policy-modal');
  $('#dc-policy-form')?.reset();
  renderDamageClaimsHeader();
}

function denyDamageClaims(message) {
  clearDamageClaims({ clearQuery: true });
  state.damageClaims.error = message || 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงข้อมูลของเสียและเคลม';
  state.damageClaims.errorKind = 'forbidden';
  renderDamageClaims();
}

async function damageClaimsPost(payload = {}, { controller = null } = {}) {
  const generation = state.accessGeneration;
  const isWrite = payload.action !== 'read';
  if (state.demo) {
    await new Promise(r => window.setTimeout(r, 80));
    if (generation !== state.accessGeneration || controller?.signal?.aborted) {
      throw Object.assign(new Error('aborted'), { name: 'AbortError', aborted: true });
    }
    if (isWrite) return { ok: true };
    return {
      ok: true,
      asOfBkk: new Date().toISOString(),
      canWrite: hasAdminRole(state.user),
      kpi: { openDamagedRows: 0, openDamagedQty: 0, scheduledReplacementCount: 0, pendingDiscountCount: 0, overdueCount: 0, policyCount: 0 },
      damagedItems: [],
      claimBills: [],
      vendorPolicies: []
    };
  }
  let token = '';
  try { token = dashboardToken(); } catch (_) { token = ''; }
  if (!state.user?.id || !token) {
    clearDamageClaims({ clearQuery: true });
    handleSessionInvalid('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    throw Object.assign(new Error('unauthorized'), { status: 401 });
  }
  const hasSameSession = () => {
    try {
      return generation === state.accessGeneration && dashboardToken() === token && Boolean(state.user?.id);
    } catch (_) {
      return false;
    }
  };
  const run = async () => {
    const activeController = controller || new AbortController();
    const timeout = window.setTimeout(() => activeController.abort(), 20000);
    try {
      const response = await fetch(CASEBOT_DAMAGE_CLAIMS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: activeController.signal
      });
      const data = await response.json().catch(() => null);
      if (!hasSameSession()) {
        throw Object.assign(new Error('session_changed'), { name: 'AbortError', aborted: true });
      }
      if (response.status === 401) {
        clearDamageClaims({ clearQuery: true });
        handleSessionInvalid('เซสชันหมดอายุหรือถูกถอน กรุณาเข้าสู่ระบบใหม่');
        throw Object.assign(new Error('เซสชันหมดอายุหรือถูกถอน กรุณาเข้าสู่ระบบใหม่'), { status: 401, handled: true });
      }
      if (response.status === 403) {
        const msg = data?.message || (isWrite
          ? 'บัญชีนี้ไม่มีสิทธิ์บันทึกข้อมูลเคลม ระบบล้างข้อมูลบนหน้านี้แล้ว'
          : 'บัญชีนี้ไม่มีสิทธิ์เข้าถึงข้อมูลของเสียและเคลม');
        denyDamageClaims(msg);
        throw Object.assign(new Error(msg), { status: 403, kind: 'forbidden', handled: true });
      }
      if (!response.ok || data?.ok === false) {
        const msg = data?.message || (isWrite
          ? 'บันทึกไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่อีกครั้ง'
          : 'ขณะนี้ไม่สามารถโหลดข้อมูลของเสียและเคลมได้ กรุณาลองใหม่อีกครั้ง');
        throw Object.assign(new Error(msg), { status: response.status, code: data?.error || 'unavailable', kind: 'unavailable' });
      }
      return data || {};
    } catch (err) {
      if (err?.aborted || err?.name === 'AbortError' || err?.status === 401 || err?.status === 403 || err?.kind) {
        throw err;
      }
      throw Object.assign(new Error('เชื่อมต่อระบบของเสีย/เคลมไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'), { status: 0, kind: 'unavailable' });
    } finally {
      window.clearTimeout(timeout);
    }
  };
  if (isWrite && window.AkraModule?.runMutation) return window.AkraModule.runMutation(run);
  return run();
}

// ===== Auth & Session Management =====
function readStoredToken() {
  const sso = new URLSearchParams(window.location.search).get('sso');
  if (sso) {
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('sso');
      window.history.replaceState({}, document.title, u.pathname + (u.searchParams.toString() ? '?' + u.searchParams.toString() : '') + u.hash);
    } catch (_) {}
    return sso;
  }
  try {
    const mainSess = JSON.parse(safeStorage.getItem('akra_main_session') || 'null');
    if (mainSess?.version === 1 && mainSess.signedOut !== true && typeof mainSess.token === 'string' && mainSess.token) {
      return mainSess.token;
    }
  } catch (_) {}
  return safeStorage.getItem('akra_session_token') || '';
}

function persistAkraSession(token, user, appConfig) {
  if (!token || !user) return;
  safeStorage.setItem('akra_main_session', JSON.stringify({
    version: 1,
    token,
    identityId: user.identityId || null,
    sessionVersion: user.sessionVersion ?? null,
    authorizationRevision: user.authorizationRevision || null
  }));
  safeStorage.setItem('akra_session_token', token);
  safeStorage.setItem('akra_user_data', JSON.stringify({
    id: user.id,
    identityId: user.identityId || null,
    sessionVersion: user.sessionVersion ?? null,
    authorizationRevision: user.authorizationRevision || null,
    name: user.name,
    roles: Array.isArray(user.roles) ? user.roles : [],
    perms: user.perms || {},
    mustChangePassword: user.mustChangePassword === true
  }));
  if (Array.isArray(appConfig)) {
    safeStorage.setItem('akra_app_config', JSON.stringify(appConfig));
  }
}

function clearLocalSession() {
  window.AkraModule?.stopWatchingSession?.();
  safeStorage.setItem('akra_main_session', JSON.stringify({ version: 1, signedOut: true }));
  safeStorage.removeItem('akra_session_token');
  safeStorage.removeItem('akra_user_data');
}

function showLoginView(errorMessage = '') {
  $('#auth-screen').hidden = false;
  $('#app-shell').hidden = true;
  $('#boot-loading').hidden = true;
  $('#login-form').hidden = false;
  const errEl = $('#login-error');
  if (errorMessage) {
    errEl.textContent = errorMessage;
    errEl.hidden = false;
  } else {
    errEl.hidden = true;
    errEl.textContent = '';
  }
  const rem = safeStorage.getItem('akra_remember_id');
  if (rem && !$('#login-username').value) {
    $('#login-username').value = rem;
    $('#login-remember').checked = true;
  }
}

function handleSessionInvalid(msg) {
  retireDashboardUser();
  const message = msg || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  showLoginView(message);
  if (window.AkraModule?.embedded) {
    window.AkraModule.authRequired(MAIN_PORTAL_URL);
    return;
  }
  clearLocalSession();
}

function loginErrorText(code) {
  return ({
    forbidden: CASE_DASHBOARD_FORBIDDEN,
    invalid_credentials: 'รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง (หากเข้าครั้งแรก ให้ใช้รหัสพนักงานเป็นรหัสผ่าน)',
    too_many_attempts: 'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอ 10 นาทีแล้วลองใหม่',
    account_inactive: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ',
    user_not_found: 'ไม่พบรหัสพนักงานนี้ในระบบ',
    mandatory_password_change_required: 'กรุณาเปลี่ยนรหัสผ่านเริ่มต้นก่อนเข้าใช้งาน'
  })[code] || 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบข้อมูลหรือการเชื่อมต่อ';
}

function denyDashboardAccess() {
  handleSessionInvalid(CASE_DASHBOARD_FORBIDDEN);
}

function isDashboardStaff(user) {
  return Boolean(user?.id && user.active !== false && user.isActive !== false
    && Array.isArray(user.roles) && user.roles.some(role => typeof role === 'string' && role.trim()));
}

function requireDashboardStaff(user) {
  if (!isDashboardStaff(user)) {
    throw Object.assign(new Error(CASE_DASHBOARD_FORBIDDEN), { code: 'forbidden' });
  }
}

function dashboardAccessKey(user) {
  const roles = Array.isArray(user?.roles) ? user.roles.map(String).sort() : [];
  return JSON.stringify([user?.id, user?.identityId, user?.sessionVersion, user?.authorizationRevision, roles]);
}

function clearDashboardAccess() {
  window.clearTimeout(caseSearchTimer);
  window.clearTimeout(aliasSearchTimer);
  state.accessGeneration++;
  state.dashboardController?.abort();
  state.dashboardController = null;
  state.dashboardRequest++;
  state.detailController?.abort();
  state.detailController = null;
  state.detailSeq++;
  state.sops.controller?.abort();
  state.sops.controller = null;
  state.sops.requestSeq++;
  state.sopDetailController?.abort();
  state.sopDetailController = null;
  state.sopDetailSeq++;
  state.sopHistoryController?.abort();
  state.sopHistoryController = null;
  state.sopHistorySeq++;
  state.aliases.controller?.abort();
  state.aliases.controller = null;
  state.aliases.suggestController?.abort();
  state.aliases.suggestController = null;
  state.aliases.requestSeq++;
  state.review.controller?.abort();
  state.review.controller = null;
  state.review.summaryController?.abort();
  state.review.summaryController = null;
  state.review.requestSeq++;
  invalidateAdminDetailCaches();
  state.dashboard = null;
  state.casesVisibleLimit = CASES_WINDOW_STEP;
  state.casesFilterKey = '';
  state.casesViewDirty = false;
  clearMembersHub({ clearQuery: true });
  clearLowStock({ clearQuery: true });
  clearDamageClaims({ clearQuery: true });
  state.adminDm.forbidden = false;
  clearAdminDmState({ hidePanel: true });
  $('#drawer-body').replaceChildren();
  state.members = {
    view: 'all',
    query: '',
    statusTag: 'all',
    customerTag: 'all',
    sortBy: 'default',
    sortDir: 'asc',
    openHeaderFilter: null,
    preorderStatus: 'open',
    inquiryStatus: 'all',
    offset: 0,
    limit: 20,
    nextOffset: null,
    allTotal: 0,
    total: 0,
    items: [],
    optionItems: [],
    followupItems: [],
    availableTags: [],
    preorders: [],
    inquiries: [],
    lastSyncedAt: null,
    freshness: 'unknown',
    dataCoverage: null,
    showAdminSpend: false,
    minMonthlyBaht: null,
    minDaysAbsent: null,
    churnBarOpen: false,
    lastFetchedChurnKey: '|',
    toolbarDirty: false,
    loading: false,
    loaded: false,
    loadedView: null,
    error: null,
    detailId: null,
    detailTab: 'overview',
    productFilter: 'all',
    productSearch: '',
    productVisibleLimit: MEMBER_PRODUCTS_WINDOW_STEP,
    productFilterKey: '',
    detail: null,
    detailLoading: false,
    detailError: null,
    productBills: createEmptyProductBillsState(),
    hubController: null,
    detailController: null,
    pbListController: null,
    pbDetailController: null,
    requestSeq: state.members.requestSeq + 1,
    detailSeq: state.members.detailSeq + 1,
    pbListSeq: state.members.pbListSeq + 1,
    pbDetailSeq: state.members.pbDetailSeq + 1
  };
  closeAllModalsAndDrawer();
}

function retireDashboardUser() {
  state.token = '';
  state.user = null;
  clearDashboardAccess();
  closeMobileSidebar();
}

function startSessionWatcher(user, token) {
  if (window.AkraModule?.embedded) return;
  window.AkraModule?.watchSession?.({
    appId: '',
    user,
    token,
    invalidated: () => handleSessionInvalid('เซสชัน AKRA Main เปลี่ยนหรือออกจากระบบแล้ว'),
    refreshed: (newToken, newUser) => {
      if (!isDashboardStaff(newUser)) { denyDashboardAccess(); return; }
      if (dashboardAccessKey(newUser) !== dashboardAccessKey(state.user)) clearDashboardAccess();
      else if (newToken !== state.token && (state.members.hubController || state.members.detailController || state.lowStock.controller || state.damageClaims.controller || state.damageClaims.saving || state.adminDm.controller || state.adminDm.ephemeralPairing)) {
        clearMembersHub({ clearQuery: false });
        clearLowStock({ clearQuery: false });
        clearDamageClaims({ clearQuery: false });
        clearEphemeralDmPairing({ close: true });
        state.adminDm.controller?.abort();
        state.adminDm.controller = null;
      }
      state.token = newToken;
      state.user = newUser;
      renderUserChip();
      syncTabVisibility();
      if (hasAdminRole(newUser) && state.activeTab !== 'members' && state.activeTab !== 'low-stock' && state.activeTab !== 'damage-claims') void loadDashboard();
    }
  });
}

const BOOT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readCachedUserHint() {
  try {
    const raw = safeStorage.getItem('akra_user_data');
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function validateBootVerifiedSession(vs) {
  if (!vs || typeof vs !== 'object') return null;
  if (vs.mustChangePassword !== false) return null;
  if (typeof vs.id !== 'string' || !vs.id.trim()) return null;
  if (typeof vs.identityId !== 'string' || !BOOT_UUID_RE.test(vs.identityId.trim())) return null;
  if (!Number.isSafeInteger(vs.sessionVersion) || vs.sessionVersion < 1) return null;
  if (typeof vs.authorizationRevision !== 'string' || !vs.authorizationRevision.trim()) return null;
  if (!Array.isArray(vs.roles) || !vs.roles.some(r => typeof r === 'string' && r.trim())) return null;
  const roles = vs.roles.map(r => String(r).trim()).filter(Boolean);
  const user = {
    id: vs.id.trim(),
    name: typeof vs.name === 'string' && vs.name.trim() ? vs.name.trim() : vs.id.trim(),
    roles,
    identityId: vs.identityId.trim(),
    sessionVersion: vs.sessionVersion,
    authorizationRevision: vs.authorizationRevision.trim(),
    mustChangePassword: false,
    active: true,
    isActive: true
  };
  return isDashboardStaff(user) ? user : null;
}

async function tryFastBootWithToken(token) {
  if (!token) return null;
  const bootStamp = !window.AkraModule?.embedded && window.AkraModule?.sessionStamp
    ? window.AkraModule.sessionStamp()
    : null;
  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab === 'low-stock' || urlTab === 'damage-claims') return null;
  const wantsMembersTab = urlTab === 'members' || urlTab === 'directory';
  const cachedHint = readCachedUserHint();
  const hintIsStaffOnly = Boolean(cachedHint && isDashboardStaff(cachedHint) && !hasAdminRole(cachedHint));
  const bootTarget = (wantsMembersTab || hintIsStaffOnly) ? 'members' : 'dashboard';

  const defaultHubPayload = {
    view: 'members',
    query: '',
    statusTag: 'all',
    customerTag: '',
    hasPreorder: null,
    hasInquiry: null,
    sortBy: 'default',
    sortDir: 'asc',
    limit: MEMBERS_PAGE_SIZE,
    offset: 0
  };
  const url = bootTarget === 'members' ? CASEBOT_MEMBERS_HUB_URL : CASEBOT_ADMIN_URL;
  const body = bootTarget === 'members'
    ? defaultHubPayload
    : { action: 'dashboard', payload: {} };

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') return null;
    if (!window.AkraModule?.embedded) {
      if (window.AkraModule?.isMainSignedOut?.()) return null;
      if (bootStamp !== null && window.AkraModule?.sessionStamp?.() !== bootStamp) return null;
    }
    const user = validateBootVerifiedSession(data.verifiedSession);
    if (!user) return null;
    if (bootTarget === 'dashboard' && !hasAdminRole(user)) return null;
    return { bootTarget, user, data, defaultHubPayload };
  } catch (_) {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function enterDashboard({ hydratedDashboard = false, hydratedMembers = false } = {}) {
  $('#auth-screen').hidden = true;
  $('#app-shell').hidden = false;
  renderUserChip();
  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab === 'members' || urlTab === 'directory') state.activeTab = 'members';
  else if (urlTab === 'low-stock') state.activeTab = 'low-stock';
  else if (urlTab === 'damage-claims') state.activeTab = 'damage-claims';
  syncTabVisibility();
  if (hydratedDashboard && state.dashboard && hasAdminRole(state.user)) {
    renderDashboard();
  }
  if (state.activeTab === 'members' && !hydratedMembers && !state.members.loaded && !state.members.loading) {
    void loadMembersTab();
  }
  if (state.activeTab === 'low-stock' && !state.lowStock.loaded && !state.lowStock.loading) {
    void loadLowStockTab();
  }
  if (state.activeTab === 'damage-claims' && !state.damageClaims.loaded && !state.damageClaims.loading) {
    void loadDamageClaimsTab();
  }
  if (hasAdminRole(state.user) && state.activeTab !== 'members' && state.activeTab !== 'low-stock' && state.activeTab !== 'damage-claims' && !hydratedDashboard) {
    await loadDashboard();
  }
}

async function bootstrapAuth() {
  AppVersionGuard.start();
  if (isLocalDemo()) {
    await ensureDemoStore();
    const p = new URLSearchParams(window.location.search);
    const roleParam = (p.get('role') || '').trim().toLowerCase();
    state.demo = true;
    state.token = 'demo-token';
    if (roleParam === 'staff') {
      state.user = { id: 'STAFF01', name: 'พนักงานหน้าร้าน (Fixture)', roles: ['STAFF'] };
    } else if (roleParam === 'supervisor') {
      state.user = { id: 'SUP01', name: 'หัวหน้างาน (Fixture)', roles: ['SUPERVISOR'] };
    } else if (roleParam === 'manager') {
      state.user = { id: 'MGR01', name: 'หัวหน้าทีม (Fixture)', roles: ['MANAGER'] };
    } else {
      state.user = { id: 'DEMO01', name: 'ผู้จัดการทดสอบ (Demo)', roles: ['ADMIN', 'MANAGER', 'AKRA'] };
    }
    await enterDashboard();
    return;
  }

  if (!window.AkraModule?.embedded && window.AkraModule?.isMainSignedOut?.()) {
    showLoginView('ออกจากระบบ AKRA Main แล้ว กรุณาเข้าสู่ระบบใหม่');
    return;
  }

  let token = '';
  try {
    token = window.AkraModule?.embedded ? window.AkraModule.getToken() : readStoredToken();
  } catch (_) {
    token = '';
  }

  if (!token) {
    if (window.AkraModule?.embedded) {
      window.AkraModule.authRequired(MAIN_PORTAL_URL);
    } else {
      showLoginView();
    }
    return;
  }

  $('#auth-screen').hidden = false;
  $('#boot-loading').hidden = false;
  $('#login-form').hidden = true;

  try {
    const fastBoot = await tryFastBootWithToken(token);
    if (fastBoot) {
      state.token = token;
      state.user = fastBoot.user;
      if (!window.AkraModule?.embedded) {
        persistAkraSession(token, fastBoot.user);
      }
      startSessionWatcher(fastBoot.user, token);
      if (fastBoot.bootTarget === 'members') {
        state.activeTab = 'members';
        const cacheKey = `members-hub:${JSON.stringify(fastBoot.defaultHubPayload)}`;
        mhCacheSet(memberHubCache, 50, cacheKey, fastBoot.data);
        applyMembersHubResponse('all', fastBoot.data);
        state.members.lastFetchedChurnKey = '|';
        state.members.error = null;
        await enterDashboard({ hydratedMembers: true });
      } else {
        applyDashboardData(fastBoot.data);
        await enterDashboard({ hydratedDashboard: true });
      }
      return;
    }

    const user = window.AkraModule?.verifySession
      ? await window.AkraModule.verifySession('', token)
      : (await authApiPost({ action: 'verifyToken', appId: '', token })).user;
    if (!user?.id) throw new Error('invalid_or_expired_token');
    requireDashboardStaff(user);
    state.token = token;
    state.user = user;
    if (!window.AkraModule?.embedded) {
      persistAkraSession(token, user);
    }
    startSessionWatcher(user, token);
    await enterDashboard();
  } catch (err) {
    const code = err?.code || err?.message;
    if (code === 'forbidden') { denyDashboardAccess(); return; }
    if (code === 'mandatory_password_change_required') {
      state.token = token;
      showLoginView('บัญชีนี้ต้องเปลี่ยนรหัสผ่านเริ่มต้นที่หน้าหลัก AKRA หรือเข้าสู่ระบบด้านล่าง');
      return;
    }
    if (window.AkraModule?.embedded) {
      window.AkraModule.authRequired(MAIN_PORTAL_URL);
      return;
    }
    if (code === 'account_inactive') {
      clearLocalSession();
      showLoginView(loginErrorText(code));
    } else if (['invalid_or_expired_token', 'invalid_session', 'session_changed', 'main_signed_out', 'no_token'].includes(code)) {
      clearLocalSession();
      showLoginView('เซสชันหมดอายุ กรุณาเข้าสู่ระบบ AKRA ใหม่');
    } else {
      showLoginView('ไม่สามารถยืนยันสิทธิ์กับระบบกลางได้ กรุณาเข้าสู่ระบบใหม่');
    }
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = $('#login-username').value.trim();
  const password = $('#login-password').value;
  const errEl = $('#login-error');
  errEl.hidden = true;
  if (!username || !password) {
    errEl.textContent = 'กรุณากรอกรหัสพนักงานและรหัสผ่าน';
    errEl.hidden = false;
    return;
  }
  const btn = $('#login-submit');
  btn.disabled = true;
  btn.textContent = 'กำลังเข้าสู่ระบบ...';
  try {
    const data = await authApiPost({ action: 'login', id: username, username, password });
    requireDashboardStaff(data.user);
    if ($('#login-remember').checked) safeStorage.setItem('akra_remember_id', username);
    else safeStorage.removeItem('akra_remember_id');

    state.token = data.token;
    state.user = data.user;
    persistAkraSession(data.token, data.user, data.appConfig);

    if (data.user?.mustChangePassword === true) {
      openPasswordModal(password);
      return;
    }

    startSessionWatcher(data.user, data.token);
    $('#login-password').value = '';
    await enterDashboard();
    toast(`ยินดีต้อนรับ ${data.user.name || username}`, 'ok');
  } catch (err) {
    errEl.textContent = loginErrorText(err.code || err.message);
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'เข้าสู่ระบบ AKRA';
  }
}

function openPasswordModal(prefillCurrent = '') {
  $('#pwd-form').reset();
  $('#pwd-error').hidden = true;
  if (prefillCurrent) $('#pwd-current').value = prefillCurrent;
  openModal('pwd-modal');
}

async function handlePasswordChange(e) {
  e.preventDefault();
  const currentPassword = $('#pwd-current').value.trim();
  const newPassword = $('#pwd-new').value.trim();
  const confirmPassword = $('#pwd-confirm').value.trim();
  const errEl = $('#pwd-error');
  errEl.hidden = true;
  if (!currentPassword || newPassword.length < 6) {
    errEl.textContent = 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร';
    errEl.hidden = false;
    return;
  }
  if (newPassword !== confirmPassword) {
    errEl.textContent = 'ยืนยันรหัสผ่านใหม่ไม่ตรงกัน';
    errEl.hidden = false;
    return;
  }
  const btn = $('#pwd-submit-btn');
  btn.disabled = true;
  btn.textContent = 'กำลังบันทึก...';
  try {
    const data = await authApiPost({
      action: 'changePassword',
      token: state.token,
      currentPassword,
      newPassword
    });
    requireDashboardStaff(data.user);
    state.token = data.token;
    state.user = data.user;
    persistAkraSession(data.token, data.user, data.appConfig);
    closeModal('pwd-modal');
    startSessionWatcher(data.user, data.token);
    toast('เปลี่ยนรหัสผ่านสำเร็จแล้ว', 'ok');
    await enterDashboard();
  } catch (err) {
    const c = err.code || err.message;
    errEl.textContent = c === 'invalid_current_password'
      ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง'
      : c === 'password_too_short'
      ? 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร'
      : 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้ง';
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = 'บันทึกรหัสผ่านใหม่';
  }
}

function signOut() {
  if (state.demo) {
    toast('อยู่ในโหมดตัวอย่าง (Local Preview)', 'warn');
    return;
  }
  retireDashboardUser();
  showLoginView();
  if (window.AkraModule?.embedded) {
    window.AkraModule.logout(MAIN_PORTAL_URL);
    return;
  }
  clearLocalSession();
}

function goAkraHome() {
  if (window.AkraModule?.home) window.AkraModule.home(MAIN_PORTAL_URL);
  else window.location.assign(MAIN_PORTAL_URL);
}
