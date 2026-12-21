#!/usr/bin/env node
// Section 16.2: a record may reference a secret, never carry one. Three passes -
// known prefixes, entropy, and name shape. This is a net, not a wall: the spec
// says so, and a lint that promises a guarantee is lying.
const fs = require('fs');

const PREFIXES = ['ghp_', 'gho_', 'ghu_', 'ghs_', 'github_pat_', 'glpat-',
  'sk-', 'sk_live_', 'sk_test_', 'rk_live_', 'pk_live_',
  'xoxb-', 'xoxp-', 'xoxa-', 'xoxr-', 'npm_', 'pypi-', 'dckr_pat_',
  'AKIA', 'ASIA', 'AIza', 'ya29.', '-----BEGIN'];
const NAME = /(password|passwd|token|secret|key|credential)/i;
// These keys are public by definition - a signature, a hash, an identity. The
// entropy pass would otherwise refuse every signed claim, which is a lint nobody
// can adopt. The name-shape pass still runs on them.
const PUBLIC = /^(signature|fingerprint|digest|hash|sha256|identity|id)$/i;
const TOKEN = /^[A-Za-z0-9+/=_.~-]{24,}$/;
const HEX = /^[a-f0-9]+$/i;
const KINDS = ['env', 'file', 'provider'];

function entropy(s) {
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  let h = 0;
  for (const n of counts.values()) { const p = n / s.length; h -= p * Math.log2(p); }
  return h;
}

const isSecretRef = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
  && KINDS.includes(v.kind) && typeof v.ref === 'string' && v.ref.length > 0;

// Pass 3 applies to every key, not just top-level meta: a nested `password` is the
// same mistake as a top-level one.
function lintRecord(record) {
  const found = [];
  const walk = (value, at, publicValue = false) => {
    if (typeof value === 'string') {
      if (publicValue) return;
      if (PREFIXES.some((p) => value.startsWith(p))) {
        found.push({ path: at, pass: 'prefix', reason: 'value starts with a known secret prefix' });
      } else if (TOKEN.test(value) && !HEX.test(value) && entropy(value) >= 4.0) {
        found.push({ path: at, pass: 'entropy', reason: 'long high-entropy string' });
      }
      return;
    }
    if (Array.isArray(value)) { value.forEach((v, i) => walk(v, `${at}[${i}]`)); return; }
    if (!value || typeof value !== 'object') return;
    for (const [k, v] of Object.entries(value)) {
      const child = `${at}.${k}`;
      if (NAME.test(k) && !isSecretRef(v)) {
        found.push({ path: child, pass: 'name', reason: 'a name-shaped key must be a secretRef object, never a value' });
      }
      walk(v, child, PUBLIC.test(k));
    }
  };
  walk(record && record.meta ? record.meta : {}, 'meta');
  return found;
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) { console.error('usage: secrets.cjs <record.json>'); process.exit(2); }
  let record;
  try { record = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { console.error('SECRETS: cannot read - ' + e.message); process.exit(2); }
  const found = lintRecord(record);
  for (const f of found) console.error(`${f.path} - ${f.reason} (${f.pass})`);
  if (found.length) { console.error(`SECRETS: FAIL (${found.length})`); process.exit(1); }
  console.log('SECRETS: PASS');
}

module.exports = { lintRecord, isSecretRef, entropy };
