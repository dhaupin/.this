#!/usr/bin/env node
// A JSON Schema 2020-12 subset, enough for kinds/*.schema.json and the manifest.
// The spec ships a guard, not a package, so this has no dependency. A schema that
// uses a keyword this validator does not implement is reported as an error: a
// validator that silently ignores a rule is worse than no validator at all.
const fs = require('fs');

const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const UNSUPPORTED = ['$ref', 'patternProperties', 'propertyNames', 'dependentSchemas',
  'dependentRequired', 'if', 'then', 'else', 'contains', 'minContains', 'maxContains',
  'prefixItems', 'unevaluatedProperties', 'unevaluatedItems'];

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function validate(schema, value, at = '$') {
  const errors = [];
  const fail = (where, message) => errors.push({ path: where, message });

  if (schema === true || schema === undefined) return errors;
  if (schema === false) { fail(at, 'schema is false'); return errors; }
  if (typeof schema !== 'object' || Array.isArray(schema)) { fail(at, 'schema is not an object'); return errors; }

  for (const keyword of UNSUPPORTED) {
    if (keyword in schema) fail(at, `unsupported schema keyword: ${keyword}`);
  }

  if ('const' in schema && !same(value, schema.const)) fail(at, `must equal ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.some((e) => same(value, e))) {
    fail(at, `must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`);
  }

  if (schema.type) {
    const want = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!want.includes(typeOf(value))) {
      fail(at, `must be ${want.join('|')}, got ${typeOf(value)}`);
      return errors;
    }
  }

  if (typeof value === 'string') {
    if (typeof schema.minLength === 'number' && value.length < schema.minLength) fail(at, `shorter than ${schema.minLength}`);
    if (typeof schema.maxLength === 'number' && value.length > schema.maxLength) fail(at, `longer than ${schema.maxLength}`);
    if (typeof schema.pattern === 'string') {
      let re;
      try { re = new RegExp(schema.pattern); } catch (e) { fail(at, `bad schema pattern: ${e.message}`); }
      if (re && !re.test(value)) fail(at, `does not match ${schema.pattern}`);
    }
    if (schema.format === 'date-time' && (!RFC3339.test(value) || Number.isNaN(Date.parse(value)))) {
      fail(at, 'not an RFC 3339 date-time');
    }
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) fail(at, `less than ${schema.minimum}`);
    if (typeof schema.maximum === 'number' && value > schema.maximum) fail(at, `greater than ${schema.maximum}`);
  }

  if (Array.isArray(value)) {
    if (schema.items && typeof schema.items === 'object') {
      value.forEach((v, i) => errors.push(...validate(schema.items, v, `${at}[${i}]`)));
    }
    if (schema.uniqueItems === true) {
      const seen = new Set();
      value.forEach((v, i) => {
        const k = JSON.stringify(v);
        if (seen.has(k)) fail(`${at}[${i}]`, 'duplicate item');
        seen.add(k);
      });
    }
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const req of schema.required || []) {
      if (!(req in value)) fail(at, `missing required ${req}`);
    }
    const props = schema.properties || {};
    for (const [k, v] of Object.entries(value)) {
      if (k in props) errors.push(...validate(props[k], v, `${at}.${k}`));
      else if (schema.additionalProperties === false) fail(`${at}.${k}`, 'unexpected property');
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        errors.push(...validate(schema.additionalProperties, v, `${at}.${k}`));
      }
    }
  }

  for (const s of schema.allOf || []) errors.push(...validate(s, value, at));
  if (Array.isArray(schema.anyOf) && !schema.anyOf.some((s) => validate(s, value, at).length === 0)) {
    fail(at, 'does not match anyOf');
  }
  if (Array.isArray(schema.oneOf)) {
    const hits = schema.oneOf.filter((s) => validate(s, value, at).length === 0).length;
    if (hits !== 1) fail(at, `matches ${hits} of oneOf, expected 1`);
  }

  return errors;
}

function check(schemaPath, instance) {
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  return validate(schema, instance);
}

if (require.main === module) {
  const [schemaPath, instancePath] = process.argv.slice(2);
  if (!schemaPath || !instancePath) { console.error('usage: schema.cjs <schema.json> <instance.json>'); process.exit(2); }
  let errors;
  try { errors = check(schemaPath, JSON.parse(fs.readFileSync(instancePath, 'utf8'))); }
  catch (e) { console.error('SCHEMA: cannot read - ' + e.message); process.exit(2); }
  if (errors.length) {
    for (const e of errors) console.error(`${e.path} - ${e.message}`);
    console.error(`SCHEMA: FAIL (${errors.length})`);
    process.exit(1);
  }
  console.log('SCHEMA: PASS');
}

module.exports = { validate, check };
