const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const dialogSource = fs.readFileSync(path.join(__dirname, '../js/bm-dialog.js'), 'utf8');
const expiryMessage = 'รหัสผ่านชั่วคราวหมดอายุแล้ว กรุณาขอให้ผู้ดูแลระบบรีเซ็ตรหัสผ่านใหม่';
const passwordFields = ['curr-pwd-input', 'new-pwd-input', 'confirm-pwd-input'];
const temporaryPassword = 'ABCD-EFGH-JKLM'; // Synthetic API fixture value.
const otpResult = {
    status: 'success', temporaryPassword, temporaryPasswordExpiresAt: '2026-12-10T06:00:00Z',
    sessionsRevoked: true, mustChangePassword: true
};

function section(start, end) {
    const offset = html.indexOf(start);
    assert.notEqual(offset, -1, start);
    const finish = html.indexOf(end, offset);
    assert.notEqual(finish, -1, end);
    return html.slice(offset, finish);
}

function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}

function fixture({ post = () => ({ status: 'success' }), reload = () => true, clipboard = 'available', fallback = true } = {}) {
    const nodes = new Map(), storage = new Map(), calls = [], toasts = [], copied = [], sections = [], timers = new Map();
    let nextTimer = 0;
    const emitters = new WeakMap();
    function eventTarget(target) {
        const listeners = new Map();
        emitters.set(target, listeners);
        target.addEventListener = (type, listener) => {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(listener);
        };
        return target;
    }
    function emit(target, type, data = {}) {
        const event = { target, preventDefault() {}, ...data };
        return Promise.all((emitters.get(target).get(type) || []).map(listener => listener(event)));
    }
    const selection = {
        anchorNode: null,
        removeAllRanges() { this.anchorNode = null; },
        addRange(range) { this.anchorNode = range.node; }
    };
    function element(tag) {
        const attributes = new Map(), classes = new Set();
        let text = '', markup = '';
        return eventTarget({
            tagName: tag, value: '', children: [], open: false, isConnected: true, style: {},
            classList: { add: key => classes.add(key), remove: key => classes.delete(key), contains: key => classes.has(key) },
            setAttribute: (name, value) => attributes.set(name, String(value)),
            getAttribute: name => attributes.get(name),
            removeAttribute: name => attributes.delete(name),
            querySelectorAll: () => [],
            appendChild(child) { this.children.push(child); child.parent = this; },
            append(...items) { items.forEach(item => this.appendChild(item)); },
            contains(child) { return child === this || this.children.some(item => item.contains(child)); },
            remove() {
                if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
            },
            focus() { document.activeElement = this; },
            showModal() { this.open = true; },
            close() { this.open = false; },
            set innerHTML(value) { markup = value; this.children.length = 0; },
            get innerHTML() { return markup; },
            set textContent(value) { text = String(value); markup = ''; this.children.length = 0; },
            get textContent() { return text; },
            set innerText(value) { this.textContent = value; },
            get innerText() { return this.textContent; }
        });
    }
    const node = id => {
        if (!nodes.has(id)) {
            const el = element(id === 'temporary-password-modal' ? 'dialog' : 'fixture');
            el.id = id;
            nodes.set(id, el);
        }
        return nodes.get(id);
    };
    const document = eventTarget({
        body: element('body'), getElementById: node, createElement: element,
        querySelectorAll: () => [],
        createRange: () => ({ selectNodeContents(el) { this.node = el; } }),
        execCommand(command) {
            assert.equal(command, 'copy');
            if (fallback) copied.push(selection.anchorNode.textContent);
            return fallback;
        }
    });
    const users = {
        admin: { name: 'Fixture Admin', roles: ['ADMIN', 'WAREHOUSE'], identityId: 'identity-admin', sessionVersion: 1 },
        staff: { name: '<b>Fixture Staff</b>', roles: ['WAREHOUSE'], identityId: 'identity-staff', sessionVersion: 1 }
    };
    const state = {
        sessionEpoch: 1, sessionToken: 'fixture-session', currentUserId: 'admin', currentUser: users.admin.name,
        currentRoles: ['ADMIN', 'WAREHOUSE'], identityId: 'identity-admin', sessionVersion: 1,
        authorizationLoaded: true, userMutationEditorReady: true, users, appConfig: [],
        roleConfig: [{ val: 'ADMIN', label: 'ADMIN' }, { val: 'WAREHOUSE', label: 'WAREHOUSE' }]
    };
    const window = eventTarget({
        AkraUserPermissions: { create: () => ({ pending: () => false, confirmLeave: () => true, reset() {}, render() {}, load() {} }) },
        getBmDialogContext: () => [state.sessionEpoch, state.sessionToken],
        getSelection: () => selection
    });
    const navigator = { onLine: true };
    if (clipboard !== 'unavailable') {
        navigator.clipboard = {
            async writeText(value) {
                if (clipboard === 'denied') throw Error('clipboard denied');
                copied.push(value);
                if (typeof clipboard === 'function') await clipboard();
            }
        };
    }
    const context = vm.createContext({
        state, document, window, navigator,
        setTimeout(fn) { timers.set(++nextTimer, fn); return nextTimer; },
        clearTimeout(id) { timers.delete(id); },
        CONFIG: { STORAGE_SESSION: 'token', STORAGE_USER_DATA: 'user', STORAGE_USER_DB: 'users', STORAGE_APP_CONFIG: 'apps' },
        confirm() { throw Error('unexpected native confirmation'); },
        UI: { showToast: (...entry) => toasts.push(entry), switchSection: id => sections.push(id) },
        LineAccount: { updateHeaderButton() {}, closeModal() {} },
        sessionStorage: { removeItem() {} },
        safeStorage: {
            getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key)
        },
        API: { async postAction(payload) { calls.push({ ...payload }); return post(payload, state); } },
        lucide: { createIcons() {} }, escapeHtml: String, safeIdentifier: (_, fallbackValue) => fallbackValue
    });
    vm.runInContext(dialogSource, context);
    vm.runInContext([
        section('        const TEMP_PASSWORD_EXPIRED_MESSAGE', '        const fontStylesheet'),
        section('        const AdminInteractive = {', '        const LineAccount = {'),
        section('        const App = {', '        const AKRA_SSO = {'),
        'this.admin = AdminInteractive; this.app = App;',
        section('                // การเปิด/ปิด Modal เปลี่ยนรหัสผ่าน', '                const savedToken = safeStorage.getItem(CONFIG.STORAGE_SESSION);')
    ].join('\n'), context);
    context.admin.fetchAdminData = async () => reload();
    context.app.renderDashboard = () => sections.push('rendered-dashboard');
    context.app.runPendingNavigation = () => {};
    node('change-password-modal').classList.add('hidden');
    node('forgot-password-modal').classList.add('hidden');
    node('line-account-modal').classList.add('hidden');
    for (const suffix of ['user', 'code', 'expiry', 'notice', 'copy-status']) {
        const entry = node('temporary-password-' + suffix);
        Object.defineProperty(entry, 'innerHTML', { set() { throw Error('OTP fields must use textContent'); } });
        node('temporary-password-modal').appendChild(entry);
    }
    context.admin.init();
    return {
        admin: context.admin, app: context.app, node, state, document, window, emit, calls, toasts, copied, sections,
        selection, storage,
        runTimers() { for (const fn of timers.values()) fn(); timers.clear(); },
        get resetDialog() { return document.body.children.find(child => child.id === 'bm-ui-dialog'); }
    };
}

