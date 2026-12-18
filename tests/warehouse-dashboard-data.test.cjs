'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { eligible, range, read, readToday, groupByVendor, formatVendorCopyText } = require('../js/warehouse-dashboard-data.js');

const apiUrl = 'https://fixture.invalid/functions/v1/auth-api';
const today = '2026-12-16';
const period = { from: '2026-12-10', to: today };
const canLaunch = (id, state) => state.active.includes(id);
function options(extra = {}) {
    return {
        state: {
            identityId: 'demo', sessionToken: 'fixture', sessionEpoch: 1, sessionVersion: 3,
            sessionAuthorizationRevision: 'v1', active: ['app-gr', 'app-trd', 'app-w5'],
            currentPerms: {
                'app-gr': ['receiveGR'], 'app-akra': ['viewInventory'], 'app-trd': ['viewInventory']
            }
        },
        apiUrl, canLaunch, range: period, ...extra
    };
}

function stub(t, handler) {
    return t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.equal(init.credentials, 'omit');
        assert.equal(init.cache, 'no-store');
        assert.equal(init.redirect, 'error');
        assert.equal(url.includes('fixture?'), false);
        assert.equal(new URL(url).hostname, 'fixture.invalid');
        assert.equal(new URL(url).searchParams.has('token'), false);
        const obj = await handler(url, init);
        return obj instanceof Response ? obj : Response.json(obj);
    });
}

function gr(approvedBills, problemBills, bills = [], issue = '') {
    return {
        schemaVersion: 2, success: true, total: approvedBills, bills,
        filters: { dateFrom: period.from, dateTo: period.to, issue },
        summary: { approvedBills, problemBills, liftRounds: 1, unreviewedBills: 0, unknownLiftBills: 0, overallAvgLeadDays: null },
        dailyStats: [{ date: today, billCount: approvedBills }]
    };
}

function w5() {
    return { success: true, dashboard: {
        filters: { startDate: period.from, endDate: period.to }, total: 0,
        summary: { movementCount: 0, byType: { in: 0, out: 0, adjust: 0 } }, trends: [],
        inventory: { asOf: '2026-12-16T17:00:00Z', summary: { productCount: 5, zeroStockCount: 2, lowStockCount: 2 },
            products: [19, 0, 20, 1, -1].map((stock, i) => ({
                id: i + 1, name: 'สินค้า ' + i, stock, unit: i < 2 ? 'ถุง' : 'กล่อง'
            })) }
    } };
}

test('periods include today in Bangkok regardless of device timezone', () => {
    assert.deepEqual(range(7, new Date('2026-12-15T17:00:00Z')), period);
    assert.deepEqual(range(1, new Date('2026-12-16T16:59:59Z')), { from: today, to: today });
    assert.deepEqual(range(30, new Date('2026-01-01T17:00:00Z')), { from: '2025-12-04', to: '2026-01-02' });
    assert.throws(() => range(0), RangeError);
});

test('main launch, session and explicit matching grants precede every read including GR follow-ups', async t => {
    const fetch = stub(t, () => assert.fail('no API access'));
    const input = options();
    const { state } = input;
    assert.deepEqual(eligible(state, canLaunch), ['gr', 'trd', 'w5']);
    state.currentPerms['app-gr'] = ['approveGR'];
    state.currentPerms['app-w5'] = []; // Canonical denial overrides the alias.
    state.currentPerms['app-trd'] = ['manageInventory'];
    assert.deepEqual(eligible(state, canLaunch), ['gr']);
    for (const key of ['trd', 'w5', 'other']) await assert.rejects(read(key, input), { status: 403 });
    state.currentPerms['app-w5'] = ['viewInventory'];
    state.active = ['app-w5'];
    assert.deepEqual(eligible(state, canLaunch), ['w5']);
    await assert.rejects(read('gr', { ...input, offset: 0 }), { status: 403 });
    for (const change of [{ identityId: null }, { sessionToken: null }, { sessionVersion: 0 },
        { sessionAuthorizationRevision: '' }, { sessionRefreshPending: true }, { sessionRefreshFailed: true },
        { mustChangePassword: true }, { currentPerms: {} }]) {
        await assert.rejects(read('w5', options({ state: { ...state, ...change } })), { status: 403 });
    }
    for (const invalid of [{ offset: -1 }, { offset: null }, { range: { from: '2026-12-09', to: today } },
        { range: { from: '2026-02-30', to: today } }]) await assert.rejects(read('gr', options(invalid)));
    assert.equal(fetch.mock.callCount(), 0);
});

