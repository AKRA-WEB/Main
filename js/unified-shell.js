/* Main-owned protocol v1. Child documents keep their own runtime and backend checks. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.AkraShell = api;
}(typeof window === 'undefined' ? {} : window, function () {
    'use strict';
    const MODULE_PATHS = Object.freeze({
        'app-w5': '/AKRA/', 'app-trd': '/TRDAKRA/', 'app-gr': '/GR/',
        'app-pr': '/PR/', 'app-pick': '/Picking/', 'app-tracking': '/TrackingPO/',
        'app-damage': '/Returnitem/', 'app-kpi': '/KPITRACKER/', 'app-manual': '/SOP/',
        // Reserved candidate path; live enablement requires an actual hosted target.
        'app-evaluation': '/Evaluation/',
        'app-master-data': '/MasterData/'
    });
    const SIDEBAR_NAMES = Object.freeze({ 'app-w5':'W5 เบิกย้าย', 'app-trd':'TRD เบิกจ่าย', 'app-gr':'GR รับสินค้า', 'app-pr':'PR ขอซื้อ',
        'app-tracking':'PO จัดซื้อ', 'app-damage':'RETURN สินค้าคืน', 'app-kpi':'BM Work', 'app-manual':'SOP คู่มือ', 'app-master-data':'DATA ข้อมูลกลาง' });
    const WORKFLOW_NAV = Object.freeze({
        'app-w5': [
            {label:'เบิก-รับ', icon:'boxes', selector:'.w5-bottom-nav button:nth-child(1)'},
            {label:'ใบจัด', icon:'clipboard-check', selector:'.w5-bottom-nav button:nth-child(2)'},
            {label:'แดชบอร์ด', icon:'chart-pie', selector:'.w5-bottom-nav button:nth-child(3)'},
            {label:'จัดการ', icon:'settings', selector:'.w5-bottom-nav button:nth-child(4)'}
        ],
        'app-trd': [
            {label:'หน้าหลัก', icon:'house', selector:'#trd-module-nav .trd-module-tab:nth-child(1)'},
            {label:'สำรวจสต็อก', icon:'clipboard-check', selector:'#trd-module-nav .trd-module-tab:nth-child(2)'},
            {label:'จัดส่งสินค้า', icon:'truck', selector:'#trd-module-nav .trd-module-tab:nth-child(3)'},
            {label:'Analytics', icon:'chart-no-axes-combined', selector:'#trd-module-nav .trd-module-tab:nth-child(4)'},
            {label:'จัดโลเคชั่น', icon:'map-pin', selector:'#trd-module-nav .trd-module-tab:nth-child(5)'}
        ],
        'app-gr': [
            {label:'รายการบิลรอรับสินค้า', icon:'inbox', selector:'.gr-nav-receiving'},
            {label:'Dashboard GR', icon:'trending-up', selector:'.gr-nav-vendor'}
        ],
        'app-pr': [
            {label:'สร้างคำขอสั่งซื้อสินค้า', icon:'file-plus-2', selector:'#pr-warehouse'}
        ],
        'app-pick': [
            {label:'เบิกสินค้า', icon:'clipboard-plus', selector:'#tab-new'},
            {label:'ประวัติการเบิก', icon:'history', selector:'#tab-history'}
        ],
        'app-tracking': [
            {label:'คำขอสั่งซื้อรอเปิด PO', icon:'file-plus-2', selector:'#btn-tab-pr'},
            {label:'จัดการบิลจัดซื้อ', icon:'shopping-cart', selector:'#btn-tab-po'},
            {label:'กระทบยอด (2-Way Matching)', icon:'git-compare-arrows', selector:'#btn-tab-match'},
            {label:'รายการพร้อมส่งทำใบตั้งหนี้ (APV)', icon:'file-check-2', selector:'#btn-tab-apv'}
        ],
        'app-damage': [
            {label:'ภาพรวมระบบ', icon:'layout-dashboard', selector:'#desktop-nav [data-tab="DASHBOARD"]'},
            {label:'รับเข้าสินค้าคืน', icon:'plus-circle', selector:'#desktop-nav [data-tab="ADD_RET"]'},
            {label:'ยังไม่ตรวจสภาพ', icon:'shield-check', selector:'#desktop-nav [data-tab="QC_RET"]'},
            {label:'รอตัดรอบ POS', icon:'file-down', selector:'#desktop-nav [data-tab="BATCH_RET"]'},
            {label:'ติดตามงานลูกค้า', icon:'users', selector:'#desktop-nav [data-tab="TRACK_CUST"]'},
            {label:'แจ้งเคลมชิ้นใหม่', icon:'triangle-alert', selector:'#desktop-nav [data-tab="ADD_CLM"]'},
            {label:'คลังรับและตรวจสอบ', icon:'warehouse', selector:'#desktop-nav [data-tab="WH_CLM"]'},
            {label:'คลังสินค้าชำรุด', icon:'package-open', selector:'#desktop-nav [data-tab="MANAGE_CLM"]'},
            {label:'ติดตามสถานะเคลม', icon:'clipboard-list', selector:'#desktop-nav [data-tab="TRACK_CLM"]'}
        ],
        'app-kpi': [
            {label:'Workload', icon:'briefcase-business', selector:'#dtab-workload'},
            {label:'Incident QC', icon:'clipboard-check', selector:'#dtab-error'},
            {label:'บอร์ดงาน (Kanban)', icon:'clipboard-list', selector:'#dtab-kanban'},
            {label:'ตารางงาน', icon:'users', selector:'#dtab-duties'},
            {label:'Live Bill Sync', icon:'file-invoice', selector:'#dtab-billcount'},
            {label:'Dashboard', icon:'chart-pie', selector:'#dtab-dashboard'},
            {label:'โปรไฟล์ฉัน', icon:'id-card', selector:'#dtab-my-profile'}
        ],
        'app-manual': [
            {label:'คู่มือทั้งหมด', icon:'book-open', selector:'.sidebar [data-view="all"]'},
            {label:'คู่มือการใช้แอป', icon:'smartphone', selector:'.sidebar [data-view="app"]'},
            {label:'SOP', icon:'file-text', selector:'.sidebar [data-view="sop"]'},
            {label:'Workflow', icon:'workflow', selector:'.sidebar [data-view="workflow"]'}
        ],
        'app-evaluation': [
            {label:'ปรับแต่งแบบฟอร์ม', icon:'sliders-horizontal', selector:'#btnOpenEditor'},
            {label:'พิมพ์แบบฟอร์ม (A4)', icon:'printer', selector:'#btnPrint'}
        ],
        'app-master-data': [
            {label:'สินค้า', icon:'package', selector:'#tab-products'},
            {label:'Vendor', icon:'truck', selector:'#tab-vendors'},
            {label:'สมาชิกและลูกค้า', icon:'users', selector:'#tab-members'}
        ]
    });
    function moduleUrl(app, origin, perfEnabled = false) {
        try {
            const url = new URL(app.url);
            if (url.origin !== origin || url.pathname !== MODULE_PATHS[app.id] || url.search || url.hash || url.username || url.password) return '';
            if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) return '';
            url.searchParams.set('shell', '1');
            if (perfEnabled === true) url.searchParams.set('akra_perf', '1');
            return url.href;
        } catch (_) { return ''; }
    }
    function routeId(hash) {
        if (!hash || hash === '#/' || hash === '#') return '';
        const match = /^#\/app\/(app-[a-z0-9-]+)$/.exec(hash);
        return match ? match[1] : null;
    }
    function canLaunch(id, state) {
        if (!state.sessionToken || state.sessionRefreshPending || state.sessionRefreshFailed || state.mustChangePassword) return false;
        if (id === 'app-master-data' && (!Array.isArray(state.currentRoles) || !state.currentRoles.includes('ADMIN'))) return false;
        return (state.appConfig || []).some(app => app.id === id && app.isActive !== false && Array.isArray(app.roles) && app.roles.some(role => (state.currentRoles || []).includes(role)));
    }
    function acceptsMessage(event, source, origin) {
        return event.source === source && event.origin === origin && event.data?.channel === 'akra-shell' && event.data.version === 1;
    }
    const MAX_KEEP_ALIVE = 3;
    const pool = new Map();
    let host, panel, selector, status, frameHost, appNav, active = null, sequence = 0, readyTimer;
    let lastPoolOwnerKey = '';
    const expandedApps = new Set();
    let pendingWorkflow = null;
    let workflowTimer, navigationKey = '';
    let currentHash = '', suspended = false, leaveDecision = null;
    const api = { moduleUrl, routeId, canLaunch, acceptsMessage, init, open, openWorkflow, home, reset, sync, tokenFor, getWorkState, confirmLeave };

    const EMBEDDED_HEADER_RULES = Object.freeze([
        { header: '#trd-topbar', action: '.trd-topbar__actions', extraHeaders: '#main-view > div > header' },
        { header: '.gr-topbar', action: ':scope > div > div > .space-x-2' },
        { header: '#app-content > nav', action: ':scope > div > div > div:last-child' },
        { header: '.returnitem-topbar', action: '.returnitem-topbar__actions', compactActions: true },
        { header: '.app-header', action: ':scope > div > div:last-child' },
        { header: '#app-shell > header', action: ':scope > div > div > div:last-child' },
        { header: '.w5-topbar', action: ':scope > .w5-topbar-inner', createActionGroup: true },
        { header: '.topbar', action: '.topbar-actions' },
        { header: '.workspace-bar', action: '.workspace-location' },
        { header: '.top-nav', action: '.nav-controls' }
    ]);

    function childHeaderDocument(frame) {
        try {
            if (frame.contentDocument?.location?.origin !== window.location.origin) return null;
            return frame.contentDocument;
        } catch (_) { return null; }
    }

    function embeddedHeader(doc) {
        for (const rule of EMBEDDED_HEADER_RULES) {
            const element = doc.querySelector(rule.header);
            if (element) return { element, rule };
        }
        return null;
    }

    function actionSignature(element) {
        return [element.id, element.className, element.getAttribute('title'), element.getAttribute('aria-label'), element.getAttribute('onclick'), element.textContent]
            .filter(Boolean).join(' ').toLowerCase();
    }

    function matchesEmbeddedAction(element, type) {
        if (element.dataset.akraShellAction) return element.dataset.akraShellAction === type;
        const signature = actionSignature(element);
        if (type === 'home') return element.dataset.action === 'home' || element.matches('[data-auth-main], .trd-topbar__action--portal')
            || /akramodule\.home|gotoportal|gotomain|returntomain|portal/.test(signature.replace(/\s+/g, ''));
        if (type === 'refresh') return /refresh|รีเฟรช|loadinitialdata|fetchdata/.test(signature);
        return element.id === 'logout-btn' || /logout|ออกจากระบบ|ออก$/.test(signature);
    }

    function hideEmbeddedAction(header, type, marker) {
        const actions = [...header.querySelectorAll('button, a')].filter(element => {
            return !element.dataset.akraShellAction && matchesEmbeddedAction(element, type);
        });
        for (const action of actions) {
            action.dataset[marker] = 'true';
            action.hidden = true;
            action.setAttribute('aria-hidden', 'true');
            action.tabIndex = -1;
        }
    }

    function installEmbeddedHeaderStyle(doc) {
        if (doc.getElementById('akra-shell-embedded-style')) return;
        const style = doc.createElement('style');
        style.id = 'akra-shell-embedded-style';
        style.textContent = `
            .akra-shell-injected-actions {
                align-items: center !important;
                display: inline-flex !important;
                flex: 0 0 auto !important;
                gap: 6px !important;
            }
            .akra-shell-injected-action {
                align-items: center !important;
                background: transparent !important;
                border: 1px solid currentColor !important;
                border-radius: 9px !important;
                color: inherit !important;
                cursor: pointer !important;
                display: inline-flex !important;
                font: inherit !important;
                gap: 6px !important;
                justify-content: center !important;
                min-height: 36px !important;
                padding: 0 10px !important;
                white-space: nowrap !important;
            }
            .akra-shell-injected-action:hover { opacity: .82; }
            .akra-shell-injected-action:focus-visible { outline: 3px solid rgba(59,130,246,.42); outline-offset: 2px; }
            .akra-shell-injected-action svg { fill: none; height: 17px; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; width: 17px; }
            .akra-shell-injected-action--compact { height: 40px !important; min-height: 40px !important; padding: 0 !important; width: 40px !important; }
            .akra-shell-injected-action--compact span { display: none !important; }
            [data-akra-shell-child-home], [data-akra-shell-child-logout] { display: none !important; }
            @media (max-width: 640px) {
                .akra-shell-injected-actions { gap: 4px !important; }
                .w5-topbar .w5-operator { display: none !important; }
                .akra-shell-injected-action { height: 40px !important; min-height: 40px !important; padding: 0 !important; width: 40px !important; }
                .akra-shell-injected-action span { display: none !important; }
            }
        `;
        (doc.head || doc.documentElement).appendChild(style);
    }

    function adaptEmbeddedHeader(frame) {
        if (!active || active.frame !== frame) return false;
        const doc = childHeaderDocument(frame);
        if (!doc) return false;
        const match = embeddedHeader(doc);
        if (!match) return false;
        const { element: header, rule } = match;
        installEmbeddedHeaderStyle(doc);
        const headers = [header, ...(rule.extraHeaders ? doc.querySelectorAll(rule.extraHeaders) : [])];
        for (const childHeader of headers) {
            hideEmbeddedAction(childHeader, 'home', 'akraShellChildHome');
            hideEmbeddedAction(childHeader, 'logout', 'akraShellChildLogout');
        }
        active.compactHeader = true;
        panel.classList.add('shell-child-header');
        return true;
    }

    function closeAppChooser() {
        const dialog = document.getElementById('shell-app-dialog');
        if (dialog?.open) dialog.close();
        document.getElementById('shell-apps')?.setAttribute('aria-expanded', 'false');
    }

    function openAppChooser() {
        const state = host.state();
        if (!active || !canLaunch(active.id, state)) return false;
        const dialog = document.getElementById('shell-app-dialog'), nav = document.getElementById('shell-mobile-app-nav');
        if (!dialog || !nav) return false;
        nav.replaceChildren();
        for (const app of (state.appConfig || []).filter(app => canLaunch(app.id, state) && moduleUrl(app, window.location.origin))) {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'shell-mobile-app-link'; button.textContent = host.label(app);
            button.setAttribute('data-app-id', app.id);
            if (active.id === app.id) button.setAttribute('aria-current', 'page');
            button.addEventListener('click', () => { if (open(app.id)) closeAppChooser(); });
            nav.appendChild(button);
        }
        const wfSection = document.getElementById('shell-mobile-workflow-section');
        const wfNav = document.getElementById('shell-mobile-workflow-nav');
        if (wfSection && wfNav) {
            wfNav.replaceChildren();
            const items = WORKFLOW_NAV[active.id] || [];
            const activeApp = (state.appConfig || []).find(app => app.id === active.id) || { id: active.id };
            const wfTitle = document.getElementById('shell-mobile-workflow-title');
            if (wfTitle) wfTitle.textContent = 'เมนูงาน · ' + (SIDEBAR_NAMES[active.id] || host.label(activeApp));
            for (const item of items) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'shell-mobile-workflow-link';
                button.textContent = item.label;
                button.setAttribute('aria-label', `${host.label(activeApp)}: ${item.label}`);
                button.addEventListener('click', () => { if (activateWorkflow(active.id, item)) closeAppChooser(); });
                wfNav.appendChild(button);
            }
            wfSection.hidden = items.length === 0;
        }
        if (!dialog.open) dialog.showModal();
        document.getElementById('shell-apps').setAttribute('aria-expanded', 'true');
        nav.querySelector('[aria-current="page"]')?.focus();
        return true;
    }

    function watchEmbeddedHeader(frame) {
        const doc = childHeaderDocument(frame);
        if (!doc || !active || active.frame !== frame) return;
        const entry = active;
        const scheduleAdapt = () => {
            if (entry.headerRaf || !active || active.frame !== frame) return;
            const raf = window.requestAnimationFrame || (fn => setTimeout(fn, 16));
            entry.headerRaf = raf(() => {
                entry.headerRaf = 0;
                if (!active || active.frame !== frame) return;
                adaptEmbeddedHeader(frame);
            });
        };
        const attachScopedObserver = () => {
            const match = embeddedHeader(doc);
            if (!match) return false;
            entry.headerObserver?.disconnect();
            entry.headerObserver = null;
            if (!match.rule.extraHeaders) return true;
            const scope = doc.querySelector('#main-view') || match.element;
            if (scope) {
                entry.headerObserver = new MutationObserver(scheduleAdapt);
                entry.headerObserver.observe(scope, { childList: true, subtree: true });
            }
            return true;
        };
        if (adaptEmbeddedHeader(frame)) {
            attachScopedObserver();
            return;
        }
        if (entry.headerObserver) return;
        const target = doc.body || doc.documentElement;
        if (!target) return;
        entry.headerObserver = new MutationObserver(() => {
            if (adaptEmbeddedHeader(frame)) attachScopedObserver();
        });
        entry.headerObserver.observe(target, { childList: true, subtree: true });
    }

    function watchEmbeddedActivity(frame) {
        const doc = childHeaderDocument(frame);
        if (!doc || !active || active.frame !== frame) return;
        for (const name of ['pointerdown', 'keydown', 'input', 'wheel']) {
            doc.addEventListener(name, event => {
                if (tokenFor(frame.contentWindow) && active?.frame === frame) host.activity?.(event);
            }, {capture:true, passive:true});
        }
    }

    function init(options) {
        if (host) return;
        host = options;
        window.getBmDialogContext = leaveContext;
        panel = document.getElementById('unified-shell');
        selector = document.getElementById('shell-module-select');
        status = document.getElementById('shell-status');
        frameHost = document.getElementById('shell-frame-host');
        appNav = document.getElementById('shell-app-nav');
        selector.addEventListener('change', () => { if (!open(selector.value)) selector.value = active?.id || ''; });
        document.getElementById('shell-home').addEventListener('click', home);
        document.getElementById('shell-sidebar-home')?.addEventListener('click', home);
        document.getElementById('shell-refresh').addEventListener('click', () => { if (active) open(active.id, {reload:true}); });
        document.getElementById('shell-retry').addEventListener('click', () => { if (active) open(active.id, {reload:true}); });
        document.getElementById('shell-logout').addEventListener('click', () => { if (confirmLeave(() => host.logout())) host.logout(); });
        document.getElementById('shell-admin').addEventListener('click', () => home({onHome:() => host.admin()}));
        document.getElementById('shell-apps')?.addEventListener('click', openAppChooser);
        document.getElementById('shell-app-dialog-close')?.addEventListener('click', closeAppChooser);
        const appDialog = document.getElementById('shell-app-dialog');
        appDialog?.addEventListener('close', () => { document.getElementById('shell-apps')?.setAttribute('aria-expanded', 'false'); document.getElementById('shell-apps')?.focus(); });
        appDialog?.addEventListener('click', event => { if (event.target === appDialog) closeAppChooser(); });
        window.addEventListener('message', onMessage);
        window.addEventListener('hashchange', onRoute);
        window.addEventListener('popstate', onRoute);
        window.addEventListener('beforeunload', event => {
            if (hasPendingWork()) { event.preventDefault(); event.returnValue = ''; }
        });
        window.addEventListener('storage', event => {
            if (window.AkraModule?.watchSession) return; // Verified shared-session channel owns current Main tabs.
            // A peer owns the newly stored identity; clear only this tab's old state.
            if ((event.key === 'akra_session_token' || event.key === null) && event.newValue !== host.state().sessionToken) {
                host.logout({ preserveStoredSession: true });
            }
        });
        window.addEventListener('focus', sync);
        sync();
    }
    function getWorkState() {
        if (!active) return {dirty:false,busy:false,unknown:false};
        try {
            const module = active.frame.contentWindow.AkraModule;
            if (!active.ready || typeof module?.getWorkState !== 'function') {
                return {dirty:active.dirty,busy:active.busy,unknown:true};
            }
            const current = module.getWorkState();
            return {
                dirty:active.dirty || current?.dirty === true,
                busy:active.busy || current?.busy === true,
                unknown:!current || current.unknown === true
            };
        } catch (_) {
            return {dirty:active.dirty,busy:active.busy,unknown:true};
        }
    }
    function hasPendingWork() {
        if (!active) return false;
        try { return !!active.frame.contentWindow.AkraModule?.hasPendingWork(); }
        catch (_) { return active.dirty || active.busy; }
    }
    function leaveContext() {
        const state = host.state();
        let storedToken;
        try { storedToken = window.localStorage?.getItem('akra_session_token'); } catch (_) {}
        return [active?.frame, sequence, state.sessionToken, state.currentUserId, state.sessionEpoch,
            state.identityId, state.sessionVersion, state.sessionAuthorizationRevision,
            window.AkraModule?.sessionStamp?.(), storedToken];
    }
    function leaveBusy() {
        let busy = active?.busy;
        try { busy = active?.frame.contentWindow.AkraModule?.getWorkState?.().busy || busy; } catch (_) {}
        return busy;
    }
    function confirmLeave(proceed) {
        const busyNotice = 'กำลังบันทึกรายการ กรุณารอผลก่อนเปลี่ยนแอปหรือออกจากระบบ';
        if (leaveBusy()) { host.notify(busyNotice); return false; }
        if (!hasPendingWork()) return true;
        if (leaveDecision) return false;
        if (!window.BMDialog) { host.notify('ยังเปิดหน้าต่างยืนยันไม่ได้ กรุณาลองอีกครั้ง'); return false; }
        const owner = leaveContext(), decision = {};
        leaveDecision = decision;
        window.BMDialog.ask('มีข้อมูลที่แก้ไขหรือรายการที่อาจยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?', {title:'ยืนยันออกจากหน้านี้', variant:'warning'}).then(approved => {
            if (leaveDecision !== decision) return;
            leaveDecision = null;
            const state = host.state(), current = leaveContext();
            if (!approved || !owner.every((value, index) => value === current[index]) || suspended
                || !state.sessionToken || state.sessionRefreshPending || state.sessionRefreshFailed || state.mustChangePassword
                || (active && !canLaunch(active.id, state))) return;
            if (leaveBusy()) { host.notify(busyNotice); return; }
            proceed?.();
        }).catch(() => {
            if (leaveDecision !== decision) return;
            leaveDecision = null;
            host.notify('ยังเปิดหน้าต่างยืนยันไม่ได้ กรุณาลองอีกครั้ง');
        });
        return false;
    }
    function setVisible(visible) {
        panel.hidden = !visible;
        document.body.classList[visible ? 'add' : 'remove']('shell-active');
        if (visible) document.getElementById('shell-home').focus();
        for (const id of ['dashboard-section','login-section','admin-section']) {
            const section = document.getElementById(id);
            if (!section) continue;
            section.inert = visible;
            if (visible) section.setAttribute('aria-hidden','true');
            else section.removeAttribute('aria-hidden');
        }
    }
    function setRoute(id, replace = false) {
        const next = id ? '#/app/' + id : '#/';
        currentHash = next;
        if (window.location.hash === next) return;
        window.history[replace ? 'replaceState' : 'pushState'](null, '', window.location.pathname + window.location.search + next);
    }
    function ownerFingerprint(state) {
        return JSON.stringify([state.identityId || '', state.currentUserId || '', state.sessionEpoch,
            state.sessionVersion ?? '', state.sessionAuthorizationRevision || '']);
    }
    function stopHeaderWatch(entry) {
        if (!entry) return;
        if (entry.headerRaf) {
            (window.cancelAnimationFrame || clearTimeout)(entry.headerRaf);
            entry.headerRaf = 0;
        }
        entry.headerObserver?.disconnect();
        entry.headerObserver = null;
    }
    function evictEntry(id) {
        const entry = pool.get(id);
        if (!entry) return;
        pool.delete(id);
        stopHeaderWatch(entry);
        if (active === entry) {
            closeAppChooser();
            clearTimeout(readyTimer);
            clearPendingWorkflow();
            active = null;
            panel?.classList.remove('shell-child-header');
        }
        try { entry.frame.contentWindow?.AkraModule?.prepareLeave?.(); } catch (_) {}
        entry.frame.remove?.();
    }
    function evictAll() {
        if (leaveDecision) { leaveDecision = null; window.BMDialog?.cancel(); }
        closeAppChooser();
        sequence += 1;
        clearTimeout(readyTimer);
        clearPendingWorkflow();
        for (const id of [...pool.keys()]) evictEntry(id);
        frameHost?.replaceChildren();
        active = null;
        panel?.classList.remove('shell-child-header');
    }
    function parkActive() {
        if (!active) return;
        if (leaveDecision) { leaveDecision = null; window.BMDialog?.cancel(); }
        closeAppChooser();
        clearTimeout(readyTimer);
        clearPendingWorkflow();
        stopHeaderWatch(active);
        if (!active.ready || suspended) {
            evictEntry(active.id);
            return;
        }
        active.frame.hidden = true;
        active.frame.inert = true;
        active.frame.setAttribute('aria-hidden', 'true');
        active.frame.id = '';
        active = null;
        panel?.classList.remove('shell-child-header');
    }
    function removeFrame() {
        evictAll();
    }
    function reset() {
        if (!host) return;
        evictAll();
        lastPoolOwnerKey = '';
        setVisible(false);
        suspended = false;
        // Logout deliberately removes the old user's route and module document.
        setRoute('', true);
    }
    function home(options = {}) {
        if (!host || (!options.confirmed && !confirmLeave(() => home({...options, confirmed:true})))) return false;
        if (options.confirmed && hasPendingWork()) evictEntry(active?.id);
        else parkActive();
        setVisible(false);
        suspended = false;
        setRoute('', options.replace === true);
        host.home();
        document.getElementById('app-grid')?.querySelector('button')?.focus();
        options.onHome?.();
        return true;
    }
    function showError(message) {
        panel.classList.remove('shell-child-header');
        status.textContent = message;
        status.hidden = false;
        document.getElementById('shell-retry').hidden = !active;
        if (active) active.frame.hidden = true;
    }
    function populate() {
        const state = host.state();
        const apps = (state.appConfig || []).filter(app => app.isActive !== false && canLaunch(app.id,state) && moduleUrl(app,window.location.origin));
        const nextKey = JSON.stringify([active?.id, apps.map(app => [app.id, host.label(app), app.icon])]);
        const renderWorkflow = (app, item) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'shell-workflow-link';
            button.title = item.label;
            button.setAttribute('aria-label', `${host.label(app)}: ${item.label}`);
            const icon = document.createElement('i');
            icon.setAttribute('data-lucide', item.icon || 'circle');
            icon.setAttribute('aria-hidden', 'true');
            const label = document.createElement('span');
            label.className = 'shell-workflow-link__label';
            label.textContent = item.label;
            button.appendChild(icon);
            button.appendChild(label);
            button.addEventListener('click', () => activateWorkflow(app.id, item));
            return button;
        };
        const renderAppGroup = app => {
            const items = WORKFLOW_NAV[app.id] || [];
            const group = document.createElement('div');
            group.className = 'shell-app-group';
            if (active?.id === app.id || expandedApps.has(app.id)) group.classList.add('is-expanded');
            group.setAttribute('data-app-id', app.id);
            const row = document.createElement('div');
            row.className = 'shell-app-row';
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'shell-app-link';
            item.title = host.label(app);
            const shortName = SIDEBAR_NAMES[app.id] || host.label(app);
            item.setAttribute('aria-label', 'เปิด ' + shortName + ' ' + host.label(app));
            if (active?.id === app.id) item.setAttribute('aria-current', 'page');
            const icon = document.createElement('i');
            icon.setAttribute('data-lucide', app.icon || 'layout-grid');
            icon.setAttribute('aria-hidden', 'true');
            const label = document.createElement('span');
            label.className = 'shell-app-link__label';
            label.textContent = shortName;
            item.appendChild(icon);
            item.appendChild(label);
            item.addEventListener('click', () => open(app.id));
            row.appendChild(item);
            if (items.length) {
                const toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.className = 'shell-app-toggle';
                toggle.title = 'แสดงเมนูงาน ' + host.label(app);
                toggle.setAttribute('aria-label', 'แสดงเมนูงาน ' + host.label(app));
                toggle.setAttribute('aria-expanded', String(active?.id === app.id || expandedApps.has(app.id)));
                const toggleIcon = document.createElement('i');
                toggleIcon.setAttribute('data-lucide', 'chevron-down');
                toggleIcon.setAttribute('aria-hidden', 'true');
                toggle.appendChild(toggleIcon);
                toggle.addEventListener('click', event => {
                    event.stopPropagation();
                    const willExpand = !expandedApps.has(app.id);
                    if (willExpand) expandedApps.add(app.id); else expandedApps.delete(app.id);
                    const isExpanded = active?.id === app.id || willExpand;
                    group.classList[isExpanded ? 'add' : 'remove']('is-expanded');
                    toggle.setAttribute('aria-expanded', String(isExpanded));
                    const wfNav = group.children[1];
                    if (wfNav) wfNav.hidden = !isExpanded;
                });
                row.appendChild(toggle);
            }
            group.appendChild(row);
            if (items.length) {
                const workflowNav = document.createElement('nav');
                workflowNav.className = 'shell-workflow-nav';
                workflowNav.setAttribute('aria-label', 'เมนูงาน ' + host.label(app));
                workflowNav.hidden = !(active?.id === app.id || expandedApps.has(app.id));
                items.forEach(workflow => workflowNav.appendChild(renderWorkflow(app, workflow)));
                group.appendChild(workflowNav);
            }
            appNav.appendChild(group);
        };
        // A focus return can occur between pointerdown and click. Keep those
        // exact controls attached when the navigation content has not changed.
        if (nextKey !== navigationKey) {
            navigationKey = nextKey;
            selector.replaceChildren();
            appNav?.replaceChildren();
            for (const app of apps) {
                const option = document.createElement('option');
                option.value = app.id;
                option.textContent = host.label(app);
                selector.appendChild(option);
                if (appNav) renderAppGroup(app);
            }
            if (window.lucide?.createIcons && appNav) window.lucide.createIcons({ root: appNav });
        }
        selector.value = active?.id || '';
        document.getElementById('shell-app-title').textContent = active ? host.label(state.appConfig.find(app => app.id === active.id) || {id:active.id}) : 'กำลังเปิดแอป';
        document.getElementById('shell-user').textContent = state.currentUser || '';
        const sidebarUser = document.getElementById('shell-sidebar-user');
        if (sidebarUser) sidebarUser.textContent = state.currentUser || '';
        document.getElementById('shell-admin').hidden = !(state.currentRoles || []).includes('ADMIN');
    }
    function clickWorkflow(item) {
        if (!active?.frame?.contentDocument) return false;
        const doc = active.frame.contentDocument;
        const target = item.selector ? doc.querySelector(item.selector) : null;
        if (!target || target.disabled) return false;
        const adapter = active.frame.contentWindow?.AkraModule;
        if (typeof adapter?.activateWorkflow === 'function') return adapter.activateWorkflow(item.selector);
        target.click();
        return true;
    }
    function clearPendingWorkflow() {
        clearTimeout(workflowTimer);
        pendingWorkflow = null;
    }
    function runPendingWorkflow() {
        clearTimeout(workflowTimer);
        const pending = pendingWorkflow;
        if (!pending) return;
        const state = host.state();
        if (!active || pending.frame !== active.frame || suspended || active.epoch !== state.sessionEpoch || active.user !== state.currentUserId) {
            clearPendingWorkflow();
            return;
        }
        if (Date.now() >= pending.expiresAt) {
            clearPendingWorkflow();
            host.notify('เมนูงานนี้ยังไม่พร้อม กรุณาลองอีกครั้ง');
            return;
        }
        if (!state.sessionRefreshPending && active.ready) {
            if (!tokenFor(active.frame.contentWindow)) { clearPendingWorkflow(); return; }
            if (clickWorkflow(pending.item)) { clearPendingWorkflow(); return; }
        }
        workflowTimer = setTimeout(() => {
            if (pendingWorkflow === pending) runPendingWorkflow();
        }, 100);
    }
    function activateWorkflow(appId, item) {
        if (active?.id !== appId) {
            if (!confirmLeave(() => { if (open(appId, {force:true})) activateWorkflow(appId, item); })) return false;
            if (!open(appId, {force:true})) return false;
        }
        clearPendingWorkflow();
        pendingWorkflow = {frame:active.frame, item, expiresAt:Date.now() + 20000};
        runPendingWorkflow();
        return true;
    }
    function openWorkflow(appId, selector) {
        const item = WORKFLOW_NAV[appId]?.find(item => item.selector === selector);
        if (!host || !item || !canLaunch(appId, host.state())) return false;
        if (active?.id === appId && !confirmLeave(() => activateWorkflow(appId, item))) return false;
        return activateWorkflow(appId, item);
    }
    function open(id, options = {}) {
        if (!host) return false;
        const state = host.state();
        if (!canLaunch(id,state)) { host.notify('ไม่มีสิทธิ์เข้าแอปนี้ หรือยังตรวจสอบเซสชันไม่สำเร็จ'); return false; }
        const app = state.appConfig.find(item => item.id === id);
        const perfEnabled = new URL(window.location.pathname + window.location.search, window.location.origin).searchParams.get('akra_perf') === '1';
        const url = moduleUrl(app,window.location.origin,perfEnabled);
        if (!url) { host.notify('แอปนี้ยังไม่ได้ตั้งค่าเส้นทางที่รองรับ กรุณาติดต่อผู้ดูแล'); return false; }
        if (active?.id === id && !options.reload && !suspended) { clearPendingWorkflow(); options.onOpened?.(); return true; }
        if (!options.force && !confirmLeave(() => open(id, {...options, force:true}))) return false;
        const nextOwnerKey = ownerFingerprint(state);
        if (nextOwnerKey !== lastPoolOwnerKey) {
            evictAll();
            lastPoolOwnerKey = nextOwnerKey;
        }
        if (options.reload) {
            evictEntry(id);
        }
        if (active && active.id !== id) {
            if (options.force && hasPendingWork()) evictEntry(active.id);
            else parkActive();
        }
        suspended = false;
        const pooled = !options.reload ? pool.get(id) : null;
        if (pooled && pooled.ready && pooled.url === url && pooled.epoch === state.sessionEpoch && pooled.user === state.currentUserId) {
            pool.delete(id);
            pool.set(id, pooled);
            active = pooled;
            pooled.frame.id = 'shell-module-frame';
            pooled.frame.hidden = false;
            pooled.frame.inert = false;
            pooled.frame.removeAttribute?.('aria-hidden');
            setVisible(true);
            panel?.classList[pooled.compactHeader ? 'add' : 'remove']('shell-child-header');
            status.hidden = true;
            document.getElementById('shell-retry').hidden = true;
            populate();
            setRoute(id, !!options.replace);
            watchEmbeddedHeader(pooled.frame);
            runPendingWorkflow();
            options.onOpened?.();
            return true;
        }
        evictEntry(id);
        const frame = document.createElement('iframe');
        frame.id = 'shell-module-frame';
        frame.title = host.label(app);
        frame.referrerPolicy = 'no-referrer';
        // This is a trusted same-origin document adapter, not a security sandbox.
        // Each API must verify the current signed session and action permission.
        frame.hidden = true;
        const entry = {id, frame, url, epoch:state.sessionEpoch, user:state.currentUserId, dirty:false, busy:false, ready:false, compactHeader:false, headerObserver:null, headerRaf:0};
        pool.set(id, entry);
        while (pool.size > MAX_KEEP_ALIVE) {
            const oldestKey = [...pool.keys()].find(key => key !== id);
            if (!oldestKey) break;
            evictEntry(oldestKey);
        }
        active = entry;
        sequence += 1;
        const loadSequence = sequence;
        setVisible(true);
        status.hidden = false;
        status.textContent = 'กำลังเปิด ' + host.label(app) + '…';
        document.getElementById('shell-retry').hidden = true;
        populate();
        setRoute(id,!!options.replace);
        frame.addEventListener('load', () => { watchEmbeddedActivity(frame); watchEmbeddedHeader(frame); }, { once:true });
        frame.src = url;
        frameHost.appendChild(frame);
        readyTimer = setTimeout(() => {
            if (active === entry && sequence === loadSequence) showError('เปิดแอปไม่สำเร็จ กรุณาลองใหม่ หรือกลับหน้าหลัก');
        },20000);
        options.onOpened?.();
        return true;
    }
    function entryFor(source) {
        if (!source) return null;
        if (active && source === active.frame.contentWindow) return active;
        for (const entry of pool.values()) {
            if (entry.ready && source === entry.frame.contentWindow) return entry;
        }
        return null;
    }
    function tokenFor(source) {
        const entry = entryFor(source);
        if (!entry || suspended) return '';
        const state = host.state();
        if (entry.epoch !== state.sessionEpoch || entry.user !== state.currentUserId || !canLaunch(entry.id,state)) return '';
        try {
            if (source.location.origin !== window.location.origin || source.location.pathname !== new URL(entry.url).pathname) return '';
        } catch (_) { return ''; }
        return state.sessionToken;
    }
    function onMessage(event) {
        if (!event || event.origin !== window.location.origin || event.data?.channel !== 'akra-shell' || event.data.version !== 1) return;
        if (!active || event.source !== active.frame.contentWindow) {
            const parked = entryFor(event.source);
            if (parked && parked !== active && event.data.type === 'auth-required') {
                evictEntry(parked.id);
            }
            return;
        }
        if (!acceptsMessage(event,active.frame.contentWindow,window.location.origin)) return;
        const message = event.data;
        if (message.type === 'home') { home(); return; }
        if (message.type === 'logout') { if (confirmLeave(() => host.logout())) host.logout(); return; }
        if (message.type === 'ready') active.ready = true;
        if (host.state().sessionRefreshPending) return;
        if (!tokenFor(event.source)) { suspended = true; showError('เซสชันหรือสิทธิ์ถูกเปลี่ยน กรุณากลับหน้าหลักเพื่อตรวจสอบอีกครั้ง'); return; }
        if (message.type === 'ready') {
            clearTimeout(readyTimer);
            active.frame.hidden = false;
            status.hidden = true;
            document.getElementById('shell-retry').hidden = true;
            runPendingWorkflow();
        } else if (message.type === 'state') {
            active.dirty = message.dirty === true;
            active.busy = message.busy === true;
        } else if (message.type === 'auth-required') {
            suspended = true;
            showError('เซสชันหมดอายุหรือไม่มีสิทธิ์ กรุณากลับหน้าหลักเพื่อเข้าสู่ระบบใหม่');
            host.reauthenticate?.();
        }
    }
    function onRoute() {
        if (!host) return;
        const id = routeId(window.location.hash);
        if (id === null) { host.notify('ไม่พบหน้าแอปที่ระบุ'); setRoute(active?.id || '',true); return; }
        if (!host.state().sessionToken || host.state().sessionRefreshPending) return;
        if (id === (active?.id || '')) { currentHash = window.location.hash; return; }
        const navigate = () => {
            if (!id) { home({confirmed:true,replace:true}); return; }
            if (!open(id,{replace:true,force:true})) setRoute(active?.id || '',true);
        };
        if (!confirmLeave(navigate)) {
            window.history.replaceState(null,'',window.location.pathname + window.location.search + currentHash);
            return;
        }
        navigate();
    }
    function sync() {
        if (!host) return;
        const state = host.state();
        populate();
        const nextOwnerKey = ownerFingerprint(state);
        if (!state.sessionToken || state.mustChangePassword || state.sessionRefreshFailed || nextOwnerKey !== lastPoolOwnerKey) {
            for (const [id, entry] of [...pool.entries()]) {
                if (entry !== active) evictEntry(id);
            }
            if (!state.sessionToken || state.mustChangePassword || state.sessionRefreshFailed) {
                lastPoolOwnerKey = nextOwnerKey;
            }
        }
        for (const [id, entry] of [...pool.entries()]) {
            if (entry === active) continue;
            if (!canLaunch(id, state) || entry.epoch !== state.sessionEpoch || entry.user !== state.currentUserId) {
                evictEntry(id);
            }
        }
        if (active && state.sessionRefreshPending && active.epoch === state.sessionEpoch && active.user === state.currentUserId) {
            // A refresh is not a revocation: keep drafts, temporarily stop interaction.
            active.frame.inert = true;
            status.hidden = false;
            status.textContent = 'กำลังตรวจสอบเซสชันและสิทธิ์…';
            return;
        }
        if (active && (!canLaunch(active.id,state) || active.epoch !== state.sessionEpoch || active.user !== state.currentUserId || state.sessionRefreshFailed)) {
            // Revocation/user change is not a cancellable leave: remove sensitive document.
            evictAll();
            suspended = true;
            showError('สิทธิ์หรือเซสชันเปลี่ยนแล้ว กรุณากลับหน้าหลัก');
        }
        lastPoolOwnerKey = nextOwnerKey;
        if (active && !suspended) {
            active.frame.inert = false;
            if (active.ready) { clearTimeout(readyTimer); active.frame.hidden = false; status.hidden = true; }
            runPendingWorkflow();
        }
        if (!active && !suspended && state.sessionToken && !state.sessionRefreshPending && !state.sessionRefreshFailed && !state.mustChangePassword) onRoute();
    }
    return api;
}));
