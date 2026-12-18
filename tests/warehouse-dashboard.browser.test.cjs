// Uses local Chrome and playwright-core. All requests terminate in this fixture.
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright-core');

const root = path.resolve(__dirname, '..');
const origin = 'https://warehouse.invalid';
const grants = {'app-gr':['receiveGR'], 'app-trd':['viewInventory'], 'app-akra':['viewInventory']};
const moduleNames = {gr:'GR', trd:'TRDAKRA', w5:'AKRA'};
const today = '2026-12-16';
const now = '2026-12-16T09:30:00Z';
const report = '#warehouse-dashboard';

function account({perms = grants, disabled, changePassword = false, id = 'fixture'} = {}) {
  const appConfig = Object.entries(moduleNames).map(([key, name]) => ({
    id:'app-' + key, name, roles:['WAREHOUSE', 'ADMIN'], isActive:key !== disabled, url:origin + '/' + name + '/', icon:'package'
  }));
  const user = {
    id, name:'พนักงานทดสอบ', roles:['ADMIN'], apps:appConfig.filter(a => a.isActive).map(a => a.id),
    identityId:id === 'fixture' ? '10000000-0000-4000-8000-000000000011' : '10000000-0000-4000-8000-000000000012',
    sessionId:'10000000-0000-4000-8000-000000000021', tokenVersion:2, sessionVersion:1,
    authorizationRevision:'fixture', exp:4102444800, mustChangePassword:changePassword, perms,
    permissionCatalog:{...grants,'app-w5':['viewInventory']}
  };
  const token = ['fixture', Buffer.from(JSON.stringify(user)).toString('base64url'), 'invalid'].join('.');
  return {status:'success', token, user, appConfig};
}

function receipt(filters, {problems = 2, approved = Math.max(5, problems)} = {}) {
  const issues = filters.issue === 'any';
  const total = issues ? problems : approved;
  const bills = Array.from({length:total}, (_, i) => ({
    grId:'bill-'+i, grIds:i ? ['gr-'+i] : ['part-a','part-b'], grNumber:'GR-TEST-'+(101+i), poNumber:'PO-'+(1+i),
    ataDate:today, grDate:today, status:'GR Completed', itemCount:0, items:[],
    vendor:'ผู้ขายจำลอง '+(101+i), issueCodes:i < problems ? ['DAMAGED'] : [],
    issueNote:i < problems ? 'กล่องชำรุด' : '', liftRounds:1, liftUsed:true, batchId:'same-round'
  }));
  const offset = filters.offset || 0;
  return {
    success:true, schemaVersion:2, filters:{...filters, dateFrom:filters.dateFrom || '2026-12-10', dateTo:filters.dateTo || today},
    total, bills:bills.slice(offset,offset + (filters.limit || 50)), dailyStats:total?[{date:today,billCount:total,itemCount:total,totalCrates:0}]:[],
    summary:{approvedBills:total, problemBills:problems, liftRounds:total ? 1 : 0, overallAvgLeadDays:total ? 2.5 : null,
      unreviewedBills:0, unknownLiftBills:0, leadtimeSamples:total},
    vendorBreakdown:[], receivers:[], warehouses:[], issues:[]
  };
}

function transfers() {
  const items = [
    ['ข้าวสาร','รอตรวจรับ','2026-12-15T17:00:00Z',5,null],
    ['แป้งขนมปัง','สั่งเบิก','2026-12-15T16:59:59Z',null,null],
    ['นมสด','จัดส่งไม่ครบ', now,3,0],
    ['ใบชา','จัดส่งแล้ว',now,5,null],
    ['รายการวันก่อน','สั่งเบิก','2026-10-01T09:00:00Z',null,null]
  ].map(([itemName,status,rawDate,receiveQty,recheckQty], i) => ({
    id:'TRD-'+i, itemName, status, rawDate, timestamp:rawDate, requestQty:5, receiveQty, recheckQty,
    dispatchTimestamp:receiveQty === null ? null : now, requestedBy:'ทีมตัวอย่าง'
  }));
  return {status:'success', items, products:items.map(item => ({name:item.itemName,unit:'ถุง'})), totalItems:999};
}

function warehouse(filters, movementCount = 9, todayEmpty = true) {
  const products = [0,1,19,20].map((stock,i) => ({
    id:i+1, name:['กล่องเค้ก','ถ้วยกระดาษ','กระดาษรองอบ','ถุงหิ้ว'][i], stock, unit:i%2 ? 'แพ็ก' : 'ใบ'
  }));
  const isTodayFeed = filters?.limit === 50 && todayEmpty;
  const total = isTodayFeed ? 0 : movementCount;
  return {success:true, dashboard:{
    filters, total, snapshotAt:now, snapshotToken:isTodayFeed ? 'fixture-empty' : undefined,
    options:{products,users:[],range:{firstDate:today,lastDate:today}}, productSummary:[],
    page:{offset:filters?.offset || 0,limit:filters?.limit || 50,hasMore:false,nextOffset:null}, history:[],
    summary:{movementCount:total, productCount:total ? 2 : 0, userCount:total ? 1 : 0,
      byType:total ? {in:5,out:3,adjust:1} : {in:0,out:0,adjust:0}},
    trends:total ? [{date:today,movementCount:total,inCount:5,outCount:3,adjustCount:1}] : [],
    inventory:{asOf:now, products, summary:{productCount:4,zeroStockCount:1,lowStockCount:2,byUnit:[]}}
  }};
}