test('GR unfiltered counts use logical bills and shared lift rounds. Pages keep separate raw offsets', async t => {
    const bills = Array.from({ length: 21 }, (_, i) => ({
        grId: 'id' + i, grIds: ['w5-' + i, 'c2-' + i], grNumber: 'GR-' + i, poNumber: 'PO-' + i,
        vendor: 'ตัวอย่าง', ataDate: today, issueCodes: ['SHORT_DELIVERY'], issueNote: 'ขาด 1'
    }));
    const fetch = stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'gr-api'));
        assert.equal(init.method, 'POST');
        const { token, action, data } = JSON.parse(init.body);
        assert.equal(token, 'fixture');
        assert.equal(action, 'getGrDashboardAnalytics');
        assert.deepEqual([data.schemaVersion, data.dateFrom, data.dateTo, data.preset], [2, period.from, today, 'custom']);
        if (!data.issue) {
            assert.equal(data.limit, 1);
            const result = gr(27, 21, [bills[0]]);
            result.summary.unreviewedBills = 2;
            result.summary.unknownLiftBills = 1;
            return result;
        }
        assert.equal(data.issue, 'any');
        assert.equal(data.limit, 20);
        return gr(21, 21, bills.slice(data.offset, data.offset + data.limit), 'any');
    });
    const report = await read('gr', options());
    assert.equal(fetch.mock.callCount(), 1);
    assert.deepEqual(report.summary, { approvedBills: 27, problemBills: 21, liftRounds: 1,
        unreviewedBills: 2, unknownLiftBills: 1, overallAvgLeadDays: null });
    assert.deepEqual(report.trend.map(d => d.count), [0, 0, 0, 0, 0, 0, 27]);
    assert.deepEqual(report.rows, []);
    const first = await read('gr', options({ offset: 0 }));
    assert.equal(first.nextOffset, 20);
    assert.equal(first.total, 21);
    const last = await read('gr', options({ offset: first.nextOffset }));
    assert.equal(last.nextOffset, null);
    assert.deepEqual([...first.rows, ...last.rows].map(row => row.id), bills.map(b => b.grId));
    assert.equal(first.rows[0].status, 'ของไม่ครบ');
    assert.equal(first.rows[0].reference, 'GR-0');
    assert.deepEqual(first.rows[0].details, [['ใบสั่งซื้อ', 'PO-0'], ['หมายเหตุ', 'ขาด 1']]);
    assert.equal(fetch.mock.callCount(), 3);
});

test('duplicate source GR rows preserve paging progress while exposing a count mismatch to the view', async t => {
    const record = { grId: 'same', ataDate: today, issueCodes: ['DAMAGED'] };
    stub(t, () => gr(3, 3, [record, record], 'any'));
    const page = await read('gr', options({ offset: 0 }));
    assert.equal(page.rows.length, 1);
    assert.equal(page.total, 3);
    assert.equal(page.nextOffset, 2);
});

