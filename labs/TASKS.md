# TASKS - this

The rolling work log. Every session appends; the log is the memory.

## 2026-12-05 - labs set up, and what v0.3.0 is for

The spec has been a container since v0.2.0 and it is a good one: three files that say who, how and what, and a namespace per tool so the landscape's mess lands inside `.this/` instead of at the project root. What it has never had is a way to say what a tree *holds*. A published package, a database, a subscription and a brain are four records, and today each one would grow its own shape.

`labs/prd-this.md` proposes the record layer for v0.3.0: a manifest that declares kinds, records that name a payload without carrying it, one resolver for the edges, and a tombstone because a content-addressed store has no version history to put a deletion in. The reconciliation with v0.2.0 is the part worth reading twice: a **namespace is a producer** and a **tier is an audience**, two axes, both kept, and a v0.2 tree is a valid v0.3 tree with no manifest.

The naming is settled and checked rather than assumed. The directory is `.this/`, the manifest is `.this/this.json`, the packages are `this-core` - free on npm, PyPI, crates.io and GitHub as of today - and the wire verb stays `this.put` because a string is never a keyword. No binding may be named `this`: it is a keyword in half the ecosystem, and `import this` in Python is already taken by a joke.

### Tasks

- [ ] SPEC 3.0: data/artifact modes and the `boot/` convention (written; needs the first artifact): manifest, record, lifecycle, tombstone, v0.2 compatibility rule
- [ ] `this.json` schema + `kinds/` schemas, with one fixture that refuses an undeclared kind
- [ ] generate `.this/keystone/boot/keystone-p_truearch.svg` with vant, then describe it as the first `brain` record and verify its hash
- [ ] tombstone record shape, with a test that a deleted subject is not silent
- [ ] `this-core` package: validator and resolver, so adopters do not reimplement the grammar
- [ ] railyard adoption: `this.put/get/resolve`, and one test that every lane record is describable
- [x] this spec writes the staging rule (SPEC 3.0 section 8, ladder `local -> staging -> private -> public`)
- [ ] packstruct adds the `staging` root
- [ ] vant adds the `staging` boot target
- [ ] railyard learns the tier in `state.json`
- [ ] `this_ref_staging` refusal: a published record may not point into `staging/`, with a fixture that tries
- [ ] staging sandbox obligations: a doctor check per adopter (read-only prod access declared, promotion sanitization step present, fail-closed flag)
- [ ] staging flow: `put --if-match <sha256>` with `this_stale_write`, so a stale writer is refused instead of clobbering
- [ ] staging flow: promotion requires a green gate and empties staging; a permanently full staging is refused
- [ ] branches: `this_branch_write_main` refusal and reserved branch names, with a fixture that writes to `main` and must fail
- [ ] branches: fast-forward merge into `staging/main/`, branch deleted on promotion
- [ ] snapshots: `<tier>/<namespace>/snapshots/<id>/` with a colocated `snapshot.json`, immutable once written
- [ ] snapshots: id is `YYYY-MM-DDTHH-MMZ-<sha256[:12]>`, so a capture verifies without trusting the folder name
- [ ] decide the five open questions in the PRD (tier/namespace nesting, v0.2 default tier, who writes `local/`, manifest version semantics, public provenance budget)

## 2026-12-05 - staging is a tier, not a convention

Confirmed: the family rigging has a gap between `private` (every change owes a record and a tombstone) and `local` (nobody can see it and nothing is audited). `staging/` fills it: committed, shared, visible, and explicitly disposable, with no tombstone owed because it has no history contract.

One rule pays for the tier: nothing blessed may reference the landing pond. A `public/` or `private/` record whose `refs` point into `staging/` is refused (`this_ref_staging`), so "temporarily staged" cannot become a permanent invisible dependency.

Only vant and packstruct need to carry the dialect; everything else inherits it through their rigging. Order: this writes the rule, packstruct adds the root, vant adds the boot target, railyard learns the tier in `state.json`.

## 2026-12-05 - staging is a sandbox, enforced by adopters

The tier exists so people can test against production-like systems without risking production. The spec cannot give anyone a sandbox - it describes a directory - but it can say what the directory is for, so an adopter has something to enforce rather than a folder to fill.

SPEC 3.0 section 8.1 states five obligations: production access from staging is scoped and read-only by default; promotion sanitizes secrets and personal data as a distinct step; failure is fail-closed; every staging artifact carries provenance; and nothing blessed may reference the pond. It also names the anti-patterns a doctor can refuse - staging that writes to production, a production secret in `meta`, promotion by `git mv`, a public payload copied out of staging unchecked.

The spec does not define a sandbox, a credential model or a redaction engine. A spec that owns those becomes a framework nobody can implement twice.