function todayReply(api, body) {
  if (api === 'gr' && body.action === 'getInitialData') {
    const pendingPOs = [
      ['เนยจืด','16/12/2026','Pending GR'], ['แป้งเค้ก','17/12/2026','Pending GR'],
      ['นมข้น','15/12/2026','Pending GR'], ['ผลไม้','16/12/2026','Pending Review'],
      ['น้ำเชื่อม','','Pending GR'], ['วิปครีม','16/12/2026','Draft GR']
    ].map(([productName,expectedDate,status],i) => ({
      id:'line-'+i, poId:'po-'+i, poNumber:'PO-DAILY-'+i, vendor:'ร้านตัวอย่าง', expectedDate,
      status, productName, sku:'SKU-'+i, poQty:6, grQty:'', unit:'ลัง'
    }));
    return {json:{success:true,grSchemaVersion:2,pendingPOs}};
  }
  if (api === 'gr' && body.data.limit === 50) {
    const {dateFrom,dateTo,issue} = body.data;
    assert.deepEqual([dateFrom,dateTo,issue],[today,today,'']);
    const json = receipt(body.data,{problems:0,approved:1});
    Object.assign(json.bills[0],{status:'GR Completed',itemCount:2,items:[
      {id:'line-a',sku:'CF-01',product:'ผงโกโก้',grQty:12,unit:'กล่อง',locIn:'W5'},
      {id:'line-b',sku:'CF-02',product:'กาแฟคั่วบด',grQty:8,unit:'ถุง',locIn:'C2'}
    ]});
    json.dailyStats[0].itemCount = 2;
    return {json};
  }
  if (api === 'akra' && body.filters.limit === 50) {
    const {startDate,endDate,offset} = body.filters;
    assert.deepEqual([startDate,endDate,offset],[today,today,0]);
    const json = warehouse(body.filters,3,false);
    const d = json.dashboard;
    d.summary.byType = {in:1,out:1,adjust:1};
    Object.assign(d.trends[0],{inCount:1,outCount:1,adjustCount:1});
    d.page = {offset,limit:50,hasMore:false,nextOffset:null};
    d.snapshotToken = 'fixture-page';
    d.history = [
      ['กล่องเค้ก','out',7,'เอี้ยง'],['กระดาษรองอบ','in',3,'บอย'],['กล่องเค้ก','adjust',2,'เอี้ยง']
    ].map(([productName,type,qty,user],i) => ({
      id:3-i, productId:i===1?3:1, productName, eventDate:today, eventAt:today+'T0'+(8-i)+':15:00Z',
      type, qty, signedQty:type==='out'?-qty:qty, user, warehouse:'W5', unit:null, unitSource:'unknown'
    }));
    return {json};
  }
}

function responseFor(api, body) {
  if (api === 'gr') return receipt(body.data);
  if (api === 'trd') return transfers();
  if (api === 'akra') return warehouse(body.filters);
  throw new Error('Unknown API');
}

async function launch() {
  return chromium.launch({channel:'chrome', args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
}

async function fixture(t, options = {}) {
  const context = await browser.newContext({serviceWorkers:'block', locale:'th-TH', timezoneId:'Asia/Bangkok',
    viewport:{width:options.width || 1366, height:900}});
  const rig = {context, session:account(options), calls:[], errors:[], reply:options.reply};
  t.after(async () => {
    await context.close();
    assert.deepEqual(rig.errors,[]);
  });
  const page = rig.page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date(now));
  page.on('pageerror', error => rig.errors.push(error.name+': '+error.message.slice(0,130)));
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) rig.errors.push(message.text().slice(0,120));
  });
  // No request leaves the browser. The only network outcomes are fixture responses and aborts.
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    const headers = {'access-control-allow-origin':origin, 'access-control-allow-headers':'authorization, content-type',
      'access-control-allow-methods':'GET, POST, OPTIONS', 'cache-control':'no-store'};
    try {
      if (req.method() === 'OPTIONS') return await route.fulfill({status:204, headers});
      const endpoint = url.pathname.match(/\/functions\/v1\/(auth|push|gr|akra|trd)-api$/);
      if (endpoint) {
        const api = endpoint[1];
        const body = req.postData() ? JSON.parse(req.postData()) : Object.fromEntries(url.searchParams);
        const action = body.action;
        rig.calls.push({api,action});

        let json, status = 200;
        if (api === 'push' && action === 'status') json = {success:true,data:{configured:false}};
        else if (api === 'auth') {
          if (action === 'refreshSession' && rig.expired) { status = 401; json = {status:'error',reason:'invalid_or_expired_token'}; }
          else if (['login','refreshSession','renewSession'].includes(action)) json = rig.session;
          else if (action === 'verifyToken') json = {valid:true,user:rig.session.user};
          else if (['getLineAccountStatus','log','logoutSession'].includes(action)) json = {status:'success',linked:false};
          else throw new Error('Unexpected auth action '+action);
        } else {
          if (api==='gr') assert.ok(body.token===rig.session.token);
          else assert.ok(req.headers().authorization==='Bearer '+rig.session.token);
          if (api==='gr' && action==='getInitialData') assert.deepEqual(body.data,{includeCompleted:false});
          else assert.equal(action, {gr:'getGrDashboardAnalytics',trd:'getInitialData',akra:'getDashboard'}[api]);
          const reply = await rig.reply?.(api,body);
          if (reply?.abort) return await route.abort(reply.abort);
          json = reply?.json ?? responseFor(api,body);
          status = reply?.status || 200;
        }

        return await route.fulfill({status, headers, json});
      }

      if (url.origin === origin && url.pathname.startsWith('/Main/')) {
        const relative = url.pathname.slice(6) || 'index.html';
        if (relative === 'version.json' && rig.update) return await route.fulfill({json:{version:'20991231.01'}});
        assert.match(relative,/^(?:assets\/|js\/|css\/)?[\w./-]+$/);
        const file = path.resolve(root,relative);
        assert.ok(file.startsWith(root+path.sep));
        return await route.fulfill({path:file,headers});
      }
      if (url.origin === origin && Object.values(moduleNames).includes(url.pathname.split('/')[1])) {
        return await route.fulfill({contentType:'text/html',body:'<title>Child route fixture</title>'});
      }
      if (['stylesheet','font','image','script'].includes(req.resourceType())) {
        return await route.fulfill({contentType:req.resourceType() === 'script' ? 'application/javascript':'text/css',body:''});
      }
      throw new Error('Unmatched '+req.resourceType()+' request');
    } catch (e) {
      if (!page.isClosed()) rig.errors.push(e.message.slice(0,140));
      await route.abort().catch(() => {});
    }
  });
  await page.goto(origin+'/Main/');
  return rig;
}

