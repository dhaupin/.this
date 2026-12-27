#!/usr/bin/env node
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const doctor = path.join(__dirname, 'doctor.cjs');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const run = (dir) => { try { execFileSync(process.execPath, [doctor, dir], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
const out = (dir) => { try { return execFileSync(process.execPath, [doctor, dir], { stdio: 'pipe' }).toString(); } catch (e) { return (e.stdout || '').toString(); } };
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'doctor-'));
const put = (d, rel, b) => { const p = path.join(d, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
const manifest = (extra = {}) => JSON.stringify({ spec: '3.0.0',
  kinds: { brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
           tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } }, ...extra });
const record = (kind, subject, payloadSha) => JSON.stringify({ id: `sha256:${payloadSha}:${kind}`,
  kind, subject, producer: 'test', at: '2026-12-05T00:00:00Z',
  payload: { sha256: payloadSha, location: `private/k/${subject}.bin` } });
const recordFrom = (kind, subject, payloadSha, producer) => JSON.stringify({ id: `sha256:${payloadSha}:${kind}`,
  kind, subject, producer, at: '2026-12-05T00:00:00Z',
  payload: { sha256: payloadSha, location: `private/k/${subject}.bin` } });

const clean = mk();
put(clean, 'this.json', manifest());
put(clean, 'util/kinds/brain.schema.json', '{}'); put(clean, 'util/kinds/tombstone.schema.json', '{}');
put(clean, 'private/k/brain/one.json', record('brain', 'one', sha('payload')));
put(clean, 'private/k/one.bin', 'payload');
assert.strictEqual(run(clean), 0, 'clean tree must pass');

const stale = mk();
put(stale, 'this.json', manifest());
put(stale, 'util/kinds/brain.schema.json', '{}'); put(stale, 'util/kinds/tombstone.schema.json', '{}');
put(stale, 'private/k/brain/one.json', record('brain', 'one', sha('payload')));
put(stale, 'private/k/one.bin', 'edited');
assert.strictEqual(run(stale), 1, 'drifted payload must fail');

const undeclared = mk();
put(undeclared, 'this.json', manifest());
put(undeclared, 'util/kinds/brain.schema.json', '{}'); put(undeclared, 'util/kinds/tombstone.schema.json', '{}');
put(undeclared, 'private/k/release/x.json', record('release', 'x', sha('p')));
put(undeclared, 'private/k/x.bin', 'p');
assert.strictEqual(run(undeclared), 1, 'undeclared kind must fail');

const missingSchema = mk();
put(missingSchema, 'this.json', manifest());
assert.strictEqual(run(missingSchema), 1, 'missing schema file must fail');

assert.strictEqual(run(path.join(os.tmpdir(), 'no-such-tree-' + Date.now())), 2, 'unreadable tree must exit 2');


const aliasTree = () => {
  const base = mk();
  const tree = path.join(base, 'tree');
  fs.mkdirSync(tree);
  put(tree, 'this.json', manifest());
  put(tree, 'util/kinds/brain.schema.json', '{}'); put(tree, 'util/kinds/tombstone.schema.json', '{}');
  return { base, tree };
};

const aliasOk = aliasTree();
put(aliasOk.base, 'models/keystone/identity.md', '# brain');
put(aliasOk.tree, 'private/keystone.this-alias', JSON.stringify({ target: '../../models/keystone', mode: 'read-only' }));
assert.strictEqual(run(aliasOk.tree), 0, 'a resolving read-only alias must pass');

const aliasMissing = aliasTree();
put(aliasMissing.tree, 'private/keystone.this-alias', JSON.stringify({ target: '../../models/nope' }));
assert.strictEqual(run(aliasMissing.tree), 1, 'an alias to a missing target must fail');

const aliasChain = aliasTree();
put(aliasChain.base, 'models/keystone/identity.md', '# brain');
put(aliasChain.base, 'models/other.this-alias', JSON.stringify({ target: './keystone' }));
put(aliasChain.tree, 'private/keystone.this-alias', JSON.stringify({ target: '../../models/other.this-alias' }));
assert.strictEqual(run(aliasChain.tree), 1, 'an alias to an alias must fail');


const mkTree = (extraManifest = {}) => {
  const d = mk();
  put(d, 'this.json', JSON.stringify({ spec: '3.0.0',
    kinds: { brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
             tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' },
             grant: { purpose: 'a grant', schema: 'util/kinds/grant.schema.json' },
             escalation: { purpose: 'a waiver', schema: 'util/kinds/escalation.schema.json' } },
    roles: { maintainer: { may: ['put:private'] } }, ...extraManifest }));
  for (const k of ['brain', 'tombstone', 'grant', 'escalation']) put(d, `util/kinds/${k}.schema.json`, '{}');
  return d;
};
const stale_ref = mkTree();
put(stale_ref, 'staging/b/brain/one.json', record('brain', 'one', sha('p1')));
put(stale_ref, 'staging/b/one.bin', 'p1');
put(stale_ref, 'private/k/brain/two.json', JSON.stringify({ ...JSON.parse(record('brain', 'two', sha('p2'))),
  refs: [{ rel: 'derived-from', id: `sha256:${sha('p1')}:brain` }] }));
put(stale_ref, 'private/k/two.bin', 'p2');
assert.strictEqual(run(stale_ref), 1, 'a blessed ref into staging must fail');

const reserved_dialect = mkTree({ dialects: { staging: { version: '3.0.0' } } });
assert.strictEqual(run(reserved_dialect), 1, 'a reserved dialect id must fail');

const expired_grant = mkTree();
put(expired_grant, 'private/k/grant/old.json', JSON.stringify({ id: `sha256:${sha('g')}:grant`,
  kind: 'grant', subject: 'old', producer: 't', at: '2026-01-01T00:00:00Z',
  payload: { sha256: sha('g'), location: 'private/k/g.bin' },
  meta: { principal: 'p', role: 'maintainer', grantor: 'd', expires: '2026-01-02T00:00:00Z' } }));
put(expired_grant, 'private/k/g.bin', 'g');
assert.strictEqual(run(expired_grant), 1, 'an expired grant must fail');

const revoked_grant = mkTree();
put(revoked_grant, 'private/k/grant/rev.json', JSON.stringify({ id: `sha256:${sha('r')}:grant`,
  kind: 'grant', subject: 'rev', producer: 't', at: '2026-01-01T00:00:00Z',
  payload: { sha256: sha('r'), location: 'private/k/r.bin' },
  meta: { principal: 'p', role: 'maintainer', grantor: 'd', revoked: true } }));
put(revoked_grant, 'private/k/r.bin', 'r');
assert.strictEqual(run(revoked_grant), 1, 'a revoked grant must fail');

const unknown_role = mkTree();
put(unknown_role, 'private/k/grant/x.json', JSON.stringify({ id: `sha256:${sha('x')}:grant`,
  kind: 'grant', subject: 'x', producer: 't', at: '2026-01-01T00:00:00Z',
  payload: { sha256: sha('x'), location: 'private/k/x.bin' },
  meta: { principal: 'p', role: 'ghost', grantor: 'd' } }));
put(unknown_role, 'private/k/x.bin', 'x');
assert.strictEqual(run(unknown_role), 1, 'an undeclared role must fail');

const expired_esc = mkTree();
put(expired_esc, 'private/k/escalation/e.json', JSON.stringify({ id: `sha256:${sha('e')}:escalation`,
  kind: 'escalation', subject: 'e', producer: 't', at: '2026-01-01T00:00:00Z',
  payload: { sha256: sha('e'), location: 'private/k/e.bin' },
  meta: { scope: 'promote:staging->private', reason: 'x', by: 'd', expires: '2026-01-02T00:00:00Z' } }));
put(expired_esc, 'private/k/e.bin', 'e');
assert.strictEqual(run(expired_esc), 1, 'an expired escalation must fail');



// Schema validation: the doctor now enforces kinds/*.schema.json, not a hand-rolled
// subset. These cases use the real schemas, so a loosening of either would show up.
const realSchema = (name) => fs.readFileSync(path.join(__dirname, '..', 'kinds', name), 'utf8');
const mkSchemaTree = () => {
  const d = mkTree();
  put(d, 'util/kinds/brain.schema.json', realSchema('brain.schema.json'));
  put(d, 'util/kinds/tombstone.schema.json', realSchema('tombstone.schema.json'));
  put(d, 'util/kinds/grant.schema.json', realSchema('grant.schema.json'));
  put(d, 'util/kinds/escalation.schema.json', realSchema('escalation.schema.json'));
  return d;
};
const claimTree = () => {
  const d = mkSchemaTree();
  put(d, 'this.json', JSON.stringify({ spec: '3.0.0', kinds: {
    brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
    tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' },
    claim: { purpose: 'a name claimed for an identity', schema: 'util/kinds/claim.schema.json' } } }));
  put(d, 'util/kinds/claim.schema.json', realSchema('claim.schema.json'));
  return d;
};

// A scope is a state, a namespace or a declared taxonomy group - never a free
// string, so a typo cannot widen a waiver.
const scopeManifest = (extra = {}) => JSON.stringify({ spec: '3.0.0', kinds: {
  brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
  tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' },
  escalation: { purpose: 'a scoped waiver', schema: 'util/kinds/escalation.schema.json' } }, ...extra });
const escalation = (scope, tag) => JSON.stringify({ id: `sha256:${sha(tag)}:escalation`,
  kind: 'escalation', subject: tag, producer: 't', at: '2026-12-01T00:00:00Z',
  payload: { sha256: sha(tag), location: `private/k/${tag}.bin` },
  meta: { scope, reason: 'x', by: 'd', expires: '2099-01-01T00:00:00Z' } });

const scopeOkTree = mkSchemaTree();
put(scopeOkTree, 'this.json', scopeManifest({ taxonomy: { groups: ['dev'] } }));
put(scopeOkTree, 'private/k/escalation/e1.json', escalation('put:dev', 'e1'));
put(scopeOkTree, 'private/k/escalation/e2.json', escalation('promote:staging->private', 'e2'));
put(scopeOkTree, 'private/k/escalation/e3.json', escalation('put:@dhaupin', 'e3'));
for (const t of ['e1', 'e2', 'e3']) put(scopeOkTree, `private/k/${t}.bin`, t);
assert.strictEqual(run(scopeOkTree), 0, 'a state, a transition, a namespace and a declared group are valid scopes');

const scopeBadTree = mkSchemaTree();
put(scopeBadTree, 'this.json', scopeManifest({ taxonomy: { groups: ['dev'] } }));
put(scopeBadTree, 'private/k/escalation/e4.json', escalation('put:stagng', 'e4'));
put(scopeBadTree, 'private/k/e4.bin', 'e4');
assert.strictEqual(run(scopeBadTree), 1, 'an undeclared scope must fail');
assert.match(out(scopeBadTree), /this_escalation_scope/, 'the refusal must be this_escalation_scope');
const schemaRecord = (extra = {}) => JSON.stringify({ id: `sha256:${sha('sb')}:brain`,
  kind: 'brain', subject: 'one', producer: 'test', at: '2026-12-05T00:00:00Z',
  payload: { sha256: sha('sb'), location: 'private/k/sb.bin' },
  meta: { encrypted: true }, ...extra });

const schemaOk = mkSchemaTree();
put(schemaOk, 'private/k/brain/one.json', schemaRecord());
put(schemaOk, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(schemaOk), 0, 'a schema-valid record must pass');

const schemaMissingMeta = mkSchemaTree();
put(schemaMissingMeta, 'private/k/brain/one.json', schemaRecord({ meta: {} }));
put(schemaMissingMeta, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(schemaMissingMeta), 1, 'a record missing a schema requirement must fail');

const schemaExtraField = mkSchemaTree();
put(schemaExtraField, 'private/k/brain/one.json', schemaRecord({ note: 'not in the schema' }));
put(schemaExtraField, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(schemaExtraField), 1, 'a record with an undeclared field must fail');

const badManifest = mkTree();
put(badManifest, 'util/kinds/manifest.schema.json', realSchema('manifest.schema.json'));
put(badManifest, 'this.json', JSON.stringify({ spec: '3.0.0', mystery: true,
  kinds: { brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
           tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' } } }));
put(badManifest, 'util/kinds/brain.schema.json', '{}'); put(badManifest, 'util/kinds/tombstone.schema.json', '{}');
assert.strictEqual(run(badManifest), 1, 'a manifest with an unknown field must fail its schema');

const secretOk = mkSchemaTree();
put(secretOk, 'private/k/brain/one.json', schemaRecord({ meta: { encrypted: true, secretRef: { kind: 'env', ref: 'KEYSTONE_PASSWORD' } } }));
put(secretOk, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(secretOk), 0, 'a record that references a secret must pass');

const secretPrefix = mkSchemaTree();
put(secretPrefix, 'private/k/brain/one.json', schemaRecord({ meta: { encrypted: true, note: 'ghp_' + 'a'.repeat(36) } }));
put(secretPrefix, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(secretPrefix), 1, 'a token-shaped value must fail');

const secretName = mkSchemaTree();
put(secretName, 'private/k/brain/one.json', schemaRecord({ meta: { encrypted: true, password: 'hunter2' } }));
put(secretName, 'private/k/sb.bin', 'sb');
assert.strictEqual(run(secretName), 1, 'a value under a name-shaped key must fail');

// A body-addressed record (claim, tombstone, receipt) hashes its own body, so the
// doctor must re-canonicalise the body rather than hash the file bytes.
const { bodySha } = require('./canonical.cjs');
const { contentRoot } = require('./content-root.cjs');
const bodyTree = claimTree();
const claimRecord = { kind: 'claim', subject: '@dhaupin/keystone', producer: 'test',
  at: '2026-12-05T00:00:00Z', meta: { identity: contentRoot(bodyTree), claimant: 'dhaupin',
    proof: { kind: 'none', ref: null }, supersedes: null } };
claimRecord.payload = { sha256: bodySha(claimRecord), location: 'private/claims/dhaupin/keystone/1.json' };
claimRecord.id = `sha256:${claimRecord.payload.sha256}:claim`;
put(bodyTree, claimRecord.payload.location, JSON.stringify(claimRecord));
assert.strictEqual(run(bodyTree), 0, 'a body-addressed claim must verify');
claimRecord.meta.claimant = 'mallory';
put(bodyTree, claimRecord.payload.location, JSON.stringify(claimRecord));
assert.strictEqual(run(bodyTree), 1, 'an edited claim body must be stale');

// A claim whose identity no longer matches the tree is drift, even when its body
// is internally consistent (so this is not this_stale).
const driftTree = claimTree();
const driftClaim = { kind: 'claim', subject: '@dhaupin/keystone', producer: 'test',
  at: '2026-12-05T00:00:00Z', meta: { identity: 'this:sha256:' + '0'.repeat(64), claimant: 'dhaupin',
    proof: { kind: 'none', ref: null }, supersedes: null } };
driftClaim.payload = { sha256: bodySha(driftClaim), location: 'private/claims/dhaupin/keystone/1.json' };
driftClaim.id = `sha256:${driftClaim.payload.sha256}:claim`;
put(driftTree, driftClaim.payload.location, JSON.stringify(driftClaim));
assert.strictEqual(run(driftTree), 1, 'a claim naming another identity must fail');
assert.match(out(driftTree), /this_identity_drift/, 'the refusal must be this_identity_drift');

// An absolute URI is bytes this tree does not hold. The doctor is offline, so it
// must not report the payload as missing.
const remotePayload = mkSchemaTree();
put(remotePayload, 'private/k/brain/one.json', schemaRecord({ payload: {
  sha256: sha('sb'), mediaType: 'image/svg+xml', location: 'https://example.com/keystone.svg' } }));
assert.strictEqual(run(remotePayload), 0, 'a remote payload must not be called missing');
// Law 1 at the container root: carrier metadata is not content, and a nested
// container is a reference, not bytes.
const rootOk = mkTree();
fs.mkdirSync(path.join(rootOk, '.git')); fs.mkdirSync(path.join(rootOk, '.agents'));
put(rootOk, '.gitignore', 'local/\n');
assert.strictEqual(run(rootOk), 0, 'default carrier metadata must be allowed at the root');

const rootDeclared = mkTree({ carrier: ['.vscode'] });
fs.mkdirSync(path.join(rootDeclared, '.vscode'));
assert.strictEqual(run(rootDeclared), 0, 'a declared carrier entry must be allowed at the root');

const rootBad = mkTree();
fs.mkdirSync(path.join(rootBad, 'notes'));
assert.strictEqual(run(rootBad), 1, 'an undeclared root entry must fail');
assert.match(out(rootBad), /this_root_entry/, 'the refusal must be this_root_entry');

const nestedOk = mkTree();
put(nestedOk, 'private/vendor/inner/this.json', manifest());
put(nestedOk, 'private/vendor/inner/private/brain/inner.json', record('brain', 'inner', sha('inner')));
put(nestedOk, 'private/vendor/inner/private/k/inner.bin', 'inner');
put(nestedOk, 'private/vendor/inner.this-alias', JSON.stringify({ target: 'inner', mode: 'read-only' }));
assert.strictEqual(run(nestedOk), 0, 'a nested container with an alias must pass');

const nestedBad = mkTree();
put(nestedBad, 'private/vendor/inner/this.json', manifest());
put(nestedBad, 'private/vendor/inner/private/brain/inner.json', record('brain', 'inner', sha('inner')));
put(nestedBad, 'private/vendor/inner/private/k/inner.bin', 'inner');
assert.strictEqual(run(nestedBad), 1, 'a nested container with no reference must fail');
assert.match(out(nestedBad), /this_nested_unreferenced/, 'the refusal must be this_nested_unreferenced');

const nestedClaim = claimTree();
const inner = path.join(nestedClaim, 'private/vendor/inner');
put(inner, 'this.json', manifest());
put(inner, 'private/brain/inner.json', record('brain', 'inner', sha('inner')));
put(inner, 'private/k/inner.bin', 'inner');
const innerIdentity = contentRoot(inner);
const refClaim = { kind: 'claim', subject: '@dhaupin/inner', producer: 'test', at: '2026-12-05T00:00:00Z',
  meta: { identity: innerIdentity, claimant: 'dhaupin', proof: { kind: 'none', ref: null }, supersedes: null } };
refClaim.payload = { sha256: bodySha(refClaim), location: 'private/claims/dhaupin/inner/1.json' };
refClaim.id = `sha256:${refClaim.payload.sha256}:claim`;
put(nestedClaim, refClaim.payload.location, JSON.stringify(refClaim));
assert.strictEqual(run(nestedClaim), 0, 'a nested container named by a claim must pass');

// Rule 8 is checkable when a tree declares writers.
const writerOk = mkTree({ writers: { brain: 'vant' } });
put(writerOk, 'private/k/w.bin', 'w');
put(writerOk, 'private/k/brain/w.json', recordFrom('brain', 'w', sha('w'), 'vant horcrux create 0.4.1'));
assert.strictEqual(run(writerOk), 0, 'a record from its kind\'s writer must pass');

const writerSlash = mkTree({ writers: { brain: 'vant' } });
put(writerSlash, 'private/k/w.bin', 'w');
put(writerSlash, 'private/k/brain/w.json', recordFrom('brain', 'w', sha('w'), 'vant/0.4.1'));
assert.strictEqual(run(writerSlash), 0, 'a writer id with a slash version must pass');

const writerBad = mkTree({ writers: { brain: 'vant' } });
put(writerBad, 'private/k/w.bin', 'w');
put(writerBad, 'private/k/brain/w.json', recordFrom('brain', 'w', sha('w'), 'this-core 3.0.0'));
assert.strictEqual(run(writerBad), 1, 'a record from another tool must fail');
assert.match(out(writerBad), /this_writer_mismatch/, 'the refusal must be this_writer_mismatch');



const dirPayload = mkTree({ kinds: {
  brain: { purpose: 'a brain', schema: 'util/kinds/brain.schema.json' },
  tombstone: { purpose: 'a deletion', schema: 'util/kinds/tombstone.schema.json' },
  keystone: { purpose: 'a plaintext keystone', schema: 'util/kinds/brain.schema.json' } } });
put(dirPayload, 'private/k/keystone/one.json', JSON.stringify({
  id: `sha256:${sha('x')}:keystone`, kind: 'keystone', subject: 'one', producer: 'test',
  at: '2026-12-05T00:00:00Z', payload: { sha256: sha('x'), location: 'private/k/one' },
  meta: { encrypted: false, files: [{ path: 'identity.md', sha256: sha('i') }] } }));
put(dirPayload, 'private/k/one/identity.md', 'i');
assert.strictEqual(run(dirPayload), 0, 'a directory payload must not crash the doctor');

for (const d of [clean, stale, undeclared, missingSchema, aliasOk.base, aliasMissing.base, aliasChain.base, stale_ref, reserved_dialect, expired_grant, revoked_grant, unknown_role, expired_esc, schemaOk, schemaMissingMeta, schemaExtraField, badManifest, secretOk, secretPrefix, secretName, bodyTree, driftTree, scopeOkTree, scopeBadTree, remotePayload, rootOk, rootDeclared, rootBad, nestedOk, nestedBad, nestedClaim, writerOk, writerSlash, writerBad, dirPayload]) fs.rmSync(d, { recursive: true, force: true });
console.log('DOCTOR TEST: PASS (36 cases: clean, stale, undeclared, missing schema, unreadable=2, alias ok/missing/chain, ref into staging, reserved dialect, expired grant, revoked grant, unknown role, expired escalation, schema ok/missing requirement/extra field/manifest, secret ref ok/prefix/name, body-addressed ok/tampered, identity drift, escalation scope ok/bad, remote payload, root carrier ok/declared/bad, nested alias/reference/missing, writer ok/slash/bad, directory payload)');