## 2026-12-05 - the staging flow

Staging needs a flow, not just a folder. The family already runs one on branches - staging is a fast-forward mirror of main, a tag drives the ladder, changes reach main through a PR. SPEC 3.0 section 8.2 applies that flow to artifacts and defines properties rather than tooling: singular reviewable ingress, a gate before admission, approval independent of authorship, rebase-not-force, and promotion that empties the pond.

The checkable rule is no clobbering: a write declares the hash it expects to replace, and a stale writer is refused as `this_stale_write` instead of overwriting a collaborator's work. That turns "don't clobber" from a politeness into a refusal.

Where a tree uses GitHub the mapping is a staging branch with PRs, CI and no force-push. The tier and the branch are two implementations of one flow, and a tree running both should keep them saying the same thing.

## 2026-12-05 - branches nest inside staging

Nothing writes staging directly any more: a change is proposed on `.this/staging/<branch>/` and merged into `staging/main/`, the admitted line that advances by fast-forward only - the family's own staging-is-a-mirror-of-main relationship written as a path.

A fifth root (`.this/branches/`) was considered and rejected. A branch is staging-tier material by nature - shared, visible, unapproved, disposable - so a separate root would duplicate the tier's rules under a new name and add a fifth dialect that vant and packstruct would have to carry. One tier with a branch dimension is one thing to implement; two roots is two.

The condition that would reverse the decision is an audience difference, not a workflow difference: per-tenant branches, or a partner who may read a branch but not the pond.

## 2026-12-05 - snapshots are history, not a root

Backups, captures, exports, dumps and pre-migration states needed a home. They did not get a fifth root: a snapshot lives beside the live artifact at the same depth - `.this/<tier>/<namespace>/snapshots/<id>/` - because it is the same audience and the same producer, one point in time earlier. A root would have broken the law that the path answers the audience question first, and made a snapshot's tier something to remember instead of something to read.

A snapshot is immutable, its id is `YYYY-MM-DDTHH-MMZ-<sha256[:12]>`, and a colocated `snapshot.json` records what it captured, so a directory can be archived or handed on without a lookup table. Retention is the adopter's business - the spec requires that a capture is immutable and verifiable, not how many to keep.

## 2026-12-05 - the cross-dialect gaps

Wrote down the ten places this, vant and packstruct can disagree, each with an owner. The two that matter most: gap 1, where a brain lives (vant's `models/public/<brain>/boot/` versus `.this/<tier>/<namespace>/boot/`) - two layouts for one artifact is the split that survives for years because each side is internally consistent; and gap 6, the password in the horcrux filename, which the spec now blesses as a path without saying it is a convention and not a secret store.

The rest are a shared glossary (tier names, reserved subdirectory names), a version handshake, one writer for the record, CAS in vant's writes, a migration path for 0.2 trees, promotion receipts, and what happens when a pack ships a `.this/` into a tree that already has one.

## 2026-12-05 - aliases, and this becomes the canonical glossary

Three gaps closed by decision. **Aliases** (SPEC 9.3): vant stays at `models/`; a tree points `.this/<tier>/<namespace>` at it with a symlink or a `.this-alias` pointer file, read-only by default, because nobody refactors for an untested folder - they alias it. The tier is the path, not the target, so the same bytes can be private here and something else there. No chains, and a record written through an alias records the hop.

**The password in the horcrux filename is intentional** - it boots a dev-friendly brain. The family law is only that `boot/` means an artifact that runs something; the format and the naming are the producer's business.

**This spec is the canonical source of the glossary.** vant and packstruct are the primitives and protos these ideas came from; they were never a canonical source of truth, and that is what `.this` steps in to be.

## 2026-12-05 - the spec grows an engine

Six decisions, taken on the footing that this is infrastructure and not a prototype. A **dialect engine** so a tier can carry its own schemas and versions through the spec without forking it - four fields, one resolution order, add-or-tighten but never remove-or-loosen. **Receipts** as records, so a promotion without a receipt is refused and "who put this here" is answerable without a service. **Cascade, hierarchy and sharding** as resolution: a chain of parents child-first, a tree of declared children with one owner per record, and shards that may be an alias, a path or a URI with an unreachable shard refused rather than reported empty. **Migrations** numbered, forward-only, idempotent, snapshot-first, recorded in the manifest and refused when unapplied - the first is `0001-root-namespaces-to-tiers`. **Snapshot lint** rather than ownership: minimum fields, producer's business beyond that.

Still open: who writes the record when a horcrux already carries its metadata inside the SVG (a subspec, deferred), and whether compare-and-swap belongs in vant's write path (a conversation, with a PR to vant's axolotl honing support allowed).

