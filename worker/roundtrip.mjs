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

const env = { DB: shim };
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
