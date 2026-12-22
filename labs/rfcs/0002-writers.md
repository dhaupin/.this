# RFC 0002 - One writer per fact is checkable

- **Status:** accepted, applied in SPEC 3.0.0-rc1
- **Issue:** #5 (rule 8 has no lint and no refusal)
- **Sections touched:** §2 rule 8, §5, §18
- **Version:** additive. One optional top-level field and one new refusal code.

## Problem

Rule 8 says:

> **One writer per fact.** The tool that knows a thing writes it; nobody re-derives what someone else wrote.

It has no lint and no refusal. The issue asks for one of two things: state what a violation looks like, or demote the rule to guidance.

"Two records for one subject from different producers" is not the test. A subject legitimately has a `brain` written by vant and a `receipt` written by this-core. The fact is kind + subject, and the writer is the tool that owns the kind. Nothing declares which tool owns which kind, so the doctor cannot tell a correct writer from a re-derivation.

## Proposal

A manifest may declare `writers`, a map from kind to tool id:

```json
"writers": { "brain": "vant", "receipt": "this-core", "claim": "this-core" }
```

- A writer id is a tool name, not a version: `^[a-z0-9][a-z0-9._-]*$`.
- A record's `producer` matches its kind's writer when `producer === writer`, or when `producer` starts with `writer + ' '` or `writer + '/'`. That covers `vant horcrux create 0.4.1` and `vant/0.4.1`.
- A record whose kind has a declared writer and whose producer does not match is `this_writer_mismatch`.
- A kind with no declared writer is unchecked. The field is optional; a dialect or a profile may require every kind to declare one.
- The check runs on every record in every state. A staging draft is still a fact; the state changes the audience, not the writer.

The manifest schema gains `writers` (object, string values, pattern). The doctor gains `writers` in `ALLOWED` and the check. A new code `this_writer_mismatch` is added to §18.

## Who it helps

Every adopter with more than one tool writing records: vant writes the brain, this-core writes receipts and claims, a forge writes origin. It turns a law into a refusal without a per-consumer exception. A tree that does not declare `writers` is unchanged.

## Cost

- One optional top-level field and one new refusal code, both additive.
- The producer convention must start with the tool id. A producer like `vant-horcrux` does not match `vant`; the spec defines the match, so the fix is a producer string, not a schema change.
- A kind with no writer is unchecked, so the law is only as strong as the declaration. That is the same trade as `carrier`: the declaration lives in the hashed manifest and is reviewable. Requiring a writer for every kind would break every existing manifest, so it belongs in a dialect or profile, not the core.
- The doctor checks the declaration. It cannot know whether the tool actually wrote the bytes - a producer string is self-asserted. The check catches a re-derivation by the wrong tool, which is the failure the law names. It does not catch a tool lying about its name; provenance signatures are a separate question.

## Spec text (if accepted)

**§2, rule 8** append:

> A tree may declare `writers` in the manifest, one tool id per kind. A record whose `producer` does not name its kind's writer is `this_writer_mismatch`. A kind with no declared writer is unchecked.

**§5** add:

> `writers` - optional. A map from kind to the tool id that owns it. The producer of a record of that kind must equal the id, or start with `<id> ` or `<id>/`.

**§18** add:

> | `this_writer_mismatch` | a record's producer does not name its kind's declared writer |

## Implementation plan (if accepted)

1. `SPEC.md`: rule 8, §5, §18.
2. `kinds/manifest.schema.json`: `writers` object, `additionalProperties` string pattern.
3. `scripts/doctor.cjs`: `writers` in `ALLOWED`; compare `m.writers[r.kind]` to `r.producer`.
4. Fixtures: a brain record from `vant ...` passes; from `this-core ...` fails; a kind with no writer is unchecked.
5. `REFUSALS.md`, `labs/coverage.md`: 46 codes, 25 implemented, 21 adopter.
6. `AGENTS.md`: counts.

## Applied

Applied in the change that accepted this RFC: `SPEC.md` rule 8, §5 and §18; `kinds/manifest.schema.json`; `scripts/doctor.cjs`; fixtures in `scripts/doctor.test.cjs` and `scripts/schema.test.cjs`. Counts: 46 codes, 25 implemented, 21 adopter-enforced.

## Alternatives considered

- **Demote rule 8 to guidance.** Rejected: a law with no lint is the thing the spec exists to end; the `writers` map makes it checkable with one field.
- **Infer the writer from the kind name.** Rejected: the spec does not learn tool names (law 11).
- **Check "two records, one subject, two producers".** Rejected: a subject legitimately has records of different kinds from different tools; the violation is per kind, not per subject.

## Open questions

- Should `writers` be per kind or per (kind, subject)? Per kind is the smallest checkable unit; a tool that owns a kind owns every subject of it. A per-subject exception is a dialect.
- Should `tombstone` declare a writer? Whoever deletes writes it; a tree that wants the check declares the deleter. The reserved kind is not special here.
- Should a missing `writers` entry warn? The spec has no warnings; optional means unchecked. A dialect can require it.