function assertOtpCleared(f) {
    assert.equal(f.node('temporary-password-modal').open, false);
    for (const suffix of ['user', 'code', 'expiry', 'notice', 'copy-status']) {
        assert.equal(f.node('temporary-password-' + suffix).textContent, '');
    }
    assert.equal(f.app.temporaryPasswordEndsSession, false);
}

function assertPasswordFieldsCleared(f) {
    for (const id of passwordFields) assert.equal(f.node(id).value, '');
    assert.equal(f.node('change-password-modal').classList.contains('hidden'), true);
}

test('login explains temporary-password onboarding and maps expired codes to Thai', async () => {
    let code = 'invalid_credentials';
    const f = fixture({ post: () => { throw Object.assign(Error(code), { code }); } });
    f.node('username-input').value = 'fixture';
    f.node('password-input').value = 'fixture-password';
    await f.app.handleLogin({ preventDefault() {} });
    assert.match(f.node('login-error').textContent, /หากเข้าครั้งแรกหรือลืมรหัสผ่าน กรุณาขอรหัสผ่านชั่วคราว/);
    code = 'temp_password_expired';
    await f.app.handleLogin({ preventDefault() {} });
    assert.equal(f.node('login-error').textContent, expiryMessage);
    assert.equal(f.document.activeElement, f.node('password-input'));
});

