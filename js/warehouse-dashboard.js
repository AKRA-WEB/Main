(function (root) {
    'use strict';

    const data = root.WarehouseDashboardData;
    if (!data) return;

    const systems = {
        gr:     { label: 'GR', title: 'รับสินค้า', icon: 'Inbox', date: 'วันรับสินค้า', unit: 'บิลอนุมัติ' },
        trd:    { label: 'AKRATRD', title: 'เบิกย้ายไป TRD', icon: 'Truck', date: 'วันเบิก', unit: 'รายการเบิก' },
        w5:     { label: 'AKRA W5', title: 'คลัง W5 (เกณฑ์ <20)', icon: 'Package', date: 'วันเคลื่อนไหว', unit: 'ครั้ง' },
        damage: { label: 'RETURN', title: 'รับคืนและเคลม', icon: 'PackageX', date: 'สถานะล่าสุด', unit: 'รายการค้าง' }
    };
    const cardWorkflows = {
        gr: [
            { label: 'รับสินค้า', selector: '.gr-nav-receiving' },
            { label: 'Dashboard GR', selector: '.gr-nav-vendor' }
        ],
        trd: [
            { label: 'จัดส่งสินค้า', selector: '#trd-module-nav .trd-module-tab:nth-child(3)' },
            { label: 'Analytics', selector: '#trd-module-nav .trd-module-tab:nth-child(4)' }
        ],
        w5: [
            { label: 'ใบจัด', selector: '.w5-bottom-nav button:nth-child(2)' },
            { label: 'แดชบอร์ด', selector: '.w5-bottom-nav button:nth-child(3)' }
        ],
        damage: [
            { label: 'ยังไม่ตรวจสภาพ', selector: '#desktop-nav [data-tab="QC_RET"]' },
            { label: 'คลังสินค้าชำรุด', selector: '#desktop-nav [data-tab="MANAGE_CLM"]' },
            { label: 'ติดตามสถานะเคลม', selector: '#desktop-nav [data-tab="TRACK_CLM"]' }
        ]
    };
    const todayViews = {
        received: { key: 'gr', label: 'รับเข้าแล้ว', amount: 'จำนวนรับ', date: 'วันรับสินค้า', empty: 'วันนี้ยังไม่มีสินค้าที่รับเข้าและอนุมัติแล้ว' },
        due: { key: 'gr', label: 'รอรับวันนี้', amount: 'จำนวนสั่งซื้อ', date: 'กำหนดส่ง', empty: 'ไม่มีสินค้าที่กำหนดส่งวันนี้และยังรอรับ' },
        movements: { key: 'w5', label: 'เคลื่อนไหว', amount: 'จำนวนเคลื่อนไหว', date: 'วันเคลื่อนไหว', empty: 'วันนี้ยังไม่มีการเคลื่อนไหวในคลัง W5' }
    };
    const dateFormat = new Intl.DateTimeFormat('th-TH-u-ca-gregory', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok'
    });
    const clock = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
    const day = iso => dateFormat.format(new Date(iso));
    const time = iso => clock.format(new Date(iso)) + ' น.';
    const number = n => n.toLocaleString('th-TH');
    const byId = id => document.getElementById(id);
    const canLaunch = (id, state) => root.AkraShell.canLaunch(id, state);
    const pageSize = 5;

    let host, entry, view, dialog, owner, period, batch;
    let days = 7, filter = 'all', shown = pageSize;
    let sources = [], denied = new Set(), reports = new Map();
    let navigationId = 0;
    let todayMode = '', todayRequest, todayViewStyle = 'vendor', todayCopyWithQty = true;
    let todayHideVendorItems = true, todayExpandedVendors = new Set(), todayW5Filter = 'all';
    const reportCache = data.createCache(60000);
    const todayCache = data.createCache(60000);

    function cacheOwner(state) {
        return state?.sessionToken
            ? JSON.stringify([state.identityId, state.sessionEpoch, state.sessionVersion, state.sessionAuthorizationRevision, state.sessionToken])
            : '';
    }

    function cloneReport(report) {
        return {
            summary: report.summary ? { ...report.summary } : undefined,
            trend: report.trend ? report.trend.map(point => ({ ...point })) : undefined,
            rows: report.rows ? report.rows.slice() : [],
            total: report.total,
            nextOffset: report.nextOffset ?? null,
            asOf: report.asOf,
            fetched: report.fetched,
            pageStatus: report.pageStatus ?? null
        };
    }

    function clearAllCaches() {
        reportCache.clear();
        todayCache.clear();
    }

    function element(tag, className, ...children) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        node.append(...children);
        return node;
    }

    function icon(name) {
        const shape = root.lucide?.icons?.[name];
        if (!shape) return '';
        const svg = root.lucide.createElement(shape);
        svg.setAttribute('aria-hidden', 'true');
        return svg;
    }

    function button(className, action, ...children) {
        const node = element('button', className, ...children);
        node.type = 'button';
        node.addEventListener('click', action);
        return node;
    }

    function sourceButton(key, className, ...children) {
        const node = button(className, () => {
            filter = key;
            shown = pageSize;
            renderList();
            if (className === 'wh-filter') {
                byId('warehouse-list-title').focus({ preventScroll: true });
                view.querySelector('.wh-queue').scrollIntoView({ block: 'start' });
            } else {
                view.querySelector('.wh-filters [aria-pressed=true]')?.focus({ preventScroll: true });
            }
        }, ...children);
        node.dataset.source = key;
        node.setAttribute('aria-pressed', String(filter === key));
        return node;
    }

    function describe(key, s) {
        if (key === 'gr') {
            const notes = [];
            if (s.unreviewedBills) notes.push(number(s.unreviewedBills) + ' บิลยังไม่ระบุปัญหา');
            if (s.unknownLiftBills) notes.push(number(s.unknownLiftBills) + ' บิลไม่ทราบรอบลิฟต์');
            return {
                primary: s.approvedBills,
                stats: [['บิลมีปัญหา', number(s.problemBills)], ['รอบลิฟต์', number(s.liftRounds)],
                    ['รอของเฉลี่ย', s.overallAvgLeadDays == null ? '—' : number(s.overallAvgLeadDays) + ' วัน']],
                note: notes.join(' · '),
                action: 'ดูบิลที่พบปัญหา · ' + number(s.problemBills) + ' บิล'
            };
        }
        if (key === 'trd') return {
            primary: s.requestCount,
            stats: [['ยังไม่ส่ง', number(s.unsent)], ['รอตรวจรับ', number(s.awaiting)],
                ['รับแล้ว', number(s.received)], ['ข้อยกเว้น', number(s.exceptions)]],
            note: s.exceptions ? 'ข้อยกเว้นอาจรวมรายการที่ตรวจรับแล้ว' : '',
            action: 'รอส่งและรอตรวจรับ · ' + number(s.unsent + s.awaiting) + ' รายการ'
        };
        if (key === 'damage') return {
            primary: s.totalOpen,
            stats: [['รอตรวจ QC', number(s.pendingQC)], ['ชำรุดรอเคลม', number(s.damagedWaitingClaim)], ['ใบเคลมเปิดอยู่', number(s.openClaims)]],
            note: s.totalOpen ? '' : 'ไม่มีงานรับคืนหรือเคลมค้างในระบบ',
            action: 'งานรับคืนและเคลม · ' + number(s.totalOpen) + ' รายการ'
        };
        return {
            primary: s.movementCount,
            stats: [['รับเข้า', number(s.byType.in)], ['เบิกออก', number(s.byType.out)], ['ปรับยอด', number(s.byType.adjust)]],
            action: 'สต็อกคลัง W5 (เกณฑ์ <20) · หมด ' + number(s.zeroStockCount) + ' · ใกล้หมด ' + number(s.lowStockCount)
        };
    }

    function chart(points, unit) {
        const graph = element('div', 'wh-trend' + (points.length > 7 ? ' wh-month' : ''));
        graph.setAttribute('role', 'img');
        const peak = Math.max(1, ...points.map(point => point.count));
        const labels = [];
        for (const point of points) {
            const bar = element('span');
            bar.title = day(point.date) + ' · ' + number(point.count) + ' ' + unit;
            labels.push(bar.title);
            bar.style.height = (100 * point.count / peak) + '%';
            graph.append(bar);
        }
        graph.setAttribute('aria-label', labels.join(', '));
        return graph;
    }

    function renderCard(key) {
        const spec = systems[key], report = reports.get(key);
        const card = view.querySelector('[data-card="' + key + '"]');
        const title = element('h3', '', element('span', 'wh-icon', icon(spec.icon)),
            element('span', '', element('b', '', spec.label), spec.title));
        const top = element('div', 'wh-card-top', element('div', 'wh-label', title, element('small', '', spec.date)));
        const content = [top];
        if (report.status === 'loading') {
            content.push(element('p', 'wh-message', 'กำลังโหลดข้อมูล…'));
        } else if (report.status === 'error') {
            content.push(element('p', 'wh-message', 'โหลดข้อมูลไม่สำเร็จ'), retryButton(key));
        } else {
            const { primary, stats, action, note } = describe(key, report.summary);
            const value = element('div', 'wh-value', element('div', 'wh-number',
                element('strong', 'wh-metric', number(primary)), spec.unit));
            if (days !== 1 && Array.isArray(report.trend) && report.trend.length) value.append(chart(report.trend, spec.unit));
            top.append(value);
            const metrics = element('dl', 'wh-stats');
            for (const [label, count] of stats) {
                metrics.append(element('div', '', element('dt', '', label), element('dd', '', count)));
            }
            content.push(metrics);
            if (note) content.push(element('p', 'wh-note', note));
            const workflows = cardWorkflows[key];
            if (workflows?.length && typeof root.AkraShell?.openWorkflow === 'function') {
                const wfWrap = element('div', 'wh-workflows');
                for (const wf of workflows) {
                    const wfBtn = button('wh-workflow-btn', () => {
                        if (!eligible().includes(key)) return sync();
                        if (root.AkraShell.openWorkflow('app-' + key, wf.selector)) leave();
                    }, wf.label, icon('ArrowUpRight'));
                    wfBtn.dataset.workflow = key;
                    wfWrap.append(wfBtn);
                }
                content.push(wfWrap);
            }
            const launch = button('wh-module', () => {
                if (!eligible().includes(key)) return sync();
                if (root.AkraShell.open('app-' + key)) leave();
            }, 'เปิด ' + spec.label, icon('ArrowUpRight'));
            launch.dataset.module = key;
            const stamp = report.asOf ? 'สต็อก ณ ' + time(report.asOf) : 'อัปเดต ' + time(report.fetched);
            content.push(element('div', 'wh-card-bottom', element('small', '', stamp), launch),
                sourceButton(key, 'wh-filter', action, icon('ChevronRight')));
        }
        card.setAttribute('aria-busy', String(report.status === 'loading'));
        card.replaceChildren(...content);
    }

    function retryButton(key, offset) {
        const retry = button('wh-retry', () => load(key, offset), 'ลองใหม่เฉพาะ ' + systems[key].label);
        retry.dataset.retry = key;
        return retry;
    }

    function rowButton(key, row, mode = '') {
        const spec = systems[key];
        const refText = mode === 'received' && row.receiver
            ? row.reference + ' · ผู้รับลงสินค้า : ' + row.receiver
            : row.reference;
        const name = element('span', 'wh-name', row.title, element('small', '', refText));
        const status = element('span', 'wh-status wh-' + row.tone, row.status);
        const value = mode
            ? element('span', 'wh-date wh-amount', row.quantity)
            : element('span', 'wh-date', day(row.date), element('small', '', key === 'w5' ? 'สต็อกปัจจุบัน' : spec.date));
        const node = button('wh-row wh-' + key, () => openDetail(key, row, mode, node.dataset.row),
            element('span', 'wh-code', spec.label), name, status, value, icon('ChevronRight'));
        node.dataset.row = key + ':' + (mode ? mode + ':' : '') + row.id;
        return node;
    }

    function movementRowButton(row) {
        const actor = element('span', 'wh-actor', row.actor || 'ไม่ระบุผู้ทำรายการ');
        actor.dataset.w5Actor = '1';
        const name = element('span', 'wh-name', row.title, element('small', '', row.reference));
        const status = element('span', 'wh-status wh-' + row.tone, row.status);
        const value = element('span', 'wh-date wh-amount', row.quantity);
        const node = button('wh-row wh-w5 wh-w5-movement', () => openDetail('w5', row, 'movements', node.dataset.row),
            actor, name, status, value, icon('ChevronRight'));
        node.dataset.row = 'w5:movements:' + row.id;
        return node;
    }

    function renderTodayOptions() {
        const options = byId('warehouse-today-options');
        options.replaceChildren();
        for (const [mode, spec] of Object.entries(todayViews)) {
            if (!sources.includes(spec.key)) continue;
            const toggle = button('wh-' + spec.key, () => showToday(todayMode === mode ? '' : mode),
                element('span', 'wh-code', spec.key.toUpperCase()), spec.label, icon('ChevronDown'));
            toggle.dataset.today = mode;
            toggle.setAttribute('aria-controls', 'warehouse-today-list');
            toggle.setAttribute('aria-expanded', String(todayMode === mode));
            options.append(toggle);
        }
        byId('warehouse-today').hidden = !options.childElementCount;
        byId('warehouse-today-date').textContent = day(period.to) + ' · เวลาไทย';
    }

    async function copyPlainText(text) {
        const value = String(text || '');
        if (!value) return false;
        try {
            if (navigator.clipboard && root.isSecureContext) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch (_) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = value;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
            document.body.append(ta);
            ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            return ok;
        } catch (_) {
            return false;
        }
    }

    function flashCopyButton(btn, defaultLabel, ok) {
        if (!btn) return;
        if (btn._copyTimer) root.clearTimeout(btn._copyTimer);
        btn.classList.toggle('is-copied', ok);
        btn.textContent = ok ? 'คัดลอกแล้ว' : 'คัดลอกไม่สำเร็จ';
        btn._copyTimer = root.setTimeout(() => {
            btn.classList.remove('is-copied');
            btn.textContent = defaultLabel;
        }, 1800);
    }

    function vendorItemButton(key, row, mode, showReceiver = false) {
        const subMeta = [
            row.billNumber || '',
            row.location ? ((mode === 'due' ? 'คลัง ' : 'จุดรับ ') + row.location) : '',
            showReceiver && row.receiver ? ('ผู้รับลงสินค้า : ' + row.receiver) : ''
        ].filter(Boolean).join(' · ');
        const name = element('span', 'wh-name', row.title, subMeta ? element('small', '', subMeta) : '');
        const status = element('span', 'wh-status wh-' + row.tone, row.status);
        const value = element('span', 'wh-date wh-amount', row.quantity);
        const node = button('wh-row wh-vendor-item wh-' + key, () => openDetail(key, row, mode, node.dataset.row),
            element('span', 'wh-vendor-bullet'), name, status, value, icon('ChevronRight'));
        node.querySelector('.wh-vendor-bullet').setAttribute('aria-hidden', 'true');
        node.dataset.row = key + ':' + mode + ':' + row.id;
        return node;
    }

    function renderProducts(spec, rows) {
        const list = byId('warehouse-today-list');
        const isW5Movements = todayMode === 'movements';
        const label = todayMode === 'due' ? 'กำหนดส่งวันนี้และยังไม่ได้รับ' : spec.label;
        const supportsVendor = todayMode === 'received' || todayMode === 'due';
        const groups = supportsVendor ? data.groupByVendor(rows) : [];
        const billCount = supportsVendor ? new Set(rows.map(r => r.billNumber).filter(Boolean)).size : 0;
        const visibleRows = isW5Movements && todayW5Filter === 'out'
            ? rows.filter(r => r.movementType === 'out')
            : rows;
        let infoText;
        if (!rows.length) {
            infoText = spec.empty;
        } else if (supportsVendor) {
            if (todayMode === 'received' && billCount > 0) {
                infoText = label + ' · ' + number(billCount) + ' บิล · ' + number(groups.length) + ' Vendor · ' + number(rows.length) + ' รายการ';
            } else if (todayMode === 'due' && billCount > 0) {
                infoText = label + ' · ' + number(billCount) + ' PO · ' + number(groups.length) + ' Vendor · ' + number(rows.length) + ' รายการ';
            } else {
                infoText = label + ' · ' + number(groups.length) + ' Vendor · ' + number(rows.length) + ' รายการ';
            }
        } else if (isW5Movements) {
            const fallbackNote = visibleRows.some(r => r.unitFallback) ? ' · ใช้หน่วยสินค้าปัจจุบัน' : '';
            infoText = (todayW5Filter === 'out' ? 'เบิกออก · ' + number(visibleRows.length) : label + ' · ' + number(rows.length))
                + ' รายการ' + fallbackNote;
        } else {
            infoText = label + ' · ' + number(rows.length) + ' รายการ';
        }
        const info = element('p', 'wh-message', infoText);
        info.setAttribute('role', 'status');
        const bar = element('div', 'wh-today-bar', info);
        let fullCopyText = '';
        if (rows.length && supportsVendor) {
            fullCopyText = data.formatVendorCopyText(groups, {
                heading: todayMode === 'due' ? 'รอรับวันนี้' : spec.label,
                dateLabel: day(data.range(1).to),
                includeQuantity: todayCopyWithQty,
                includeItems: !todayHideVendorItems,
                billCount: todayMode === 'received' ? billCount : 0
            });
            const actions = element('div', 'wh-today-actions');
            const copyAllBtn = button('wh-copy-btn', async () => {
                const ok = await copyPlainText(fullCopyText);
                flashCopyButton(copyAllBtn, 'คัดลอกทั้งหมด', ok);
            }, 'คัดลอกทั้งหมด');
            copyAllBtn.dataset.copyAllVendors = '1';
            actions.append(copyAllBtn);

            if (todayViewStyle === 'vendor') {
                const hideItemsBtn = button('wh-toggle-items-btn', () => {
                    todayHideVendorItems = !todayHideVendorItems;
                    todayExpandedVendors.clear();
                    renderProducts(spec, rows);
                    list.querySelector('[data-toggle-vendor-items]')?.focus({ preventScroll: true });
                }, todayHideVendorItems ? 'แสดงรายการสินค้า' : 'ซ่อนรายการสินค้า');
                hideItemsBtn.dataset.toggleVendorItems = '1';
                hideItemsBtn.setAttribute('aria-pressed', String(todayHideVendorItems));
                actions.append(hideItemsBtn);
            }

            const toggleGroup = element('div', 'wh-today-view');
            toggleGroup.setAttribute('role', 'group');
            toggleGroup.setAttribute('aria-label', 'รูปแบบการแสดงผล');
            for (const [id, text] of [['vendor', 'แยกตาม Vendor'], ['copy', 'ข้อความคัดลอก'], ['flat', 'รายการทั้งหมด']]) {
                const btn = button('', () => {
                    if (todayViewStyle === id) return;
                    todayViewStyle = id;
                    renderProducts(spec, rows);
                    list.querySelector('[data-today-group="' + id + '"]')?.focus({ preventScroll: true });
                }, text);
                btn.dataset.todayGroup = id;
                btn.setAttribute('aria-pressed', String(todayViewStyle === id));
                toggleGroup.append(btn);
            }
            actions.append(toggleGroup);
            bar.append(actions);
        } else if (rows.length && isW5Movements) {
            const filterGroup = element('div', 'wh-today-view');
            filterGroup.setAttribute('role', 'group');
            filterGroup.setAttribute('aria-label', 'กรองประเภทการเคลื่อนไหว');
            for (const [id, text] of [['all', 'ทั้งหมด'], ['out', 'เฉพาะเบิกออก']]) {
                const btn = button('', () => {
                    if (todayW5Filter === id) return;
                    todayW5Filter = id;
                    renderProducts(spec, rows);
                    list.querySelector('[data-w5-filter="' + id + '"]')?.focus({ preventScroll: true });
                }, text);
                btn.dataset.w5Filter = id;
                btn.setAttribute('aria-pressed', String(todayW5Filter === id));
                filterGroup.append(btn);
            }
            bar.append(element('div', 'wh-today-actions', filterGroup));
        }
        list.replaceChildren(bar);
        if (!rows.length) return;

        if (supportsVendor && todayViewStyle === 'copy') {
            const itemsCheckbox = document.createElement('input');
            itemsCheckbox.type = 'checkbox';
            itemsCheckbox.checked = !todayHideVendorItems;
            itemsCheckbox.dataset.copyItemsToggle = '1';
            itemsCheckbox.addEventListener('change', () => {
                todayHideVendorItems = !itemsCheckbox.checked;
                todayExpandedVendors.clear();
                renderProducts(spec, rows);
                list.querySelector('[data-copy-items-toggle]')?.focus({ preventScroll: true });
            });
            const itemsOpt = element('label', 'wh-copy-opt', itemsCheckbox, element('span', '', 'แสดงรายการสินค้า'));

            const qtyCheckbox = document.createElement('input');
            qtyCheckbox.type = 'checkbox';
            qtyCheckbox.checked = todayCopyWithQty;
            qtyCheckbox.disabled = todayHideVendorItems;
            qtyCheckbox.dataset.copyQtyToggle = '1';
            qtyCheckbox.addEventListener('change', () => {
                todayCopyWithQty = qtyCheckbox.checked;
                renderProducts(spec, rows);
                list.querySelector('[data-copy-qty-toggle]')?.focus({ preventScroll: true });
            });
            const qtyOpt = element('label', 'wh-copy-opt', qtyCheckbox, element('span', '', 'แสดงจำนวน/หน่วย'));
            const copyOpts = element('div', 'wh-copy-opts', itemsOpt, qtyOpt);

            const panelCopyBtn = button('wh-copy-btn', async () => {
                const ok = await copyPlainText(fullCopyText);
                flashCopyButton(panelCopyBtn, 'คัดลอกข้อความทั้งหมด', ok);
            }, 'คัดลอกข้อความทั้งหมด');
            panelCopyBtn.dataset.copyPanelBtn = '1';
            const pre = element('pre', 'wh-copy-pre', fullCopyText);
            pre.dataset.copyText = '1';
            const copyPanel = element('div', 'wh-copy-panel',
                element('div', 'wh-copy-panel-bar', copyOpts, panelCopyBtn), pre);
            copyPanel.dataset.copyPanel = '1';
            list.append(copyPanel);
            return;
        }

        if (supportsVendor && todayViewStyle === 'vendor') {
            function buildVendorSection(group, collapsed) {
                const titleWrap = element('div', 'wh-vendor-title-wrap', element('h3', 'wh-vendor-name', group.vendor));
                if (Array.isArray(group.receivers) && group.receivers.length > 0) {
                    titleWrap.append(element('span', 'wh-vendor-receiver', 'ผู้รับลงสินค้า : ' + group.receivers.join(', ')));
                }
                if (group.bills.length > 0) {
                    const billLabel = todayMode === 'received'
                        ? (number(group.bills.length) + ' บิล' + (group.bills.length <= 2 ? ' · ' + group.bills.join(', ') : ''))
                        : (group.bills.length <= 2 ? group.bills.join(', ') : number(group.bills.length) + ' PO');
                    titleWrap.append(element('span', 'wh-vendor-bills', billLabel));
                }
                const headRight = element('div', 'wh-vendor-head-right',
                    element('span', 'wh-vendor-count', number(group.items.length) + ' รายการ'));
                if (todayHideVendorItems) {
                    const toggleVendorBtn = button('wh-vendor-toggle', () => {
                        if (todayExpandedVendors.has(group.vendor)) todayExpandedVendors.delete(group.vendor);
                        else todayExpandedVendors.add(group.vendor);
                        renderProducts(spec, rows);
                        const matched = [...list.querySelectorAll('[data-vendor-toggle]')].find(btn => btn.dataset.vendorToggle === group.vendor);
                        matched?.focus({ preventScroll: true });
                    }, collapsed ? 'ดูรายการ' : 'ซ่อน');
                    toggleVendorBtn.dataset.vendorToggle = group.vendor;
                    toggleVendorBtn.setAttribute('aria-expanded', String(!collapsed));
                    headRight.append(toggleVendorBtn);
                }
                const copyVendorBtn = button('wh-vendor-copy', async () => {
                    const text = data.formatVendorCopyText([group], { includeQuantity: todayCopyWithQty });
                    const ok = await copyPlainText(text);
                    flashCopyButton(copyVendorBtn, 'คัดลอก', ok);
                }, 'คัดลอก');
                copyVendorBtn.dataset.copyVendor = group.vendor;
                copyVendorBtn.setAttribute('aria-label', 'คัดลอกรายการของ ' + group.vendor);
                headRight.append(copyVendorBtn);
                const head = element('div', 'wh-vendor-head', titleWrap, headRight);
                const itemsBox = element('div', 'wh-vendor-items');
                if (collapsed) itemsBox.hidden = true;
                const section = element('section',
                    'wh-vendor-group wh-' + spec.key + (todayMode === 'due' ? ' wh-due' : '') + (collapsed ? ' is-collapsed' : ''),
                    head, itemsBox);
                section.dataset.vendorGroup = group.vendor;
                section.dataset.vendorCollapsed = String(Boolean(collapsed));
                return { section, itemsBox };
            }

            const groupsHost = element('div', 'wh-vendor-groups');
            list.append(groupsHost);

            if (todayHideVendorItems) {
                for (const group of groups) {
                    const collapsed = !todayExpandedVendors.has(group.vendor);
                    const { section, itemsBox } = buildVendorSection(group, collapsed);
                    if (!collapsed) {
                        const showReceiverOnItem = Array.isArray(group.receivers) && group.receivers.length > 1;
                        itemsBox.append(...group.items.map(row => vendorItemButton(spec.key, row, todayMode, showReceiverOnItem)));
                    }
                    groupsHost.append(section);
                }
                return;
            }

            let count = 0;
            const ordered = groups.flatMap(g => g.items.map(row => ({ group: g, row })));
            const groupBodies = new Map();
            const moreWrap = element('div', 'wh-more-actions');
            const moreBtn = button('wh-more-products', () => appendVendorPage(true, 10), 'ดูสินค้าเพิ่มเติม');
            const moreAllBtn = button('wh-more-all', () => appendVendorPage(true, ordered.length - count), '');
            moreAllBtn.dataset.moreAll = '1';
            moreWrap.append(moreBtn, moreAllBtn);

            function appendVendorPage(focus, step = 10) {
                const chunk = ordered.slice(count, count + step);
                let firstAdded = null;
                for (const { group, row } of chunk) {
                    let itemsBox = groupBodies.get(group.vendor);
                    if (!itemsBox) {
                        const built = buildVendorSection(group, false);
                        itemsBox = built.itemsBox;
                        groupsHost.append(built.section);
                        groupBodies.set(group.vendor, itemsBox);
                    }
                    const showReceiverOnItem = Array.isArray(group.receivers) && group.receivers.length > 1;
                    const btn = vendorItemButton(spec.key, row, todayMode, showReceiverOnItem);
                    if (!firstAdded) firstAdded = btn;
                    itemsBox.append(btn);
                }
                count += chunk.length;
                moreWrap.remove();
                const remaining = ordered.length - count;
                if (remaining > 0) {
                    moreAllBtn.textContent = 'แสดงทั้งหมด (เหลือ ' + number(remaining) + ' รายการ)';
                    list.append(moreWrap);
                }
                if (focus && firstAdded) firstAdded.focus({ preventScroll: true });
            }
            appendVendorPage(false, 10);
            return;
        }

        if (isW5Movements) {
            if (!visibleRows.length) {
                list.append(element('p', 'wh-message', 'วันนี้ยังไม่มีรายการเบิกออกในคลัง W5'));
                return;
            }
            let count = 0;
            const moreMovements = button('wh-more-products', () => appendMovementPage(true), 'ดูสินค้าเพิ่มเติม');
            list.append(element('div', 'wh-columns wh-w5-columns', ...['ผู้เบิก / ผู้ทำรายการ', 'สินค้า', 'สถานะ', 'จำนวน'].map(x => element('span', '', x))));
            function appendMovementPage(focus) {
                const page = visibleRows.slice(count, count + 10).map(row => movementRowButton(row));
                count += page.length;
                moreMovements.remove();
                list.append(...page);
                if (count < visibleRows.length) list.append(moreMovements);
                if (focus && page.length) page[0].focus({ preventScroll: true });
            }
            appendMovementPage(false);
            return;
        }

        let count = 0;
        const moreFlat = button('wh-more-products', () => appendFlatPage(true), 'ดูสินค้าเพิ่มเติม');
        list.append(element('div', 'wh-columns', ...['ระบบ', 'สินค้า', 'สถานะ', spec.amount].map(x => element('span', '', x))));
        function appendFlatPage(focus) {
            const page = rows.slice(count, count + 10).map(row => rowButton(spec.key, row, todayMode));
            count += page.length;
            moreFlat.remove();
            list.append(...page);
            if (count < rows.length) list.append(moreFlat);
            if (focus) page[0].focus({ preventScroll: true });
        }
        appendFlatPage(false);
    }

    async function showToday(mode) {
        todayRequest?.abort();
        todayMode = mode;
        todayExpandedVendors.clear();
        const list = byId('warehouse-today-list');
        list.replaceChildren();
        list.hidden = !mode;
        for (const node of view.querySelectorAll('[data-today]')) {
            node.setAttribute('aria-expanded', String(mode === node.dataset.today));
        }
        if (!mode) return;
        const spec = todayViews[mode];
        if (!eligible().includes(spec.key)) return sync();
        const range = data.range(1);
        byId('warehouse-today-date').textContent = day(range.to) + ' · เวลาไทย';
        const tKey = 't:' + mode + ':' + range.to;
        const cached = todayCache.get(tKey);
        if (cached) {
            renderProducts(spec, cached.value.slice());
            if (cached.fresh) return;
        }
        todayRequest = new AbortController();
        const { signal } = todayRequest;
        let message;
        if (!cached) {
            message = element('p', 'wh-message', 'กำลังโหลดรายการสินค้า…');
            message.setAttribute('role', 'status');
            list.append(message);
        }
        try {
            const result = await data.readToday(mode, { state: host.state(), apiUrl: host.apiUrl, range, canLaunch, signal });
            if (signal.aborted || !eligible().includes(spec.key)) return;
            todayCache.set(tKey, result.rows.slice());
            renderProducts(spec, result.rows);
        } catch (error) {
            if (signal.aborted) return;
            if (error.name === 'AbortError') return sync();
            if (error.status === 401) {
                reset();
                return host.reauthenticate();
            }
            if (error.status === 403) return dropSource(spec.key);
            if (!cached && message) {
                message.textContent = 'โหลดรายการสินค้าไม่สำเร็จ';
                const retry = button('wh-retry', () => showToday(mode), 'ลองโหลดรายการอีกครั้ง');
                retry.dataset.retryToday = mode;
                list.append(retry);
            }
        }
    }

    function renderList() {
        const buttons = view.querySelector('.wh-filters');
        const list = byId('warehouse-list');
        const focused = document.activeElement?.dataset;
        for (const button of view.querySelectorAll('.wh-filter')) {
            button.setAttribute('aria-pressed', String(filter === button.dataset.source));
        }
        buttons.replaceChildren();
        if (sources.length > 1) {
            buttons.append(sourceButton('all', '', 'ทั้งหมด'));
            for (const key of sources) buttons.append(sourceButton(key, '', key.toUpperCase()));
        }

        const selected = filter === 'all' ? sources : [filter];
        const items = [], notices = [], pending = [], failed = [];
        let nextPage = false;
        for (const key of selected) {
            const report = reports.get(key);
            if (report.status === 'loading') pending.push(systems[key].label);
            if (report.status === 'error') failed.push(systems[key].label);
            if (report.rows?.length) items.push([key, report.rows[0]]);
            if (key === 'gr' && report.pageStatus === 'loading') pending.push('บิลมีปัญหา');
            if (key === 'gr' && report.pageStatus === 'error') failed.push('บิลมีปัญหา');
            if (key === 'gr' && report.nextOffset != null && !report.pageStatus) nextPage = true;
        }
        // Keep one place for each source before filling the remaining slots.
        for (const key of selected) {
            const rows = reports.get(key).rows || [];
            for (let i = 1; i < rows.length; i++) items.push([key, rows[i]]);
        }
        if (selected.includes('gr')) notices.push('GR ตามวันรับสินค้า');
        if (selected.includes('trd')) notices.push('TRD ตามวันเบิก');
        if (selected.includes('w5')) notices.push('W5 ใช้สต็อกปัจจุบัน (เกณฑ์ <20)');
        if (selected.includes('damage')) notices.push('RETURN สถานะปัจจุบัน');
        if (pending.length) notices.push('กำลังโหลด ' + pending.join(', '));
        if (failed.length) notices.push('ยังไม่รวมข้อมูลที่โหลดไม่ได้จาก ' + failed.join(', '));
        byId('warehouse-coverage').textContent = notices.join(' · ');

        const nodes = [];
        if (items.length) {
            nodes.push(element('div', 'wh-columns', ...['ระบบ', 'รายการ', 'สถานะ', 'วันอ้างอิง'].map(x => element('span', '', x))));
            for (const [key, row] of items.slice(0, shown)) nodes.push(rowButton(key, row));
        } else if (!pending.length && !failed.length) {
            nodes.push(element('p', 'wh-message', 'ไม่มีรายการที่ต้องดูตามตัวกรองนี้'));
        }
        const gr = reports.get('gr');
        if (selected.includes('gr') && gr.pageStatus === 'error') {
            nodes.push(element('p', 'wh-message', 'โหลดบิลมีปัญหาไม่ครบ'), retryButton('gr', gr.nextOffset));
        }
        if (shown < items.length || nextPage) {
            const more = button('', () => {
                shown += pageSize;
                if (shown > items.length && nextPage) load('gr', gr.nextOffset);
                else renderList();
            }, 'ดูเพิ่มเติม');
            more.dataset.more = '';
            nodes.push(more);
        }
        list.replaceChildren(...nodes);
        if (focused?.row || focused?.more != null || focused?.source) {
            const targets = [...view.querySelectorAll('[data-row],[data-more],.wh-filters [data-source]')];
            const restore = targets.find(node => (focused.row && node.dataset.row === focused.row)
                || (focused.more != null && node.dataset.more != null)
                || (focused.source && focused.source === node.dataset.source));
            (restore || byId('warehouse-list-title')).focus({ preventScroll: true });
        }
    }

    function openDetail(key, row, mode, rowKey) {
        if (!eligible().includes(key)) return sync();
        const spec = systems[key];
        const close = button('wh-close', closeDetail, 'ปิด');
        const title = element('h2', '', row.title);
        title.id = 'warehouse-detail-title';
        const pairs = element('dl');
        const product = todayViews[mode];
        const fields = product
            ? [[key === 'w5' ? 'เวลา' : 'อ้างอิง', row.reference], ['สถานะ', row.status],
                [product.date, day(row.date)], [product.amount, row.quantity]]
            : key === 'w5'
            ? [['สถานะ', row.status], ['ยอด ณ', day(row.date) + ' ' + time(reports.get(key).asOf)]]
            : [['รหัสอ้างอิง', row.reference], ['สถานะ', row.status], [spec.date, day(row.date)]];
        for (const [label, value] of [...fields, ...row.details]) {
            pairs.append(element('div', 'wh-pair', element('dt', '', label), element('dd', '', value)));
        }
        dialog.replaceChildren(element('div', 'wh-dialog-head wh-' + key,
            element('span', 'wh-code', spec.label + ' · ' + spec.title), close), title, pairs);
        if (key === 'w5' && !product) dialog.append(element('p', '', 'หมดสต็อกเมื่อยอดไม่เกิน 0 · ใกล้หมดเมื่อมากกว่า 0 และต่ำกว่า 20 ตามหน่วยสินค้า'));
        dialog.dataset.row = rowKey;
        history.pushState({ warehouse: navigationId, detail: true }, '');
        dialog.showModal();
    }

    function clearDetail() {
        if (!dialog.open) return;
        dialog.close();
        const row = [...view.querySelectorAll('[data-row]')].find(node => node.dataset.row === dialog.dataset.row);
        dialog.replaceChildren();
        delete dialog.dataset.row;
        row?.focus({ preventScroll: true });
    }

    function closeDetail() {
        clearDetail();
        if (history.state?.detail && history.state.warehouse === navigationId) history.back();
    }

    function eligible() {
        return data.eligible(host.state(), canLaunch).filter(key => !denied.has(key));
    }

    function dropSource(key) {
        denied.add(key);
        reports.delete(key);
        reportCache.deleteByPrefix('r:' + key + ':');
        for (const [m, spec] of Object.entries(todayViews)) {
            if (spec.key === key) todayCache.deleteByPrefix('t:' + m + ':');
        }
        sources = sources.filter(source => source !== key);
        if (filter === key) filter = 'all';
        if (dialog.dataset.row?.startsWith(key + ':')) closeDetail();
        if (todayViews[todayMode]?.key === key) showToday('');
        renderTodayOptions();
        view.querySelector('[data-card="' + key + '"]')?.remove();
        if (!sources.length) {
            leave();
            entry.hidden = true;
            host.notify('ไม่มีสิทธิ์ดูข้อมูลคลังสินค้า');
        } else {
            renderList();
        }
    }

    async function load(key, offset) {
        const { signal } = batch;
        const report = reports.get(key);
        const paging = offset !== undefined;
        const cacheKey = 'r:' + key + ':' + days;
        const cached = !paging ? reportCache.get(cacheKey) : null;
        if (paging) {
            report.pageStatus = 'loading';
        } else if (cached) {
            Object.assign(report, cloneReport(cached.value), { status: 'ready' });
            renderCard(key);
            if (cached.fresh) {
                renderList();
                return;
            }
        } else {
            report.status = 'loading';
            renderCard(key);
        }
        renderList();
        const handleLoadError = (error, isPaging) => {
            if (signal.aborted || denied.has(key)) return;
            if (error.name === 'AbortError') return sync();
            if (error.status === 401) {
                reset();
                host.reauthenticate();
                return;
            }
            if (error.status === 403) return dropSource(key);
            if (isPaging) {
                report.nextOffset = offset ?? 0;
                report.pageStatus = 'error';
            } else {
                reportCache.deleteByPrefix(cacheKey);
                report.status = 'error';
                report.pageStatus = null;
                renderCard(key);
            }
            renderList();
        };
        if (key === 'gr' && !paging) {
            report.pageStatus = 'loading';
            const summaryPromise = data.read('gr', {
                state: host.state(), apiUrl: host.apiUrl, range: period, canLaunch, signal
            });
            const pagePromise = data.read('gr', {
                state: host.state(), apiUrl: host.apiUrl, range: period, canLaunch, signal, offset: 0
            }).then(value => ({ ok: true, value }), error => ({ ok: false, error }));
            try {
                const result = await summaryPromise;
                if (signal.aborted || !eligible().includes(key)) return;
                Object.assign(report, result, { status: 'ready', fetched: new Date() });
                if (report.total === 0) {
                    report.pageStatus = null;
                    reportCache.set(cacheKey, cloneReport(report));
                    renderCard(key);
                    renderList();
                    return;
                }
                renderCard(key);
                renderList();
            } catch (error) {
                return handleLoadError(error, false);
            }
            const pageResult = await pagePromise;
            if (signal.aborted || !eligible().includes(key)) return;
            if (!pageResult.ok) return handleLoadError(pageResult.error, true);
            const page = pageResult.value;
            const combined = [...report.rows, ...page.rows];
            const unique = new Map(combined.map(row => [row.id, row]));
            if (report.total !== page.total || unique.size !== (page.nextOffset ?? page.total)) {
                reportCache.deleteByPrefix(cacheKey);
                reports.set(key, { status: 'error' });
                renderCard(key);
                renderList();
                return;
            }
            report.rows = [...unique.values()];
            report.nextOffset = page.nextOffset;
            report.pageStatus = null;
            reportCache.set(cacheKey, cloneReport(report));
            renderList();
            return;
        }
        try {
            const result = await data.read(key, {
                state: host.state(), apiUrl: host.apiUrl, range: period, canLaunch, signal, offset
            });
            if (signal.aborted || !eligible().includes(key)) return;
            if (paging) {
                const combined = [...report.rows, ...result.rows];
                const unique = new Map(combined.map(row => [row.id, row]));
                if (report.total !== result.total || unique.size !== (result.nextOffset ?? result.total)) {
                    reportCache.deleteByPrefix(cacheKey);
                    reports.set(key, { status: 'error' });
                    renderCard(key);
                    renderList();
                    return;
                }
                report.rows = [...unique.values()];
                report.nextOffset = result.nextOffset;
                report.pageStatus = null;
                reportCache.set(cacheKey, cloneReport(report));
            } else {
                Object.assign(report, result, { status: 'ready', fetched: new Date() });
                reportCache.set(cacheKey, cloneReport(report));
                renderCard(key);
            }
        } catch (error) {
            return handleLoadError(error, paging);
        }
        renderList();
    }

    function defaultTodayMode() {
        if (sources.includes('gr')) return 'received';
        if (sources.includes('w5')) return 'movements';
        return '';
    }

    function refresh(options = {}) {
        const { preserveToday = false, manual = false, autoToday = false } = options;
        if (manual) clearAllCaches();
        batch?.abort();
        batch = new AbortController();
        shown = pageSize;
        sources = eligible();
        if (!sources.length) return reset();
        if (!sources.includes(filter)) filter = 'all';
        period = data.range(days);
        byId('warehouse-period').textContent = (days === 1 ? 'วันนี้ ' : day(period.from) + ' ถึง ') + day(period.to) + ' · เวลาไทย';
        for (const button of view.querySelectorAll('[data-days]')) {
            button.setAttribute('aria-pressed', String(Number(button.dataset.days) === days));
        }
        reports = new Map(sources.map(key => [key, { status: 'loading' }]));
        const cards = sources.map(key => {
            const card = element('article', 'wh-card wh-' + key);
            card.dataset.card = key;
            card.setAttribute('aria-label', systems[key].label);
            return card;
        });
        byId('warehouse-cards').replaceChildren(...cards);
        renderTodayOptions();
        const todayAllowed = sources.includes(todayViews[todayMode]?.key);
        if (!preserveToday || !todayAllowed) {
            const nextToday = todayAllowed ? todayMode : (autoToday ? defaultTodayMode() : '');
            showToday(nextToday);
        }
        for (const key of sources) load(key);
    }

    function open() {
        sync();
        if (entry.hidden || !view.hidden || byId('dashboard-section').inert) return;
        if (history.state?.warehouse !== navigationId) history.pushState({ warehouse: navigationId }, '');
        byId('main-launcher-view').hidden = true;
        view.hidden = false;
        byId('warehouse-heading').focus({ preventScroll: true });
        root.scrollTo(0, 0);
        refresh({ autoToday: true });
    }

    function leave() {
        if (!view || view.hidden) return;
        batch?.abort();
        clearDetail();
        showToday('');
        todayHideVendorItems = true;
        todayExpandedVendors.clear();
        todayW5Filter = 'all';
        view.hidden = true;
        byId('main-launcher-view').hidden = false;
        reports.clear();
        sources = [];
        for (const node of view.querySelectorAll('#warehouse-cards, #warehouse-list, .wh-filters, #warehouse-coverage, #warehouse-period, #warehouse-today-options, #warehouse-today-date')) {
            node.replaceChildren();
        }
        if (history.state?.warehouse === navigationId) history.replaceState(null, '');
    }

    function reset() {
        if (!host) return;
        clearAllCaches();
        reportCache.setOwner('');
        todayCache.setOwner('');
        leave();
        entry.hidden = true;
        owner = null;
        days = 7;
        filter = 'all';
        todayViewStyle = 'vendor';
        todayCopyWithQty = true;
        todayHideVendorItems = true;
        todayExpandedVendors.clear();
        todayW5Filter = 'all';
        denied.clear();
        navigationId++;
    }

    function sync() {
        if (!host) return;
        const state = host.state();
        const grants = data.eligible(state, canLaunch);
        if (!grants.length) return reset();
        const identity = [state.identityId, state.sessionEpoch, state.sessionVersion, state.sessionAuthorizationRevision];
        if (!owner || identity.some((value, i) => value !== owner.identity[i])) reset();
        const renewed = owner && owner.token !== state.sessionToken;
        if (renewed) {
            denied.clear();
            clearAllCaches();
        }
        const ok = cacheOwner(state);
        reportCache.setOwner(ok);
        todayCache.setOwner(ok);
        owner = { identity, token: state.sessionToken };
        const keys = eligible();
        entry.hidden = !keys.length;
        if (!view.hidden && (renewed || keys.join() !== sources.join())) {
            if (dialog.open) closeDetail();
            refresh({ manual: renewed });
        }
        if (view.hidden && !entry.hidden && root.location?.hash === '#warehouse-dashboard' && !byId('dashboard-section')?.inert) {
            if (typeof root.history?.replaceState === 'function') {
                root.history.replaceState(null, '', root.location.pathname + root.location.search + '#/');
            }
            open();
        }
    }

    function init(options) {
        host = options;
        entry = byId('warehouse-dashboard-btn');
        view = byId('warehouse-dashboard');
        dialog = view.querySelector('dialog');
        entry.addEventListener('click', open);
        byId('warehouse-back').addEventListener('click', () => {
            if (history.state?.warehouse === navigationId) history.back();
            else { leave(); entry.focus(); }
        });
        byId('warehouse-refresh').addEventListener('click', () => refresh({ manual: true }));
        for (const button of view.querySelectorAll('[data-days]')) {
            button.addEventListener('click', () => {
                days = Number(button.dataset.days);
                refresh({ preserveToday: true });
            });
        }
        dialog.addEventListener('cancel', event => { event.preventDefault(); closeDetail(); });
        root.addEventListener('popstate', event => {
            if (event.state?.warehouse === navigationId) {
                if (dialog.open) clearDetail();
                else if (view.hidden && document.body.classList.contains('main-dashboard-active')) open();
            } else if (!view.hidden) {
                leave();
                if (!entry.hidden && !byId('dashboard-section').inert) entry.focus();
            }
        });
    }

    root.WarehouseDashboard = { init, sync, leave, reset };
})(window);
