#!/usr/bin/env node
// Section 18.1: the doctor reports, it never repairs. Exit 0 = zero refusals,
// 1 = refusals found, 2 = the tree could not be read (not a conformance result).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { validate } = require('./schema.cjs');
const { lintRecord } = require('./secrets.cjs');
const { bodySha } = require('./canonical.cjs');
const { contentRoot } = require('./content-root.cjs');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const STATES = ['public', 'staging', 'private', 'local'];
const CONTENT_STATES = ['public', 'staging', 'private'];
const DEFAULT_CARRIER = new Set(['.git', '.gitignore', '.gitattributes', '.gitmodules', '.hg', '.svn', '.github', '.agents']);
const ALLOWED = new Set(['spec', 'states', 'kinds', 'dialects', 'taxonomy', 'forges', 'roles', 'shards', 'registry', 'carrier', 'writers']);
const RECORD_FIELDS = ['id', 'kind', 'subject', 'producer', 'at', 'payload'];

function findSchema(root, rel) {
  if (typeof rel !== 'string') return null;
  for (const p of [path.join(root, rel), path.join(root, '..', rel)]) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const jsonPointer = (p) => (p === '$' ? '' : '#' + p.slice(2));

function walk(dir, out = [], stopAtContainer = false) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (stopAtContainer && fs.existsSync(path.join(p, 'this.json'))) continue;
      walk(p, out, stopAtContainer);
    } else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

function collectAliases(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) { out.push(p); continue; }
    if (e.isDirectory()) {
      if (fs.existsSync(path.join(p, 'this.json'))) continue;
      collectAliases(p, out);
    } else if (e.name.endsWith('.this-alias')) out.push(p);
  }
  return out;
}

function findContainers(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (fs.existsSync(path.join(p, 'this.json'))) { out.push(p); continue; }
    findContainers(p, out);
  }
  return out;
}