## 2026-12-05 - tresridge as the sanity frame, and the two vant questions

`tresridge` should own the `.this` resolver, because `refs` is a `.tres` edge with a name. That makes a `tresridge lint .this/` the natural CI frame for every refusal this spec has written: unresolved refs, cascade and ref cycles, duplicate ids, a blessed record pointing into staging, a stale payload, an unowned record in a hierarchy, an unreachable shard. `.this` gives tresridge the consumer it has been missing - a real tree with aliases, shards, cascade and immutable snapshots instead of synthetic fixtures - and tresridge gives `.this` a validator, so the refusals are real rather than prose.

Two questions go to vant. **Who writes the record**: vant should write `snapshot.json` at create time (`horcrux create --record`) because only vant knows what is inside the SVG; `.this` lints it, and an L3 artifact with no record is refused as `this_record_missing` rather than inferred from a filename. **CAS in vant's writes**: vant already has `horcrux verify` and an anchor ledger, so `--if-match` on brain writes is the same anchor applied to the write path; the question is whether vant's models writes go through one function, because one guard there covers every writer.

## 2026-12-05 - tresridge is three ridges, not a parser

Correction worth keeping: tresridge is not a Godot `.tres` parser and not a lint for one file format. The name is three ridges - **data, conformance, stability** - and the relation grammar is one facet. That maps onto this spec cleanly: `refs`, ids and payload hashes are the data ridge; the manifest, dialects, tiers and kinds are conformance; migrations, tombstones, immutable snapshots and shards are stability. A resolver that only checked edges would be one ridge of three, and a tree can be wrong in the other two - it can declare a dialect it does not satisfy, or migrate and leave a snapshot pointing at bytes that moved.

## 2026-12-05 - the build plan, and the colleagues

`labs/build-plan.md` is written for a team of agents: eight workstreams, each with an owner repository, a boundary it must not cross, an acceptance test and its refusals, plus ten invariants and seven do-not rules. The rule that makes it usable is that a workstream outside its owner is a bug, not a shortcut.

The cast is now written down as colleagues rather than dependencies. tresridge is the judgment (data, conformance, stability), govstruct is the framing that lets a tree declare and enforce its own profile, packstruct is the primitive that carries the dialect, vant is the producer, memstruct is the merge contract, synmergia is the first major adopter, railyard is the router. Two laws hold the cast together: one writer per fact, and the spec defines, the primitive implements, the package distributes.

The milestone that proves the spec is one record: keystone's horcrux, generated by vant, recorded by vant, verified by this-core, linted across all three ridges, promoted with a receipt. If a workstream cannot contribute to that, it is not in this build yet.

## 2026-12-05 - forges are producers, and a tree records its own making

The family operates forges - coreforge stamps a site, monoforge stamps a repository, creadev mints a marketing site - so `.this` gained the section that lets a tree say what made it. An `origin` record carries the forge id and version, the recipe id/version/hash, the inputs and outputs hashes and a receipt; a `recipe` record names the template and survives the forge moving on; the manifest declares which forges may touch the tree, and an undeclared forge is refused.

Four operations share one shape - stamp, forge, clone, artifact - and three rules make them safe: idempotent (a second stamp with the same inputs is a no-op, not a second history), merging never clobbering (a stamp into an existing `.this/` merges by memstruct or refuses without `--merge`), and an upgrade is a migration with a new origin record, never a silent rewrite.

Offline verification is the point: origin and recipe carry hashes, so a tree proves its lineage with no forge installed and no network. A forge whose work cannot be verified offline is one nobody can audit, and "what made this, and did it make the same thing twice" is the first question after an incident.

## 2026-12-05 - railyard edges observed, and the enterprise scope stated

A read-only pass over railyard found nine edges, none solved here: its `state.json` declares three tiers against this spec's four; "staging" is already a directory name (`coreforge-staging/`) and now collides in prose with the tier; its hash-chained `mounts/ledger.json` is the same shape as a receipt chain but runtime and gitignored; `boot: {}` on every mount is a third use of the word; railyard throws `railyard_*` where this spec throws `this_*`; railyard is the process that drives stamps, so the one-writer rule needs an answer for "the router drove the forge"; and the door has no `.this` surface at all.

The enterprise scope is now written down as a tension rather than a feature list: ISO regimes, audits, traces, mesh, travelers, accountability and governance, against adoption by a rando project with a symlink. The resolution is the one already used throughout - the spec owns the boundary, the adopter owns the enforcement - and the test for anything new is whether it lands as a record kind, a manifest field, a refusal, or a govstruct profile. If it needs none of those, it does not belong in the spec.

