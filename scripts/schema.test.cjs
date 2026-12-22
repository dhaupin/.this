#!/usr/bin/env node
// The validator must bite, and the shipped schemas must accept a real document.
// A validator that passes everything proves nothing; a schema nobody can satisfy
// is a rule that cannot be adopted.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { validate, check } = require('./schema.cjs');

const root = path.resolve(__dirname, '..');
const kinds = path.join(root, 'kinds');

const brain = (extra = {}) => ({
  id: 'sha256:' + 'a'.repeat(64) + ':brain',
  kind: 'brain',
  subject: 'keystone',
  producer: 'vant horcrux create 0.4.1',
  at: '2026-12-05T21:40:00Z',
  payload: { sha256: 'a'.repeat(64), mediaType: 'image/svg+xml', location: 'private/keystone/boot/k.svg' },
  meta: { encrypted: true, secretRef: { kind: 'env', ref: 'KEYSTONE_PASSWORD' } },
  ...extra,
});
const errs = (schema, value) => validate(schema, value);
const brainSchema = JSON.parse(fs.readFileSync(path.join(kinds, 'brain.schema.json'), 'utf8'));
const claimSchema = JSON.parse(fs.readFileSync(path.join(kinds, 'claim.schema.json'), 'utf8'));
const grantSchema = JSON.parse(fs.readFileSync(path.join(kinds, 'grant.schema.json'), 'utf8'));
const manifestSchema = JSON.parse(fs.readFileSync(path.join(kinds, 'manifest.schema.json'), 'utf8'));
const omit = (obj, key) => { const copy = { ...obj }; delete copy[key]; return copy; };
const claim = (extra = {}) => ({
  id: 'sha256:' + 'b'.repeat(64) + ':claim',
  kind: 'claim',
  subject: '@dhaupin/keystone',
  producer: 'this-core 3.0.0',
  at: '2026-12-05T21:40:00Z',
  payload: { sha256: 'b'.repeat(64), location: 'private/claims/dhaupin/keystone.json' },
  meta: { identity: 'this:sha256:' + 'c'.repeat(64), claimant: 'dhaupin',
    proof: { kind: 'repo', ref: 'dhaupin/keystone@main' }, supersedes: null },
  ...extra,
});

// The shipped schemas accept a conformant document - including our own manifest.
assert.deepStrictEqual(errs(brainSchema, brain()), [], 'a realistic brain record must validate');
assert.deepStrictEqual(errs(claimSchema, claim()), [], 'a realistic claim record must validate');
assert.ok(errs(claimSchema, { ...claim(), meta: { ...claim().meta, identity: 'sha256:' + 'c'.repeat(64) } }).length,
  'a claim identity without the this: prefix must fail');
const grant = {
  id: 'sha256:' + 'e'.repeat(64) + ':grant',
  kind: 'grant',
  subject: 'dhaupin',
  producer: 'this-core 3.0.0',
  at: '2026-12-05T21:40:00Z',
  payload: { sha256: 'e'.repeat(64), location: 'private/grants/dhaupin.json' },
  meta: { principal: 'dhaupin', role: 'maintainer', grantor: 'dhaupin' },
};
assert.deepStrictEqual(errs(grantSchema, grant), [], 'a grant without revoked must validate: revocation is a later record');
assert.deepStrictEqual(errs(grantSchema, { ...grant, meta: { ...grant.meta, revoked: true } }), [],
  'a revocation record must validate');
assert.ok(errs(manifestSchema, { spec: '3.0.0', kinds: { brain: { purpose: 'a brain', schema: 'kinds/brain.schema.json' } } }).length,
  'a manifest without the reserved tombstone kind must fail');
const carrierManifest = (carrier) => ({ spec: '3.0.0',
  kinds: { tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } }, carrier });
assert.deepStrictEqual(errs(manifestSchema, carrierManifest(['.agents', '.vscode'])), [],
  'declared carrier entries must validate');
assert.ok(errs(manifestSchema, carrierManifest(['../escape'])).length,
  'a carrier entry may not be a path');
assert.ok(errs(manifestSchema, carrierManifest(['.agents', '.agents'])).length,
  'a carrier entry may not repeat');
assert.deepStrictEqual(errs(manifestSchema, { spec: '3.0.0',
  kinds: { tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } },
  writers: { tombstone: 'this-core' } }), [], 'a writers map must validate');
assert.ok(errs(manifestSchema, { spec: '3.0.0',
  kinds: { tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } },
  writers: { tombstone: 'This Core!' } }).length, 'a writer id must be a lowercase tool id');
assert.ok(errs(manifestSchema, { spec: '3.0.0',
  kinds: { tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } },
  writers: { tombstone: 1 } }).length, 'a writer id must be a string');
assert.deepStrictEqual(check(path.join(kinds, 'manifest.schema.json'),
  JSON.parse(fs.readFileSync(path.join(root, '.this', 'this.json'), 'utf8'))), [],
  'the dogfood manifest must validate against manifest.schema.json');

// Each case below must fail for the stated reason, not by accident.
const cases = [
  ['missing required field', brainSchema, omit(brain(), 'producer'), /missing required producer/],
  ['unknown top-level field', brainSchema, brain({ note: 'x' }), /unexpected property/],
  ['wrong kind constant', brainSchema, brain({ kind: 'release' }), /must equal "brain"/],
  ['bad id pattern', brainSchema, brain({ id: 'brain:keystone' }), /does not match/],
  ['bad date-time', brainSchema, brain({ at: 'yesterday' }), /RFC 3339/],
  ['missing meta requirement', brainSchema, brain({ meta: {} }), /missing required encrypted/],
  ['bad enum in nested proof', claimSchema,
    claim({ meta: { ...claim().meta, proof: { kind: 'carrier-pigeon' } } }), /must be one of/],
  ['wrong primitive type', brainSchema, brain({ meta: { encrypted: 'yes' } }), /must be boolean, got string/],
];
for (const [name, schema, value, pattern] of cases) {
  const found = errs(schema, value);
  assert(found.length > 0, `${name} must fail`);
  assert(found.some((e) => pattern.test(e.message)), `${name} must say why: ${JSON.stringify(found)}`);
}

// An unimplemented keyword is an error, never a silent pass.
const unsupported = errs({ type: 'object', $ref: '#/x' }, {});
assert(unsupported.some((e) => /unsupported schema keyword/.test(e.message)), 'an unimplemented keyword must be reported');

// uniqueItems and arrays.
assert(errs({ type: 'array', uniqueItems: true }, [1, 1]).length > 0, 'duplicate items must fail');

// The CLI reports the same verdict in its exit code.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'schema-'));
const inst = path.join(dir, 'ok.json');
fs.writeFileSync(inst, JSON.stringify(brain()));
const run = (args) => { try { execFileSync(process.execPath, [path.join(__dirname, 'schema.cjs'), ...args], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
assert.strictEqual(run([path.join(kinds, 'brain.schema.json'), inst]), 0, 'CLI must pass a valid record');
fs.writeFileSync(inst, JSON.stringify(brain({ at: 'soon' })));
assert.strictEqual(run([path.join(kinds, 'brain.schema.json'), inst]), 1, 'CLI must fail an invalid record');
assert.strictEqual(run([path.join(kinds, 'nope.json'), inst]), 2, 'CLI must exit 2 when it cannot read');
fs.rmSync(dir, { recursive: true, force: true });

console.log('SCHEMA TEST: PASS (dogfood manifest + brain/claim/grant shapes + 8 must-fail cases + unsupported keyword + CLI 0/1/2)');