test('TRD uses Bangkok request dates and separates partial, zero, pending and cancelled lines', async t => {
    const row = { rawDate: '2026-12-09T17:00:00Z', itemName: 'เมล็ด', requestQty: 6, status: 'สั่งเบิก' };
    const items = [
        { id: 'A', rawDate: '2026-12-09T16:59:59Z', dispatchAt: today },
        { id: 'B', rawDate: '2026-12-16T17:00:00Z' },
        { id: 'C', status: 'สั่งเบิก' }, { id: 'C', status: 'กำลังจัดสินค้า' },
        { id: 'D', status: 'จัดส่งไม่ครบ', recheckQty: 0 },
        { id: 'E', status: 'ยกเลิกรายการ' },
        { id: 'F', status: 'จัดส่งแล้ว', receiveQty: 5.1234, recheckQty: null },
        { id: 'G', status: 'จัดส่งแล้ว', receiptReceivedAt: today, recheckQty: 0 },
        { id: 'H', status: 'รอตรวจรับ', rawDate: null, timestamp: '16-12-2569 / 19:10 น.', itemName: 'อื่น', receiveQty: 0 },
        { id: 'I', status: 'รับสินค้าแล้ว' },
        { id: 'J', status: 'สั่งเบิก' }
    ].map(entry => ({ ...row, ...entry }));
    const fetch = stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'trd-api?action=getInitialData&days=7'));
        assert.equal(init.headers.Authorization, 'Bearer fixture');
        assert.equal(init.body, undefined);
        return { status: 'success', items, products: [{ name: 'เมล็ด', unit: 'ถุง' }], totalItems: 999 };
    });
    const report = await read('trd', options());
    assert.deepEqual(report.summary, { requestCount: 8, unsent: 2, awaiting: 2, received: 3, exceptions: 2 });
    assert.deepEqual(report.trend.map(d => d.count), [7, 0, 0, 0, 0, 0, 1]);
    assert.deepEqual(report.rows.map(i => i.id), ['C', 'F', 'J', 'H']);
    assert.deepEqual(report.rows[1].details, [['จำนวนเบิก', '6 ถุง'], ['จำนวนจัดส่ง', '5.1234 ถุง'], ['จำนวนตรวจรับ', '—']]);
    assert.equal(report.rows[3].details[1][1], '0 ไม่ระบุหน่วย');
    assert.equal(fetch.mock.callCount(), 1);
});

test('W5 stock at 0, 1, 19 and 20 is current across movement ranges and distinct from historical units', async t => {
    const fetch = stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'akra-api'));
        assert.equal(init.headers.Authorization, 'Bearer fixture');
        const { action, filters } = JSON.parse(init.body);
        assert.equal(action, 'getDashboard');
        assert.equal(filters.offset, 0);
        assert.equal(filters.limit, 1);
        const data = w5();
        data.dashboard.filters = filters;
        if (filters.startDate !== today) {
            data.dashboard.total = data.dashboard.summary.movementCount = 14;
            data.dashboard.summary.byType = { in: 2, out: 9, adjust: 3 };
            data.dashboard.trends = [{ date: period.from, movementCount: 14 }];
        }
        return data;
    });
    const week = await read('w5', options());
    const day = await read('w5', options({ range: { from: today, to: today } }));
    assert.equal(day.summary.movementCount, 0);
    assert.deepEqual(week.rows, day.rows);
    assert.deepEqual(week.summary, { movementCount: 14, byType: { in: 2, out: 9, adjust: 3 }, zeroStockCount: 2, lowStockCount: 2 });
    assert.deepEqual(week.rows.map(r => r.id), ['2', '5', '1', '4']);
    assert.equal(day.rows[0].date, '2026-12-17');
    assert.equal(day.rows[0].reference, 'คงเหลือ 0 ถุง');
    assert.equal(day.rows.at(-1).reference, 'คงเหลือ 1 กล่อง');
    assert.equal(fetch.mock.callCount(), 2);
});

test('a malformed or incomplete response cannot become an empty or partial report', async t => {
    let response;
    stub(t, () => response);
    for (const [source, data] of [
        ['gr', { ...gr(1, 0), schemaVersion: 1 }], ['gr', { ...gr(1, 0), dailyStats: [] }],
        ['trd', { status: 'success', products: [], items: [{ id: 'bad-date' }] }],
        ['trd', { status: 'error', products: [], items: [] }],
        ['w5', { success: true, dashboard: {} }], ['w5', { success: false }]
    ]) {
        response = data;
        await assert.rejects(read(source, options()));
    }
    response = w5();
    response.dashboard.inventory.products.pop();
    await assert.rejects(read('w5', options()));
});

