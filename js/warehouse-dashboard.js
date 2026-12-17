(function (root) {
    'use strict';

    const data = root.WarehouseDashboardData;
    if (!data) return;

    const systems = {
        gr:  { label: 'GR', title: 'รับสินค้า', icon: 'Inbox', date: 'วันรับสินค้า', unit: 'บิลอนุมัติ' },
        trd: { label: 'AKRATRD', title: 'เบิกย้ายไป TRD', icon: 'Truck', date: 'วันเบิก', unit: 'รายการเบิก' },
        w5:  { label: 'AKRA W5', title: 'เคลื่อนไหวในคลัง', icon: 'Package', date: 'วันเคลื่อนไหว', unit: 'ครั้ง' }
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
        return {
            primary: s.movementCount,
            stats: [['รับเข้า', number(s.byType.in)], ['เบิกออก', number(s.byType.out)], ['ปรับยอด', number(s.byType.adjust)]],
            action: 'สต็อกปัจจุบัน · หมด ' + number(s.zeroStockCount) + ' · ใกล้หมด ' + number(s.lowStockCount)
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
            if (days !== 1) value.append(chart(report.trend, spec.unit));
            top.append(value);
            const metrics = element('dl', 'wh-stats');
            for (const [label, count] of stats) {
                metrics.append(element('div', '', element('dt', '', label), element('dd', '', count)));
            }
            content.push(metrics);
            if (note) content.push(element('p', 'wh-note', note));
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

    function rowButton(key, row) {
        const spec = systems[key];
        const name = element('span', 'wh-name', row.title, element('small', '', row.reference));
        const status = element('span', 'wh-status wh-' + row.tone, row.status);
        const when = element('span', 'wh-date', day(row.date),
            element('small', '', key === 'w5' ? 'สต็อกปัจจุบัน' : spec.date));
        const node = button('wh-row wh-' + key, () => openDetail(key, row),
            element('span', 'wh-code', spec.label), name, status, when, icon('ChevronRight'));
        node.dataset.row = key + ':' + row.id;
        return node;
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
        if (selected.includes('w5')) notices.push('W5 ใช้สต็อกปัจจุบัน');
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

    function openDetail(key, row) {
        if (!eligible().includes(key)) return sync();
        const spec = systems[key];
        const close = button('wh-close', closeDetail, 'ปิด');
        const title = element('h2', '', row.title);
        title.id = 'warehouse-detail-title';
        const pairs = element('dl');
        const fields = key === 'w5'
            ? [['สถานะ', row.status], ['ยอด ณ', day(row.date) + ' ' + time(reports.get(key).asOf)]]
            : [['รหัสอ้างอิง', row.reference], ['สถานะ', row.status], [spec.date, day(row.date)]];
        for (const [label, value] of [...fields, ...row.details]) {
            pairs.append(element('div', 'wh-pair', element('dt', '', label), element('dd', '', value)));
        }
        dialog.replaceChildren(element('div', 'wh-dialog-head wh-' + key,
            element('span', 'wh-code', spec.label + ' · ' + spec.title), close), title, pairs);
        if (key === 'w5') dialog.append(element('p', '', 'หมดสต็อกเมื่อยอดไม่เกิน 0 · ใกล้หมดเมื่อมากกว่า 0 และต่ำกว่า 20 ตามหน่วยสินค้า'));
        dialog.dataset.row = key + ':' + row.id;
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
        sources = sources.filter(source => source !== key);
        if (filter === key) filter = 'all';
        if (dialog.dataset.row?.startsWith(key + ':')) closeDetail();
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
        if (paging) report.pageStatus = 'loading';
        else {
            report.status = 'loading';
            renderCard(key);
        }
        renderList();
        try {
            const result = await data.read(key, {
                state: host.state(), apiUrl: host.apiUrl, range: period, canLaunch, signal, offset
            });
            if (signal.aborted || !eligible().includes(key)) return;
            if (paging) {
                const combined = [...report.rows, ...result.rows];
                const unique = new Map(combined.map(row => [row.id, row]));
                if (report.total !== result.total || unique.size !== (result.nextOffset ?? result.total)) {
                    reports.set(key, { status: 'error' });
                    renderCard(key);
                    renderList();
                    return;
                }
                report.rows = [...unique.values()];
                report.nextOffset = result.nextOffset;
                report.pageStatus = null;
            } else {
                Object.assign(report, result, { status: 'ready', fetched: new Date() });
                renderCard(key);
                if (key === 'gr' && report.total > 0) return load('gr', 0);
            }
        } catch (error) {
            if (signal.aborted) return;
            if (error.name === 'AbortError') return sync();
            if (error.status === 401) {
                reset();
                host.reauthenticate();
                return;
            }
            if (error.status === 403) return dropSource(key);
            if (paging) {
                report.nextOffset = offset;
                report.pageStatus = 'error';
            } else {
                report.status = 'error';
                renderCard(key);
            }
        }
        renderList();
    }

    function refresh() {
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
        refresh();
    }

    function leave() {
        if (!view || view.hidden) return;
        batch?.abort();
        clearDetail();
        view.hidden = true;
        byId('main-launcher-view').hidden = false;
        reports.clear();
        sources = [];
        for (const node of view.querySelectorAll('#warehouse-cards, #warehouse-list, .wh-filters, #warehouse-coverage, #warehouse-period')) {
            node.replaceChildren();
        }
        if (history.state?.warehouse === navigationId) history.replaceState(null, '');
    }

    function reset() {
        if (!host) return;
        leave();
        entry.hidden = true;
        owner = null;
        days = 7;
        filter = 'all';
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
        if (renewed) denied.clear();
        owner = { identity, token: state.sessionToken };
        const keys = eligible();
        entry.hidden = !keys.length;
        if (!view.hidden && (renewed || keys.join() !== sources.join())) {
            if (dialog.open) closeDetail();
            refresh();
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
        byId('warehouse-refresh').addEventListener('click', refresh);
        for (const button of view.querySelectorAll('[data-days]')) {
            button.addEventListener('click', () => {
                days = Number(button.dataset.days);
                refresh();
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