test('new staff result renders once, supports explicit copy, and clears every field on close', async () => {
    const f = fixture({ post: () => otpResult, reload: () => false });
    f.admin.setupNewUser();
    f.node('editor-name').value = '<b>fixture staff</b>';
    f.node('editor-id').value = 'new-staff';
    f.admin.toggleRole('WAREHOUSE');
    await f.emit(f.node('interactive-form'), 'submit');
    assert.equal(f.calls[0].expectedUser.mode, 'create');
    assert.equal(f.node('temporary-password-modal').open, true, 'a failed roster refresh must not lose the one-time response');
    assert.equal(f.node('temporary-password-user').textContent, '<B>FIXTURE STAFF</B> (new-staff)');
    assert.equal(f.node('temporary-password-code').textContent, temporaryPassword);
    assert.match(f.node('temporary-password-expiry').textContent, /13:00.*72 ชม\./);
    assert.match(f.node('temporary-password-notice').textContent, /เซสชันเดิมทุกอุปกรณ์ถูกยกเลิกแล้ว.*ต้องตั้งรหัสผ่านใหม่ทันที/);
    assert.match(html, /ปิดหน้าต่างนี้แล้วจะดูรหัสเดิมซ้ำไม่ได้/);
    assert.deepEqual(f.copied, []);
    await f.emit(f.node('copy-temporary-password-btn'), 'click');
    assert.deepEqual(f.copied, [temporaryPassword]);
    assert.equal(f.node('temporary-password-copy-status').textContent, 'คัดลอกแล้ว');
    await f.emit(f.node('close-temporary-password-btn'), 'click');
    assertOtpCleared(f);
    assert.equal(JSON.stringify([...f.storage]).includes(temporaryPassword), false);
    assert.equal(JSON.stringify(f.toasts).includes(temporaryPassword), false);
});

test('reset waits for in-page confirmation, honors cancel, and displays the selected staff member', async () => {
    const f = fixture({ post: () => otpResult, clipboard: 'denied' });
    f.admin.selectUser('staff');
    f.node('editor-name').value = 'Uncommitted fixture name';
    f.admin.userPermissionEditor.pending = () => true;
    f.admin.userPermissionEditor.confirmLeave = () => { throw Error('draft must be confirmed in the reset dialog'); };
    const button = f.node('btn-reset-user-pwd');
    const cancelled = f.emit(button, 'click');
    const firstDialog = f.resetDialog;
    assert.equal(firstDialog.open, true);
    assert.equal(firstDialog.getAttribute('aria-modal'), 'true');
    assert.match(firstDialog.children[1].textContent, /ใช้ครั้งเดียว.*72 ชม\..*ทุกอุปกรณ์.*ทันที/);
    assert.match(firstDialog.children[1].textContent, /ยังไม่ได้บันทึกจะถูกยกเลิก/);
    assert.deepEqual(f.calls, []);
    await f.emit(firstDialog, 'cancel');
    await cancelled;
    assert.equal(f.resetDialog, undefined);
    assert.equal(f.node('editor-name').value, 'Uncommitted fixture name');
    assert.deepEqual(f.calls, []);
    const approved = f.emit(button, 'click');
    await f.emit(f.resetDialog.children[2].children[1], 'click');
    await approved;
    assert.equal(f.calls[0].action, 'adminResetPassword');
    assert.equal(f.calls[0].expectedUser.userId, 'identity-staff');
    assert.equal(f.node('temporary-password-user').textContent, '<b>Fixture Staff</b> (staff)');
    await f.emit(f.node('copy-temporary-password-btn'), 'click');
    assert.deepEqual(f.copied, [temporaryPassword]);
    assert.equal(f.node('temporary-password-copy-status').textContent, 'คัดลอกแล้ว');
    await f.emit(f.node('temporary-password-modal'), 'cancel');
    assertOtpCleared(f);
});

test('if automatic copy is unavailable, manual selection is removed when the dialog closes', async () => {
    const f = fixture({ clipboard: 'unavailable', fallback: false });
    f.app.openTemporaryPassword('staff', 'Fixture Staff', otpResult, false);
    await f.emit(f.node('copy-temporary-password-btn'), 'click');
    assert.equal(f.selection.anchorNode, f.node('temporary-password-code'));
    assert.match(f.node('temporary-password-copy-status').textContent, /กรุณาคัดลอกรหัสที่เลือกไว้/);
    await f.emit(f.window, 'pagehide');
    assertOtpCleared(f);
    assert.equal(f.selection.anchorNode, null);
});

