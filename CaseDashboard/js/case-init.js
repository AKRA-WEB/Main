'use strict';

// ===== Event Wiring =====
function bindEvents() {
  $('#login-form').addEventListener('submit', handleLoginSubmit);
  $('#pwd-form').addEventListener('submit', handlePasswordChange);
  $('#pwd-cancel-btn').addEventListener('click', () => { closeModal('pwd-modal'); signOut(); });
  $('#btn-signout').addEventListener('click', signOut);
  $('#btn-back-akra-sidebar').addEventListener('click', goAkraHome);

  $('#open-sidebar-btn').addEventListener('click', openMobileSidebar);
  $('#close-sidebar-btn').addEventListener('click', () => closeMobileSidebar(true));
  $('#sidebar-backdrop').addEventListener('click', () => closeMobileSidebar(true));
  $('#cb-sidebar').addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('#cb-sidebar').classList.contains('is-open')) {
      event.preventDefault();
      closeMobileSidebar(true);
    }
  });

  $$('.cb-nav-item').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab, true)));
  $$('[data-jump-tab]').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab)));

  $('#btn-refresh').addEventListener('click', () => void loadDashboard());
  $('#global-retry-btn').addEventListener('click', () => void loadDashboard());
  $('#btn-open-create').addEventListener('click', () => openCaseModal(null));
  $('#btn-open-record').addEventListener('click', () => openRecordModal('customer'));

  window.addEventListener('pagehide', () => {
    clearMembersHub({ clearQuery: true });
    clearLowStock({ clearQuery: true });
    clearDamageClaims({ clearQuery: true });
    clearAdminDmState({ hidePanel: true });
    invalidateAdminDetailCaches();
  });

  // Low-Stock Tab events (strictly read-only)
  $('#btn-low-stock-refresh').addEventListener('click', () => {
    void loadLowStockTab();
  });
  $('#ls-filter-pills').addEventListener('click', e => {
    const btn = e.target.closest('[data-ls-status]');
    if (!btn) return;
    const nextStatus = btn.dataset.lsStatus || 'all';
    if (nextStatus === state.lowStock.status && state.lowStock.loaded && !state.lowStock.error) return;
    state.lowStock.status = nextStatus;
    state.lowStock.page = 1;
    renderLowStockHeaderAndFilters();
    void loadLowStockTab({ resetPage: true });
  });
  $('#low-stock-search').addEventListener('input', e => {
    state.lowStock.query = e.target.value;
    $('#low-stock-search-clear').hidden = !state.lowStock.query;
    window.clearTimeout(lowStockSearchTimer);
    lowStockSearchTimer = window.setTimeout(() => {
      void loadLowStockTab({ resetPage: true });
    }, 220);
  });
  $('#low-stock-search').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      window.clearTimeout(lowStockSearchTimer);
      state.lowStock.query = e.target.value;
      void loadLowStockTab({ resetPage: true });
    }
  });
  $('#low-stock-search-clear').addEventListener('click', () => {
    window.clearTimeout(lowStockSearchTimer);
    state.lowStock.query = '';
    $('#low-stock-search').value = '';
    $('#low-stock-search-clear').hidden = true;
    $('#low-stock-search').focus();
    void loadLowStockTab({ resetPage: true });
  });
  $('#low-stock-prev-btn').addEventListener('click', () => {
    if (state.lowStock.page <= 1) return;
    state.lowStock.page = Math.max(1, state.lowStock.page - 1);
    void loadLowStockTab();
  });
  $('#low-stock-next-btn').addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil((state.lowStock.total || 0) / (state.lowStock.pageSize || LOW_STOCK_PAGE_SIZE)));
    if (state.lowStock.page >= totalPages) return;
    state.lowStock.page += 1;
    void loadLowStockTab();
  });
  $('#low-stock-list-container').addEventListener('click', e => {
    const act = e.target.closest('[data-action]')?.dataset?.action;
    if (act === 'retry-low-stock') {
      void loadLowStockTab();
    } else if (act === 'reset-low-stock-filters') {
      window.clearTimeout(lowStockSearchTimer);
      state.lowStock.status = 'all';
      state.lowStock.query = '';
      state.lowStock.page = 1;
      $('#low-stock-search').value = '';
      $('#low-stock-search-clear').hidden = true;
      void loadLowStockTab({ resetPage: true });
    }
  });

  // Damage / Claim tab events (Plan 20261207-009)
  $('#btn-dc-refresh').addEventListener('click', () => { void loadDamageClaimsTab(); });
  $$('[data-dc-subtab]').forEach(btn => btn.addEventListener('click', () => setDcSubtab(btn.dataset.dcSubtab)));
  $('#tab-damage-claims .mh-subtabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const idx = DAMAGE_CLAIMS_SUBTABS.indexOf(state.damageClaims.subtab);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    e.preventDefault();
    setDcSubtab(DAMAGE_CLAIMS_SUBTABS[(idx + step + DAMAGE_CLAIMS_SUBTABS.length) % DAMAGE_CLAIMS_SUBTABS.length], true);
  });
  $$('[data-dc-kpi]').forEach(card => card.addEventListener('click', () => {
    const key = card.dataset.dcKpi;
    if (key === 'damaged') { setDcSubtab('damaged'); return; }
    state.damageClaims.claimFilter = DAMAGE_CLAIM_FILTERS.includes(key) ? key : 'all';
    setDcSubtab('claims');
  }));
  const dcSearchFields = { 'dc-damaged-search': 'damagedQuery', 'dc-claims-search': 'claimsQuery', 'dc-policy-search': 'policyQuery' };
  Object.entries(dcSearchFields).forEach(([inputId, key]) => {
    $(`#${inputId}`).addEventListener('input', e => {
      state.damageClaims[key] = e.target.value;
      const clearBtn = $(`[data-dc-clear="${inputId}"]`);
      if (clearBtn) clearBtn.hidden = !e.target.value;
      if (state.damageClaims.loaded && !state.damageClaims.error) renderDamageClaims();
    });
  });
  $$('[data-dc-clear]').forEach(btn => btn.addEventListener('click', () => {
    const inputId = btn.dataset.dcClear;
    const input = $(`#${inputId}`);
    if (input) { input.value = ''; input.focus(); }
    btn.hidden = true;
    if (dcSearchFields[inputId]) state.damageClaims[dcSearchFields[inputId]] = '';
    if (state.damageClaims.loaded && !state.damageClaims.error) renderDamageClaims();
  }));
  $('#dc-damaged-vendor').addEventListener('change', e => {
    state.damageClaims.damagedVendor = e.target.value;
    renderDamageClaims();
  });
  $$('[data-dc-dstatus]').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.dcDstatus;
    state.damageClaims.damagedStatus = DAMAGE_STATUS_FILTERS.includes(next) ? next : 'all';
    renderDamageClaims();
  }));
  $$('[data-dc-cfilter]').forEach(btn => btn.addEventListener('click', () => {
    const next = btn.dataset.dcCfilter;
    state.damageClaims.claimFilter = DAMAGE_CLAIM_FILTERS.includes(next) ? next : 'all';
    renderDamageClaims();
  }));
  $('#btn-dc-policy-add').addEventListener('click', () => openDcPolicyModal());
  $('#dc-policy-form').addEventListener('submit', handleDcPolicySubmit);
  $('#tab-damage-claims').addEventListener('click', e => {
    const btn = e.target.closest('[data-dc-action]');
    if (!btn) return;
    const dc = state.damageClaims;
    const act = btn.dataset.dcAction;
    if (act === 'retry') {
      void loadDamageClaimsTab();
    } else if (act === 'reset-damaged') {
      dc.damagedQuery = '';
      dc.damagedVendor = '';
      dc.damagedStatus = 'all';
      $('#dc-damaged-search').value = '';
      $('[data-dc-clear="dc-damaged-search"]').hidden = true;
      renderDamageClaims();
    } else if (act === 'reset-claims') {
      dc.claimsQuery = '';
      dc.claimFilter = 'all';
      $('#dc-claims-search').value = '';
      $('[data-dc-clear="dc-claims-search"]').hidden = true;
      renderDamageClaims();
    } else if (act === 'reset-policies') {
      dc.policyQuery = '';
      $('#dc-policy-search').value = '';
      $('[data-dc-clear="dc-policy-search"]').hidden = true;
      renderDamageClaims();
    } else if ((act === 'open-followup' || act === 'open-receive') && damageClaimsCanWrite() && !dc.saving) {
      const billId = btn.dataset.dcBill || '';
      dc.openForm = { billId, kind: act === 'open-receive' ? 'receive' : 'followup' };
      renderDcClaims();
      const form = $$('#dc-claims-list [data-dc-form]').find(f => f.dataset.dcBill === billId);
      form?.querySelector('textarea, input')?.focus();
    } else if (act === 'cancel-form') {
      const billId = dc.openForm?.billId;
      dc.openForm = null;
      renderDcClaims();
      if (billId) $$('#dc-claims-list [data-dc-action="open-followup"]').find(b => b.dataset.dcBill === billId)?.focus();
    } else if (act === 'edit-policy' && !dc.saving) {
      openDcPolicyModal(btn.dataset.dcPolicy || '');
    }
  });
  $('#dc-claims-list').addEventListener('submit', e => {
    const form = e.target.closest('[data-dc-form]');
    if (!form) return;
    e.preventDefault();
    void handleDcInlineFormSubmit(form);
  });
  $('#dc-claims-list').addEventListener('toggle', e => {
    const details = e.target;
    const id = details?.dataset?.dcTimeline;
    if (!id) return;
    if (details.open) state.damageClaims.expanded.add(id);
    else state.damageClaims.expanded.delete(id);
  }, true);

  // KPI & Status filters
  $$('[data-kpi-status]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.kpiStatus;
      state.filters.status = (target !== 'all' && state.filters.status === target) ? 'all' : target;
      renderKpis();
      renderCasesPanel();
    });
  });
  $$('[data-status-chip]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.filters.status = btn.dataset.statusChip;
      renderKpis();
      renderCasesPanel();
    });
  });

  $('#case-search').addEventListener('input', e => {
    state.filters.query = e.target.value;
    $('#case-search-clear').hidden = !state.filters.query;
    window.clearTimeout(caseSearchTimer);
    if (!state.filters.query) {
      renderCasesPanel();
      return;
    }
    caseSearchTimer = window.setTimeout(() => renderCasesPanel(), 150);
  });
  $('#case-search-clear').addEventListener('click', () => {
    window.clearTimeout(caseSearchTimer);
    state.filters.query = '';
    $('#case-search').value = '';
    renderCasesPanel();
  });
  $('#btn-toggle-case-filters')?.addEventListener('click', () => {
    const drawer = $('#case-advanced-filters');
    const toggle = $('#btn-toggle-case-filters');
    if (!drawer || !toggle) return;
    drawer.hidden = !drawer.hidden;
    toggle.setAttribute('aria-expanded', String(!drawer.hidden));
  });
  $('#filter-type').addEventListener('change', e => { state.filters.caseType = e.target.value; renderCasesPanel(); });
  $('#filter-mode').addEventListener('change', e => { state.filters.caseMode = e.target.value; renderCasesPanel(); });
  $('#filter-warehouse').addEventListener('change', e => { state.filters.warehouse = e.target.value; renderCasesPanel(); });
  $('#filter-category').addEventListener('change', e => { state.filters.category = e.target.value; renderCasesPanel(); });
  $('#sort-cases').addEventListener('change', e => { state.filters.sort = e.target.value; renderCasesPanel(); });
  $('#btn-clear-filters').addEventListener('click', () => {
    window.clearTimeout(caseSearchTimer);
    Object.assign(state.filters, { query: '', status: 'all', caseType: 'all', caseMode: 'all', warehouse: 'all', category: 'all' });
    $('#case-search').value = '';
    $('#filter-type').value = 'all';
    $('#filter-mode').value = 'all';
    $('#filter-warehouse').value = 'all';
    $('#filter-category').value = 'all';
    const advDrawer = $('#case-advanced-filters');
    const advToggle = $('#btn-toggle-case-filters');
    if (advDrawer) advDrawer.hidden = true;
    if (advToggle) advToggle.setAttribute('aria-expanded', 'false');
    renderKpis();
    renderCasesPanel();
  });

  $$('[data-view-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.viewMode;
      state.viewModeTouched = true;
      renderCasesPanel();
    });
  });
  $('#btn-export-csv').addEventListener('click', exportFilteredCasesCsv);

  // Cases list click & keyboard delegation
  $('#cases-list-container').addEventListener('click', e => {
    const copyBtn = e.target.closest('[data-copy-code]');
    if (copyBtn) {
      e.stopPropagation();
      void copyText(copyBtn.dataset.copyCode, `คัดลอก ${copyBtn.dataset.copyCode} แล้ว`);
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      if (actionBtn.dataset.action === 'clear-filters') $('#btn-clear-filters').click();
      if (actionBtn.dataset.action === 'retry-load') void loadDashboard();
      if (actionBtn.dataset.action === 'cases-show-more') showMoreCases();
      return;
    }
    const row = e.target.closest('[data-open-case]');
    if (row) void openCaseDrawer(row.dataset.openCase);
  });
  $('#cases-list-container').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button')) return;
    const row = e.target.closest('[data-open-case]');
    if (row) { e.preventDefault(); void openCaseDrawer(row.dataset.openCase); }
  });

  // Drawer events
  $('#btn-close-drawer').addEventListener('click', closeCaseDrawer);
  $('#detail-drawer').addEventListener('click', e => {
    if (e.target === $('#detail-drawer')) { closeCaseDrawer(); return; }
    const copyBtn = e.target.closest('[data-copy-txt]');
    if (copyBtn) { void copyText(copyBtn.dataset.copyTxt); return; }
    const act = e.target.closest('[data-action]')?.dataset?.action;
    if (act === 'close-drawer') closeCaseDrawer();
    if (act === 'retry-drawer' && state.detailCode) void openCaseDrawer(state.detailCode);
    if (act === 'focus-quick-update') {
      const input = $('#qu-note');
      if (input) { input.scrollIntoView({ behavior: 'smooth', block: 'center' }); input.focus(); }
    }
    if (act === 'edit-current-case' && state.detailData) {
      const detail = state.detailData;
      closeCaseDrawer();
      openCaseModal(detail);
    }
    if (act === 'close-current-case' && state.detailData?.case) {
      openCloseModal(state.detailData.case);
    }
  });

  // Modal close buttons & backdrop click
  $$('[data-close-modal]').forEach(btn => btn.addEventListener('click', () => closeModal(btn.dataset.closeModal)));
  $$('.modal-backdrop').forEach(bd => {
    bd.addEventListener('click', e => {
      if (e.target === bd && bd.id !== 'pwd-modal') closeModal(bd.id);
    });
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const pbModal = $('#product-bills-modal');
    if (pbModal && !pbModal.hidden) {
      closeProductBillsModal();
      return;
    }
    const openModals = $$('.modal-backdrop').filter(m => !m.hidden);
    if (openModals.length) {
      const top = openModals[openModals.length - 1];
      if (top.id !== 'pwd-modal') closeModal(top.id);
      return;
    }
    if (state.members.openHeaderFilter) {
      const prevCol = state.members.openHeaderFilter;
      state.members.openHeaderFilter = null;
      syncMembersHeaderPopover();
      $('#members-list-container')?.querySelector(`[data-mh-col-filter="${prevCol}"]`)?.focus?.();
      return;
    }
    if (!$('#member-detail-drawer').hidden) { closeMemberDetailDrawer(); return; }
    if (!$('#detail-drawer').hidden) { closeCaseDrawer(); return; }
    if ($('#cb-sidebar').classList.contains('is-open')) closeMobileSidebar();
  });

  // Case Form & Record Form
  $('#cf-caseType').addEventListener('change', syncCaseFormModeUI);
  $('#case-form').addEventListener('submit', handleCaseFormSubmit);

  $$('[data-record-template]').forEach(btn => btn.addEventListener('click', () => applyRecordTemplate(btn.dataset.recordTemplate)));
  $('#rf-caseType').addEventListener('change', e => {
    $('#rf-customer-wrap').hidden = e.target.value !== 'customer';
  });
  $('#btn-fill-demo-sample').addEventListener('click', fillRecordSample);
  ['#rf-title', '#rf-description', '#rf-resolution'].forEach(sel => {
    $(sel).addEventListener('input', checkRecordPendingHint);
  });
  $('#record-form').addEventListener('submit', handleRecordFormSubmit);

  // Close Modal
  $('#close-step1-form').addEventListener('submit', handleCloseStep1);
  $('#close-confirm-check').addEventListener('change', () => {
    $('#close-confirm-btn').disabled = !$('#close-confirm-check').checked;
  });
  $('#close-confirm-btn').addEventListener('click', handleCloseConfirm);
  $('#close-back-btn').addEventListener('click', () => {
    if (state.closeToken) {
      state.closeToken = null;
      intents.closeReq.current = null;
      intents.closeConfirm.current = null;
      $('#close-error').hidden = true;
      syncCloseModalStep();
    } else {
      closeModal('close-modal');
    }
  });

  // SOP events
  let sopTimer = null;
  $('#sop-search').addEventListener('input', e => {
    state.sops.query = e.target.value;
    window.clearTimeout(sopTimer);
    sopTimer = window.setTimeout(() => void loadSops(), 250);
  });
  $('#sop-category-filter').addEventListener('change', e => { state.sops.category = e.target.value; renderSopGrid(); });
  $$('[data-sop-status]').forEach(btn => btn.addEventListener('click', () => {
    state.sops.status = btn.dataset.sopStatus;
    state.sops.category = 'all';
    void loadSops();
  }));
  $('#btn-sop-refresh').addEventListener('click', () => void loadSops());
  $('#btn-sop-create').addEventListener('click', () => openSopFormModal(null));
  $('#sop-grid-container').addEventListener('click', e => {
    const copyBtn = e.target.closest('[data-copy-sop]');
    if (copyBtn) {
      e.stopPropagation();
      void copyText(`ดู ${copyBtn.dataset.copySop}`, `คัดลอกคำสั่ง ดู ${copyBtn.dataset.copySop} แล้ว`);
      return;
    }
    if (e.target.closest('[data-action="retry-sops"]')) { void loadSops(); return; }
    const card = e.target.closest('[data-open-sop]');
    if (card) void openSopDetail(card.dataset.openSop);
  });
  $('#sop-grid-container').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button')) return;
    const card = e.target.closest('[data-open-sop]');
    if (card) { e.preventDefault(); void openSopDetail(card.dataset.openSop); }
  });
  $('#sop-detail-modal').addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-sop-detail-tab]');
    if (tabBtn) {
      state.sopDetailTab = tabBtn.dataset.sopDetailTab;
      renderSopDetailModal();
      if (state.sopDetailTab === 'history' && !state.sopHistoryData && state.sopDetailCode) {
        void loadSopHistory(state.sopDetailCode);
      }
      return;
    }
    const copyBtn = e.target.closest('[data-copy-txt]');
    if (copyBtn) { void copyText(copyBtn.dataset.copyTxt); return; }
    if (e.target.closest('#btn-sop-edit-open') && state.sopDetailData) {
      const sop = state.sopDetailData;
      closeModal('sop-detail-modal');
      openSopFormModal(sop);
      return;
    }
    if (e.target.closest('#btn-sop-archive-toggle')) void toggleSopArchive();
  });
  $('#sf-content').addEventListener('input', e => {
    $('#sf-char-count').textContent = `${e.target.value.length.toLocaleString('th-TH')} / 12,000 ตัวอักษร`;
  });
  $$('[data-sop-template]').forEach(btn => btn.addEventListener('click', () => {
    applySopStarterTemplate(btn.dataset.sopTemplate);
  }));
  $('#sop-form').addEventListener('submit', handleSopFormSubmit);

  // LINE Commands & AI events
  $('#btn-copy-pairing').addEventListener('click', () => {
    const code = state.dashboard?.system?.pairingCode;
    if (code) void copyText(`เชื่อมกลุ่ม ${code}`, 'คัดลอกคำสั่งเชื่อมกลุ่มแล้ว');
  });
  $('#btn-ai-verify').addEventListener('click', runAiVerify);
  $('#line-commands-grid').addEventListener('click', e => {
    const btn = e.target.closest('[data-copy-cmd-idx]');
    if (!btn) return;
    const cmd = LINE_COMMANDS[Number(btn.dataset.copyCmdIdx)]?.cmd;
    if (cmd) void copyText(cmd, 'คัดลอกคำสั่ง LINE แล้ว');
  });

  // Admin-Only 1:1 LINE DM events
  $('#btn-admin-dm-refresh').addEventListener('click', () => {
    void loadAdminDmList();
  });
  $('#btn-copy-dm-pairing').addEventListener('click', () => {
    const cmd = state.adminDm.ephemeralPairing?.redeemCommand;
    if (cmd) void copyText(cmd, 'คัดลอกคำสั่งยืนยันตัวตนแล้ว');
  });
  $('#admin-dm-list').addEventListener('click', e => {
    const issueBtn = e.target.closest('[data-dm-issue]');
    if (issueBtn) {
      const target = state.adminDm.admins.find(a => a.mainUserId === issueBtn.dataset.dmIssue);
      if (target) requestIssueAdminDmCode(target);
      return;
    }
    const revokeBtn = e.target.closest('[data-dm-revoke]');
    if (revokeBtn) {
      const target = state.adminDm.admins.find(a => a.mainUserId === revokeBtn.dataset.dmRevoke);
      if (target) requestRevokeAdminDm(target);
    }
  });
  $('#admin-dm-list').addEventListener('change', e => {
    const enabledInput = e.target.closest('[data-dm-toggle-enabled]');
    if (enabledInput) {
      const targetId = enabledInput.dataset.dmToggleEnabled;
      const nextEnabled = Boolean(enabledInput.checked);
      void handleAdminDmUpdateBinding(
        targetId,
        { dmEnabled: nextEnabled },
        nextEnabled ? 'เปิดใช้งาน 1:1 DM แล้ว' : 'พักการใช้งาน 1:1 DM แล้ว'
      );
      return;
    }
    const capInput = e.target.closest('[data-dm-cap]');
    if (capInput) {
      const targetId = capInput.dataset.dmTarget;
      const capKey = capInput.dataset.dmCap;
      if (!ADMIN_DM_CAPABILITY_ALLOWLIST.has(capKey)) return;
      const target = state.adminDm.admins.find(a => a.mainUserId === targetId);
      if (!target?.dmBinding) return;
      const nextSet = new Set(Array.isArray(target.dmBinding.capabilities) ? target.dmBinding.capabilities : ADMIN_DM_DEFAULT_CAPABILITIES);
      if (capInput.checked) nextSet.add(capKey);
      else nextSet.delete(capKey);
      const nextCaps = ADMIN_DM_CAPABILITY_DEFS
        .map(c => c.key)
        .filter(k => nextSet.has(k));
      void handleAdminDmUpdateBinding(
        targetId,
        { capabilities: nextCaps },
        'บันทึกสิทธิ์ความสามารถ 1:1 DM แล้ว'
      );
    }
  });

  // Confirmation Modal
  $('#confirm-modal-ok').addEventListener('click', () => void executeConfirmModal());

  // Admin Product Aliases events
  $('#alias-form').addEventListener('submit', handleAliasSubmit);
  $('#btn-alias-refresh').addEventListener('click', () => void loadAliases());
  $('#btn-alias-create').addEventListener('click', () => openAliasModal());
  $('#alias-search').addEventListener('input', e => {
    state.aliases.query = e.target.value;
    $('#alias-search-clear').hidden = !state.aliases.query;
    window.clearTimeout(aliasSearchTimer);
    if (!state.aliases.query) {
      renderAliasesList();
      return;
    }
    aliasSearchTimer = window.setTimeout(() => renderAliasesList(), 120);
  });
  $('#alias-search-clear').addEventListener('click', () => {
    window.clearTimeout(aliasSearchTimer);
    state.aliases.query = '';
    $('#alias-search').value = '';
    renderAliasesList();
  });
  $('#alias-list-container').addEventListener('click', e => {
    const act = e.target.closest('[data-action]')?.dataset?.action;
    if (act === 'retry-aliases') { void loadAliases(); return; }
    if (act === 'clear-alias-search') {
      window.clearTimeout(aliasSearchTimer);
      state.aliases.query = '';
      $('#alias-search').value = '';
      renderAliasesList();
      return;
    }
    const editBtn = e.target.closest('[data-edit-alias]');
    if (editBtn) {
      const found = (state.aliases.items || []).find(x => x.alias === editBtn.dataset.editAlias);
      if (found) openAliasModal({ existing: found });
      return;
    }
    const delBtn = e.target.closest('[data-delete-alias]');
    if (delBtn) confirmDeleteAlias(delBtn.dataset.deleteAlias);
  });

  // Admin Question Review events
  $$('[data-review-mode]').forEach(btn => btn.addEventListener('click', () => {
    state.review.mode = btn.dataset.reviewMode;
    void loadReviews();
  }));
  $('#btn-review-refresh').addEventListener('click', () => void refreshReviewTab());
  $('#review-list-container').addEventListener('click', async e => {
    if (e.target.closest('[data-action="retry-reviews"]')) {
      void refreshReviewTab();
      return;
    }
    const prefillSummary = e.target.closest('[data-prefill-summary-idx]');
    if (prefillSummary) {
      const unans = (state.review.summary?.items || []).filter(i => i.unanswered);
      const item = unans[Number(prefillSummary.dataset.prefillSummaryIdx)];
      if (item) {
        openAliasModal({
          prefillAlias: suggestAliasFromQuestion(item.question),
          sourceQuestion: item.question
        });
      }
      return;
    }
    const prefillReview = e.target.closest('[data-prefill-review-idx]');
    if (prefillReview) {
      const item = (state.review.items || [])[Number(prefillReview.dataset.prefillReviewIdx)];
      if (item) {
        openAliasModal({
          prefillAlias: suggestAliasFromQuestion(item.question),
          sourceQuestion: item.question
        });
      }
      return;
    }
    const markBtn = e.target.closest('[data-review-mark]');
    if (markBtn) {
      const id = markBtn.dataset.reviewMark;
      const marked = markBtn.dataset.marked === 'true';
      markBtn.disabled = true;
      try {
        await adminPost('question_review_mark', { id, marked });
        toast(marked ? 'ปักหมุดคำถามแล้ว' : 'เลิกปักหมุดแล้ว', 'ok');
        await refreshReviewTab();
      } catch (err) {
        toast(err.message || 'ทำรายการไม่สำเร็จ', 'err');
        markBtn.disabled = false;
      }
      return;
    }
    const clrBtn = e.target.closest('[data-review-clear]');
    if (clrBtn) {
      confirmClearReview(clrBtn.dataset.reviewClear);
      return;
    }
    if (e.target.closest('#btn-review-more') && state.review.nextCursor) {
      void loadReviews(state.review.nextCursor);
    }
  });

  // Unified Members Hub events
  $$('[data-member-view]').forEach(btn => btn.addEventListener('click', () => {
    state.members.view = btn.dataset.memberView;
    state.members.openHeaderFilter = null;
    void loadMembersTab({ resetOffset: true });
  }));
  $('#btn-toggle-admin-spend').addEventListener('click', toggleAdminSpendVisibility);
  $('#btn-members-refresh').addEventListener('click', () => {
    state.members.openHeaderFilter = null;
    void loadMembersTab({ forceRefresh: true });
  });
  $('#btn-preorder-create').addEventListener('click', () => void openPreorderModal());
  $('#btn-inquiry-create').addEventListener('click', () => void openInquiryModal());
  $('#preorder-form').addEventListener('submit', handlePreorderSubmit);
  $('#inquiry-form').addEventListener('submit', handleInquirySubmit);
  $('#member-tag-filter').addEventListener('change', e => {
    state.members.customerTag = e.target.value;
    void loadMembersTab({ resetOffset: true });
  });
  $('#mh-mobile-sort').addEventListener('change', e => {
    const [sortBy, sortDir] = String(e.target.value || 'default:asc').split(':');
    state.members.sortBy = sortBy || 'default';
    state.members.sortDir = sortDir === 'desc' ? 'desc' : 'asc';
    void loadMembersTab({ resetOffset: true });
  });
  $('#mh-filter-chips').addEventListener('click', e => {
    const stBtn = e.target.closest('[data-mh-status-chip]');
    if (stBtn) {
      state.members.statusTag = stBtn.dataset.mhStatusChip;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const poBtn = e.target.closest('[data-mh-preorder-chip]');
    if (poBtn) {
      state.members.preorderStatus = poBtn.dataset.mhPreorderChip;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const iqBtn = e.target.closest('[data-mh-inquiry-chip]');
    if (iqBtn) {
      state.members.inquiryStatus = iqBtn.dataset.mhInquiryChip;
      void loadMembersTab({ resetOffset: true });
    }
  });
  const parsePositiveIntInput = (raw, maxVal) => {
    const s = String(raw || '').trim();
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 1) return null;
    return Math.min(maxVal, Math.round(n));
  };
  const syncAdminChurnInputsToState = () => {
    const bar = $('#mh-admin-churn-bar');
    if (!bar || !isExactAdminUser(state.user)) return;
    const bahtInp = bar.querySelector('#mh-min-baht-input');
    const daysInp = bar.querySelector('#mh-min-days-input');
    if (bahtInp) state.members.minMonthlyBaht = parsePositiveIntInput(bahtInp.value, 100000000);
    if (daysInp) state.members.minDaysAbsent = parsePositiveIntInput(daysInp.value, 3650);
  };
  $('#btn-mh-toggle-churn')?.addEventListener('click', () => {
    if (!isExactAdminUser(state.user)) return;
    state.members.churnBarOpen = !state.members.churnBarOpen;
    syncChurnBarControls();
  });
  $('#mh-admin-churn-bar').addEventListener('click', e => {
    if (!isExactAdminUser(state.user)) return;
    const bahtBtn = e.target.closest('[data-mh-min-baht]');
    if (bahtBtn) {
      window.clearTimeout(memberChurnTimer);
      const raw = bahtBtn.dataset.mhMinBaht;
      state.members.minMonthlyBaht = raw ? Number(raw) : null;
      const bahtInp = $('#mh-min-baht-input');
      if (bahtInp) bahtInp.value = state.members.minMonthlyBaht != null ? String(state.members.minMonthlyBaht) : '';
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const daysBtn = e.target.closest('[data-mh-min-days]');
    if (daysBtn) {
      window.clearTimeout(memberChurnTimer);
      const target = Number(daysBtn.dataset.mhMinDays);
      state.members.minDaysAbsent = state.members.minDaysAbsent === target ? null : target;
      const daysInp = $('#mh-min-days-input');
      if (daysInp) daysInp.value = state.members.minDaysAbsent != null ? String(state.members.minDaysAbsent) : '';
      void loadMembersTab({ resetOffset: true });
      return;
    }
    if (e.target.closest('[data-mh-churn-reset]')) {
      window.clearTimeout(memberChurnTimer);
      state.members.minMonthlyBaht = null;
      state.members.minDaysAbsent = null;
      const bahtInp = $('#mh-min-baht-input');
      const daysInp = $('#mh-min-days-input');
      if (bahtInp) bahtInp.value = '';
      if (daysInp) daysInp.value = '';
      void loadMembersTab({ resetOffset: true });
    }
  });
  $('#mh-admin-churn-bar').addEventListener('input', e => {
    if (!isExactAdminUser(state.user)) return;
    if (!e.target.closest('#mh-min-baht-input, #mh-min-days-input')) return;
    syncAdminChurnInputsToState();
    syncChurnBarControls();
    window.clearTimeout(memberChurnTimer);
    memberChurnTimer = window.setTimeout(() => void loadMembersTab({ resetOffset: true }), 260);
  });
  $('#mh-admin-churn-bar').addEventListener('change', e => {
    if (!isExactAdminUser(state.user)) return;
    if (!e.target.closest('#mh-min-baht-input, #mh-min-days-input')) return;
    window.clearTimeout(memberChurnTimer);
    syncAdminChurnInputsToState();
    syncChurnBarControls();
    const churnKey = `${state.members.minMonthlyBaht ?? ''}|${state.members.minDaysAbsent ?? ''}`;
    if (churnKey === state.members.lastFetchedChurnKey) return;
    void loadMembersTab({ resetOffset: true });
  });
  $('#mh-admin-churn-bar').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !isExactAdminUser(state.user)) return;
    if (!e.target.closest('#mh-min-baht-input, #mh-min-days-input')) return;
    e.preventDefault();
    window.clearTimeout(memberChurnTimer);
    syncAdminChurnInputsToState();
    void loadMembersTab({ resetOffset: true });
  });
  $('#member-search').addEventListener('input', e => {
    state.members.query = e.target.value;
    $('#member-search-clear').hidden = !state.members.query;
    window.clearTimeout(memberSearchTimer);
    memberSearchTimer = window.setTimeout(() => void loadMembersTab({ resetOffset: true }), 180);
  });
  $('#member-search-clear').addEventListener('click', () => {
    state.members.query = '';
    $('#member-search').value = '';
    $('#member-search-clear').hidden = true;
    void loadMembersTab({ resetOffset: true });
  });
  $('#members-prev-btn').addEventListener('click', () => {
    state.members.offset = Math.max(0, state.members.offset - MEMBERS_PAGE_SIZE);
    void loadMembersTab();
  });
  $('#members-next-btn').addEventListener('click', () => {
    if (state.members.nextOffset === null) return;
    state.members.offset = state.members.nextOffset;
    void loadMembersTab();
  });
  document.addEventListener('click', e => {
    if (!state.members.openHeaderFilter) return;
    if (e.target.closest('.mh-col-popover') || e.target.closest('[data-mh-col-filter]')) return;
    state.members.openHeaderFilter = null;
    syncMembersHeaderPopover();
  });
  $('#members-list-container').addEventListener('click', async e => {
    const sortBtn = e.target.closest('[data-mh-sort]');
    if (sortBtn) {
      const col = sortBtn.dataset.mhSort;
      state.members.openHeaderFilter = null;
      if (col === 'name') {
        if (state.members.sortBy !== 'name') { state.members.sortBy = 'name'; state.members.sortDir = 'asc'; }
        else if (state.members.sortDir === 'asc') { state.members.sortDir = 'desc'; }
        else { state.members.sortBy = 'default'; state.members.sortDir = 'asc'; }
      } else if (col === 'days_absent') {
        const curCad = ['days_absent', 'last_purchase', 'status'].includes(state.members.sortBy);
        if (!curCad) { state.members.sortBy = 'days_absent'; state.members.sortDir = 'desc'; }
        else if (state.members.sortBy === 'days_absent' && state.members.sortDir === 'desc') { state.members.sortDir = 'asc'; }
        else { state.members.sortBy = 'default'; state.members.sortDir = 'asc'; }
      } else if (col === 'points') {
        if (state.members.sortBy !== 'points') { state.members.sortBy = 'points'; state.members.sortDir = 'desc'; }
        else if (state.members.sortDir === 'desc') { state.members.sortDir = 'asc'; }
        else { state.members.sortBy = 'default'; state.members.sortDir = 'asc'; }
      } else if (col === 'pending_actions') {
        if (state.members.sortBy !== 'pending_actions') { state.members.sortBy = 'pending_actions'; state.members.sortDir = 'desc'; }
        else { state.members.sortBy = 'default'; state.members.sortDir = 'asc'; }
      }
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const colFilterBtn = e.target.closest('[data-mh-col-filter]');
    if (colFilterBtn) {
      const target = colFilterBtn.dataset.mhColFilter;
      state.members.openHeaderFilter = state.members.openHeaderFilter === target ? null : target;
      syncMembersHeaderPopover();
      return;
    }
    const popStatusBtn = e.target.closest('[data-mh-pop-status]');
    if (popStatusBtn) {
      state.members.statusTag = popStatusBtn.dataset.mhPopStatus;
      state.members.openHeaderFilter = null;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const popTagBtn = e.target.closest('[data-mh-pop-tag]');
    if (popTagBtn) {
      state.members.customerTag = popTagBtn.dataset.mhPopTag;
      state.members.openHeaderFilter = null;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    const popSortBtn = e.target.closest('[data-mh-pop-sort]');
    if (popSortBtn) {
      const [sb, sd] = String(popSortBtn.dataset.mhPopSort || 'default:asc').split(':');
      state.members.sortBy = sb || 'default';
      state.members.sortDir = sd === 'desc' ? 'desc' : 'asc';
      state.members.openHeaderFilter = null;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    if (e.target.closest('[data-mh-pop-reset]') || e.target.closest('[data-action="reset-members-filters"]')) {
      window.clearTimeout(memberChurnTimer);
      state.members.statusTag = 'all';
      state.members.customerTag = 'all';
      state.members.sortBy = 'default';
      state.members.sortDir = 'asc';
      state.members.minMonthlyBaht = null;
      state.members.minDaysAbsent = null;
      state.members.query = '';
      const inp = $('#member-search');
      if (inp) inp.value = '';
      const bahtInp = $('#mh-min-baht-input');
      if (bahtInp) bahtInp.value = '';
      const daysInp = $('#mh-min-days-input');
      if (daysInp) daysInp.value = '';
      state.members.openHeaderFilter = null;
      void loadMembersTab({ resetOffset: true });
      return;
    }
    if (e.target.closest('.mh-col-popover')) return;
    if (e.target.closest('[data-action="retry-members"]')) { void loadMembersTab(); return; }
    const openBtn = e.target.closest('[data-open-member]');
    if (openBtn) { void openMemberDrawer(openBtn.dataset.openMember); return; }
    const rowMember = e.target.closest('tr[data-row-member]');
    if (rowMember && !e.target.closest('button, a, input, select')) {
      void openMemberDrawer(rowMember.dataset.rowMember);
      return;
    }
    const inqBtn = e.target.closest('[data-inq-action]');
    if (inqBtn) {
      inqBtn.disabled = true;
      await handleInquiryAction(inqBtn.dataset.inqId, inqBtn.dataset.inqAction);
      return;
    }
    const closePoBtn = e.target.closest('[data-close-preorder]');
    if (closePoBtn) {
      closePoBtn.disabled = true;
      try {
        await adminPost('member_preorder_close', { code: closePoBtn.dataset.closePreorder, status: 'picked_up' });
        invalidateMembersAfterMutation();
        toast(`ปิดรายการฝากสั่ง ${closePoBtn.dataset.closePreorder} แล้ว`, 'ok');
        await loadMembersTab();
      } catch (err) {
        toast(err.message || 'ปิดรายการฝากสั่งไม่สำเร็จ', 'err');
        closePoBtn.disabled = false;
      }
    }
  });

  // Member Detail Drawer / Mobile Sheet events
  $('#btn-close-member-drawer').addEventListener('click', closeMemberDetailDrawer);
  $('#btn-md-close-foot').addEventListener('click', closeMemberDetailDrawer);
  $('#btn-md-add-preorder').addEventListener('click', () => {
    const id = state.members.detailId || '';
    closeMemberDetailDrawer();
    void openPreorderModal(id);
  });
  $('#btn-md-add-inquiry').addEventListener('click', () => {
    const id = state.members.detailId || '';
    closeMemberDetailDrawer();
    void openInquiryModal(id);
  });
  $('#member-detail-drawer').addEventListener('input', e => {
    if (e.target?.id !== 'md-product-search') return;
    state.members.productSearch = e.target.value;
    const clearBtn = $('#md-product-search-clear');
    if (clearBtn) clearBtn.hidden = !state.members.productSearch;
    window.clearTimeout(mdProductSearchTimer);
    const run = () => {
      const prods = Array.isArray(state.members.detail?.productHistory)
        ? state.members.detail.productHistory
        : Array.isArray(state.members.detail?.products)
        ? state.members.detail.products
        : [];
      renderMemberProductsContent(prods);
    };
    if (!state.members.productSearch) {
      run();
      return;
    }
    mdProductSearchTimer = window.setTimeout(run, 130);
  });
  $('#member-detail-drawer').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button, a, input, select, textarea')) return;
    const openPb = e.target.closest('[data-open-product-bills]');
    if (openPb) {
      e.preventDefault();
      void openProductBillsModal({
        sku: openPb.dataset.sku || null,
        productName: openPb.dataset.productName || '',
        unit: openPb.dataset.unit || null
      });
    }
  });
  $('#member-detail-drawer').addEventListener('click', async e => {
    if (e.target === $('#member-detail-drawer')) { closeMemberDetailDrawer(); return; }
    if (e.target.closest('#md-product-search-clear') || e.target.closest('[data-action="clear-md-product-search"]')) {
      window.clearTimeout(mdProductSearchTimer);
      state.members.productSearch = '';
      const inp = $('#md-product-search');
      if (inp) { inp.value = ''; inp.focus(); }
      const prods = Array.isArray(state.members.detail?.productHistory)
        ? state.members.detail.productHistory
        : Array.isArray(state.members.detail?.products)
        ? state.members.detail.products
        : [];
      renderMemberProductsContent(prods);
      return;
    }
    const tabBtn = e.target.closest('[data-md-tab]');
    if (tabBtn) {
      state.members.detailTab = tabBtn.dataset.mdTab;
      if (state.members.detail) renderMemberDrawer(state.members.detail);
      return;
    }
    const prodFilterBtn = e.target.closest('[data-md-prod-filter]');
    if (prodFilterBtn) {
      window.clearTimeout(mdProductSearchTimer);
      state.members.productFilter = prodFilterBtn.dataset.mdProdFilter;
      if (state.members.detail) {
        const prods = Array.isArray(state.members.detail.productHistory)
          ? state.members.detail.productHistory
          : Array.isArray(state.members.detail.products)
          ? state.members.detail.products
          : [];
        renderMemberProductsContent(prods);
      }
      return;
    }
    const openPb = e.target.closest('[data-open-product-bills]');
    if (openPb) {
      void openProductBillsModal({
        sku: openPb.dataset.sku || null,
        productName: openPb.dataset.productName || '',
        unit: openPb.dataset.unit || null
      });
      return;
    }
    const act = e.target.closest('[data-action]')?.dataset?.action;
    if (act === 'md-products-show-more') {
      const prods = Array.isArray(state.members.detail?.productHistory)
        ? state.members.detail.productHistory
        : Array.isArray(state.members.detail?.products)
        ? state.members.detail.products
        : [];
      showMoreMemberProducts(prods);
      return;
    }
    if (act === 'toggle-admin-spend') {
      toggleAdminSpendVisibility();
      return;
    }
    if (act === 'md-quick-preorder') {
      const id = state.members.detailId || '';
      closeMemberDetailDrawer();
      void openPreorderModal(id);
      return;
    }
    if (act === 'md-quick-inquiry') {
      const id = state.members.detailId || '';
      closeMemberDetailDrawer();
      void openInquiryModal(id);
      return;
    }
    const jumpCase = e.target.closest('[data-jump-case]');
    if (jumpCase) {
      closeMemberDetailDrawer();
      void openCaseDrawer(jumpCase.dataset.jumpCase);
      return;
    }
    const inqBtn = e.target.closest('[data-inq-action]');
    if (inqBtn) {
      inqBtn.disabled = true;
      await handleInquiryAction(inqBtn.dataset.inqId, inqBtn.dataset.inqAction);
      return;
    }
    const closePoBtn = e.target.closest('[data-close-preorder]');
    if (closePoBtn) {
      closePoBtn.disabled = true;
      try {
        await adminPost('member_preorder_close', { code: closePoBtn.dataset.closePreorder, status: 'picked_up' });
        const memberId = state.members.detailId;
        invalidateMembersAfterMutation(memberId);
        toast(`ปิดรายการฝากสั่ง ${closePoBtn.dataset.closePreorder} แล้ว`, 'ok');
        const refreshes = [loadMembersTab()];
        if (memberId) refreshes.push(openMemberDrawer(memberId, state.members.detailTab, { forceRefresh: true }));
        await Promise.all(refreshes);
      } catch (err) {
        toast(err.message || 'ปิดรายการฝากสั่งไม่สำเร็จ', 'err');
        closePoBtn.disabled = false;
      }
    }
  });

  // Product Bills Pop-up Modal events
  $('#product-bills-modal').addEventListener('click', e => {
    if (e.target.closest('[data-close-modal="product-bills-modal"]')) {
      closeProductBillsModal();
      return;
    }
    const act = e.target.closest('[data-action]')?.dataset?.action;
    if (act === 'md-products-show-more') {
      const prods = Array.isArray(state.members.detail?.productHistory)
        ? state.members.detail.productHistory
        : Array.isArray(state.members.detail?.products)
        ? state.members.detail.products
        : [];
      showMoreMemberProducts(prods);
      return;
    }
    if (act === 'toggle-admin-spend') {
      toggleAdminSpendVisibility();
      return;
    }
    if (act === 'pb-back-list') {
      state.members.pbDetailController?.abort();
      state.members.pbDetailController = null;
      state.members.pbDetailSeq++;
      const pb = state.members.productBills;
      pb.view = 'list';
      pb.billCode = null;
      pb.billDetail = null;
      pb.detailLoading = false;
      pb.detailError = null;
      renderProductBillsModal();
      return;
    }
    if (act === 'pb-load-more') {
      const nextOff = state.members.productBills.nextOffset;
      if (nextOff !== null && !state.members.productBills.loading) {
        void loadProductBillsList({ offset: nextOff, append: true });
      }
      return;
    }
    if (act === 'pb-retry-list') {
      void loadProductBillsList({ offset: 0, append: false, forceRefresh: true });
      return;
    }
    if (act === 'pb-retry-detail' && state.members.productBills.billCode) {
      void openBillDetailView(state.members.productBills.billCode, { forceRefresh: true });
      return;
    }
    const billRow = e.target.closest('[data-open-bill-detail]');
    if (billRow) {
      void openBillDetailView(billRow.dataset.openBillDetail);
    }
  });
  $('#product-bills-modal').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('button, a, input, select, textarea')) return;
    const billRow = e.target.closest('[data-open-bill-detail]');
    if (billRow) {
      e.preventDefault();
      void openBillDetailView(billRow.dataset.openBillDetail);
    }
  });

  const handleBreakpointChange = (e) => {
    const isMobile = typeof e?.matches === 'boolean' ? e.matches : mobileMq.matches;
    if (!state.viewModeTouched) {
      const next = isMobile ? 'cards' : 'table';
      if (next !== state.viewMode) {
        state.viewMode = next;
        if (state.activeTab === 'cases' && state.dashboard) {
          state.casesViewDirty = false;
          renderCasesPanel({ preserveWindow: true });
        } else if (state.dashboard) {
          state.casesViewDirty = true;
        }
      }
    }
    if (state.activeTab === 'members' && state.members.loaded && state.members.view === 'all') {
      state.members.openHeaderFilter = null;
      renderMembersList();
    } else if (state.members.loaded) {
      state.members.toolbarDirty = true;
    }
    if (state.activeTab === 'low-stock' && (state.lowStock.loaded || state.lowStock.error)) {
      state.lowStock.viewDirty = false;
      renderLowStockList();
    } else if (state.lowStock.loaded || state.lowStock.error) {
      state.lowStock.viewDirty = true;
    }
    if (state.activeTab === 'damage-claims' && state.damageClaims.loaded && !state.damageClaims.error) {
      state.damageClaims.viewDirty = false;
      renderDamageClaims();
    } else if (state.damageClaims.loaded && !state.damageClaims.error) {
      state.damageClaims.viewDirty = true;
    }
  };
  if (typeof mobileMq.addEventListener === 'function') {
    mobileMq.addEventListener('change', handleBreakpointChange);
  } else if (typeof mobileMq.addListener === 'function') {
    mobileMq.addListener(handleBreakpointChange);
  }
}

// ===== Init =====
function init() {
  $('#sidebar-version').textContent = `v${CURRENT_VERSION}`;
  renderLineCommandsGrid();
  bindEvents();
  void bootstrapAuth();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
