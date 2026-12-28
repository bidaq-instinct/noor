// Live round trip against a deployed worker. Mirrors roundtrip.mjs step for step,
// but over HTTPS instead of an in-process D1 shim.
//   node roundtrip-live.mjs https://noor-family.bidaq-instinct.workers.dev
const BASE = process.argv[2] ?? process.env.FAMILY_API ?? 'https://noor-family.bidaq-instinct.workers.dev';

const token = { a: '', b: '' };
let failures = 0;

async function call(action, payload, who, version = 1) {
  const headers = { 'content-type': 'application/json' };
  if (who) headers.authorization = 'Bearer ' + token[who];
  const res = await fetch(BASE, {
    method: 'POST',
    headers,
    body: JSON.stringify({ v: version, action, payload }),
  });
  let body;
  try {
    body = await res.json();
  } catch {
    body = { raw: await res.text() };
  }
  return { status: res.status, body };
}

const hash = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

function check(label, r, expected) {
  const okStatus = Array.isArray(expected) ? expected.includes(r.status) : r.status === expected;
  if (!okStatus) failures++;
  console.log(
    (okStatus ? 'ok   ' : 'FAIL ') + label.padEnd(30),
    r.status,
    '(want ' + expected + ')',
    JSON.stringify(r.body).slice(0, 150),
  );
  return r.body;
}

const secretA = 'a'.repeat(43);
const secretB = 'b'.repeat(43);

const a = await call('account.create', { name: 'محمد', secret_hash: await hash(secretA) });
check('create A', a, 200);
token.a = a.body.data.account_id + '.' + secretA;

const b = await call('account.create', { name: 'محمود', secret_hash: await hash(secretB) });
check('create B', b, 200);
token.b = b.body.data.account_id + '.' + secretB;

check('lookup wrong code', await call('link.lookup', { code: 'ZZZZ-ZZZZ' }, 'a'), 404);
check('lookup B from A', await call('link.lookup', { code: b.body.data.code }, 'a'), 200);
const req = await call('link.request', { code: b.body.data.code, relation: 'brother' }, 'a');
check('request A to B', req, 201);
check('A repeats the request', await call('link.request', { code: b.body.data.code, relation: 'brother' }, 'a'), 409);
const linkId = req.body.data.link_id;
check('B approves sharing', await call('link.decide', { link_id: linkId, accept: true, share_streak: true }, 'b'), 200);
check('A pushes streak 3', await call('streak.push', { days: 3, seq: 1000 }, 'a'), 200);
check('A pushes stale 2', await call('streak.push', { days: 2, seq: 900 }, 'a'), 200);
const syncB1 = await call('sync', {}, 'b');
check('B syncs (sees 3)', syncB1, 200);
const seen = syncB1.body?.data?.streaks?.find((s) => s.days !== undefined);
console.log('     streak B sees:', JSON.stringify(syncB1.body?.data?.streaks));
if (!syncB1.body?.data?.streaks?.some((s) => s.days === 3)) {
  failures++;
  console.log('FAIL B did not see streak 3');
}
const today = new Date().toISOString().slice(0, 10);
check('B cheers A', await call('cheer.send', { link_id: linkId, day: today }, 'b'), 201);
check('B cheers again', await call('cheer.send', { link_id: linkId, day: today }, 'b'), 409);
const syncA1 = await call('sync', {}, 'a');
check('A syncs (sees cheer)', syncA1, 200);
if (!(syncA1.body?.data?.cheers?.length >= 1)) {
  failures++;
  console.log('FAIL A did not see the cheer');
}
check('A hides streak', await call('streak.visible', { link_id: linkId, visible: false }, 'a'), 200);
const syncB2 = await call('sync', {}, 'b');
check('B syncs (no number)', syncB2, 200);
if (syncB2.body?.data?.streaks?.some((s) => s.days !== undefined)) {
  failures++;
  console.log('FAIL B still sees a number after A hid it');
}
check('A revokes', await call('link.revoke', { link_id: linkId }, 'a'), 200);
check('B syncs (revoked)', await call('sync', {}, 'b'), 200);
check('A revokes again', await call('link.revoke', { link_id: linkId }, 'a'), 200);
check('B cheers revoked', await call('cheer.send', { link_id: linkId, day: today }, 'b'), 403);
check('bad version', await call('sync', {}, 'a', 2), 426);
check('no token', await call('sync', {}, null), 401);
check('restore wrong recovery', await call('account.restore', { code: a.body.data.code, recovery_code: 'XXXX-XXXX-XXXX', secret_hash: await hash('new') }), 404);
check('restore right recovery', await call('account.restore', { code: a.body.data.code, recovery_code: a.body.data.recovery_code, secret_hash: await hash(secretA) }), 200);

console.log(failures === 0 ? '\nALL LIVE CHECKS PASSED' : `\n${failures} LIVE CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