## 2026-12-05 - adoption is one-way

Written down as law 9: a consumer adopts the spec, the spec does not adopt a consumer's shape. railyard, monoforge, coreforge and Creadev adopt `.this`. Catering is allowed when it makes the space more solid, efficient, transparent or flexible for everyone, and refused when it exists to spare one consumer a change. The test is one question: does this make the spec better for every adopter, or only for this one? If only for this one, it is a dialect, a record kind, or a govstruct profile - which exist so the spec does not have to bend.

Which settles railyard's three tiers: that is W8's work to move, not a reason to drop `staging`, and the alias rule, the migration lane and the dialect engine already make the move cheap.

## 2026-12-05 - the 3.0 review, before the lock

Read the spec end to end looking for edges, gaps and thought bugs, and found twenty. Seven are blocking because the document contradicts itself: records have three incompatible paths (5, 8.3, 9.2, 9.3), L1 cannot coexist with law 6, 8.2 and 8.3 are interleaved, a tombstone cannot be a record (payload is required and the id derives from payload bytes), a receipt does not satisfy the record shape, law 4 still says the tier is an audience while section 8 says staging is readiness, and law 6 predates staging.

Eight more are shapes that cannot be implemented as written: the `.this-alias` pointer file cannot live inside the directory it aliases, `~/.this` in a committed manifest breaks portability, remote shards contradict the no-server posture, clone and re-stamp contradict each other, our own `this.json` declares kinds without schemas while `declare` requires one, the canonical record example carries a `password` field, dialect ids share a namespace with tier names, and `local/` has no entry rule into the promotion ladder.

Five are decisions to make before 3.0 ships: alias adoption versus L1, who applies a migration, whether cascade and sharding are part of the `refs` resolver, which staging obligations are checkable versus declared, and the refusal index that does not exist yet.

Recorded in `labs/review-3.0.md` with the reasoning for each and no fixes - the point was to find the holes before the lock, not to patch them in the same pass.

## 2026-12-05 - v3 direction: states, not tiers

Decisions taken on the review, before the 3.0 lock. These change the spec's vocabulary, not just its text.

**Tiers are dropped.** The four root directories are **states**: `public/`, `private/`, `local/`, `staging/`. The format is `.this/<state>/<...>/<boot>/`. Ops and providers organize their own tiers *inside* a state, and that is not the spec's business. Everything the spec said about tiers - the `tiers` list in the manifest, the nesting rules, "the tier is an audience", the tier/path law - comes out and is replaced by the four states as fixed vocabulary.

**Nothing lives at `.this/` root except states, `util`, and the manifest.** The three context files (`identity.md`, `guidance.md`, `scope.md`) move under a state. L1 has to be redefined accordingly, and 0.2 trees get a migration.

**Tombstones and receipts stay, and get a home.** ISO and other regimes need traceability, so deletion and audit cannot be implied. A `/completed` or `/audit` location will be defined if the states alone are not enough to hold them.

**Operations are all supported:** clone (copy), stamp (reorient), and move or ownership change. The review's contradiction between "re-stamp adds a new origin" and "clone refuses when an origin exists" is resolved by having three distinct operations rather than one overloaded one.

**Also on the list:** law numbering repaired, law 6 refreshed for four states, `local/` given an entry rule into the ladder, and staging added alongside it.

**Circling back later, explicitly:** the `.this-alias` pointer path, `~/.this` inside a committed manifest, the trust and canonical model for remote shards and how content is sifted and applied without clobbering, the full secrets spec, dialect ids (hash or reserved list), and our own `this.json` schemas.

## 2026-12-05 - v3 is a from-scratch rewrite, and the rules are the product

Mandate recorded in `labs/v3-rewrite-brief.md`: `.this` 3.0 keeps the folder name and nothing else. Conformance levels are out - a tree satisfies the spec or it does not. Migrations are out - the spec states rules and does not move anyone. Backwards compatibility is out. The word "tier" is out as a spec concept; ops organize tiers inside a state. Anything that exists because 2.0 had it goes unless it justifies itself from the four states, the records and the rules.

In: states (public, private, local, staging), the manifest, records, receipts, tombstones, aliases (symlink and pointer, which is how adoption costs a link instead of a refactor), forges (stamp, clone, move, fork), dialects, and two pieces still to define - the registry and the secrets model.

The rules are the product. The spec ships rules and the lint expectations that make them checkable; enforcement is the adopter's, and there is no partial credit and no shim to hide behind. "Follow the lint or you are not in the club" is the whole adoption story, which is what lets the rules stay short.