test('denied sources, expired sessions, forced password changes and outages stay distinguishable', async t => {
    let status, reason;
    stub(t, () => Response.json({ reason }, { status }));
    for (const [http, code, expected] of [
        [401, 'invalid_or_expired_token', 401], [403, 'permission_denied', 403],
        [403, 'mandatory_password_change_required', 401], [503, 'unavailable', 503]
    ]) {
        status = http;
        reason = code;
        await assert.rejects(read('gr', options()), { status: expected });
    }
});

test('a slower prior generation and a changed session cannot return protected rows', async t => {
    const responses = [];
    stub(t, () => new Promise(resolve => responses.push(resolve)));
    const controller = new AbortController();
    const stale = read('gr', options({ signal: controller.signal }));
    const next = read('gr', options());
    const revoked = options();
    const late = read('gr', revoked);
    responses[1](gr(2, 0));
    assert.equal((await next).summary.approvedBills, 2);
    controller.abort();
    revoked.state.sessionAuthorizationRevision = 'changed';
    responses[2](gr(7, 1));
    responses[0](gr(15, 1));
    await Promise.all([assert.rejects(stale, { name: 'AbortError' }), assert.rejects(late, { name: 'AbortError' })]);
});

const daily = () => options({ range: { from: today, to: today } });

function receivedPage(offset, total = 51) {
    const bills = Array.from({ length: Math.min(50, total - offset) }, (_, index) => {
        const id = offset + index;
        return {
            grId: 'gr' + id, grNumber: 'GR-' + id, vendor: 'ผู้ขาย', poNumber: 'PO-1',
            status: 'GR Completed', ataDate: today, itemCount: 2, items: [
                { id: 'item' + id, product: 'สินค้า', sku: 'A', grQty: 1.25, unit: 'กล่อง', locIn: 'W5' },
                { id: 'zero' + id, product: 'ไม่ได้รับ', grQty: 0 }
            ]
        };
    });
    const data = gr(total, 0, bills);
    data.filters.dateFrom = today;
    return data;
}

function movementsPage(offset, total = 51) {
    const data = w5(), d = data.dashboard;
    const end = Math.min(offset + 50, total);
    d.filters = { startDate: today, endDate: today };
    d.snapshotAt = today + 'T08:00:00.000000Z';
    d.snapshotToken = 'fixture-snapshot';
    d.total = d.summary.movementCount = total;
    d.summary.byType = { in: Math.ceil(total / 3), out: Math.ceil((total - 1) / 3), adjust: Math.floor(total / 3) };
    d.page = { limit: 50, offset, hasMore: end < total, nextOffset: end < total ? end : null };
    d.history = Array.from({ length: end - offset }, (_, i) => {
        const id = offset + i, type = ['in', 'out', 'adjust'][id % 3];
        return { id, productId: 3, productName: 'สินค้าเดิม', type, qty: type === 'adjust' ? 0 : 1,
            signedQty: [1, -1, 0][id % 3], unit: null, warehouse: 'W5', eventDate: today,
            eventAt: '2026-12-15T17:01:00Z', dateSource: 'recorded' };
    });
    return data;
}

test('today GR follows bill pages and keeps each positive physical item exactly once', async t => {
    const fetch = stub(t, (url, init) => {
        const { token, action, data } = JSON.parse(init.body);
        assert.equal(url, apiUrl.replace('auth-api', 'gr-api'));
        assert.deepEqual([token, action, data.limit, data.issue, data.dateFrom, data.dateTo],
            ['fixture', 'getGrDashboardAnalytics', 50, '', today, today]);
        const response = receivedPage(data.offset);
        if (!data.offset) {
            const bill = response.bills[0];
            bill.items.push({ id: 'extra', product: 'สินค้า', grQty: 4, unit: 'ห่อ', isExtra: true });
            bill.itemCount++;
        }
        return response;
    });
    const { rows } = await readToday('received', daily());
    assert.equal(fetch.mock.callCount(), 2);
    assert.equal(rows.length, 52);
    assert.deepEqual(rows.slice(0, 2).map(r => r.quantity), ['1.25 กล่อง', '4 ห่อ']);
    assert.match(rows[0].reference, /ผู้ขาย/);
    assert.match(rows[0].reference, /GR-0/);
    assert.equal(rows.at(-1).id, 'item50');
});

