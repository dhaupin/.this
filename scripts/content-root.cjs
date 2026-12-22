#!/usr/bin/env node
// The registry identity: a Merkle root over the manifest and the declared records.
// local/ and util/ are excluded - a root that includes machine-local content
// changes per machine and would make every claim unverifiable. Claims are excluded
// for the same reason: naming a tree must not change what the tree is, or every
// claim is drifted the moment it is written. Nested containers are excluded
// for the same reason: a tree is not content.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const STATES = ['public', 'staging', 'private'];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      // A nested container is a separate tree: its bytes belong to its own root.
      if (fs.existsSync(path.join(p, 'this.json'))) continue;
      walk(p, out);
    } else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

function triples(root) {
  const found = [];
  for (const st of STATES) {
    const dir = path.join(root, st);
    if (!fs.existsSync(dir)) continue;
    for (const f of walk(dir)) {
      let j;
      try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
      if (j && typeof j.kind === 'string' && typeof j.subject === 'string' &&
          j.payload && typeof j.payload.sha256 === 'string') {
        if (j.kind === 'claim') continue;
        found.push(`${j.kind}:${j.subject}:${j.payload.sha256}`);
      }
    }
  }
  return found;
}

function contentRoot(root) {
  const manifest = path.join(root, 'this.json');
  if (!fs.existsSync(manifest)) throw new Error('no this.json at ' + root);
  const mh = sha(fs.readFileSync(manifest));
  const uniq = [...new Set(triples(root))].sort();
  return 'this:sha256:' + sha(mh + '\n' + uniq.join('\n'));
}

if (require.main === module) {
  const root = process.argv[2] || path.join(__dirname, '..', '.this');
  try {
    console.log(contentRoot(root));
  } catch (e) {
    console.error('CONTENT ROOT: FAIL - ' + e.message);
    process.exit(2);
  }
}

module.exports = { contentRoot, triples };
