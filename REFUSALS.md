# Refusal coverage

Every refusal in `SPEC.md` §18, with one of two statuses and the reason.

- **implemented** - a script in this repository throws it, and a test proves the throw.
- **adopter** - the spec requires the refusal, and the thing that can see the violation is the adopter: a write path, a forge, a profile, or a gate.

The rule this file exists to enforce: **a code is either thrown by code here, or it says who throws it.** Silence is not a status. `scripts/check-coverage.cjs` fails if a code is missing, duplicated, invented, or if an `implemented` row names a script that does not exist.

Current: **25 implemented, 21 adopter-enforced, 46 total.**

| code | status | where | why |
| --- | --- | --- | --- |
| `this_kind_undeclared` | implemented | scripts/doctor.cjs | a record's kind is not in the manifest |
| `this_writer_mismatch` | implemented | scripts/doctor.cjs | a record's producer does not name its kind's declared writer |
| `this_schema_invalid` | implemented | scripts/doctor.cjs, scripts/registry.cjs | manifest, record and chain shape, validated against the declared schema |
| `this_payload_missing` | implemented | scripts/doctor.cjs | a record names bytes that are not there |
| `this_ref_unresolved` | implemented | scripts/doctor.cjs | a ref target is not in the tree |
| `this_stale` | implemented | scripts/doctor.cjs | a payload, or a body-addressed record's canonical body, no longer hashes to its record |
| `this_stale_write` | adopter | write path | needs the principal and the expected hash at write time; this-core or a gate |
| `this_branch_write_main` | adopter | write path | a write targeting staging/main is only visible to the writer |
| `this_ref_staging` | implemented | scripts/doctor.cjs | a blessed record references a record that lives in staging |
| `this_receipt_missing` | adopter | promotion gate | needs to know which changes owe a receipt |
| `this_record_missing` | adopter | doctor, next pass | checkable from files; blocked on defining what counts as an artifact |
| `this_duplicate_id` | implemented | scripts/doctor.cjs | two records share one id |
| `this_node_unresolved` | implemented | scripts/doctor.cjs | a declared node or alias target cannot be reached |
| `this_root_entry` | implemented | scripts/doctor.cjs | a root entry that is not the manifest, a state, `util/`, or carrier metadata |
| `this_nested_unreferenced` | implemented | scripts/doctor.cjs | a nested container with no alias or claim |
| `this_scale_cycle` | adopter | govstruct | scale declarations are a profile concern |
| `this_taxonomy_invalid` | adopter | govstruct | a group named as a state is a policy error |
| `this_dialect_unknown` | adopter | this-core | requires knowing which dialects are implemented |
| `this_dialect_version` | adopter | this-core | requires negotiated ranges |
| `this_dialect_reserved` | implemented | scripts/doctor.cjs | a dialect id takes a state name or another reserved word |
| `this_forge_undeclared` | adopter | forge / this-core | a forge must be declared before it writes |
| `this_forge_version` | adopter | forge / this-core | a version outside its range |
| `this_origin_missing` | adopter | forge | a stamp that produced no origin record |
| `this_origin_drift` | adopter | doctor, next pass | checkable once origin records exist |
| `this_clone_origin_missing` | adopter | forge | a clone with no source origin |
| `this_move_unrecorded` | adopter | forge | a move with no receipt |
| `this_fork_point_unknown` | adopter | forge | a fork from a hash that is not there |
| `this_alias_read_only` | adopter | write path | a write through a read-only alias |
| `this_alias_cycle` | implemented | scripts/doctor.cjs | an alias points at an alias |
| `this_secret_in_record` | implemented | scripts/secrets.cjs | three passes: known prefix, entropy, name shape (§16.2) |
| `this_unsatisfied` | adopter | adopter gate | a declared obligation is not met |
| `this_name_invalid` | implemented | scripts/registry.cjs | a claim name breaks the pattern |
| `this_name_taken` | implemented | scripts/registry.cjs | a second claim without a valid supersede |
| `this_claim_unproven` | implemented | scripts/registry.cjs | a proof kind the registry does not accept |
| `this_identity_drift` | implemented | scripts/doctor.cjs | the head claim's meta.identity against the tree's content root |
| `this_registry_unreachable` | implemented | scripts/registry.cjs | no claim for a name |
| `this_claim_cycle` | implemented | scripts/registry.cjs | a supersede that does not name the current claim |
| `this_secret_unresolved` | adopter | secret adapter | no resolver implementation yet |
| `this_secret_fingerprint_mismatch` | adopter | secret adapter | needs a resolved value to compare |
| `this_role_unknown` | implemented | scripts/doctor.cjs | a grant names a role the manifest does not declare |
| `this_permission_denied` | adopter | write path | needs the principal at the moment of the write |
| `this_grant_expired` | implemented | scripts/doctor.cjs | a grant expiry has passed |
| `this_grant_revoked` | implemented | scripts/doctor.cjs | a grant record carries revoked: true |
| `this_approval_missing` | adopter | promotion gate | a promotion with no approval record |
| `this_escalation_expired` | implemented | scripts/doctor.cjs | an escalation expiry has passed |
| `this_escalation_scope` | implemented | scripts/doctor.cjs | the scope after the first `:` is a state, a namespace, or a declared taxonomy group |

## What "implemented" buys

An `implemented` row is a claim a stranger can check: run `node scripts/doctor.cjs` or `node scripts/registry.cjs` against a broken tree and watch the code come out. An `adopter` row is a promise the spec makes and this repository does not keep on its own - which is fine, because the spec says enforcement is the adopter's, but it has to be visible rather than implied.

## The next pass

The `doctor, next pass` rows are the cheapest remaining work: `this_record_missing` and `this_origin_drift`. Each is a file check with no runtime dependency, and each moves a row from `adopter` to `implemented` with a fixture. `this_secret_in_record` moved off this list when `scripts/secrets.cjs` landed; `this_ref_staging`, `this_dialect_reserved`, `this_role_unknown`, `this_grant_expired`, `this_grant_revoked` and `this_escalation_expired` already have.