test('due today uses confirmed effective Pending GR only, not other lines on the same PO or forecast dates', async t => {
    const line = { status: 'Pending GR', expectedDate: '16/12/2026', vendor: 'ผู้ขาย', poNumber: 'PO-1',
        productName: 'สินค้า', poQty: 3, unit: 'ลัง', grQty: '' };
    const pendingPOs = [{}, { status: 'Pending Review' }, { status: 'Draft GR' }, { status: 'GR Completed' },
        { expectedDate: '', forecastDate: today }, { expectedDate: '15/12/2026' }, { expectedDate: '17/12/2026' },
        { expectedDate: '', confirmed: false }].map((row, i) => ({ ...line, id: i, ...row }));
    stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'gr-api'));
        assert.deepEqual(JSON.parse(init.body), { token: 'fixture', action: 'getInitialData', data: { includeCompleted: false } });
        return { success: true, grSchemaVersion: 2, pendingPOs };
    });
    const { rows } = await readToday('due', daily());
    assert.deepEqual(rows.map(r => [r.id, r.title, r.quantity, r.date]), [['0', 'สินค้า', '3 ลัง', today]]);
    assert.match(rows[0].reference, /PO-1/);
    assert.match(rows[0].reference, /ผู้ขาย/);
});

test('today W5 follows the snapshot pair, resolves current product units when unrecorded, and handles unitless products cleanly', async t => {
    const fetch = stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'akra-api'));
        assert.equal(init.headers.Authorization, 'Bearer fixture');
        const { token, action, filters } = JSON.parse(init.body);
        assert.deepEqual([token, action, filters.limit, filters.startDate, filters.endDate],
            ['fixture', 'getDashboard', 50, today, today]);
        const response = movementsPage(filters.offset);
        if (filters.offset === 0) {
            response.dashboard.history[3].unit = 'ลัง';
            response.dashboard.history[4].productId = 999;
        }
        assert.equal(filters.snapshotToken, filters.offset ? response.dashboard.snapshotToken : undefined);
        assert.equal(filters.snapshotAt, filters.offset ? response.dashboard.snapshotAt : undefined);
        return response;
    });
    const { rows } = await readToday('movements', daily());
    assert.equal(fetch.mock.callCount(), 2);
    assert.equal(rows.length, 51);
    assert.deepEqual(rows.slice(0, 3).map(r => r.status), ['รับเข้า', 'เบิกออก', 'ปรับยอด']);
    assert.equal(rows[1].quantity, '-1 กล่อง');
    assert.equal(rows[1].unitFallback, true);
    assert.deepEqual(rows[1].details.at(-1), ['ที่มาหน่วย', 'หน่วยปัจจุบันของสินค้า W5']);
    assert.equal(rows[2].quantity, '0 กล่อง');
    assert.equal(rows[3].quantity, '1 ลัง');
    assert.equal(rows[3].unitFallback, false);
    assert.equal(rows[4].quantity, '-1 ไม่ระบุหน่วย');
    assert.equal(rows[4].unitFallback, false);
    assert.match(rows[0].reference, /00:01/);
    assert.equal(rows.at(-1).id, '50');
    assert.equal(rows.at(-1).quantity, '0 กล่อง');
});