test('late clipboard completion and a pre-logout mutation response cannot repaint secrets', async () => {
    const write = deferred(), request = deferred();
    const f = fixture({ clipboard: () => write.promise, post: () => request.promise });
    f.app.openTemporaryPassword('staff', 'Fixture Staff', otpResult, false);
    const copying = f.emit(f.node('copy-temporary-password-btn'), 'click');
    await f.emit(f.node('close-temporary-password-btn'), 'click');
    write.reject(Error('clipboard denied'));
    await copying;
    assertOtpCleared(f);
    f.admin.setupNewUser();
    f.node('editor-id').value = 'new-staff';
    f.node('editor-name').value = 'Fixture New';
    f.admin.toggleRole('WAREHOUSE');
    const saving = f.emit(f.node('interactive-form'), 'submit');
    f.app.handleLogout();
    request.resolve(otpResult);
    await saving;
    assertOtpCleared(f);
});

test('a create response after pagehide cannot put the temporary password in the DOM', async () => {
    const request = deferred();
    const f = fixture({ post: () => request.promise });
    f.admin.setupNewUser();
    f.node('editor-id').value = 'new-staff';
    f.node('editor-name').value = 'Fixture New';
    f.admin.toggleRole('WAREHOUSE');

    const saving = f.emit(f.node('interactive-form'), 'submit');
    assert.equal(f.calls[0].action, 'saveUser');
    assert.equal(f.calls[0].expectedUser.mode, 'create');
    await f.emit(f.window, 'pagehide');
    request.resolve(otpResult);
    await saving;

    assertOtpCleared(f);
    assert.equal(f.state.sessionToken, 'fixture-session');
});

for (const target of ['staff', 'admin']) {
    const isSelf = target === 'admin';
    test((isSelf ? 'self-reset' : 'staff reset') + ' after pagehide keeps the result out of the DOM', async () => {
        const request = deferred();
        const f = fixture({ post: () => request.promise });
        f.admin.selectUser(target);

        const resetting = f.emit(f.node('btn-reset-user-pwd'), 'click');
        await f.emit(f.resetDialog.children[2].children[1], 'click');
        assert.deepEqual(f.calls.map(call => call.action), ['adminResetPassword']);
        assert.equal(f.calls[0].id, target);
        await f.emit(f.window, 'pagehide');
        assert.equal(f.state.sessionToken, 'fixture-session');
        request.resolve(otpResult);
        await resetting;

        assertOtpCleared(f);
        assert.equal(f.state.sessionToken, isSelf ? null : 'fixture-session');
        if (isSelf) {
            assert.equal(f.sections.at(-1), 'login-section');
            assert.equal(JSON.parse(f.storage.get('akra_main_session')).signedOut, true);
        }
    });
}

test('self-reset displays the one-time result before ending the already-revoked local session', async () => {
    const f = fixture({ post: () => otpResult });
    f.admin.selectUser('admin');
    const resetting = f.emit(f.node('btn-reset-user-pwd'), 'click');
    await f.emit(f.resetDialog.children[2].children[1], 'click');
    await resetting;
    assert.equal(f.node('temporary-password-modal').open, true);
    assert.equal(f.state.currentUserId, 'admin');
    await f.emit(f.node('close-temporary-password-btn'), 'click');
    assertOtpCleared(f);
    assert.equal(f.state.sessionToken, null);
    assert.equal(f.sections.at(-1), 'login-section');
    assert.deepEqual(f.calls.map(call => call.action), ['adminResetPassword']);
});

test('own ADMIN role is locked in the role grid and rejected even for an altered draft', async () => {
    const f = fixture();
    f.admin.selectUser('admin');
    const [adminRole] = f.node('interactive-role-grid').children;
    assert.equal(adminRole.getAttribute('aria-pressed'), 'true');
    assert.equal(adminRole.getAttribute('aria-disabled'), 'true');
    await f.emit(adminRole, 'click');
    assert.ok(f.admin.editingRoles.includes('ADMIN'));
    f.admin.editingRoles = ['WAREHOUSE'];
    await f.emit(f.node('interactive-form'), 'submit');
    assert.deepEqual(f.calls, []);
    assert.match(f.toasts.at(-1)[0], /ถอดสิทธิ์ ADMIN จากบัญชีตัวเอง/);
});