async function login(rig) {
  const {page,session} = rig;
  const prior = rig.calls.length;
  await page.fill('#username-input',session.user.id);
  await page.fill('#password-input','fixture-only');
  await page.click('#login-btn');
  await page.locator('#app-grid button').first().waitFor();
  assert.ok(rig.calls.slice(prior).some(x => x.action==='login'));
  assert.deepEqual(rig.calls.slice(prior).filter(x => !['auth','push'].includes(x.api)),[]);
}

async function openDashboard(rig) {
  await login(rig);
  await rig.page.click('#warehouse-dashboard-btn');
  await rig.page.locator(report).waitFor();
}

const entry = '#warehouse-dashboard-btn';
const domain = rig => rig.calls.filter(({api}) => ['gr','trd','akra'].includes(api)).map(x => x.api);
const values = page => page.locator('.wh-metric').allInnerTexts();
async function ready(page) {
  await page.locator('[data-row^="gr:"]').first().waitFor();
  await page.locator('[data-card][aria-busy="true"]').first().waitFor({state:'hidden'});
}
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

test('Main loads all three summaries only on entry and supports keyboard and mobile details', async t => {
  const rig = await fixture(t);
  const {page} = rig;
  await login(rig);
  assert.equal(await page.locator('#app-grid button').count(),3);
  assert.equal(await page.getAttribute('#exec-btn','href'),'executive-dashboard.html');
  await page.focus(entry);
  await page.keyboard.press('Enter');
  await ready(page);
  assert.equal(await page.locator('#shell-module-frame').count(),0);
  await page.locator(todayList+' [role="status"]').waitFor();
  assert.deepEqual(domain(rig).sort(),['akra','gr','gr','gr','trd']);
  assert.equal(await page.getAttribute(todayToggle('received'),'aria-expanded'),'true');
  assert.deepEqual(await values(page),['5','4','9']);
  assert.deepEqual(await page.locator('.wh-stats dd').allInnerTexts(),
    ['2','1','2.5 วัน','1','2','1','1','5','3','1']);
  assert.match(await page.innerText('#warehouse-period'),/10.*16.*2026/);
  assert.equal(await page.locator('[data-row]').count(),5);
  await page.click('[data-more]');
  assert.equal(await page.locator('[data-row]').count(),8);
  for (const width of [1366,768,390,320]) {
    await page.setViewportSize({width,height:850});
    const overflow = await page.evaluate(() => {
      const clipped = [...document.querySelectorAll('#warehouse-dashboard button, .wh-stats dt, .wh-name, .wh-label h3')]
        .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth+1).map(el => el.textContent.trim());
      return {scroll:document.documentElement.scrollWidth>innerWidth,clipped};
    });
    assert.deepEqual(overflow,{scroll:false,clipped:[]},'width '+width);
  }
  await page.click('[data-card="trd"] [data-source]');
  const first = page.locator('[data-row]').first();
  await first.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('#warehouse-dashboard dialog');
  await dialog.waitFor();
  assert.match(await dialog.innerText(),/แป้งขนมปัง/);
  assert.match(await dialog.innerText(),/5 ถุง/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.ok(await first.evaluate(node => node===document.activeElement));
  await page.waitForFunction(() => !history.state?.detail);
  await first.click();
  await page.goBack();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.locator('[data-row]').count(),3);
  await page.click('#warehouse-back');
  await page.locator(entry).waitFor();
  assert.equal(await page.locator('[data-card], [data-row]').count(),0);
  assert.equal(await page.locator('#app-grid button').count(),3);
});

