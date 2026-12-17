'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { eligible, range, read } = require('../js/warehouse-dashboard-data.js');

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
