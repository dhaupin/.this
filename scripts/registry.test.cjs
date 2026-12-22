#!/usr/bin/env node
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const reg = path.join(__dirname, 'registry.cjs');
const doctor = path.join(__dirname, 'doctor.cjs');
const { contentRoot } = require('./content-root.cjs');
const run = (args) => { try { return { code: 0, out: execFileSync(process.execPath, [reg, ...args], { stdio: 'pipe' }).toString() }; } catch (e) { return { code: e.status, out: (e.stderr || '').toString() }; } };
const runDoctor = (root) => { try { execFileSync(process.execPath, [doctor, root], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
const tree = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'reg-'));
  fs.mkdirSync(path.join(d, 'util', 'kinds'), { recursive: true });
  for (const k of ['tombstone', 'claim']) {
    fs.copyFileSync(path.join(__dirname, '..', 'kinds', `${k}.schema.json`), path.join(d, 'util', 'kinds', `${k}.schema.json`));
  }
  fs.writeFileSync(path.join(d, 'this.json'), JSON.stringify({ spec: '3.0.0', kinds: {
    tombstone: { purpose: 'a deleted subject, recorded', schema: 'util/kinds/tombstone.schema.json' },
    claim: { purpose: 'a name claimed for an identity', schema: 'util/kinds/claim.schema.json' } } }));
  return d;
};
const store = () => fs.mkdtempSync(path.join(os.tmpdir(), 'regstore-'));

const a = tree();
const registry = store();
const first = run(['claim', registry, a, '@dhaupin/keystone', 'repo:dhaupin/.this@main', '--claimant', 'dhaupin']);
assert.strictEqual(first.code, 0, 'first claim must succeed');
const ident = JSON.parse(first.out).identity;
assert.match(ident, /^this:sha256:[a-f0-9]{64}$/, 'identity must be a content root');
assert.strictEqual(contentRoot(a), ident, 'claiming must not move the content root');
assert.strictEqual(runDoctor(a), 0, 'a claimed tree must pass the doctor');
assert.strictEqual(fs.existsSync(path.join(a, 'registry')), false,
  'the registry must not write into the root of the tree it names');
assert.ok(fs.existsSync(path.join(registry, 'index.json')), 'the index lives in the registry store');
assert.ok(fs.existsSync(path.join(registry, 'chain.json')), 'the chain lives in the registry store');

assert.strictEqual(run(['claim', registry, a, '@dhaupin/keystone', 'repo:x@main']).code, 1, 'second claim must be refused');
assert.strictEqual(run(['claim', registry, a, '@Dhaupin/Keystone', 'repo:x@main']).code, 1, 'bad name must be refused');
assert.strictEqual(run(['claim', registry, a, '@dhaupin/other', 'carrier-pigeon:x']).code, 1, 'unknown proof kind must be refused');
assert.strictEqual(run(['resolve', registry, '@dhaupin/keystone']).code, 0, 'resolve must find the claim');
assert.strictEqual(JSON.parse(run(['verify', registry]).out).entries, 1, 'chain must verify');

const firstClaim = JSON.parse(first.out).claim;
const sup = run(['claim', registry, a, '@dhaupin/keystone', 'repo:dhaupin/.this@staging', '--supersede', firstClaim]);
assert.strictEqual(sup.code, 0, 'supersede must succeed');
assert.strictEqual(JSON.parse(run(['verify', registry]).out).entries, 2, 'chain grows by one');
assert.strictEqual(runDoctor(a), 0, 'a superseded claim must still pass the doctor');
assert.strictEqual(fs.readdirSync(path.join(a, 'private', 'claims', 'dhaupin', 'keystone')).length, 2,
  'a supersede appends a claim record, never overwrites one');
const chFile = path.join(registry, 'chain.json');
const ch = JSON.parse(fs.readFileSync(chFile, 'utf8'));
ch[0].identity = 'this:sha256:' + '0'.repeat(64);
fs.writeFileSync(chFile, JSON.stringify(ch, null, 2));
assert.strictEqual(run(['verify', registry]).code, 1, 'a tampered chain must fail');

fs.rmSync(registry, { recursive: true, force: true });
fs.rmSync(a, { recursive: true, force: true });
console.log('REGISTRY TEST: PASS (8 cases: claim, identity, split store, duplicate, bad name, bad proof, resolve+verify, supersede, tamper)');