Circle-back agenda in priority order: registry, secrets, dialect ids, staging permissions and escalations, resolution model (cascade, hierarchy, shards), the alias pointer path, `~/.this` in a committed manifest, remote shard trust and canonical model, our own manifest schemas, and evidence aliases for results that stay out of scope.

## 2026-12-05 - native scale: tiers, groups and nodes; snapshots return

Two decisions and one architecture note. **Snapshots come back as a fifth type** - they were folded into staging, and pulling them out gives migrations a home and covers the compatibility cases that staging was being asked to carry. **Scale, taxonomy and node become native**: a scale is a level of scope, a tier is a group inside a scale, a node is an addressable member. Sharding, mesh, pods, cascade, remote and virtualized stores all reduce to those three, which is the distillation that lets a platform with its own tiers run `.this` at every level of scope without the spec knowing what its tiers are called.

Validation splits: govstruct owns the taxonomy and scale declarations, tresridge owns the nodes and edges. Neither defines the shape; this spec does.

Also confirmed: no conformance ladder anywhere in v3. Any remaining L1 language is 2.0 residue.
## 2026-12-05 - SPEC 3.0 written from scratch, labs rewritten

`SPEC.md` is now the v3 document: 20 sections, four states, five types, scale/taxonomy/nodes, records, receipts, tombstones, snapshots, aliases, dialects, forges, a 28-code refusal index, and the registry and secrets declared open rather than left silent. No conformance ladder, no migrations, no compatibility clause, no tier vocabulary.

`labs/prd-this.md` is rewritten as the current design record - problem, answer, the decisions with their reasons, the colleagues and what each owns, the open list, and the milestone. `labs/build-plan.md` gains the v3 workstream table (W1-W11) with owners and exit criteria. `labs/v3-rewrite-brief.md` keeps the mandate and the scale/taxonomy/node model. `labs/review-3.0.md` stays as history: its findings are what the rewrite answered.

## 2026-12-05 - circle-back designs: registry, secrets, permissions

`labs/design-circlebacks.md` holds proposals for the three that block the rest. The registry's core idea is that **identity is derived and names are claimed**: every `.this/` has a content-root identity from birth (`this:sha256:<root>`), so a stranger's folder is referenceable before anyone names it, and a name is a claim record mapping `@scope/name` to that identity with a checkable proof. The registry itself is an ordered, hash-chained claim list - a file, a repository or a service - never something the spec hosts. Collision is first-claim-wins per registry; an unnamed tree reports as `this:unclaimed` rather than invisible; a tree whose root drifts from its claim is `this_identity_drift`.

Secrets get a reference shape, not a store: three kinds (`env`, `file`, `provider`), a lint refusal for a value-shaped secret, and an honest note that detection will not catch everything. Permissions get an approval record for promotion and an escalation record with a scope and an expiry that is checked at use rather than at creation.
## 2026-12-05 - coverage matrix, and the three stubs designed

`labs/coverage.md` now lists every area with a status - SPEC'D, STUB, TBA, OPEN - so no hole is invisible. The spec covers states, namespaces, boot, snapshots, records, lifecycle, receipts, tombstones, aliases, scale/taxonomy/nodes, dialects, forges and the refusal index; registry, secrets and permissions are designed in `labs/design-circlebacks.md` and await spec text; the colleagues' workstreams are all TBA with owners.

Two decisions were locked while designing. The **content root excludes `local/` and `util/`** - a root that includes machine-local content changes per machine, which would make every claim unverifiable. And **names are unique per registry, not globally**, so a tree can be claimed in a private registry and a public one, with conflicts between registries visible rather than resolved by the spec.

The registry's shape: identity is derived (`this:sha256:<root>`), names are claimed (`@scope/name`), a claim is a record with a proof kind, and the registry itself is an ordered hash-chained claim list that the spec never hosts. Secrets carry an optional fingerprint so a resolver can prove it resolved the right value without the record holding one, and resolution happens at use rather than at put. Permissions attach roles to principals, which are nodes, so "who" and "what" share one vocabulary; grants and revocations are append-only records; an escalation expires at use.

Migrations are not a compatibility clause. The two known v2 folders are experimental stubs, never wired, but nobody knows what someone else adopted v2 for - so the mechanism is a snapshot before a change, which is what lets v3.1 change structure without pretending v2 never existed.

## 2026-12-21 - the doctor validates the real schemas, and three contradictions it found

The handoff named the biggest correctness hole: `kinds/*.schema.json` existed and nothing validated against them. That is closed. `scripts/schema.cjs` is a dependency-free JSON Schema 2020-12 subset, and the doctor now validates `this.json` against `kinds/manifest.schema.json` and every record against its declared kind schema. Two choices worth keeping:

- **No dependency.** The spec ships a guard, not a package. A validator that needs a package tree is a validator adopters will skip.
- **An unimplemented keyword is an error, not a pass.** `$ref`, `if/then`, `patternProperties` and friends are reported as `this_schema_invalid`. A validator that silently ignores a rule is worse than none, because it turns a missing check into a green light.

Validating the real schemas immediately found three contradictions the prose had hidden:

**1. A body-addressed record could never verify.** §9 puts a tombstone's `payload.location` at the tombstone file itself, and §8 does the same for a receipt, and §15.2 for a claim. But `payload.sha256` is the hash of the body, and the file contains the payload - so hashing the file bytes can never equal the hash. The spec's own examples failed its own doctor with `this_stale`. Defined as §6.1: the body is the record without `id` and `payload`, hashed in canonical JSON (sorted keys, no whitespace). The doctor re-canonicalises when `payload.location` names the record file, and `scripts/canonical.cjs` is the one implementation the registry and the doctor share.

**2. Claiming a tree changed its identity.** The content root covered "every record", and a claim is a record, so writing a claim moved the root - which made the `meta.identity` in that claim wrong the moment it was written. Every claimed tree would have been `this_identity_drift` on the next read. §15.1 now excludes `claim` records, for the same reason `local/` and `util/` are excluded: **a name is not content.** `contentRoot` and a test vector prove that adding a claim does not move the root.

**3. A superseding claim overwrote the claim it replaced.** Claims are append-only, but the path was `<name>.json`, so a supersede rewrote the same file and lost the earlier record. Claims now live at `private/claims/<scope>/<name>/<seq>.json`; the registry test asserts two files after a supersede, and the doctor stays green on both.

Also fixed while the schemas were open: `proof.ref` is nullable, because §15.2 makes `proof.kind: none` legal and the registry writes `ref: null`. The schema said `string`, so every `none` claim was `this_schema_invalid`. That is a schema that refused the spec's own rule.

`this_secret_in_record` moved from adopter to implemented: `scripts/secrets.cjs` is the three-pass lint from §16.2 - known prefixes, entropy, and name shape - wired into the doctor. The test proves all three passes bite and that the three blessed `secretRef` shapes do not. Pure hex is exempt from the entropy pass on purpose: a 64-character digest is a hash, not a secret, and flagging content roots would make the lint unusable.

Counts are now **20 implemented, 23 adopter-enforced**. `this_record_missing`, `this_origin_drift`, `this_identity_drift` and `this_escalation_scope` are the cheap remaining file checks. The registry still writes its `index.json` and `chain.json` at the tree root, which law 1 forbids, and the doctor cannot see it because law 1 has no refusal; filed as #39 with the reproduction and three options. That needed an owner decision (split the stores, give the registry a state, or add `this_root_entry`) before W10 can be called done; the split landed on 2026-12-22, and the root-entry refusal is still open.

Two smaller judgement calls in the same pass. **A public signature is not a secret**, so the entropy pass skips keys named `signature`, `fingerprint`, `digest`, `hash`, `sha256`, `identity` and `id`; without that exemption every `signed` claim would be refused by the lint, which makes the lint unusable rather than the claim wrong. The name-shape pass still runs on those keys. **An absolute URI is not a missing payload**: §6 allows `payload.location` to be a URI, and the doctor is offline, so it skips the local existence and hash check rather than reporting `this_payload_missing` for bytes the tree never held.

And one more schema that refused the spec's own shape: `grant` required `revoked`, but §17.4 says a revocation is *another* record with `revoked: true`. A grant written exactly as §17.4 describes was `this_schema_invalid`. `revoked` is now optional, and the schema test proves both a plain grant and a revocation validate.

Public-readiness check: the README quick start did not produce a conformant tree. It wrote into `.this/private/` without creating it, declared a `release` schema this repository does not ship, and omitted the required `tombstone` - two refusals for anyone who followed it. Rewritten to create the directories, copy the two shipped schemas, declare `tombstone` and `brain`, and end at `DOCTOR: PASS (0 refusals)`; verified by running it literally in a temp directory. That satisfies #20's exit criterion once this lands.

## 2026-12-22 - the registry store is not the named tree, and drift is enforced

#39 had two halves. The half that needed no new refusal code is done.

**The registry no longer writes into the tree it names.** `registry.cjs claim <registryDir> <treeRoot> <name> <proof>`: `index.json` and `chain.json` go in the store, and the claim record goes in the named tree at `private/claims/<scope>/<name>/<seq>.json`. The old single-argument form wrote `.this/registry/`, which law 1 forbids. The test now asserts the named tree has no `registry/` entry and that the store holds both files. The per-name file sequence is independent of the registry-wide seq, so a name's history is `1.json`, `2.json` even when other names are claimed between them.