test('today empty results are distinct from malformed, duplicate, shifted or incomplete reports', async t => {
    const due = { success: true, grSchemaVersion: 2, pendingPOs: [] };
    let reply;
    stub(t, (url, init) => reply(JSON.parse(init.body)));
    for (const [mode, data] of [['received', receivedPage(0, 0)], ['movements', movementsPage(0, 0)], ['due', due]]) {
        reply = () => data;
        assert.deepEqual((await readToday(mode, daily())).rows, []);
    }
    const bad = [
        ['due', () => ({ ...due, pendingPOs: null })],
        ['due', () => ({ ...due, pendingPOs: [{ status: 'Pending GR', expectedDate: '31/02/2026' }] })],
        ['due', () => ({ ...due, pendingPOs: [{ status: 'Pending GR', expectedDate: '16/12/2026', grQty: 1 }] })],
        ['received', ({ data }) => receivedPage(data.offset, data.offset ? 52 : 51)],
        ['received', () => receivedPage(0)],
        ['movements', ({ filters }) => {
            const d = movementsPage(filters.offset);
            if (filters.offset) d.dashboard.snapshotToken = 'drift';
            return d;
        }]
    ];
    for (const change of [d => d.bills.pop(), d => { d.bills[0].ataDate = period.from; },
        d => { d.bills[0].items[0].id = 'item1'; }, d => { d.bills[0].items[0].grQty = null; }]) {
        const d = receivedPage(0);
        change(d);
        bad.push(['received', () => d]);
    }
    for (const change of [d => { d.history[0].eventDate = period.from; }, d => { d.history[0].id = 1; },
        d => { d.history[0].type = 'missing'; }, d => { d.page.nextOffset = 0; }, d => { d.history = []; },
        d => { d.summary.byType.in++; }]) {
        const d = movementsPage(0, 3);
        change(d.dashboard);
        bad.push(['movements', () => d]);
    }
    for (const [mode, handler] of bad) {
        reply = handler;
        await assert.rejects(readToday(mode, daily()), /invalid_warehouse_report/);
    }
});

test('Returnitem summary gates on app-damage permission, counts Pending QC / Damaged / Open Claims, and rejects malformed replies', async t => {
    const input = options();
    input.state.active = ['app-gr', 'app-damage'];
    input.state.currentPerms = { 'app-gr': ['receiveGR'], 'app-ret': ['QC_RET'] };
    assert.deepEqual(eligible(input.state, canLaunch), ['gr', 'damage']);
    input.state.currentPerms['app-damage'] = []; // Canonical denial overrides app-ret alias
    assert.deepEqual(eligible(input.state, canLaunch), ['gr']);
    await assert.rejects(read('damage', input), { status: 403 });

    input.state.currentPerms['app-damage'] = ['QC_RET', 'WH_CLM'];
    let reply = {
        status: 'success',
        data: {
            returns: [
                { id: 'r1', status: 'รอ QC', name: 'ผงโกโก้', sku: 'SKU-1', qty: 2, unit: 'กล่อง', dateStr: '16/12/2026' },
                { id: 'r2', status: 'PENDING', name: 'นมข้น', sku: 'SKU-2', qty: 1, unit: 'ลัง', dateStr: today },
                { id: 'r3', status: 'ตัดรอบแล้ว', name: 'เสร็จแล้ว', sku: 'SKU-3', qty: 1 }
            ],
            claims: [
                { id: 'c1', whStatus: 'ยังไม่รับ', name: 'แก้วแตก', sku: 'SKU-4', qty: 3, reportDate: '16/12/2026' },
                { id: 'c2', whStatus: 'รับเข้าคลังแล้ว', status: 'อยู่คลังพักสินค้า / รอพิจารณา', name: 'ฝาแตก', sku: 'SKU-5', qty: 1 }
            ],
            claimDetailsLoaded: false,
            claimStockCount: 4,
            claimBills: [
                { id: 'b1', claimBillNo: 'CLM-101', vendor: 'ผู้ขาย A', status: 'ส่งเคลมแล้ว', createdAt: today },
                { id: 'b2', claimBillNo: 'CLM-100', vendor: 'ผู้ขาย B', status: 'ปิดงานแล้ว' },
                { id: 'b3', claimBillNo: 'CLM-099', vendor: 'ผู้ขาย C', status: 'ยกเลิก' }
            ]
        }
    };
    const fetch = stub(t, (url, init) => {
        assert.equal(url, apiUrl.replace('auth-api', 'returnitem-api'));
        assert.equal(init.method, 'POST');
        assert.equal(init.headers.Authorization, 'Bearer fixture');
        const body = JSON.parse(init.body);
        assert.deepEqual(body, { action: 'getInitialData', limit: 300, includeClaimDetails: false, token: 'fixture' });
        return reply;
    });
    const report = await read('damage', input);
    assert.equal(fetch.mock.callCount(), 1);
    assert.deepEqual(report.summary, { totalOpen: 9, pendingQC: 2, damagedWaitingClaim: 6, openClaims: 1 });
    assert.equal(report.rows.length, 5);

    reply = { status: 'error', data: null };
    await assert.rejects(read('damage', input), /invalid_warehouse_report/);
});

