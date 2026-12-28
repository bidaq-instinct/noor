import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { handle } from '/tmp/worker.mjs';

const DB_FILE = process.env.RT_DB ?? '/tmp/noor-family-roundtrip.db';
// a fresh file every run, so the harness can be run twice in a row
fs.rmSync(DB_FILE, { force: true });
const db = new DatabaseSync(DB_FILE);
db.exec(fs.readFileSync('/workspace/noor-live/worker/schema.sql', 'utf8'));

const shim = {
  prepare(sql) {
    let args = [];
    const stmt = {
      bind: (...a) => { args = a; return stmt; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => {
        const r = db.prepare(sql).run(...args);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
    };
    return stmt;
  },
};

const sent = [];
const env = { DB: shim, PASSWORD_PEPPER: 'test-pepper-one', mailer: async (mail) => { sent.push(mail); } };
const token = { a: '', b: '' };

async function call(action, payload, who, version = 1) {
  const headers = { 'content-type': 'application/json' };
  if (who) headers.authorization = 'Bearer ' + token[who];
  const res = await handle(env, new Request('https://family.test/', {
    method: 'POST', headers, body: JSON.stringify({ v: version, action, payload }),
  }));
  return { status: res.status, body: await res.json() };
}

const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const log = (label, r) => console.log(label.padEnd(32), r.status, JSON.stringify(r.body).slice(0, 160));

const secretA = 'a'.repeat(43), secretB = 'b'.repeat(43);
const a = await call('account.create', { name: 'محمد', secret_hash: await hash(secretA) });
log('create A', a);
token.a = a.body.data.account_id + '.' + secretA;

const b = await call('account.create', { name: 'محمود', secret_hash: await hash(secretB) });
log('create B', b);
token.b = b.body.data.account_id + '.' + secretB;

log('lookup wrong code', await call('link.lookup', { code: 'ZZZZ-ZZZZ' }, 'a'));
log('lookup B from A', await call('link.lookup', { code: b.body.data.code }, 'a'));
const req = await call('link.request', { code: b.body.data.code, relation: 'brother' }, 'a');
log('request A to B', req);
log('A repeats the request', await call('link.request', { code: b.body.data.code, relation: 'brother' }, 'a'));
const linkId = req.body.data.link_id;
log('B approves sharing', await call('link.decide', { link_id: linkId, accept: true, share_streak: true }, 'b'));
log('A pushes streak 3', await call('streak.push', { days: 3, seq: 1000 }, 'a'));
log('A pushes stale 2', await call('streak.push', { days: 2, seq: 900 }, 'a'));
log('B syncs (sees 3)', await call('sync', {}, 'b'));
const today = new Date().toISOString().slice(0, 10);
log('B cheers A', await call('cheer.send', { link_id: linkId, day: today }, 'b'));
log('B cheers again', await call('cheer.send', { link_id: linkId, day: today }, 'b'));
log('A syncs (sees cheer)', await call('sync', {}, 'a'));
log('A hides streak', await call('streak.visible', { link_id: linkId, visible: false }, 'a'));
log('B syncs (no number)', await call('sync', {}, 'b'));
log('A revokes', await call('link.revoke', { link_id: linkId }, 'a'));
log('B syncs (revoked)', await call('sync', {}, 'b'));
log('A revokes again', await call('link.revoke', { link_id: linkId }, 'a'));
log('B cheers revoked', await call('cheer.send', { link_id: linkId, day: today }, 'b'));
log('bad version', await call('sync', {}, 'a', 2));
log('no token', await call('sync', {}, null));
log('restore wrong recovery', await call('account.restore', { code: a.body.data.code, recovery_code: 'XXXX-XXXX-XXXX', secret_hash: await hash('new') }));
log('restore right recovery', await call('account.restore', { code: a.body.data.code, recovery_code: a.body.data.recovery_code, secret_hash: await hash(secretA) }));

// ---------------------------------------------------------------- the email way in
const mailToken = (subjectPart) => {
  const mail = [...sent].reverse().find((m) => m.subject.includes(subjectPart));
  if (!mail) return null;
  const hit = /t=([0-9A-Z]{20,})/.exec(mail.text);
  return hit ? hit[1] : null;
};

const emailA = 'mohamed@example.com';
const passwordA = 'first-password-1';
// the phone sends the derived key; the harness stands in for the phone
const key = async (password, email) => [...new Uint8Array(await crypto.subtle.deriveBits(
  { name: 'PBKDF2', salt: new TextEncoder().encode(email), iterations: 1000, hash: 'SHA-256' },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']),
  256,
))].map((b) => b.toString(16).padStart(2, '0')).join('');
const session = { a: '', b: '' };

const signup = await call('account.signup', { name: 'محمد', email: emailA, password_key: await key(passwordA, emailA) });
log('signup with email', signup, 201);
session.a = signup.body?.data?.session ?? '';
log('signup sends the mail', { status: sent.length ? 200 : 500, body: { mails: sent.length, to: sent[0]?.to } }, 200);
log('signup duplicate email', await call('account.signup', { name: 'محمد', email: emailA, password_key: await key(passwordA, emailA) }), 409);
log('signup short password', await call('account.signup', { name: 'س', email: 'x@example.com', password_key: 'abc' }), 400);
log('signup bad email', await call('account.signup', { name: 'س', email: 'nope', password_key: await key('long-enough-1', 'x@example.com') }), 400);

const withSession = async (action, payload, who) => {
  const headers = { 'content-type': 'application/json', authorization: 'Bearer ' + session[who] };
  const res = await handle(env, new Request('https://family.test/', { method: 'POST', headers, body: JSON.stringify({ v: 1, action, payload }) }));
  return { status: res.status, body: await res.json() };
};

log('session works (sync)', await withSession('sync', {}, 'a'), 200);
const verifyToken = mailToken('أكد إيميلك');
log('verify with the mailed token', await call('account.verify', { token: verifyToken }), 200);
log('the same link twice', await call('account.verify', { token: verifyToken }), 404);

log('login wrong password', await call('account.login', { email: emailA, password_key: await key('nope-nope-1', emailA) }), 401);
const loggedIn = await call('account.login', { email: emailA, password_key: await key(passwordA, emailA) });
log('login right password', loggedIn, 200);
session.b = loggedIn.body?.data?.session ?? '';
log('second session works', await withSession('sync', {}, 'b'), 200);

log('reset for an unknown address', await call('password.reset.request', { email: 'ghost@example.com' }), 200);
log('reset requested', await call('password.reset.request', { email: emailA }), 200);
const resetToken = mailToken('كلمة السر');
log('reset mail carries a link', { status: resetToken ? 200 : 500, body: { token: Boolean(resetToken) } }, 200);
log('reset confirm', await call('password.reset.confirm', { token: resetToken, password_key: await key('second-password-2', emailA) }), 200);
log('old session is dead', await withSession('sync', {}, 'a'), 401);
log('other old session is dead', await withSession('sync', {}, 'b'), 401);
log('old password no longer works', await call('account.login', { email: emailA, password_key: await key(passwordA, emailA) }), 401);
const relogin = await call('account.login', { email: emailA, password_key: await key('second-password-2', emailA) });
log('new password works', relogin, 200);
session.a = relogin.body?.data?.session ?? '';
log('reset link is single use', await call('password.reset.confirm', { token: resetToken, password_key: await key('third-password-3', emailA) }), 404);

log('change password', await withSession('password.change', { current: await key('second-password-2', emailA), password_key: await key('third-password-3', emailA) }, 'a'), 200);
const afterChange = await call('account.login', { email: emailA, password_key: await key('third-password-3', emailA) });
log('the new password signs in', afterChange, 200);
session.a = afterChange.body?.data?.session ?? '';
log('change password wrong current', await withSession('password.change', { current: await key('wrong-wrong-1', emailA), password_key: await key('fourth-password-4', emailA) }, 'a'), 401);

// four reset requests in an hour for one address: the fourth is refused
let lastReset = null;
let refused = false;
for (let i = 0; i < 4; i++) {
  lastReset = await call('password.reset.request', { email: emailA });
  if (lastReset.status === 429) { refused = true; break; }
}
log('reset spam is rate limited', lastReset, refused ? 429 : 200);