test('server guard errors for save and delete show Thai reasons and preserve confirmed editor state', async () => {
    for (const [code, action, message] of [
        ['self_demotion_forbidden', 'saveUser', /บัญชีของตัวเอง/],
        ['last_active_admin_required', 'saveUser', /อย่างน้อย 1 คน/],
        ['last_active_admin_required', 'deleteUser', /อย่างน้อย 1 คน/]
    ]) {
        const f = fixture({ post: () => { throw Object.assign(Error(code), { code }); } });
        f.admin.selectUser('staff');
        assert.equal(await f.admin.runUserMutation({ action, id: 'staff' }, 'saved'), false);
        assert.equal(f.calls.at(-1).action, action);
        assert.match(f.toasts.at(-1)[0], message);
        assert.equal(f.toasts.at(-1)[1], 'error');
        assert.equal(f.state.authorizationLoaded, true);
        assert.equal(f.admin.profileUncertain, false);
    }
});

for (const exit of ['close-pwd-modal-btn', 'cancel-change-pwd-btn', 'Escape']) {
    test('mandatory change exit via ' + exit + ' clears values and waits for server revocation', async () => {
        const revocation = deferred();
        const f = fixture({ post: () => revocation.promise });
        f.state.mustChangePassword = true;
        f.app.openChangePasswordModal();
        for (const id of passwordFields) f.node(id).value = 'fixture-password-draft';
        const closing = exit === 'Escape'
            ? f.emit(f.document, 'keydown', { key: 'Escape' })
            : f.emit(f.node(exit), 'click');
        assertPasswordFieldsCleared(f);
        assert.deepEqual(f.calls.map(call => call.action), ['logoutSession']);
        assert.equal(f.state.sessionToken, 'fixture-session');
        revocation.resolve({ status: 'success' });
        await closing;
        assert.equal(f.state.sessionToken, null);
        assert.equal(f.sections.at(-1), 'login-section');
    });
}

test('failed revocation offers retry without restoring password drafts', async () => {
    const failed = deferred();
    const f = fixture({ post: () => f.calls.length === 1 ? failed.promise : { status: 'success' } });
    f.state.mustChangePassword = true;
    f.app.openChangePasswordModal();
    for (const id of passwordFields) f.node(id).value = 'fixture-password-draft';
    const closing = f.emit(f.node('close-pwd-modal-btn'), 'click');
    failed.reject(Error('offline'));
    await closing;
    assert.equal(f.state.sessionToken, 'fixture-session');
    assert.equal(f.node('change-password-modal').classList.contains('hidden'), false);
    for (const id of passwordFields) assert.equal(f.node(id).value, '');
    assert.match(f.toasts.at(-1)[0], /ยังเพิกถอนเซสชันบนเซิร์ฟเวอร์ไม่ได้/);
    await f.emit(f.node('cancel-change-pwd-btn'), 'click');
    assert.equal(f.state.sessionToken, null);
});

test('exit during an in-flight mandatory change revokes the replacement session', async () => {
    const change = deferred();
    let tokenUsedForLogout;
    const f = fixture({
        post: (payload, state) => {
            if (payload.action === 'changePassword') return change.promise;
            tokenUsedForLogout = state.sessionToken;
            return { status: 'success' };
        }
    });
    f.state.mustChangePassword = true;
    f.app.openChangePasswordModal();
    f.node('curr-pwd-input').value = 'fixture-old';
    f.node('new-pwd-input').value = f.node('confirm-pwd-input').value = 'fixture-new';
    const changing = f.emit(f.node('change-pwd-form'), 'submit');
    const exiting = f.emit(f.node('cancel-change-pwd-btn'), 'click');
    assertPasswordFieldsCleared(f);
    assert.deepEqual(f.calls.map(call => call.action), ['changePassword']);
    change.resolve({
        token: 'fixture-replacement',
        user: { id: 'admin', name: 'Fixture Admin', identityId: 'identity-admin', sessionVersion: 2 },
        appConfig: []
    });
    await Promise.all([changing, exiting]);
    assert.equal(tokenUsedForLogout, 'fixture-replacement');
    assert.equal(f.state.sessionToken, null);
    assert.equal(f.sections.includes('rendered-dashboard'), false);
});