test('new range wins over late replies, and empty W5 history keeps stock with separate units', async t => {
  const slow = Promise.withResolvers();
  const rig = await fixture(t,{reply:async (api,body) => {
    if (api==='trd' && body.days==='30') {
      await slow.promise;
    }
    if (api==='akra' && body.filters.startDate===today) return {json:warehouse(body.filters,0)};
  }});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  await Promise.all([
    page.waitForRequest(req => new URL(req.url()).searchParams.get('days')==='30'),
    page.click('[data-days="30"]')
  ]);
  await page.locator('[data-card="w5"] .wh-metric').waitFor();
  assert.equal(await page.locator('[data-card="trd"] .wh-metric').count(),0);
  await page.click('[data-days="1"]');
  await ready(page);
  slow.resolve();
  await page.click('.wh-filters [data-source="w5"]');
  const list = await page.innerText('#warehouse-list');
  assert.match(list,/0 ใบ/);
  assert.match(list,/1 แพ็ก/);
  assert.match(list,/19 ใบ/);
  assert.doesNotMatch(list,/20 แพ็ก/);
  assert.deepEqual(await values(page),['5','3','0']);
  assert.match(await page.innerText('#warehouse-period'),/วันนี้/);
  await page.click('.wh-filters [data-source="trd"]');
  assert.match(await page.innerText('#warehouse-list'),/ข้าวสาร/);
  assert.doesNotMatch(await page.innerText('#warehouse-list'),/แป้งขนมปัง|รายการวันก่อน/);
});

test('launcher eligibility requires an active app, current session and explicit read permission', async t => {
  for (const [options,expected] of [
    [{perms:{'app-gr':['approveGR'],'app-trd':['manageInventory']}},['gr','gr','gr']],
    [{perms:{'app-akra':['viewInventory']}},['akra','akra']],
    [{disabled:'trd'},['akra','gr','gr','gr']],
    [{perms:{}},[]],
    [{changePassword:true},[]]
  ]) {
    const rig = await fixture(t,options);
    await login(rig);
    const {page} = rig;
    if (expected.length) {
      await page.click(entry);
      await page.locator('.wh-metric').first().waitFor();
      if (expected.includes('gr')) await ready(page);
      await page.locator(todayList+' [role="status"]').waitFor();
    } else {
      assert.ok(await page.isHidden(entry));
    }
    assert.deepEqual(domain(rig).sort(),expected);
    assert.equal(await page.locator('[data-card="trd"]').count(),0);
    await rig.context.close();
  }
});

test('one broken source is isolated, retry targets that source and a later denial clears its rows', async t => {
  let mode = 0;
  const rig = await fixture(t,{reply:api => {
    if (api==='trd') return [{json:{status:'success',items:null}},{abort:'timedout'},null,
      {status:403,json:{reason:'permission_denied'}}][mode++];
  }});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  const retry = page.locator('[data-retry="trd"]');
  await retry.waitFor();
  assert.deepEqual(await values(page),['5','9']);
  await retry.click();
  await retry.waitFor();
  await retry.click();
  await page.locator('[data-row^="trd:"]').first().waitFor();
  await page.locator(todayList+' [role="status"]').waitFor();
  assert.deepEqual(domain(rig).sort(),['akra','gr','gr','gr','trd','trd','trd']);
  await page.click('.wh-filters [data-source="trd"]');
  await page.click('#warehouse-refresh');
  await ready(page);
  await page.locator('[data-card="trd"]').waitFor({state:'detached'});
  assert.equal(await page.locator('[data-row^="trd:"], [data-source="trd"]').count(),0);
  assert.deepEqual(await values(page),['5','9']);
});

test('GR paging keeps logical bills ordered through a failed page and retry', async t => {
  let failed = false;
  const rig = await fixture(t,{reply:(api,body) => {
    if (api!=='gr') return;
    if (body.data.offset===20 && !failed) { failed=true; return {status:503,json:{}}; }
    return {json:receipt(body.data,{problems:22})};
  }});
  await openDashboard(rig);
  const {page} = rig;
  await ready(page);
  await page.click('.wh-filters [data-source="gr"]');
  for (let i=0;i<4;i++) await page.click('[data-more]');
  await page.locator('[data-retry="gr"]').waitFor();
  assert.equal(await page.locator('[data-row]').count(),20);
  await page.click('[data-retry="gr"]');
  await page.locator('[data-row]').nth(21).waitFor();
  assert.deepEqual(await page.locator('[data-row] .wh-name small').allInnerTexts(),
    Array.from({length:22},(_,i) => 'GR-TEST-'+(101+i)));
});

test('logout while a transfer is loading clears the view and cannot leak data into the next account', async t => {
  const held = Promise.withResolvers();
  const rig = await fixture(t,{reply:async api => { if(api==='trd') await held.promise; }});
  const {page} = rig;
  await openDashboard(rig);
  await page.locator('[data-row^="gr:"]').first().waitFor();
  await page.click('#logout-btn');
  await page.locator('#login-form').waitFor();
  assert.equal(await page.locator('[data-row],[data-card]').count(),0);
  rig.session = account({id:'next',perms:{'app-gr':['receiveGR']}});
  await openDashboard(rig);
  held.resolve();
  await ready(page);
  assert.deepEqual(await values(page),['5']);
  assert.doesNotMatch(await page.innerText(report),/ข้าวสาร|กล่องเค้ก/);
});

