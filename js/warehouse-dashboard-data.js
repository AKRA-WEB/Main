/* Read-only adapters for Main. Authentication and data access are enforced again by each Edge handler. */
(function (root) {
    'use strict';

    const apps = { gr: 'app-gr', trd: 'app-trd', w5: 'app-w5', damage: 'app-damage' };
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
            const grants = state.currentPerms?.[app]
                ?? (key === 'w5' ? state.currentPerms?.['app-akra'] : key === 'damage' ? state.currentPerms?.['app-ret'] : null);
            if (!Array.isArray(grants) || !canLaunch(app, state)) return false;
            if (key === 'gr') return grants.includes('receiveGR') || grants.includes('approveGR');
            if (key === 'damage') return grants.length > 0;
            return grants.includes('viewInventory');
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

    function returnsAndClaims(payload, period) {
        requireValid(payload.status === 'success' && payload.data && typeof payload.data === 'object'
            && Array.isArray(payload.data.returns) && Array.isArray(payload.data.claims)
            && Array.isArray(payload.data.claimBills));
        const d = payload.data;
        const ST_HOLDING = 'อยู่คลังพักสินค้า / รอพิจารณา';
        const fallbackDate = period.to;
        const parseDate = value => {
            if (typeof value !== 'string') return fallbackDate;
            const trimmed = value.trim();
            if (validDay(trimmed)) return trimmed;
            if (trimmed.includes('T') && Number.isFinite(Date.parse(trimmed))) return bangkok.format(new Date(trimmed));
            const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (match) {
                const year = Number(match[3]);
                const iso = (year > 2500 ? year - 543 : year) + '-' + match[2].padStart(2, '0') + '-' + match[1].padStart(2, '0');
                if (validDay(iso)) return iso;
            }
            return fallbackDate;
        };
        const pendingReturns = d.returns.filter(r => r && (r.status === 'รอ QC' || r.status === 'PENDING'));
        const waitingClaims = d.claims.filter(c => c && (c.whStatus === 'ยังไม่รับ' || c.status === ST_HOLDING));
        const stockCount = d.claimDetailsLoaded === false
            ? count(Number(d.claimStockCount || 0))
            : Array.isArray(d.claimStock)
                ? d.claimStock.filter(item => Number(item?.availableQty || 0) > 0).length
                : 0;
        const openClaimBills = d.claimBills.filter(b => b && b.status !== 'ปิดงานแล้ว' && b.status !== 'ยกเลิก');
        const pendingQC = pendingReturns.length;
        const damagedWaitingClaim = waitingClaims.length + stockCount;
        const openClaims = openClaimBills.length;
        const totalOpen = pendingQC + damagedWaitingClaim + openClaims;
        const rows = [];
        const seen = new Set();
        for (const r of pendingReturns) {
            const id = 'ret:' + sourceId(r.id);
            if (seen.has(id)) continue;
            seen.add(id);
            rows.push({
                id,
                date: parseDate(r.dateStr),
                title: String(r.name || r.sku || 'สินค้ารับคืน'),
                reference: String(r.billNo && r.billNo !== '-' ? r.billNo : r.sku || id),
                status: 'รอตรวจ QC',
                tone: 'warning',
                details: [
                    ['SKU', String(r.sku || '—')],
                    ['จำนวน', String(r.qty ?? '—') + ' ' + String(r.unit || 'ชิ้น')],
                    ['แหล่งที่มา', String(r.source || '—')]
                ]
            });
        }
        for (const c of waitingClaims) {
            const id = 'clm:' + sourceId(c.id);
            if (seen.has(id)) continue;
            seen.add(id);
            rows.push({
                id,
                date: parseDate(c.reportDate),
                title: String(c.name || c.sku || 'สินค้าชำรุดรอเคลม'),
                reference: String(c.vendor || c.sku || id),
                status: c.whStatus === 'ยังไม่รับ' ? 'รอคลังรับของ' : 'รอพิจารณา',
                tone: 'danger',
                details: [
                    ['SKU', String(c.sku || '—')],
                    ['จำนวน', String(c.qty ?? '—') + ' ' + String(c.unit || 'ชิ้น')],
                    ['คลัง', String(c.whLocation || '—')]
                ]
            });
        }
        for (const b of openClaimBills) {
            const id = 'bill:' + sourceId(b.id || b.claimBillNo);
            if (seen.has(id)) continue;
            seen.add(id);
            rows.push({
                id,
                date: parseDate(b.createdAt || b.billDate),
                title: String(b.vendor || b.claimBillNo || 'ใบเคลม'),
                reference: String(b.claimBillNo || id),
                status: String(b.status || 'เปิดอยู่'),
                tone: 'info',
                details: [
                    ['เลขใบเคลม', String(b.claimBillNo || '—')],
                    ['สถานะ', String(b.status || '—')]
                ]
            });
        }
        rows.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
        return {
            summary: { totalOpen, pendingQC, damagedWaitingClaim, openClaims },
            trend: [],
            rows,
            total: totalOpen
        };
    }

    const pageSize = 50;

    function request(key, token, period, days, offset, mode, snapshot) {
        if (key === 'trd') return {
            path: 'trd-api?action=getInitialData&days=' + days,
            options: { headers: { Authorization: 'Bearer ' + token } }, parse: transfers
        };
        const headers = { 'Content-Type': 'application/json' };
        if (key === 'damage') {
            headers.Authorization = 'Bearer ' + token;
            return {
                path: 'returnitem-api',
                parse: returnsAndClaims,
                options: {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ action: 'getInitialData', limit: 300, includeClaimDetails: false, token })
                }
            };
        }
        if (key === 'w5') {
            headers.Authorization = 'Bearer ' + token;
            const filters = { startDate: period.from, endDate: period.to, offset: offset ?? 0, limit: mode ? pageSize : 1, ...snapshot };
            return { path: 'akra-api', parse: inventory,
                options: { method: 'POST', headers, body: JSON.stringify({ action: 'getDashboard', filters, token }) } };
        }
        if (mode === 'due') return {
            path: 'gr-api', options: { method: 'POST', headers,
                body: JSON.stringify({ action: 'getInitialData', data: { includeCompleted: false }, token }) }
        };
        const issues = !mode && offset !== undefined;
        const data = { schemaVersion: 2, preset: 'custom', dateFrom: period.from, dateTo: period.to,
            issue: issues ? 'any' : '', offset: offset ?? 0, limit: mode ? pageSize : issues ? 20 : 1 };
        return { path: 'gr-api', parse: receipts,
            options: { method: 'POST', headers, body: JSON.stringify({ action: 'getGrDashboardAnalytics', data, token }) } };
    }

    function openReader(key, { state, canLaunch, apiUrl, range: period, signal, offset }, mode) {
        if (!eligible(state, canLaunch).includes(key)) throw Object.assign(new Error('permission_denied'), { status: 403 });
        requireValid(/\/auth-api$/.test(apiUrl) && validDay(period.from) && validDay(period.to));
        const days = (Date.parse(period.to) - Date.parse(period.from)) / dayMs + 1;
        requireValid(periods.includes(days) && (offset === undefined || (key === 'gr' && Number.isSafeInteger(offset) && offset >= 0)));

        const { sessionToken, identityId, sessionEpoch, sessionVersion, sessionAuthorizationRevision } = state;
        const timeout = AbortSignal.timeout(25000);
        const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
        function checkSession() {
            active.throwIfAborted();
            if (state.sessionToken !== sessionToken || state.identityId !== identityId || state.sessionEpoch !== sessionEpoch
                || state.sessionVersion !== sessionVersion || state.sessionAuthorizationRevision !== sessionAuthorizationRevision
                || !eligible(state, canLaunch).includes(key)) throw new DOMException('stale_session', 'AbortError');
        }
        return async (pageOffset = offset, snapshot) => {
            checkSession();
            const { path, options, parse } = request(key, sessionToken, period, days, pageOffset, mode, snapshot);
            const response = await root.fetch(apiUrl.replace(/auth-api$/, path), {
                ...options, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: active
            });
            const payload = await response.json().catch(() => null);
            checkSession();
            if (!response.ok) {
                const passwordChange = (payload?.reason || payload?.error || payload?.message) === 'mandatory_password_change_required';
                throw Object.assign(new Error('warehouse_read_failed'), { status: passwordChange ? 401 : response.status });
            }
            requireValid(payload && typeof payload === 'object');
            return mode ? payload : parse(payload, period, pageOffset);
        };
    }

    async function read(key, options) {
        return openReader(key, options)();
    }

    function quantity(value, unit) {
        requireValid(Number.isFinite(value));
        return value.toLocaleString('th-TH', { maximumFractionDigits: 10 }) + ' ' + (unit?.trim() || 'ไม่ระบุหน่วย');
    }

    function uniqueId(seen, id) {
        const key = sourceId(id);
        requireValid(!seen.has(key));
        seen.add(key);
        return key;
    }

    function pendingRows(data, date) {
        requireValid(data.success === true && data.grSchemaVersion === 2 && Array.isArray(data.pendingPOs));
        const rows = [], seen = new Set();
        // GR resolves item vs PO delivery dates and effective status before returning DD/MM/YYYY.
        for (const item of data.pendingPOs) {
            requireValid(typeof item.status === 'string' && item.status);
            if (item.status !== 'Pending GR' || item.expectedDate === '') continue;
            requireValid(typeof item.expectedDate === 'string');
            const expected = item.expectedDate.split('/').reverse().join('-');
            requireValid(validDay(expected));
            if (expected !== date) continue;
            requireValid(item.grQty == null || item.grQty === '' || item.grQty === 0);
            const id = uniqueId(seen, item.id);
            const title = item.productName || item.product;
            requireValid(typeof title === 'string' && title.trim() && Number.isFinite(item.poQty) && item.poQty >= 0);
            const vendor = String(item.vendor || '').trim().replace(/\s+/g, ' ') || 'ไม่ระบุผู้ขาย';
            const billNumber = String(item.poNumber || 'ไม่ระบุเลข PO');
            const location = String(item.warehouse || '').trim();
            rows.push({ id, date, title, status: 'รอรับ', tone: 'warning', quantity: quantity(item.poQty, item.unit),
                vendor, billNumber, location,
                reference: vendor + ' · ' + billNumber,
                details: [['ผู้ขาย', vendor], ['รหัสสินค้า', item.sku || '—'], ['คลังปลายทาง', item.warehouse || '—']] });
        }
        return rows;
    }

    function appendReceipt(rows, bill, date, seen) {
        requireValid(bill.status === 'GR Completed' && (bill.ataDate || bill.grDate) === date
            && Array.isArray(bill.items) && bill.items.length === bill.itemCount);
        const receiver = String(bill.receiver || '').trim().replace(/\s+/g, ' ');
        for (const item of bill.items) {
            const id = uniqueId(seen, item.id);
            requireValid(Number.isFinite(item.grQty) && item.grQty >= 0);
            if (!item.grQty) continue;
            requireValid(typeof item.product === 'string' && item.product.trim());
            const vendor = String(bill.vendor || '').trim().replace(/\s+/g, ' ') || 'ไม่ระบุผู้ขาย';
            const billNumber = String(bill.grNumber || bill.grId);
            const location = String(item.locIn || '').trim();
            rows.push({ id, date, title: item.product, status: 'รับแล้ว', tone: 'success',
                quantity: quantity(item.grQty, item.unit),
                vendor, billNumber, location, receiver,
                reference: vendor + ' · ' + billNumber,
                details: [['ผู้ขาย', vendor], ['ผู้รับลงสินค้า', receiver || '—'], ['รหัสสินค้า', item.sku || '—'], ['ใบสั่งซื้อ', bill.poNumber || '—'], ['จุดรับ', item.locIn || '—']] });
        }
    }

    const movementTime = new Intl.DateTimeFormat('th-TH', {
        timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const movementLabels = new Map([['in', 'รับเข้า'], ['out', 'เบิกออก'], ['adjust', 'ปรับยอด']]);

    function w5ProductUnits(report) {
        const units = new Map();
        for (const list of [report?.options?.products, report?.inventory?.products]) {
            if (!Array.isArray(list)) continue;
            for (const product of list) {
                if (product == null || product.id == null) continue;
                const key = String(product.id);
                const unit = typeof product.unit === 'string' ? product.unit.trim() : '';
                if (key && unit && !units.has(key)) units.set(key, unit);
            }
        }
        return units;
    }

    function movementRow(item, id, date, productUnits) {
        const time = new Date(item.eventAt);
        requireValid(item.warehouse === 'W5' && item.eventDate === date && Number.isFinite(time.getTime()) && bangkok.format(time) === date
            && movementLabels.has(item.type) && typeof item.productName === 'string' && item.productName.trim()
            && Number.isSafeInteger(item.qty) && item.signedQty === (item.type === 'out' ? -item.qty : item.qty));
        const actor = typeof item.user === 'string' ? item.user.trim().replace(/\s+/g, ' ') : '';
        const recordedUnit = typeof item.unit === 'string' ? item.unit.trim() : '';
        const fallbackUnit = !recordedUnit && item.productId != null ? (productUnits?.get(String(item.productId)) || '') : '';
        const resolvedUnit = recordedUnit || fallbackUnit;
        const unitFallback = !recordedUnit && Boolean(fallbackUnit);
        const details = [['ผู้ทำรายการ', actor || 'ไม่ระบุผู้ทำรายการ'], ['รหัสสินค้า W5', String(item.productId ?? '—')], ['เลขรายการ', id]];
        if (unitFallback) details.push(['ที่มาหน่วย', 'หน่วยปัจจุบันของสินค้า W5']);
        return { id, date, title: item.productName, status: movementLabels.get(item.type),
            tone: item.type === 'in' ? 'success' : 'info', quantity: quantity(item.signedQty, resolvedUnit),
            actor, movementType: item.type, unitFallback,
            reference: movementTime.format(time) + ' น.' + (item.dateSource === 'createdAtFallback' ? ' · เวลาบันทึก' : ''),
            details };
    }

    async function readToday(mode, options) {
        requireValid(['received', 'due', 'movements'].includes(mode) && options.range.from === options.range.to);
        const w5 = mode === 'movements', date = options.range.from;
        const load = openReader(w5 ? 'w5' : 'gr', options, mode);
        if (mode === 'due') return { rows: pendingRows(await load(), date) };

        const rows = [], seen = new Set(), itemIds = new Set();
        const counts = { in: 0, out: 0, adjust: 0 };
        let total, snapshot, productUnits = null;
        do {
            const offset = seen.size;
            const data = await load(offset, snapshot);
            const report = w5 ? data.dashboard : data;
            requireValid(data.success === true && report && (total === undefined || report.total === total));
            total = count(report.total);
            const entries = w5 ? report.history : report.bills;
            requireValid(Array.isArray(entries) && entries.length === Math.min(pageSize, total - offset));
            if (w5) {
                const { filters, page, snapshotAt, snapshotToken } = report;
                const next = offset + entries.length;
                requireValid(filters?.startDate === date && filters.endDate === date && report.summary?.movementCount === total
                    && page?.offset === offset && page.limit === pageSize && page.hasMore === (next < total)
                    && page.nextOffset === (next < total ? next : null) && Number.isFinite(Date.parse(snapshotAt))
                    && typeof snapshotToken === 'string' && snapshotToken
                    && (!snapshot || (snapshot.snapshotToken === snapshotToken && snapshot.snapshotAt === snapshotAt)));
                snapshot = { snapshotAt, snapshotToken };
                if (!productUnits) productUnits = w5ProductUnits(report);
                for (const item of entries) {
                    rows.push(movementRow(item, uniqueId(seen, item.id), date, productUnits));
                    counts[item.type]++;
                }
                if (next === total) requireValid(Object.keys(counts).every(type => counts[type] === report.summary.byType?.[type]));
            } else {
                receipts(data, options.range);
                for (const bill of entries) {
                    uniqueId(seen, bill.grId);
                    appendReceipt(rows, bill, date, itemIds);
                }
            }
        } while (seen.size < total);
        return { rows };
    }

    function groupByVendor(rows) {
        const unknown = 'ไม่ระบุผู้ขาย';
        const map = new Map();
        for (const row of (Array.isArray(rows) ? rows : [])) {
            const raw = typeof row?.vendor === 'string' ? row.vendor.trim().replace(/\s+/g, ' ') : '';
            const vendor = raw || unknown;
            let group = map.get(vendor);
            if (!group) {
                group = { vendor, bills: [], _billSet: new Set(), receivers: [], _receiverSet: new Set(), items: [] };
                map.set(vendor, group);
            }
            const bill = typeof row?.billNumber === 'string' ? row.billNumber.trim() : '';
            if (bill && !group._billSet.has(bill)) {
                group._billSet.add(bill);
                group.bills.push(bill);
            }
            const receiver = typeof row?.receiver === 'string' ? row.receiver.trim().replace(/\s+/g, ' ') : '';
            if (receiver && !group._receiverSet.has(receiver)) {
                group._receiverSet.add(receiver);
                group.receivers.push(receiver);
            }
            group.items.push(row);
        }
        return Array.from(map.values(), ({ vendor, bills, receivers, items }) => ({ vendor, bills, receivers, items }))
            .sort((a, b) => {
                if (a.vendor === unknown && b.vendor !== unknown) return 1;
                if (b.vendor === unknown && a.vendor !== unknown) return -1;
                return a.vendor.localeCompare(b.vendor, 'th');
            });
    }

    function formatVendorCopyText(groups, options = {}) {
        const list = Array.isArray(groups) ? groups : [];
        const includeQuantity = options.includeQuantity !== false;
        const includeItems = options.includeItems !== false;
        const billCount = options.billCount;
        const lines = [];
        if (options.heading) {
            const itemCount = list.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0);
            const datePart = options.dateLabel ? ' (' + options.dateLabel + ')' : '';
            const billSummary = Number.isSafeInteger(billCount) && billCount > 0 ? ' · ' + billCount.toLocaleString('th-TH') + ' บิล' : '';
            lines.push(options.heading + datePart + billSummary + ' · ' + list.length.toLocaleString('th-TH') + ' Vendor · ' + itemCount.toLocaleString('th-TH') + ' รายการ');
        }
        for (const group of list) {
            const receivers = Array.isArray(group.receivers) ? group.receivers.filter(Boolean) : [];
            const receiverPart = receivers.length ? ' · ผู้รับลงสินค้า : ' + receivers.join(', ') : '';
            const vendorName = String(group.vendor || 'ไม่ระบุผู้ขาย');
            if (!includeItems) {
                if (lines.length === 1 && options.heading) lines.push('');
                const bills = Array.isArray(group.bills) ? group.bills.filter(Boolean) : [];
                const billPart = bills.length ? ' · ' + bills.length.toLocaleString('th-TH') + ' บิล (' + bills.join(', ') + ')' : '';
                const countPart = ' · ' + (Array.isArray(group.items) ? group.items.length : 0).toLocaleString('th-TH') + ' รายการ';
                lines.push('- ' + vendorName + receiverPart + billPart + countPart);
                continue;
            }
            if (lines.length) lines.push('');
            lines.push(vendorName + receiverPart);
            for (const item of (Array.isArray(group.items) ? group.items : [])) {
                const title = String(item?.title || '').trim();
                const qty = includeQuantity && item?.quantity ? ' · ' + item.quantity : '';
                lines.push('- ' + title + qty);
            }
        }
        return lines.join('\n');
    }

    function createCache(ttlMs = 60000) {
        const store = new Map();
        let activeOwner = '';
        function setOwner(ownerKey) {
            const next = String(ownerKey || '');
            if (next !== activeOwner) {
                store.clear();
                activeOwner = next;
            }
        }
        function get(key, now = Date.now()) {
            if (!activeOwner) return null;
            const entry = store.get(key);
            if (!entry) return null;
            return { value: entry.value, fresh: (now - entry.cachedAt) < ttlMs, cachedAt: entry.cachedAt };
        }
        function set(key, value, now = Date.now()) {
            if (!activeOwner) return;
            store.set(key, { value, cachedAt: now });
        }
        function deleteByPrefix(prefix) {
            for (const key of store.keys()) {
                if (key.startsWith(prefix)) store.delete(key);
            }
        }
        function clear() {
            store.clear();
        }
        return Object.freeze({ setOwner, get, set, deleteByPrefix, clear });
    }

    const api = Object.freeze({ eligible, range, read, readToday, groupByVendor, formatVendorCopyText, createCache });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WarehouseDashboardData = api;
})(globalThis);
