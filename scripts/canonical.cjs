#!/usr/bin/env node
// A body-addressed record - a claim, a tombstone, a receipt - carries its own body
// as its payload, so payload.sha256 is the hash of the body, not of the file bytes.
// The canonical form is what makes that verifiable by anyone: keys sorted at every
// level, no insignificant whitespace, arrays in order, null preserved.
const crypto = require('crypto');

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value)
    .sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
    .map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

const bodyOf = (record) => {
  const body = { ...record };
  delete body.id;
  delete body.payload;
  return body;
};

const bodySha = (record) => crypto.createHash('sha256').update(canonical(bodyOf(record))).digest('hex');

module.exports = { canonical, bodyOf, bodySha };
