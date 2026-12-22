#!/usr/bin/env node
// Test vectors for the registry identity. The point of these is the property, not
// the hash: a root that moves when local/ changes is a root nobody can claim.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { contentRoot } = require('./content-root.cjs');

const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'this-root-'));
const put = (dir, rel, body) => {
  const p = path.join(dir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2));
};
const rec = (kind, subject, sha) => ({ id: `sha256:${sha}:${kind}`, kind, subject,
  producer: 'test', at: '2026-12-05T00:00:00Z', payload: { sha256: sha, location: 'x' } });
const manifest = { spec: '3.0.0', kinds: { brain: { purpose: 'x', schema: 'kinds/brain.schema.json' } } };

// 1. local/ and util/ do not move the root
const a = mk();
put(a, 'this.json', manifest);
put(a, 'private/keystone/brain/keystone.json', rec('brain', 'keystone', 'aaa'));
const base = contentRoot(a);
put(a, 'local/keystone/brain/scratch.json', rec('brain', 'scratch', 'zzz'));
put(a, 'util/tmp.json', { kind: 'brain', subject: 'tmp', payload: { sha256: 'q' } });
assert.strictEqual(contentRoot(a), base, 'local/ and util/ must not change the root');

// 2. a record changes it
put(a, 'private/keystone/brain/second.json', rec('brain', 'second', 'bbb'));
assert.notStrictEqual(contentRoot(a), base, 'adding a record must change the root');

// 3. identical triples dedupe, order does not matter
const b = mk();
put(b, 'this.json', manifest);
put(b, 'private/keystone/brain/keystone.json', rec('brain', 'keystone', 'aaa'));
put(b, 'private/other/brain/copy.json', rec('brain', 'keystone', 'aaa'));
const c = mk();
put(c, 'this.json', manifest);
put(c, 'private/keystone/brain/keystone.json', rec('brain', 'keystone', 'aaa'));
assert.strictEqual(contentRoot(b), contentRoot(c), 'duplicate triples must dedupe');

// 4. same bytes under two kinds are two records
const d = mk();
put(d, 'this.json', manifest);
put(d, 'private/k/brain/one.json', rec('brain', 'one', 'aaa'));
put(d, 'private/k/receipt/one.json', rec('receipt', 'one', 'aaa'));
assert.notStrictEqual(contentRoot(d), contentRoot(c), 'kind is part of identity');

// 5. a claim is a name, not content - naming must not move the identity
const e = mk();
put(e, 'this.json', manifest);
put(e, 'private/keystone/brain/keystone.json', rec('brain', 'keystone', 'aaa'));
const beforeClaim = contentRoot(e);
put(e, 'private/claims/dhaupin/keystone/1.json', { id: 'sha256:ccc:claim', kind: 'claim',
  subject: '@dhaupin/keystone', producer: 'test', at: '2026-12-05T00:00:00Z',
  payload: { sha256: 'ccc', location: 'private/claims/dhaupin/keystone/1.json' } });
assert.strictEqual(contentRoot(e), beforeClaim, 'a claim must not change the content root');

// 6. a nested container is a separate tree - its bytes do not move the outer root
const f = mk();
put(f, 'this.json', manifest);
put(f, 'private/keystone/brain/keystone.json', rec('brain', 'keystone', 'aaa'));
const outerBefore = contentRoot(f);
put(f, 'private/vendor/inner/this.json', { spec: '3.0.0', kinds: { brain: { purpose: 'x', schema: 'kinds/brain.schema.json' } } });
put(f, 'private/vendor/inner/private/brain/inner.json', rec('brain', 'inner', 'ddd'));
assert.strictEqual(contentRoot(f), outerBefore, 'a nested container must not change the outer root');
const innerRoot = contentRoot(path.join(f, 'private/vendor/inner'));
put(f, 'private/vendor/inner/private/brain/inner2.json', rec('brain', 'inner2', 'eee'));
assert.notStrictEqual(contentRoot(path.join(f, 'private/vendor/inner')), innerRoot, 'the inner root moves with the inner tree');
assert.strictEqual(contentRoot(f), outerBefore, 'the outer root still does not move');

for (const dir of [a, b, c, d, e, f]) fs.rmSync(dir, { recursive: true, force: true });
console.log('CONTENT ROOT TEST: PASS (6 vectors: local excluded, record changes root, dedupe, kind-scoped, claim excluded, nested container excluded)');