test('invalid device rechecks the session and retires all protected data', async t => {
  const rig = await fixture(t);
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  rig.expired = true;
  rig.reply = api => api==='gr' ? {status:401,json:{reason:'invalid_or_expired_token'}} : null;
  await page.click('#warehouse-refresh');
  await page.locator('#login-form').waitFor();
  assert.equal(await page.locator('[data-card],[data-row]').count(),0);
  assert.ok(rig.calls.some(c=>c.action==='refreshSession'));
});

test('specialist buttons navigate through the existing Main shell', async t => {
  for(const [key,module] of Object.entries(moduleNames)) {
    const rig = await fixture(t);
    const {page} = rig;
    await openDashboard(rig);
    await ready(page);
    await page.click('[data-module="'+key+'"]');
    const frame = page.locator('#shell-module-frame');
    await frame.waitFor({state:'attached'});
    const target = new URL(await frame.getAttribute('src'));
    assert.equal(target.pathname,'/'+module+'/');
    assert.equal(target.search,'?shell=1');
    assert.ok(await page.isHidden(report));
    await rig.context.close();
  }
});

test('duplicate GR identifiers fail closed until a coherent reload, without hiding other cards', async t => {
  const rig = await fixture(t,{reply:(api,body) => {
    if (api!=='gr' || body.data.issue!=='any') return;
    const json = receipt(body.data);
    json.bills[1].grId = json.bills[0].grId;
    return {json};
  }});
  await openDashboard(rig);
  const {page} = rig;
  await page.locator('[data-retry="gr"]').waitFor();
  await page.locator('[data-card][aria-busy="true"]').first().waitFor({state:'hidden'});
  assert.equal(await page.locator('[data-row^="gr:"]').count(),0);
  assert.deepEqual(await values(page),['4','9']);
  rig.reply = null;
  await page.click('[data-retry="gr"]');
  await ready(page);
  assert.equal(await page.locator('[data-row^="gr:"]').count(),2);
});

const todayList = '#warehouse-today-list';
const todayToggle = mode => '[data-today="'+mode+'"]';

test('product views auto-open compactly on entry for Bangkok today, even below a 30-day overview', async t => {
  const rig = await fixture(t,{reply:todayReply});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  const list = page.locator(todayList);
  const rows = list.locator('[data-row]');
  const received = page.locator(todayToggle('received'));
  await list.locator('[data-vendor-group]').first().waitFor();
  assert.equal(await received.getAttribute('aria-expanded'),'true');
  assert.equal(await rows.count(),0);
  assert.deepEqual(domain(rig).sort(),['akra','gr','gr','gr','trd']);
  await list.locator('[data-toggle-vendor-items]').click();
  await rows.nth(1).waitFor();
  assert.equal(await rows.count(),2);
  const cocoa = rows.filter({hasText:'ผงโกโก้'});
  assert.match(await cocoa.innerText(),/12\s*กล่อง/);
  assert.match(await rows.filter({hasText:'กาแฟคั่วบด'}).innerText(),/8\s*ถุง/);
  assert.deepEqual(domain(rig).slice(5),[]);
  await cocoa.click();
  const dialog = page.locator(report+' dialog');
  await dialog.waitFor();
  assert.match(await dialog.innerText(),/GR-TEST-101/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.ok(await cocoa.evaluate(node=>node===document.activeElement));
  await page.waitForFunction(() => !history.state?.detail);
  await page.click(todayToggle('due'));
  await rows.filter({hasText:'เนยจืด'}).waitFor();
  assert.equal(await rows.count(),1);
  assert.match(await list.innerText(),/6\s*ลัง/);
  assert.deepEqual(domain(rig).slice(5),['gr']);
  await page.click('[data-days="30"]');
  await ready(page);
  await rows.filter({hasText:'เนยจืด'}).waitFor();
  assert.equal(rig.calls.filter(c=>c.api==='gr' && c.action==='getInitialData').length,1);
  assert.match(await page.innerText('#warehouse-period'),/17 พ\.ย\. 2026/);
  assert.match(await page.innerText('#warehouse-today-date'),/16 ธ\.ค\. 2026/);
  await page.click(todayToggle('movements'));
  await rows.nth(2).waitFor();
  const movements = await list.innerText();
  for (const text of ['รับเข้า','เบิกออก','ปรับยอด','-7 ใบ','3 ใบ','2 ใบ','ใช้หน่วยสินค้าปัจจุบัน','เอี้ยง','บอย']) assert.ok(movements.includes(text));
  assert.equal(await rows.filter({hasText:'กล่องเค้ก'}).count(),2);
  assert.doesNotMatch(movements,/ไม่ระบุหน่วย/);
  const callsBeforeW5Filter = rig.calls.length;
  await list.locator('[data-w5-filter="out"]').click();
  assert.equal(await rows.count(), 1);
  assert.match(await rows.first().innerText(), /เอี้ยง[\s\S]*กล่องเค้ก/);
  assert.equal(rig.calls.length, callsBeforeW5Filter);
  await list.locator('[data-w5-filter="all"]').click();
  assert.equal(await rows.count(), 3);
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:820});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth>innerWidth),false);
    assert.ok(await rows.evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
  }
  await rows.filter({hasText:'เบิกออก'}).click();
  await dialog.waitFor();
  assert.match(await dialog.innerText(),/กล่องเค้ก/);
  assert.match(await dialog.innerText(),/ผู้ทำรายการ[\s\S]*เอี้ยง/);
  assert.match(await dialog.innerText(),/ที่มาหน่วย[\s\S]*หน่วยปัจจุบันของสินค้า W5/);
  assert.doesNotMatch(await dialog.innerText(),/ใกล้หมดเมื่อ/);
  await page.goBack();
  await dialog.waitFor({state:'hidden'});
  await page.click(todayToggle('movements'));
  assert.equal(await rows.count(),0);
  assert.deepEqual(await values(page),['5','4','9']);
});