test('today checks access before fetching and rejects late or denied continuation without exposing earlier pages', async t => {
    const params = daily();
    let next;
    const fetch = stub(t, (url, init) => {
        const { data } = JSON.parse(init.body);
        if (!data.offset) return receivedPage(0);
        return next();
    });
    for (const mode of ['received', 'due', 'movements']) {
        const input = daily();
        input.state.currentPerms = {};
        await assert.rejects(readToday(mode, input), { status: 403 });
    }
    await assert.rejects(readToday('received', options()));
    await assert.rejects(readToday('other', daily()));
    assert.equal(fetch.mock.callCount(), 0);
    next = () => Response.json({}, { status: 403 });
    await assert.rejects(readToday('received', params), { status: 403 });
    next = () => { params.state.sessionEpoch++; return receivedPage(50); };
    await assert.rejects(readToday('received', params), { name: 'AbortError' });
    assert.equal(fetch.mock.callCount(), 4);
});

test('groupByVendor groups multi-bill receipts and due lines cleanly per vendor without merging units', () => {
    const grouped = groupByVendor([
        { id: '1', title: 'แป้งบัวแดง', vendor: 'UFM', billNumber: 'GR-2', quantity: '5 ถุง' },
        { id: '2', title: 'ออคิดจืด', vendor: ' ออคิด ', billNumber: 'GR-1', quantity: '2 ลัง' },
        { id: '3', title: 'สินค้าไม่ระบุผู้ขาย', vendor: '', billNumber: 'GR-3', quantity: '1 ชิ้น' },
        { id: '4', title: 'ออคิดเค็ม', vendor: 'ออคิด', billNumber: 'GR-4', quantity: '3 กล่อง' },
        { id: '5', title: 'ออคิดจืด', vendor: 'ออคิด', billNumber: 'GR-1', quantity: '1 ลัง' }
    ]);
    assert.deepEqual(grouped.map(g => g.vendor), ['ออคิด', 'UFM', 'ไม่ระบุผู้ขาย']);
    assert.deepEqual(grouped[1].items.map(i => i.title), ['แป้งบัวแดง']);
    assert.deepEqual(grouped[0].bills, ['GR-1', 'GR-4']);
    assert.deepEqual(grouped[0].items.map(i => [i.title, i.quantity]), [
        ['ออคิดจืด', '2 ลัง'],
        ['ออคิดเค็ม', '3 กล่อง'],
        ['ออคิดจืด', '1 ลัง']
    ]);
    assert.deepEqual(grouped[2].items.map(i => i.title), ['สินค้าไม่ระบุผู้ขาย']);
});

test('formatVendorCopyText produces clean copy-ready Vendor bulleted text with and without quantities', () => {
    const groups = groupByVendor([
        { id: '1', title: 'แป้งบัวแดง', vendor: 'UFM', billNumber: 'GR-2', quantity: '5 ถุง' },
        { id: '2', title: 'ออคิดจืด', vendor: 'ออคิด', billNumber: 'GR-1', quantity: '2 ลัง' },
        { id: '3', title: 'ออคิดเค็ม', vendor: 'ออคิด', billNumber: 'GR-1', quantity: '3 กล่อง' }
    ]);
    assert.equal(formatVendorCopyText(groups, { heading: 'รับเข้าแล้ว', dateLabel: '16 ธ.ค. 2026' }), [
        'รับเข้าแล้ว (16 ธ.ค. 2026) · 2 Vendor · 3 รายการ',
        '',
        'ออคิด',
        '- ออคิดจืด · 2 ลัง',
        '- ออคิดเค็ม · 3 กล่อง',
        '',
        'UFM',
        '- แป้งบัวแดง · 5 ถุง'
    ].join('\n'));
    assert.equal(formatVendorCopyText([groups[0]], { includeQuantity: false }), [
        'ออคิด',
        '- ออคิดจืด',
        '- ออคิดเค็ม'
    ].join('\n'));
});

