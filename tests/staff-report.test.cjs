const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { randomUUID } = require('node:crypto');

const page = readFileSync(join(__dirname, '../staff-report.html'), 'utf8');
const script = readFileSync(join(__dirname, '../js/staff-report.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

// Run the shipped controller against the IDs in the shipped HTML. Browser and SQLite checks
// for this revision are recorded separately in the plan's staff-report-r1 evidence directory.
async function fixture({ signedIn = true, grant = true, reviewer = false } = {}) {
  const reviewButtons = ['edit', 'remove', 'confirm', 'cancel-review'];
  const elements = new Map();
  let watcher;
  const keyTime = Date.now();
  const state = { grant, keyTime, requests:[], writes:[], writeResponse:null, onGet:null, onList:null };
  const element = id => {
    assert.ok(elements.has(id), 'Expected HTML element ' + id);
    return elements.get(id);
  };
  for (const match of page.matchAll(/<[^<>]*\bid="([^"]+)"[^<>]*>/g)) {
    elements.set(match[1], {
      hidden:/\bhidden\b/.test(match[0]), value:'', textContent:'', disabled:false,
      focus() {}, reportValidity() {},
      querySelectorAll() { return reviewButtons.map(element); },
      addEventListener(name,fn) { this['on'+name] = fn; },
      reset() { for (const id of ['time','topic','excerpt']) element(id).value=''; }
    });
  }
  const verifiedUser = {id:'staff',identityId:'fixture-employee',sessionVersion:1,authorizationRevision:'r1'};
  const window = {addEventListener(){}, AkraModule:{
    embedded:false, isMainSignedOut:()=>!signedIn, sessionStamp:()=>'unchanged',
    verifySession:async()=>verifiedUser, watchSession:options=>{watcher=options;}, stopWatchingSession:()=>{watcher=null;}
  }};
  const ok = data => ({ok:true,status:200,json:async()=>data});
  async function fetch(url, init) {
    state.requests.push(init.method);
    if (init.method==='GET') {
      if (url.includes('?view=reports')) return state.onList ? state.onList(url) : {ok:false,status:403};
      if (state.onGet) await state.onGet();
      return state.grant ? ok({canReport:true,canReadReports:reviewer,keyTime}) : {ok:false,status:403};
    }
    const report=JSON.parse(init.body);
    state.writes.push({report,key:init.headers['Idempotency-Key']});
    if (state.writeResponse) return state.writeResponse(report);
    return ok({accepted:true,report});
  }
  runInNewContext(script, {
    window, document:{getElementById:element}, localStorage:{getItem:()=>signedIn?'fixture-only':''},
    fetch, AbortSignal, crypto:{randomUUID}, clearTimeout, setTimeout
  });
  await tick();
  return {element,state,retire:()=>watcher.invalidated(),preview(excerpt='') {
    element('time').value='  เช้า  ';
    element('topic').value='  จำนวนสินค้า  ';
    element('excerpt').value=excerpt;
    element('draft').onsubmit({preventDefault(){}});
  }};
}

test('signed-out visitor and a session denied by the verifier cannot open the form', async()=>{
  const guest=await fixture({signedIn:false});
  assert.equal(guest.element('draft').hidden,true);
  assert.deepEqual(guest.state.requests,[]);
  const other=await fixture({grant:false});
  assert.equal(other.element('draft').hidden,true);
  assert.deepEqual(other.state.requests,['GET']);
});

test('editing, removal and both cancellation controls never submit a draft', async()=>{
  const f=await fixture();
  f.preview('draft marker');
  f.element('edit').onclick();
  f.preview('redacted');
  assert.equal(f.element('show-excerpt').textContent,'redacted');
  f.element('remove').onclick();
  assert.equal(f.element('excerpt').value,'');
  f.element('cancel-review').onclick();
  assert.equal(f.element('show-topic').textContent,'');
  await f.element('again').onclick();
  f.element('topic').value='another draft';
  f.element('cancel-draft').onclick();
  assert.equal(f.element('topic').value,'');
  assert.deepEqual(f.state.writes,[]);
});

test('confirmation sends only the final preview and displays the returned row', async()=>{
  const f=await fixture();
  f.preview('  สินค้าสมมติ  ');
  await f.element('confirm').onclick();
  assert.deepEqual(f.state.writes[0].report,{approximateTime:'เช้า',topic:'จำนวนสินค้า',excerpt:'สินค้าสมมติ'});
  assert.equal(f.element('saved-excerpt').textContent,'สินค้าสมมติ');
  assert.equal(f.element('receipt').hidden,false);
  await f.element('again').onclick();
  f.preview('remove me');
  f.element('remove').onclick();
  await f.element('confirm').onclick();
  assert.deepEqual(f.state.writes[1].report,{approximateTime:'เช้า',topic:'จำนวนสินค้า'});
});

test('revocation before confirmation blocks the write and clears the draft', async()=>{
  const f=await fixture();
  f.preview('private draft');
  f.state.grant=false;
  await f.element('confirm').onclick();
  assert.deepEqual(f.state.writes,[]);
  assert.equal(f.element('review').hidden,true);
  assert.equal(f.element('excerpt').value,'');
});

test('session invalidation during confirmation discards the stale authorization response', async()=>{
  const f=await fixture();
  f.preview();
  let release;
  f.state.onGet=()=>new Promise(resolve=>{release=resolve;});
  const pending=f.element('confirm').onclick();
  f.retire();
  release();
  await pending;
  assert.deepEqual(f.state.writes,[]);
  assert.equal(f.element('draft').hidden,true);
});

test('rapid confirmation clicks send once even when the final authorization check is slow', async()=>{
  const f=await fixture();
  f.preview();
  let release;
  f.state.onGet=()=>new Promise(resolve=>{release=resolve;});
  const first=f.element('confirm').onclick();
  await f.element('confirm').onclick();
  release();
  await first;
  assert.equal(f.state.writes.length,1);
});

test('an unconfirmed response keeps one immutable submission key for retry', async()=>{
  const f=await fixture();
  f.preview('keep only this');
  f.state.writeResponse=()=>({ok:true,json:async()=>({accepted:true,report:{topic:'different'}})});
  await f.element('confirm').onclick();
  assert.equal(f.element('receipt').hidden,true);
  assert.equal(f.element('cancel-review').hidden,true);
  f.state.writeResponse=null;
  await f.element('confirm').onclick();
  assert.equal(f.state.writes.length,2);
  assert.deepEqual(f.state.writes[0],f.state.writes[1]);
  assert.match(f.state.writes[0].key,/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(parseInt(f.state.writes[0].key.replaceAll('-','').slice(0,12),16),f.state.keyTime);
  assert.equal(f.element('receipt').hidden,false);
});

test('only a designated reader gets the history control, and a denied read locks the page', async()=>{
  const staff=await fixture();
  assert.equal(staff.element('draft').hidden,false);
  assert.equal(staff.element('open-inbox').hidden,true);
  await staff.element('open-inbox').onclick();
  assert.deepEqual(staff.state.requests,['GET']);
  const owner=await fixture({reviewer:true});
  assert.equal(owner.element('open-inbox').hidden,false);
  await owner.element('open-inbox').onclick();
  assert.equal(owner.element('inbox').hidden,true);
  assert.equal(owner.element('access').hidden,false);
});

test('a late owner-list response is discarded after logout',async()=>{
  const owner=await fixture({reviewer:true});
  let release;
  owner.state.onList=()=>new Promise(resolve=>{release=resolve;});
  const pending=owner.element('open-inbox').onclick();
  owner.retire();
  release({ok:true,json:async()=>({reports:[],nextCursor:null})});
  await pending;
  assert.equal(owner.element('inbox').hidden,true);
  assert.equal(owner.element('reports').textContent,'');
});

test('a stale write acknowledgment cannot reveal a receipt after sign-out', async()=>{
  const f=await fixture();
  let acknowledge;
  f.preview('sensitive fixture');
  f.state.writeResponse=report=>new Promise(resolve=>{acknowledge=()=>resolve({ok:true,json:async()=>({accepted:true,report})});});
  const pending=f.element('confirm').onclick();
  await tick();
  f.retire();
  acknowledge();
  await pending;
  assert.equal(f.element('receipt').hidden,true);
  assert.equal(f.element('saved-excerpt').textContent,'');
  assert.equal(f.element('outcome').hidden,true);
});