test('a late GR delivery cannot replace a different product view, and retry stays scoped', async t => {
  const slow = Promise.withResolvers();
  let failOnce = true;
  const rig = await fixture(t,{reply:async (api,body) => {
    if (api==='gr' && body.data.limit===50) await slow.promise;
    if (api==='gr' && body.action==='getInitialData' && failOnce) {
      failOnce = false;
      return {status:503,json:{}};
    }
    return todayReply(api,body);
  }});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  await page.click(todayToggle('due'));
  await page.locator('[data-retry-today]').waitFor();
  assert.deepEqual(await values(page),['5','4','9']);
  await page.click('[data-retry-today]');
  const list = page.locator(todayList);
  await list.locator('[data-vendor-group="ร้านตัวอย่าง"]').waitFor();
  await list.locator('[data-toggle-vendor-items]').click();
  await list.getByText('เนยจืด',{exact:false}).first().waitFor();
  slow.resolve();
  await page.click(todayToggle('movements'));
  await list.locator('[data-row]').nth(2).waitFor();
  assert.doesNotMatch(await list.innerText(),/ผงโกโก้|เนยจืด/);
  assert.deepEqual(domain(rig).slice(5),['gr','gr','akra']);
});

test('empty daily results, expanding products and leaving Main keep no stale rows', async t => {
  let expanded = false;
  const rig = await fixture(t,{reply:(api,body) => {
    if (api!=='gr' || body.action!=='getInitialData') return;
    const reply = todayReply(api,body);
    const line = reply.json.pendingPOs[0];
    reply.json.pendingPOs = Array.from({length:expanded?11:0},(_,i) => ({
      ...line, id:'pending-'+i, productName:'สินค้า '+(i+1)
    }));
    return reply;
  }});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  await page.click(todayToggle('due'));
  const list = page.locator(todayList);
  await list.getByText(/ไม่มี.*รอรับ/).waitFor();
  assert.equal(await list.locator('[data-row]').count(),0);
  assert.equal(await page.locator('[data-retry-today]').count(),0);
  expanded = true;
  await page.click('#warehouse-refresh');
  await list.locator('[data-vendor-group]').first().waitFor();
  await list.locator('[data-toggle-vendor-items]').click();
  await list.getByRole('button',{name:'ดูสินค้าเพิ่มเติม'}).click();
  const rows = list.locator('[data-row]');
  assert.equal(await rows.count(),11);
  assert.ok(await rows.last().evaluate(node=>node===document.activeElement));
  await page.click('#logout-btn');
  await page.locator('#login-form').waitFor();
  assert.equal(await rows.count(),0);
  rig.session = account({id:'next',perms:{'app-trd':['viewInventory']}});
  await openDashboard(rig);
  await page.locator('[data-card="trd"] .wh-metric').waitFor();
  assert.ok(await page.isHidden('#warehouse-today'));
  assert.doesNotMatch(await page.innerText(report),/สินค้า 11/);
});

test('product controls respect grants, and a later server denial retires that source', async t => {
  const rig = await fixture(t,{perms:{'app-gr':['receiveGR'],'app-trd':['viewInventory']},reply:todayReply});
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  assert.ok(await page.isHidden(todayToggle('movements')));
  await page.click(todayToggle('due'));
  await page.locator(todayList+' [data-vendor-group]').first().waitFor();
  rig.reply = (api,body) => api==='gr' && body.action==='getInitialData'
    ? {status:403,json:{reason:'permission_denied'}} : todayReply(api,body);
  await page.click('#warehouse-refresh');
  await page.locator('[data-card="gr"]').waitFor({state:'detached'});
  await page.locator('[data-card="trd"] .wh-metric').waitFor();
  assert.ok(await page.isHidden(todayToggle('received')));
  assert.ok(await page.isHidden(todayToggle('due')));
  assert.equal(await page.locator(todayList+' [data-vendor-group]').count(),0);
  assert.equal(await page.locator(todayList+' [data-row]').count(),0);
  assert.doesNotMatch(await page.innerText(report),/เนยจืด/);
  assert.deepEqual(await values(page),['4']);
  assert.ok(!domain(rig).includes('akra'));
});

test('a newer version shows the Main update prompt and existing Executive access still verifies', async t => {
  const rig = await fixture(t);
  const {page} = rig;
  await openDashboard(rig);
  await ready(page);
  rig.update = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.locator('#avg-banner').waitFor();
  await page.click('#warehouse-refresh');
  await ready(page);
  assert.deepEqual(await values(page),['5','4','9']);
  await page.click('#warehouse-back');
  await page.locator(entry).waitFor();
  await page.goto(new URL(await page.getAttribute('#exec-btn','href'),page.url()).href);
  await page.locator('#executive-content').waitFor();
  assert.ok(rig.calls.some(c => c.action==='verifyToken'));
});

