#!/usr/bin/env node
// The lint must bite on each of the three passes, and it must not fire on the
// reference shapes the spec blesses - a lint that flags its own examples is noise.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { lintRecord } = require('./secrets.cjs');

const rec = (meta) => ({ id: 'sha256:' + 'a'.repeat(64) + ':brain', kind: 'brain',
  subject: 'keystone', producer: 'vant', at: '2026-12-05T21:40:00Z',
  payload: { sha256: 'a'.repeat(64), location: 'private/k/boot/k.svg' }, meta });
const passes = (r) => lintRecord(r).map((f) => f.pass);

// The three reference kinds, and the values around them, must pass.
assert.deepStrictEqual(lintRecord(rec({
  encrypted: true,
  secretRef: { kind: 'env', ref: 'KEYSTONE_PASSWORD', fingerprint: 'sha256:ab12' },
})), [], 'an env reference must pass');
assert.deepStrictEqual(lintRecord(rec({ secretRef: { kind: 'file', ref: '~/.config/this/keystone.key' } })), [],
  'a file reference must pass');
assert.deepStrictEqual(lintRecord(rec({ secretRef: { kind: 'provider', ref: 'vault://team/keystone' } })), [],
  'a provider reference must pass');
assert.deepStrictEqual(lintRecord(rec({ identity: 'this:sha256:' + 'b'.repeat(64), digest: 'c'.repeat(64) })), [],
  'a content root and a bare digest are hashes, not secrets');
assert.deepStrictEqual(lintRecord(rec({ key: { kind: 'env', ref: 'X' } })), [],
  'a name-shaped key holding a secretRef is the blessed shape');
assert.deepStrictEqual(lintRecord(rec({ proof: { kind: 'signed',
  signature: 'Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MGFiY2RlZg==' } })), [],
  'a public signature is not a secret');

// Each pass, on its own, must refuse.
assert.deepStrictEqual(passes(rec({ note: 'ghp_' + 'a'.repeat(36) })), ['prefix'], 'pass 1: known prefix');
assert.deepStrictEqual(passes(rec({ note: 'dGhpcy1pcy1hLXNlY3JldC12YWx1ZS0xMjM0NTY3ODkw' })), ['entropy'],
  'pass 2: high-entropy string');
assert.deepStrictEqual(passes(rec({ password: 'hunter2' })), ['name'], 'pass 3: name-shaped string');
assert.deepStrictEqual(passes(rec({ connection: { token: 'abc' } })), ['name'], 'pass 3 reaches nested meta');
assert.deepStrictEqual(passes(rec({ password: { value: 'x' } })), ['name'], 'a name-shaped object must still be a secretRef');

// The CLI reports the verdict in its exit code.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
const file = path.join(dir, 'record.json');
const run = () => { try { execFileSync(process.execPath, [path.join(__dirname, 'secrets.cjs'), file], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
fs.writeFileSync(file, JSON.stringify(rec({ secretRef: { kind: 'env', ref: 'X' } })));
assert.strictEqual(run(), 0, 'CLI must pass a reference');
fs.writeFileSync(file, JSON.stringify(rec({ password: 'hunter2' })));
assert.strictEqual(run(), 1, 'CLI must fail a value');
assert.strictEqual((() => { try { execFileSync(process.execPath, [path.join(__dirname, 'secrets.cjs')], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } })(), 2, 'CLI must exit 2 with no file');
fs.rmSync(dir, { recursive: true, force: true });

console.log('SECRETS TEST: PASS (6 clean shapes + 5 must-fail cases across prefix/entropy/name + CLI 0/1/2)');