test('received receipts carry bill receiver into details, groupByVendor and copy text, including Vendor-only summary', async t => {
    const fetch = stub(t, () => {
        const res = receivedPage(0, 2);
        res.bills[0].vendor = 'ออคิด';
        res.bills[0].receiver = ' เอี้ยง ';
        res.bills[0].items = [
            { id: 'i1', product: 'ออคิดจืด', sku: 'OR-1', grQty: 2, unit: 'ลัง', locIn: 'W5' },
            { id: 'i2', product: 'ออคิดเค็ม', sku: 'OR-2', grQty: 3, unit: 'กล่อง', locIn: 'C2' }
        ];
        res.bills[0].itemCount = 2;
        res.bills[1].vendor = 'UFM';
        res.bills[1].receiver = '';
        res.bills[1].items = [
            { id: 'i3', product: 'แป้งบัวแดง', sku: 'UF-1', grQty: 5, unit: 'ถุง', locIn: 'W5' }
        ];
        res.bills[1].itemCount = 1;
        return res;
    });
    const { rows } = await readToday('received', daily());
    assert.equal(fetch.mock.callCount(), 1);
    assert.equal(rows[0].receiver, 'เอี้ยง');
    assert.deepEqual(rows[0].details.find(([k]) => k === 'ผู้รับลงสินค้า'), ['ผู้รับลงสินค้า', 'เอี้ยง']);
    assert.equal(rows[2].receiver, '');
    assert.deepEqual(rows[2].details.find(([k]) => k === 'ผู้รับลงสินค้า'), ['ผู้รับลงสินค้า', '—']);

    const groups = groupByVendor(rows);
    assert.deepEqual(groups.map(g => [g.vendor, g.receivers]), [['ออคิด', ['เอี้ยง']], ['UFM', []]]);
    assert.equal(formatVendorCopyText(groups, { heading: 'รับเข้าแล้ว', dateLabel: '16 ธ.ค. 2026', billCount: 2 }), [
        'รับเข้าแล้ว (16 ธ.ค. 2026) · 2 บิล · 2 Vendor · 3 รายการ',
        '',
        'ออคิด · ผู้รับลงสินค้า : เอี้ยง',
        '- ออคิดจืด · 2 ลัง',
        '- ออคิดเค็ม · 3 กล่อง',
        '',
        'UFM',
        '- แป้งบัวแดง · 5 ถุง'
    ].join('\n'));
    assert.equal(formatVendorCopyText(groups, { heading: 'รับเข้าแล้ว', dateLabel: '16 ธ.ค. 2026', billCount: 2, includeItems: false }), [
        'รับเข้าแล้ว (16 ธ.ค. 2026) · 2 บิล · 2 Vendor · 3 รายการ',
        '',
        '- ออคิด · ผู้รับลงสินค้า : เอี้ยง · 1 บิล (GR-0) · 2 รายการ',
        '- UFM · 1 บิล (GR-1) · 1 รายการ'
    ].join('\n'));
});

test('today W5 movements extract requester/actor cleanly and resolve current product unit when missing', async t => {
    stub(t, () => {
        const res = movementsPage(0, 2);
        res.dashboard.history[0].user = ' เอี้ยง ';
        res.dashboard.history[1].user = '';
        return res;
    });
    const { rows } = await readToday('movements', daily());
    assert.equal(rows.length, 2);
    assert.equal(rows[0].actor, 'เอี้ยง');
    assert.equal(rows[0].movementType, 'in');
    assert.equal(rows[0].quantity, '1 กล่อง');
    assert.equal(rows[0].unitFallback, true);
    assert.deepEqual(rows[0].details[0], ['ผู้ทำรายการ', 'เอี้ยง']);
    assert.equal(rows[1].actor, '');
    assert.equal(rows[1].movementType, 'out');
    assert.equal(rows[1].quantity, '-1 กล่อง');
    assert.deepEqual(rows[1].details[0], ['ผู้ทำรายการ', 'ไม่ระบุผู้ทำรายการ']);
});