test('daily received and due views keep Vendor grouping across ดูสินค้าเพิ่มเติม and support easy copy-ready summary', async t => {
  const rig = await fixture(t, { reply: (api, body) => {
    if (api === 'gr' && body.action === 'getInitialData') {
      return { json: { success: true, grSchemaVersion: 2, pendingPOs: [
        { id: 'd1', poNumber: 'PO-901', vendor: 'ออคิด', expectedDate: '16/12/2026', status: 'Pending GR', productName: 'เนยออคิดก้อนใหญ่', sku: 'OR-9', warehouse: 'W5', poQty: 4, grQty: '', unit: 'ลัง' },
        { id: 'd2', poNumber: 'PO-902', vendor: 'UFM', expectedDate: '16/12/2026', status: 'Pending GR', productName: 'แป้งพัดโบก', sku: 'UF-9', warehouse: 'C2', poQty: 10, grQty: '', unit: 'ถุง' }
      ] } };
    }
    if (api === 'gr' && body.data?.limit === 50) {
      const json = receipt(body.data, { problems: 0, approved: 3 });
      json.bills = [
        { grId: 'gr-1', grNumber: 'GR-101', poNumber: 'PO-11', vendor: 'ออคิด', receiver: 'เอี้ยง', status: 'GR Completed', ataDate: today, itemCount: 8, items: [
          { id: 'r1', sku: 'OR-1', product: 'ออคิดจืด', grQty: 2, unit: 'ลัง', locIn: 'W5' },
          { id: 'r2', sku: 'OR-2', product: 'ออคิดเค็ม', grQty: 3, unit: 'กล่อง', locIn: 'C2' },
          { id: 'r3', sku: 'OR-3', product: 'ออคิดปอนด์จืด', grQty: 1, unit: 'ลัง', locIn: 'W5' },
          { id: 'r4', sku: 'OR-4', product: 'ออคิดปอนด์เค็ม', grQty: 4, unit: 'ลัง', locIn: 'W5' },
          { id: 'r5', sku: 'OR-5', product: 'วิปปิ้งครีมออคิด', grQty: 6, unit: 'กล่อง', locIn: 'C2' },
          { id: 'r6', sku: 'OR-6', product: 'นมข้นหวานออคิด', grQty: 5, unit: 'ลัง', locIn: 'W2' },
          { id: 'r7', sku: 'OR-7', product: 'นมข้นจืดออคิด', grQty: 8, unit: 'ลัง', locIn: 'W2' },
          { id: 'r8', sku: 'OR-8', product: 'ชีสแผ่นออคิด', grQty: 10, unit: 'แพ็ก', locIn: 'C1' }
        ] },
        { grId: 'gr-2', grNumber: 'GR-102', poNumber: 'PO-12', vendor: 'UFM', status: 'GR Completed', ataDate: today, itemCount: 3, items: [
          { id: 'r9', sku: 'UF-1', product: 'แป้งบัวแดง', grQty: 5, unit: 'ถุง', locIn: 'W5' },
          { id: 'r10', sku: 'UF-2', product: 'แป้งหงส์ขาว', grQty: 7, unit: 'ถุง', locIn: 'W5' },
          { id: 'r11', sku: 'UF-3', product: 'แป้งว่าว', grQty: 9, unit: 'ถุง', locIn: 'W5' }
        ] },
        { grId: 'gr-3', grNumber: 'GR-103', poNumber: 'PO-13', vendor: 'คิงมิลลิ่ง', receiver: 'สมชาย', status: 'GR Completed', ataDate: today, itemCount: 2, items: [
          { id: 'r12', sku: 'KM-1', product: 'แป้งมงกุฎม่วง', grQty: 12, unit: 'ลัง', locIn: 'W2' },
          { id: 'r13', sku: 'KM-2', product: 'แป้งมงกุฎเขียว', grQty: 15, unit: 'ลัง', locIn: 'W2' }
        ] }
      ];
      return { json };
    }
    return todayReply(api, body);
  } });
  const { page } = rig;
  await rig.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await openDashboard(rig);
  await ready(page);
  const list = page.locator(todayList);
  const groups = list.locator('[data-vendor-group]');
  // Auto-opened GR received defaults to compact Vendor-only summary showing all 3 Vendors without extra API calls
  await groups.nth(2).waitFor();
  assert.equal(await page.getAttribute(todayToggle('received'), 'aria-expanded'), 'true');
  assert.equal(await groups.count(), 3);
  assert.equal(await list.locator('[data-row]').count(), 0);
  assert.equal(await list.locator('.wh-more-products').count(), 0);
  assert.match(await list.locator('[role="status"]').innerText(), /3\s*Vendor.*13\s*รายการ/);
  assert.match(await list.locator('[data-vendor-group="ออคิด"] .wh-vendor-receiver').innerText(), /ผู้รับลงสินค้า : เอี้ยง/);
  const callsAfterAutoReceived = rig.calls.length;

  await list.locator('[data-copy-all-vendors]').click();
  await list.locator('[data-copy-all-vendors].is-copied').waitFor();
  const copiedSummary = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  assert.match(copiedSummary, /3 บิล · 3 Vendor · 13 รายการ/);
  assert.match(copiedSummary, /- ออคิด · ผู้รับลงสินค้า : เอี้ยง · 1 บิล \(GR-101\) · 8 รายการ/);
  assert.doesNotMatch(copiedSummary, /- ออคิดจืด/);

  await list.locator('[data-vendor-toggle="ออคิด"]').click();
  assert.equal(await list.locator('[data-vendor-group="ออคิด"] [data-row]').count(), 8);
  assert.equal(await list.locator('[data-vendor-group="UFM"] [data-row]').count(), 0);

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    const collapsedCheck = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      clipped: [...document.querySelectorAll('.wh-vendor-name, .wh-vendor-receiver, .wh-vendor-count, .wh-vendor-toggle, .wh-vendor-copy, .wh-toggle-items-btn, .wh-copy-btn, .wh-today-view button')]
        .some(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
    }));
    assert.deepEqual(collapsedCheck, { overflow: false, clipped: false }, 'collapsed width ' + width);
  }
  await page.setViewportSize({ width: 1366, height: 900 });

  // Expand all items via แสดงรายการสินค้า -> keeps Vendor grouping and pagination (10 rows, 2 groups initially) with 0 extra API calls
  await list.locator('[data-toggle-vendor-items]').click();
  assert.equal(rig.calls.length, callsAfterAutoReceived);
  assert.equal(await groups.count(), 2);
  assert.equal(await list.locator('[data-row]').count(), 10);
  assert.equal(await list.locator('.wh-row:not(.wh-vendor-item)').count(), 0);

  // Clicking ดูสินค้าเพิ่มเติม MUST stay grouped by Vendor inside [data-vendor-group] and NOT append flat rows!
  await list.getByRole('button', { name: 'ดูสินค้าเพิ่มเติม' }).click();
  assert.equal(await groups.count(), 3);
  assert.equal(await list.locator('[data-vendor-group] [data-row]').count(), 13);
  assert.equal(await list.locator('.wh-row:not(.wh-vendor-item)').count(), 0);
  assert.equal(await list.locator('[data-vendor-group="ออคิด"] [data-row]').count(), 8);
  assert.equal(await list.locator('[data-vendor-group="UFM"] [data-row]').count(), 3);
  assert.equal(await list.locator('[data-vendor-group="คิงมิลลิ่ง"] [data-row]').count(), 2);

  await list.locator('[data-vendor-group="ออคิด"] [data-row]').first().click();
  const dialog = page.locator(report + ' dialog');
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /ออคิด/);
  assert.match(await dialog.innerText(), /ผู้รับลงสินค้า[\s\S]*เอี้ยง/);
  assert.match(await dialog.innerText(), /GR-101/);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // Verify copy-all and per-vendor copy buttons
  await list.locator('[data-copy-all-vendors]').click();
  await list.locator('[data-copy-all-vendors].is-copied').waitFor();
  assert.equal(await list.locator('[data-copy-all-vendors]').innerText(), 'คัดลอกแล้ว');
  const copiedAll = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  assert.match(copiedAll, /คิงมิลลิ่ง[\s\S]*- แป้งมงกุฎม่วง · 12 ลัง[\s\S]*ออคิด[\s\S]*- ออคิดจืด · 2 ลัง[\s\S]*UFM[\s\S]*- แป้งบัวแดง · 5 ถุง/);

  await list.locator('[data-copy-vendor="UFM"]').click();
  await list.locator('[data-copy-vendor="UFM"].is-copied').waitFor();
  assert.equal(await list.locator('[data-copy-vendor="UFM"]').innerText(), 'คัดลอกแล้ว');
  const copiedVendor = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  assert.equal(copiedVendor, 'UFM\n- แป้งบัวแดง · 5 ถุง\n- แป้งหงส์ขาว · 7 ถุง\n- แป้งว่าว · 9 ถุง');

  // Verify copy-ready text view + quantity toggle without refetching
  await list.locator('[data-today-group="copy"]').click();
  const copyPre = list.locator('[data-copy-text]');
  await copyPre.waitFor();
  assert.match(await copyPre.innerText(), /- ออคิดจืด · 2 ลัง/);
  await list.locator('[data-copy-qty-toggle]').click();
  assert.doesNotMatch(await copyPre.innerText(), /· 2 ลัง/);
  assert.match(await copyPre.innerText(), /- ออคิดจืด\n- ออคิดเค็ม/);

  await list.locator('[data-today-group="flat"]').click();
  assert.equal(await groups.count(), 0);
  assert.equal(await list.locator('[data-row]').count(), 10);
  assert.match(await list.locator('[data-row]').filter({ hasText: 'ออคิดจืด' }).innerText(), /ผู้รับลงสินค้า : เอี้ยง/);
  assert.equal(rig.calls.length, callsAfterAutoReceived);

  await list.locator('[data-today-group="vendor"]').click();
  assert.equal(await groups.count(), 2);
  assert.equal(rig.calls.length, callsAfterAutoReceived);

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    const check = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      clipped: [...document.querySelectorAll('.wh-vendor-name, .wh-vendor-receiver, .wh-vendor-count, .wh-vendor-copy, .wh-toggle-items-btn, .wh-copy-btn, .wh-today-view button, .wh-vendor-item')]
        .some(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
    }));
    assert.deepEqual(check, { overflow: false, clipped: false }, 'width ' + width);
  }

  await page.click(todayToggle('due'));
  await list.locator('[data-vendor-group="ออคิด"]').waitFor();
  assert.equal(await list.locator('[data-vendor-group]').count(), 2);
  assert.match(await list.locator('[data-vendor-group="UFM"]').innerText(), /แป้งพัดโบก/);
});