**`this_identity_drift` is enforced.** The doctor compares the head claim for each name - the one no other claim supersedes - to the tree's content root. A superseded claim records an earlier identity, so it is history, not drift. The fixture is a claim whose body is internally consistent (so it is not `this_stale`) but whose `meta.identity` is zeros; the test asserts the code is `this_identity_drift`, not merely a nonzero exit. Counts: **21 implemented, 22 adopter-enforced**.

**Still open in #39:** law 1 has no refusal. Adding `this_root_entry` means deciding whether `.git/` and other VCS metadata are allowed at the root of a container that is itself a repository. That is an owner call, so it stays in the issue rather than in a drive-by commit.

The registry test caught a real bug in the first cut of the drift check: `contentRoot()` already returns `this:sha256:<hex>`, and the doctor prefixed it again, so every claim read as drift. The fix is one line; the guard is the claim schema, which now pins `meta.identity` to `^this:sha256:[a-f0-9]{64}$`, so a double prefix is `this_schema_invalid` as well as drift.

**`this_escalation_scope` is enforced.** After the first `:`, a scope must be one of the four states, an `@namespace`, a declared taxonomy group, or `state->state`. A bare verb (`claim`, `forge`) has no scope and is allowed. The fixtures cover a declared group, a transition and a namespace on the pass side, and a typo on the fail side, asserting the code rather than just a nonzero exit. Counts: **22 implemented, 21 adopter-enforced**. What is left in the `doctor, next pass` bucket is `this_record_missing` (needs a definition of "artifact") and `this_origin_drift` (needs #35).

#3 is closed at the schema: `kinds.manifest.schema.json` now requires the `tombstone` key, so a manifest that omits it fails `this_schema_invalid` before the doctor's hand-rolled `this_kind_undeclared` fallback is reached. The schema test proves a manifest with only `brain` fails. #20 is closed by the README rewrite: it says 3.0.0-rc1, describes the four states, links CONTRIBUTING and AGENTS, and its quick start now reaches `DOCTOR: PASS`.

## 2026-12-22 - RFC 0001 drafted for #39 and #40

`labs/rfcs/0001-carrier-and-nested-containers.md` proposes the container/carrier split (law 1 scoped to the container, a closed default carrier set that includes `.agents/`, an optional manifest `carrier` list for the long tail, `this_root_entry`) and the nested-container rule (a nested `this.json` is a reference, excluded from the outer root, with `this_nested_unreferenced` when no alias or claim points at it). The RFC carries the exact spec text and the implementation plan. The spec and code are unchanged until the owner accepts; that is the RFC rule, not hesitation.

## 2026-12-22 - RFC 0001 applied

Law 1 is now scoped to the container: the manifest, the states, `util/`, and carrier metadata. The default carrier set is `.git/`, `.gitignore`, `.gitattributes`, `.gitmodules`, `.hg/`, `.svn/`, `.github/`, `.agents/`; a manifest may declare more under `carrier`. The doctor throws `this_root_entry` for anything else.

A nested `this.json` is a reference: the outer walker stops at it, `contentRoot` excludes it, and the outer must point at it with an alias or a claim; otherwise `this_nested_unreferenced`. A claim naming a nested identity is skipped by `this_identity_drift`, because it is a reference, not a self-claim.

One migration the RFC under-called: `kinds/` at a container root is now `this_root_entry`. Schemas are tooling, so a standalone tree keeps them under `util/kinds/`; the repository's own `kinds/` stays above `.this/` as the reference layout. The README quick start and the test trees moved accordingly, and the alias fixtures now put their targets outside the container instead of at its root.

Fixtures: default carrier (`.git/`, `.agents/`, `.gitignore`) passes; a declared `.vscode/` passes; `notes/` fails `this_root_entry`; a nested container with an alias passes; one with a claim passes; one with neither fails `this_nested_unreferenced`; a nested container no longer moves the outer root while the inner root still moves. Counts: **45 codes, 24 implemented, 21 adopter-enforced**.

## 2026-12-22 - `this.json` name check

`this.json` is not an npm or PyPI package (both 404). GitHub code search's ~10k filename hits are almost all suffix matches (`buythis.json`, `jiathis.json`, `pagespeedThis.json`); exact `this.json` appeared 16 times in the first 500 hits, all data files for the word "this" (dictionaries, recipes), not a tool config. Web search returns dictionary pages. The name stays; the `spec` field makes the file self-identifying.

## 2026-12-17 - `this:unclaimed` is a non-addressable sentinel URI, distinct from identity

Issue #6 caught that §15.1 said an unclaimed tree "reports as `this:unclaimed`" without defining the string as a URI or specifying how it relates to `this:sha256:<content root>`, leaving tools free to invent incompatible formats (`this:unclaimed:<root>`, omitting `identity`, or treating `this:unclaimed` as addressable).

Defined in §15.1 and tightened in `kinds/claim.schema.json`: `this:sha256:<content root>` (`^this:sha256:[a-f0-9]{64}$`) is the canonical, addressable identity URI present from birth; `this:unclaimed` is the exact, parameterless sentinel URI under the `this:` scheme representing an absent name (`@scope/name`), never the identity. Tools report both separately (`name: this:unclaimed`, `identity: this:sha256:<content root>`), never fuse them, and refuse `this:unclaimed` wherever an identity, claim name, or target is required.

## 2026-12-22 - chain.md is guidance; a composition claim is `refs`

#36 caught `.this/private/keystone/chain.md` asserting that the horcrux carries the vant, this and private baselines with nothing verifying it. There is no brain record yet, so there is nothing to hang `refs` on. The honest fix is to say what the file is: §6 now states that `refs` is the only checkable composition claim and prose is guidance, and `chain.md` says so at the top. When vant writes the brain record (the first-record milestone), its `refs` carry a hash per baseline; until then the file is guidance, not a claim. No refusal code: the doctor does not parse prose, and the spec says prose is not a claim.

## 2026-12-22 - receipt coverage and the `main` lane

#4: §8 now has the exact set. A receipt is required for a blessed `put`, a promotion (plus approval), a merge into `staging/main`, a fast-forward of `main`, a clone, a move, a fork, a stamp, and an alias change in a blessed state. A `tombstone`, a grant revocation and a snapshot are their own records and are not receipted twice; a `staging`/`local` put is disposable. The refusals are `this_receipt_missing` and, for a move, `this_move_unrecorded`. The doctor checks shape; the write path refuses the missing receipt.

#21: §3 now defines `main` as a fast-forward-only lane. The tool that owns the write path advances it, a non-fast-forward is `this_branch_write_main`, and a fast-forward without a receipt is `this_receipt_missing`. The receipt records `action: "fast-forward"`, `from`, `to`, `moved`, `by`, `at`.

## 2026-12-22 - RFC 0002 drafted for #5

`labs/rfcs/0002-writers.md` proposes an optional manifest `writers` map (kind to tool id) and `this_writer_mismatch`, so rule 8 is checkable: a record's producer must name its kind's writer. A kind with no declared writer stays unchecked; the field and the code are additive. Awaiting owner acceptance before SPEC/schema/doctor edits.

## 2026-12-22 - the secret resolver contract

#24: §16.4 now defines the adapter shape without making the spec a secret store. A resolver takes a `secretRef` and returns value bytes, or fails. `env` is the variable's bytes; `file` is the file's bytes with one trailing newline removed; `provider` is a URI whose scheme the adapter understands, and the spec defines no schemes. `fingerprint` is `sha256:` plus the first 16 lowercase hex of the value's SHA-256; a miss is `this_secret_fingerprint_mismatch`, an unresolvable ref is `this_secret_unresolved`. The §16.6 provider question is answered - a provider is a URI, not a registered adapter kind - so it leaves the TBA list.

## 2026-12-22 - RFC 0002 applied

Rule 8 is checkable. An optional manifest `writers` map names the tool id that owns each kind, and `this_writer_mismatch` refuses a record whose producer does not name it. `vant`, `vant horcrux create 0.4.1` and `vant/0.4.1` all match; `this-core 3.0.0` does not. A kind with no declared writer stays unchecked, so a tree that does not use the field is unchanged. Counts: **46 codes, 25 implemented, 21 adopter-enforced**.

## 2026-12-22 - W2 `this-core` seed is built locally

`/workspace/project/.this-core` (local git `cb45e69` on `main`) implements manifest parsing, `put`/`get`/`resolve`/`verify`/`lint`, and passes the W2 exit criteria: a clean tree lints, a tampered payload is `this_stale`, a write to `staging/main` is `this_branch_write_main`, a put writes a record that `verify` accepts and `resolve` finds, a writer mismatch is `this_writer_mismatch`, a missing ref is `this_ref_unresolved`, a blessed ref into staging is `this_ref_staging`, and a body-addressed tombstone verifies. It also lints the spec's own `.this/` with zero refusals.

The repository could not be created: the integration token lacks `createRepository` and the personal PAT returns 401. The tree is committed locally, the remote is set to `dhaupin/.this-core`, and one repo create (or a token with repo-creation scope) is all that is needed to push. Not yet in W2: receipts on blessed puts, identity and claims, the registry store, permissions.