test('if replacement-session revocation fails, the valid session can retry logout', async () => {
    const change = deferred();
    const f = fixture({ post: (payload) => {
        if (payload.action === 'changePassword') return change.promise;
        if (f.calls.length === 2) throw Error('offline');
        return { status: 'success' };
    } });
    f.state.mustChangePassword = true;
    f.app.openChangePasswordModal();
    f.node('curr-pwd-input').value = 'fixture-old';
    f.node('new-pwd-input').value = f.node('confirm-pwd-input').value = 'fixture-new';
    const changing = f.emit(f.node('change-pwd-form'), 'submit');
    const exiting = f.emit(f.node('cancel-change-pwd-btn'), 'click');
    change.resolve({
        token: 'fixture-replacement',
        user: { id: 'admin', name: 'Fixture Admin', identityId: 'identity-admin', sessionVersion: 2 },
        appConfig: []
    });
    await Promise.all([changing, exiting]);
    assertPasswordFieldsCleared(f);
    assert.equal(f.state.sessionToken, 'fixture-replacement');
    assert.equal(f.sections.at(-1), 'rendered-dashboard');
    assert.match(f.toasts.at(-1)[0], /ยังเพิกถอนเซสชันบนเซิร์ฟเวอร์ไม่ได้/);
    await f.app.signOut();
    assert.equal(f.state.sessionToken, null);
});

test('a new password matching the temporary password clears the new fields and keeps the form open', async () => {
    const code = 'new_password_matches_temporary_password';
    const f = fixture({ post: () => { throw Object.assign(Error(code), { code }); } });
    f.state.mustChangePassword = true;
    f.app.openChangePasswordModal();
    f.runTimers();
    f.node('curr-pwd-input').value = temporaryPassword;
    f.node('new-pwd-input').value = f.node('confirm-pwd-input').value = 'abcd efgh jklm';

    await f.emit(f.node('change-pwd-form'), 'submit');

    assert.deepEqual(f.calls.map(call => call.action), ['changePassword']);
    assert.deepEqual(f.toasts, [['กรุณาตั้งรหัสผ่านใหม่ให้ต่างจากรหัสผ่านชั่วคราว', 'error']]);
    assert.equal(f.node('new-pwd-input').value, '');
    assert.equal(f.node('confirm-pwd-input').value, '');
    assert.equal(f.node('curr-pwd-input').value, temporaryPassword);
    assert.equal(f.document.activeElement, f.node('new-pwd-input'));
    assert.equal(f.node('change-password-modal').classList.contains('hidden'), false);
    assert.equal(f.state.sessionToken, 'fixture-session');
});

test('ordinary password modal cancel wipes fields and keeps the current session', async () => {
    const f = fixture();
    f.app.openChangePasswordModal();
    for (const id of passwordFields) f.node(id).value = 'fixture-password-draft';
    await f.emit(f.node('cancel-change-pwd-btn'), 'click');
    assertPasswordFieldsCleared(f);
    assert.deepEqual(f.calls, []);
    assert.equal(f.state.sessionToken, 'fixture-session');
});

test('logout clears hidden roster, search, count, identity and both password dialogs before showing login', async () => {
    const f = fixture();
    f.admin.selectUser('staff');
    f.node('search-input').value = 'staff';
    await f.emit(f.node('search-input'), 'input');
    f.node('user-name-display').textContent = 'Fixture Admin';
    f.node('toast-container').textContent = 'Fixture Staff';
    f.app.openChangePasswordModal();
    for (const id of passwordFields) f.node(id).value = 'fixture-password-draft';
    f.app.openTemporaryPassword('staff', 'Fixture Staff', otpResult, false);
    assert.ok(f.node('interactive-user-list').children.length);
    f.app.handleLogout();
    f.runTimers();
    assert.equal(f.node('interactive-user-list').textContent, '');
    assert.deepEqual(f.node('interactive-user-list').children, []);
    assert.equal(f.node('search-input').value, '');
    assert.equal(f.node('user-count').textContent, '0');
    assert.equal(f.node('editor-id').value, '');
    assert.equal(f.node('editor-name').value, '');
    assert.equal(f.node('editor-avatar').textContent, '?');
    assert.equal(f.node('user-name-display').textContent, '');
    assert.equal(f.node('toast-container').textContent, '');
    assertPasswordFieldsCleared(f);
    assertOtpCleared(f);
    assert.equal(f.sections.at(-1), 'login-section');
});
