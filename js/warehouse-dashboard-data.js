/* Read-only adapters for Main. Authentication and data access are enforced again by each Edge handler. */
(function (root) {
    'use strict';

    const apps = { gr: 'app-gr', trd: 'app-trd', w5: 'app-w5' };
    const periods = [1, 7, 30];
    const bangkok = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const dayMs = 86400000;

    function eligible(state, canLaunch) {
        if (!state?.sessionToken || !state.identityId || !state.sessionAuthorizationRevision
            || !Number.isSafeInteger(state.sessionVersion) || state.sessionVersion < 1
            || state.mustChangePassword || state.sessionRefreshPending || state.sessionRefreshFailed
            || root.AkraSessionExpiry?.isExpired(state.sessionToken) || typeof canLaunch !== 'function') return [];
        return Object.keys(apps).filter(key => {
            const app = apps[key];
            const grants = state.currentPerms?.[app] ?? (key === 'w5' ? state.currentPerms?.['app-akra'] : null);
            return Array.isArray(grants) && canLaunch(app, state) && (key === 'gr'
                ? grants.includes('receiveGR') || grants.includes('approveGR')
                : grants.includes('viewInventory'));
        });
    }

    function isoDay(ms) {
        return new Date(ms).toISOString().slice(0, 10);
    }

    function range(days, now = new Date()) {
        if (!periods.includes(days)) throw new RangeError('invalid_period');
        const to = bangkok.format(now);
        return { from: isoDay(Date.parse(to) - (days - 1) * dayMs), to };
    }

    function requireValid(ok) {
        if (!ok) throw new Error('invalid_warehouse_report');
    }

    function validDay(value) {
        return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
            && Number.isFinite(Date.parse(value)) && isoDay(Date.parse(value)) === value;
    }

    function count(value) {
        requireValid(Number.isSafeInteger(value) && value >= 0);
        return value;
    }

    function sourceId(id) {
        requireValid((typeof id === 'string' && id.trim()) || Number.isSafeInteger(id));
        return String(id);
    }

    function trend(points, field, period, total) {
        const days = new Map();
        let sum = 0;
        requireValid(Array.isArray(points));
        for (const point of points) {
            requireValid(validDay(point.date) && point.date >= period.from && point.date <= period.to && !days.has(point.date));
            sum += count(point[field]);
            days.set(point.date, point[field]);
        }
        requireValid(sum === total);
        const values = [];
        for (let ms = Date.parse(period.from); ms <= Date.parse(period.to); ms += dayMs) {
            const date = isoDay(ms);
            values.push({ date, count: days.get(date) || 0 });
        }
        return values;
    }

    const issueNames = new Map(Object.entries({
        SHORT_DELIVERY: 'ของไม่ครบ', BACKORDER: 'ค้างส่ง', DAMAGED: 'พบสินค้าเสียหาย',
        BILL_CORRECTION: 'แก้บิล', RETURNED: 'ตีกลับ', NO_PO: 'ไม่มี PO'
    }));

    function receipts(data, period, offset) {
        const issues = offset !== undefined;
        requireValid(data.success === true && data.schemaVersion === 2 && data.filters?.dateFrom === period.from
            && data.filters.dateTo === period.to && data.filters.issue === (issues ? 'any' : '')
            && Array.isArray(data.bills) && data.summary?.approvedBills === count(data.total));
        const { approvedBills, problemBills, liftRounds, overallAvgLeadDays, unknownLiftBills, unreviewedBills } = data.summary;
        requireValid(count(problemBills) <= approvedBills && (overallAvgLeadDays === null
            || (Number.isFinite(overallAvgLeadDays) && overallAvgLeadDays >= 0)));
        const summary = { approvedBills, problemBills, liftRounds: count(liftRounds), overallAvgLeadDays,
            unknownLiftBills: count(unknownLiftBills), unreviewedBills: count(unreviewedBills) };
        const result = { summary, trend: trend(data.dailyStats, 'billCount', period, approvedBills),
            rows: [], total: problemBills, nextOffset: null };
        if (!issues) return result;

        // Offset counts raw rows. A repeated logical receipt must not shift later pages.
        const next = offset + data.bills.length;
        requireValid(approvedBills === problemBills && next <= data.total && (next === data.total || next > offset));
        const seen = new Set();
        for (const bill of data.bills) {
            const id = sourceId(bill.grId);
            if (seen.has(id)) continue;
            seen.add(id);
            const date = bill.ataDate || bill.grDate;
            requireValid(validDay(date) && date >= period.from && date <= period.to
                && Array.isArray(bill.issueCodes) && bill.issueCodes.length > 0);
            const status = bill.issueCodes.map(code => issueNames.get(code) || 'ปัญหาอื่น').join(' · ');
            result.rows.push({ id, date, title: String(bill.vendor || 'ไม่ระบุผู้ขาย'),
                reference: String(bill.grNumber || id), status, tone: 'danger',
                details: [['ใบสั่งซื้อ', String(bill.poNumber || '—')], ['หมายเหตุ', String(bill.issueNote || '—')]] });
        }
        result.nextOffset = next < data.total ? next : null;
        return result;
    }

    function requestDay(item) {
        for (const value of [item.rawDate, item.timestamp, item.date]) {
            if (typeof value !== 'string') continue;
            if (validDay(value)) return value;
            if (value.includes('T') && Number.isFinite(Date.parse(value))) return bangkok.format(new Date(value));
            // Older TRD labels use DD-MM-YYYY / HH:mm น. in local time, sometimes Buddhist year.
            const match = value.trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s*\/|$)/);
            if (!match) continue;
            const year = Number(match[3]);
            const date = (year > 2500 ? year - 543 : year) + '-' + match[2].padStart(2, '0') + '-' + match[1].padStart(2, '0');
            if (validDay(date)) return date;
        }
        throw new Error('invalid_request_date');
    }

    const exceptions = new Set(['จัดส่งไม่ครบ', 'สินค้าหมด', 'ยกเลิกรายการ', 'ยกเลิก']);

    function transfers(data, period) {
        requireValid(data.status === 'success' && Array.isArray(data.items) && Array.isArray(data.products));
        const units = new Map();
        for (const product of data.products) {
            const name = (product.name || product.itemName || '').trim();
            if (name && !units.has(name)) units.set(name, product.unit?.trim());
        }
        const summary = { requestCount: 0, unsent: 0, awaiting: 0, received: 0, exceptions: 0 };
        const rows = [], daily = new Map();
        const items = new Map(data.items.map(item => [sourceId(item.id), item]));
        for (const [id, item] of items) {
            const date = requestDay(item);
            if (date < period.from || date > period.to) continue;
            const { status, itemName, requestQty, receiveQty, recheckQty } = item;
            requireValid(typeof status === 'string' && status && typeof itemName === 'string' && itemName.trim());
            daily.set(date, (daily.get(date) || 0) + 1);
            summary.requestCount++;
            // The TRD dashboard treats a confirmed zero as receipt evidence. Exceptions may overlap.
            const received = item.recheckAt || item.recheckBy || item.receiptReceivedAt
                || status === 'รับสินค้าแล้ว' || (status === 'จัดส่งไม่ครบ' && recheckQty != null);
            const unsent = status === 'สั่งเบิก' || status === 'กำลังจัดสินค้า';
            const awaiting = status === 'รอตรวจรับ' || (status === 'จัดส่งแล้ว' && !received);
            if (received) summary.received++;
            if (exceptions.has(status)) summary.exceptions++;
            if (unsent) summary.unsent++;
            if (awaiting) summary.awaiting++;
            if (!unsent && !awaiting) continue;
            const unit = units.get(itemName.trim()) || 'ไม่ระบุหน่วย';
            const qty = value => {
                if (value == null || value === '') return '—';
                requireValid(Number.isFinite(value));
                return value.toLocaleString('th-TH', { maximumFractionDigits: 4 }) + ' ' + unit;
            };
            rows.push({ id, date, title: itemName, reference: id, tone: 'warning',
                status: awaiting ? 'รอตรวจรับ' : status === 'สั่งเบิก' ? 'รอจัดสินค้า' : status,
                details: [['จำนวนเบิก', qty(requestQty)], ['จำนวนจัดส่ง', qty(receiveQty)], ['จำนวนตรวจรับ', qty(recheckQty)]] });
        }
        rows.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
        const points = Array.from(daily, ([date, count]) => ({ date, count }));
        return { summary, trend: trend(points, 'count', period, summary.requestCount), rows, total: rows.length };
    }

    function inventory(data, period) {
        const report = data.dashboard;
        requireValid(data.success === true && report?.filters?.startDate === period.from && report.filters.endDate === period.to);
        const { movementCount, byType } = report.summary;
        requireValid(count(movementCount) === report.total && count(byType.in) + count(byType.out) + count(byType.adjust) === movementCount);
        const { products, asOf, summary: stock } = report.inventory;
        requireValid(Array.isArray(products) && products.length === stock.productCount && Number.isFinite(Date.parse(asOf)));
        const date = bangkok.format(new Date(asOf));
        const rows = [], seen = new Set();
        let zero = 0;
        for (const item of products) {
            const id = sourceId(item.id);
            requireValid(!seen.has(id) && Number.isSafeInteger(item.stock) && typeof item.name === 'string' && item.name.trim());
            seen.add(id);
            if (item.stock >= 20) continue;
            const out = item.stock <= 0;
            if (out) zero++;
            const balance = item.stock.toLocaleString('th-TH') + ' ' + (item.unit || 'ไม่ระบุหน่วย');
            rows.push({ id, date, title: item.name, reference: 'คงเหลือ ' + balance,
                status: out ? 'หมดสต็อก' : 'ใกล้หมด', tone: out ? 'danger' : 'warning',
                details: [['รหัสสินค้า W5', id], ['คงเหลือ', balance]] });
        }
        requireValid(stock.zeroStockCount === zero && stock.lowStockCount === rows.length - zero);
        rows.sort((a, b) => a.tone.localeCompare(b.tone) || a.title.localeCompare(b.title, 'th') || a.id.localeCompare(b.id));
        const summary = { movementCount, byType, zeroStockCount: zero, lowStockCount: rows.length - zero };
        return { summary, trend: trend(report.trends, 'movementCount', period, movementCount), rows, total: rows.length, asOf };
    }

    function request(key, token, period, days, offset) {
        if (key === 'trd') return {
            path: 'trd-api?action=getInitialData&days=' + days,
            options: { headers: { Authorization: 'Bearer ' + token } }, parse: transfers
        };
        const headers = { 'Content-Type': 'application/json' };
        if (key === 'w5') {
            headers.Authorization = 'Bearer ' + token;
            const filters = { startDate: period.from, endDate: period.to, offset: 0, limit: 1 };
            return { path: 'akra-api', parse: inventory,
                options: { method: 'POST', headers, body: JSON.stringify({ action: 'getDashboard', filters, token }) } };
        }
        const issues = offset !== undefined;
        const data = { schemaVersion: 2, preset: 'custom', dateFrom: period.from, dateTo: period.to,
            issue: issues ? 'any' : '', offset: offset ?? 0, limit: issues ? 20 : 1 };
        return { path: 'gr-api', parse: receipts,
            options: { method: 'POST', headers, body: JSON.stringify({ action: 'getGrDashboardAnalytics', data, token }) } };
    }

    async function read(key, { state, canLaunch, apiUrl, range: period, signal, offset }) {
        if (!eligible(state, canLaunch).includes(key)) throw Object.assign(new Error('permission_denied'), { status: 403 });
        requireValid(/\/auth-api$/.test(apiUrl) && validDay(period.from) && validDay(period.to));
        const days = (Date.parse(period.to) - Date.parse(period.from)) / dayMs + 1;
        requireValid(periods.includes(days) && (offset === undefined || (key === 'gr' && Number.isSafeInteger(offset) && offset >= 0)));

        const { sessionToken, identityId, sessionEpoch, sessionVersion, sessionAuthorizationRevision } = state;
        const { path, options, parse } = request(key, sessionToken, period, days, offset);
        const timeout = AbortSignal.timeout(25000);
        const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
        active.throwIfAborted();
        const response = await root.fetch(apiUrl.replace(/auth-api$/, path), {
            ...options, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: active
        });
        const payload = await response.json().catch(() => null);
        active.throwIfAborted();
        if (state.sessionToken !== sessionToken || state.identityId !== identityId || state.sessionEpoch !== sessionEpoch
            || state.sessionVersion !== sessionVersion || state.sessionAuthorizationRevision !== sessionAuthorizationRevision
            || !eligible(state, canLaunch).includes(key)) throw new DOMException('stale_session', 'AbortError');
        if (!response.ok) {
            const passwordChange = (payload?.reason || payload?.error || payload?.message) === 'mandatory_password_change_required';
            throw Object.assign(new Error('warehouse_read_failed'), { status: passwordChange ? 401 : response.status });
        }
        requireValid(payload && typeof payload === 'object');
        return parse(payload, period, offset);
    }

    const api = Object.freeze({ eligible, range, read });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WarehouseDashboardData = api;
})(globalThis);