function doctor(root) {
  const found = [];
  const add = (code, where, detail) => found.push({ code, where, detail });
  const manifestPath = path.join(root, 'this.json');
  if (!fs.existsSync(manifestPath)) {
    add('this_schema_invalid', 'this.json', 'manifest missing');
    return { found, fatal: true };
  }
  let m;
  try { m = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
  catch (e) { add('this_schema_invalid', 'this.json', 'unparseable: ' + e.message); return { found, fatal: true }; }

  const manifestSchemaPath = findSchema(root, 'kinds/manifest.schema.json')
    || findSchema(root, 'util/kinds/manifest.schema.json');
  let manifestSchema = null;
  if (manifestSchemaPath) {
    try { manifestSchema = JSON.parse(fs.readFileSync(manifestSchemaPath, 'utf8')); }
    catch (e) { add('this_schema_invalid', 'kinds/manifest.schema.json', 'unparseable: ' + e.message); }
  }
  if (manifestSchema) {
    for (const e of validate(manifestSchema, m)) add('this_schema_invalid', 'this.json' + jsonPointer(e.path), e.message);
  } else {
    for (const k of Object.keys(m)) if (!ALLOWED.has(k)) add('this_schema_invalid', 'this.json', `unknown field: ${k}`);
    if (typeof m.spec !== 'string') add('this_schema_invalid', 'this.json', 'spec is required');
    if (m.states && (!Array.isArray(m.states) || m.states.some((s) => !STATES.includes(s)))) add('this_schema_invalid', 'this.json', 'states must be a subset of the four states');
  }
  if (!manifestSchema && (!m.kinds || typeof m.kinds !== 'object' || !Object.keys(m.kinds).length)) {
    add('this_schema_invalid', 'this.json', 'kinds is required');
  }

  const declaredCarrier = new Set(Array.isArray(m.carrier) ? m.carrier.filter((x) => typeof x === 'string') : []);
  const rootAllowed = new Set(['this.json', ...STATES, 'util', ...DEFAULT_CARRIER, ...declaredCarrier]);
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (!rootAllowed.has(e.name)) {
      add('this_root_entry', e.name, 'root entries are the manifest, states, util/, and carrier metadata');
    }
  }

  const nested = [];
  for (const st of CONTENT_STATES) {
    const dir = path.join(root, st);
    if (fs.existsSync(dir)) findContainers(dir, nested);
  }

  const kinds = m.kinds || {};
  const kindSchema = new Map();
  for (const [name, def] of Object.entries(kinds)) {
    if (!def || typeof def !== 'object') { add('this_schema_invalid', `this.json#kinds.${name}`, 'kind must be an object'); continue; }
    if (!manifestSchema) {
      if (typeof def.purpose !== 'string' || !def.purpose.trim()) add('this_schema_invalid', `this.json#kinds.${name}`, 'purpose is required');
      if (typeof def.schema !== 'string') add('this_schema_invalid', `this.json#kinds.${name}`, 'schema is required');
    }
    if (typeof def.schema !== 'string') continue;
    const found = findSchema(root, def.schema);
    if (!found) add('this_schema_invalid', `this.json#kinds.${name}`, `schema not found: ${def.schema}`);
    else kindSchema.set(name, found);
  }
  if (!kinds.tombstone) add('this_kind_undeclared', 'this.json#kinds', 'the reserved kind tombstone must be declared');

  const RESERVED = new Set([...STATES, 'boot', 'snapshots', 'util', 'main', 'this']);
  for (const id of Object.keys(m.dialects || {})) {
    if (RESERVED.has(id)) add('this_dialect_reserved', `this.json#dialects.${id}`, 'a dialect id may not take a reserved word');
  }
  const roles = new Set(Object.keys(m.roles || {}));
  const groups = new Set(Array.isArray(m.taxonomy && m.taxonomy.groups) ? m.taxonomy.groups : []);
  const NAMESPACE = /^@[a-z0-9][a-z0-9._-]{0,63}$/;
  // A scope is a state, a namespace, or a declared taxonomy group - never a free
  // string. A transition (staging->private) is two states.
  const scopeOk = (s) => {
    if (STATES.includes(s) || NAMESPACE.test(s) || groups.has(s)) return true;
    const [from, to, ...rest] = s.split('->');
    return rest.length === 0 && to !== undefined && STATES.includes(from) && STATES.includes(to);
  };

  // Aliases: a symlink or a `.this-alias` pointer, read-only by default.
  // Depth is one - a target that is itself an alias is a configuration problem,
  // not a feature - and a target that does not resolve is not "empty".
  const aliases = [];
  for (const st of STATES) {
    const dir = path.join(root, st);
    if (fs.existsSync(dir)) collectAliases(dir, aliases);
  }
  for (const p of aliases) {
    const rel = path.relative(root, p).split(path.sep).join('/');
    if (fs.lstatSync(p).isSymbolicLink()) {
      if (!fs.existsSync(p)) { add('this_node_unresolved', rel, 'alias target does not exist'); continue; }
      const real = fs.realpathSync(p);
      if (fs.lstatSync(real).isSymbolicLink()) add('this_alias_cycle', rel, 'alias target is itself an alias');
      continue;
    }
    let a;
    try { a = JSON.parse(fs.readFileSync(p, 'utf8')); }
    catch (err) { add('this_schema_invalid', rel, 'unparseable alias: ' + err.message); continue; }
    if (typeof a.target !== 'string' || !a.target) { add('this_schema_invalid', rel, 'alias target is required'); continue; }
    if (a.mode && !['read-only', 'read-write'].includes(a.mode)) add('this_schema_invalid', rel, `alias mode must be read-only or read-write, got ${a.mode}`);
    if (a.target.endsWith('.this-alias')) add('this_alias_cycle', rel, 'alias target is itself an alias');
    const target = path.resolve(path.dirname(p), a.target);
    if (!fs.existsSync(target)) add('this_node_unresolved', rel, `alias target does not exist: ${a.target}`);
  }

  const ids = new Map();
  const idState = new Map();
  const refs = [];
  const claims = [];
  for (const st of STATES) {
    const dir = path.join(root, st);
    if (!fs.existsSync(dir)) continue;
    for (const file of walk(dir, [], true)) {
      const rel = path.relative(root, file).split(path.sep).join('/');
      let r;
      try { r = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (e) { add('this_schema_invalid', rel, 'unparseable: ' + e.message); continue; }
      if (rel.endsWith('/snapshot.json')) {
        if (!r.payload || !r.payload.sha256) add('this_schema_invalid', rel, 'snapshot.json missing payload.sha256');
        if (!kindSchema.has(r.kind)) {
          if (!r.meta || !r.meta.capturedFrom) add('this_schema_invalid', rel, 'snapshot.json missing meta.capturedFrom');
          if (!r.meta || !r.meta.takenAt) add('this_schema_invalid', rel, 'snapshot.json missing meta.takenAt');
        }
      }
      if (!r.kind) { add('this_schema_invalid', rel, 'not a record: no kind'); continue; }
      const schemaPath = kindSchema.get(r.kind);
      if (schemaPath) {
        let schema;
        try { schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8')); }
        catch (e) { add('this_schema_invalid', schemaPath, 'unparseable schema: ' + e.message); schema = null; }
        if (schema) for (const e of validate(schema, r)) add('this_schema_invalid', rel + jsonPointer(e.path), e.message);
      } else {
        for (const f of RECORD_FIELDS) if (!r[f]) add('this_schema_invalid', rel, `missing ${f}`);
      }
      if (!kinds[r.kind]) add('this_kind_undeclared', rel, `kind not declared: ${r.kind}`);
      const writer = m.writers && typeof m.writers === 'object' ? m.writers[r.kind] : null;
      if (typeof writer === 'string' && writer) {
        const prod = typeof r.producer === 'string' ? r.producer : '';
        if (!(prod === writer || prod.startsWith(writer + ' ') || prod.startsWith(writer + '/'))) {
          add('this_writer_mismatch', rel, `producer ${prod || '(missing)'} does not name the writer ${writer} for kind ${r.kind}`);
        }
      }
      for (const s of lintRecord(r)) add('this_secret_in_record', `${rel}#${s.path}`, s.reason);
      if (r.kind === 'claim') claims.push({ rel, r });
      if (r.meta && r.kind === 'grant') {
        if (r.meta.revoked === true) add('this_grant_revoked', rel, 'grant is revoked');
        if (r.meta.expires && Date.parse(r.meta.expires) < Date.now()) add('this_grant_expired', rel, `grant expired at ${r.meta.expires}`);
        if (r.meta.role && roles.size && !roles.has(r.meta.role)) add('this_role_unknown', rel, `role not declared: ${r.meta.role}`);
      }
      if (r.meta && r.kind === 'escalation') {
        if (r.meta.expires && Date.parse(r.meta.expires) < Date.now()) {
          add('this_escalation_expired', rel, `escalation expired at ${r.meta.expires}`);
        }
        if (typeof r.meta.scope === 'string') {
          const i = r.meta.scope.indexOf(':');
          if (i > -1 && !scopeOk(r.meta.scope.slice(i + 1))) {
            add('this_escalation_scope', rel, `scope not declared: ${r.meta.scope.slice(i + 1)}`);
          }
        }
      }
      if (r.payload && r.payload.sha256) {
        const expected = `sha256:${r.payload.sha256}:${r.kind}`;
        if (r.id !== expected) add('this_schema_invalid', rel, `id does not match payload and kind (expected ${expected})`);
        if (ids.has(r.id)) add('this_duplicate_id', rel, `id already used by ${ids.get(r.id)}`);
        else { ids.set(r.id, rel); idState.set(r.id, st); }
        if (r.payload.location && !/^[a-z][a-z0-9+.-]*:\/\//i.test(r.payload.location)) {
          // An absolute URI names bytes this tree does not hold; the doctor is
          // offline, so it cannot verify it and must not call it missing.
          const loc = path.join(root, r.payload.location);
          if (!fs.existsSync(loc)) add('this_payload_missing', rel, `payload not found: ${r.payload.location}`);
          else if (path.resolve(loc) === path.resolve(file)) {
            // The payload is the record's own body (claim, tombstone, receipt).
            if (bodySha(r) !== r.payload.sha256) add('this_stale', rel, 'record body no longer matches payload.sha256');
          } else if (fs.statSync(loc).isDirectory()) {
            // A kind may address a directory as its payload - a keystone of markdown
            // files (kinds/keystone.schema.json) instead of one packed image. There is
            // no single byte stream to hash, so the shape and the per-file hashes belong
            // to the kind's schema. The doctor only refuses a path that is not there.
          } else if (sha(fs.readFileSync(loc)) !== r.payload.sha256) {
            add('this_stale', rel, 'payload no longer matches payload.sha256');
          }
        }
      }
      for (const ref of r.refs || []) refs.push({ rel, id: ref.id, state: st });
    }
  }
  for (const { rel, id, state } of refs) {
    if (!id) continue;
    if (!ids.has(id)) { add('this_ref_unresolved', rel, `ref target not found: ${id}`); continue; }
    if (idState.get(id) === 'staging' && state !== 'staging') {
      add('this_ref_staging', rel, `blessed record references staging: ${id}`);
    }
  }

  const aliasTargets = new Set();
  for (const p of aliases) {
    try {
      if (fs.lstatSync(p).isSymbolicLink()) {
        if (fs.existsSync(p)) aliasTargets.add(fs.realpathSync(p));
      } else {
        const a = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (typeof a.target === 'string' && a.target) {
          const t = path.resolve(path.dirname(p), a.target);
          if (fs.existsSync(t)) aliasTargets.add(fs.realpathSync(t));
        }
      }
    } catch {}
  }
  const claimIdentities = new Set(claims.map((c) => c.r.meta && c.r.meta.identity).filter(Boolean));
  const nestedIdentities = new Set();
  for (const c of nested) {
    const real = fs.realpathSync(c);
    let identity = null;
    try { identity = contentRoot(c); } catch {}
    if (identity) nestedIdentities.add(identity);
    if (!aliasTargets.has(real) && !(identity && claimIdentities.has(identity))) {
      add('this_nested_unreferenced', path.relative(root, c).split(path.sep).join('/'), 'nested container has no alias or claim');
    }
  }

  if (claims.length) {
    const identity = contentRoot(root);
    // Only the head of each name's chain is a current claim; older claims record
    // earlier identities and are history, not drift.
    const superseded = new Set(claims.map((c) => c.r.meta && c.r.meta.supersedes).filter(Boolean));
    for (const { rel, r } of claims) {
      if (superseded.has(r.id)) continue;
      if (r.meta && nestedIdentities.has(r.meta.identity)) continue;
      if (r.meta && typeof r.meta.identity === 'string' && r.meta.identity !== identity) {
        add('this_identity_drift', rel, `claim names ${r.meta.identity}, tree is ${identity}`);
      }
    }
  }

  found.sort((a, b) => (a.code + a.where).localeCompare(b.code + b.where));
  return { found, fatal: false };
}

if (require.main === module) {
  const root = process.argv[2] || path.join(__dirname, '..', '.this');
  const json = process.argv.includes('--json');
  let out;
  try { out = doctor(root); }
  catch (e) { console.error('DOCTOR: cannot read tree - ' + e.message); process.exit(2); }
  if (json) console.log(JSON.stringify(out.found, null, 2));
  else for (const r of out.found) console.log(`${r.code} ${r.where} - ${r.detail}`);
  if (out.found.length === 0) console.log(`DOCTOR: PASS (0 refusals) ${root}`);
  else console.log(`DOCTOR: ${out.found.length} refusal(s)`);
  process.exit(out.fatal ? 2 : out.found.length ? 1 : 0);
}

module.exports = { doctor };
