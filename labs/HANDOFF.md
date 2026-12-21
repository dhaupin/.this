# Handoff: 2026-12-21

For the next session on `.this`. Read this first, then `SPEC.md`, then `labs/coverage.md`.

The 2026-12-18 sections below are kept for the blocked items, the family snapshot and the traps. The status table, the refusal counts and the correctness hole are current as of 2026-12-21.

## Where `.this` stands

Repo **`dhaupin/.this`** (local path `/workspace/family/this`), branch `staging` == `main` == `03f7830`, clean.

| surface | state |
| --- | --- |
| `SPEC.md` | 21 sections, 12 laws, 43 refusals, 3.0.0-rc1 |
| `REFUSALS.md` | **20 implemented, 23 adopter-enforced**, guarded by `check-coverage.cjs` |
| `kinds/` | 11 JSON Schemas (10 kinds + manifest), draft 2020-12 |
| `scripts/` | 7 guards, every one with must-fail cases |
| CI | all guards + dogfood doctor + dogfood identity |
| `.this/` | `DOCTOR: PASS (0 refusals)`, `this:sha256:489ee5e3...` |
| issues | 18 open - #39 records the law-1 hole the registry exposed |

Guards and what they prove:

    check-refusals     43 indexed / 43 referenced, 4 must-fail cases
    check-coverage     43 rows, statuses valid, implemented rows name real scripts, 5 cases
    content-root       4 vectors: local excluded, record changes root, dedupe, kind-scoped
    doctor             14 cases: clean, stale, undeclared, missing schema, unreadable=2,
                       alias ok/missing/chain, ref into staging, reserved dialect,
                       expired grant, revoked grant, unknown role, expired escalation
    registry           7 cases: claim, identity, duplicate, bad name, bad proof,
                       resolve+verify, supersede, tamper

## What is blocked, and on what

**#35 - the keystone horcrux (the only thing that turns the dogfood from compliant into evidence).**

- Blocked on **dhaupin/vant#765**: `horcrux create` proceeds against the default brain when `models/state.json` is missing. A stone created in that state would be named for keystone, contain the vant default, and **verify** - nothing errors.
- Unblocked mechanically by **dhaupin/vant#766**, which is **merged** (subcommand `--help`, and the missing-password path explains itself).
- Closing sequence once #765 is decided: create the stone → `sha256sum` → write `.this/private/keystone/brain/keystone.json` → `node scripts/doctor.cjs .this` → close on a verified record.

**#36 - `chain.md` claims a composition nothing verifies.** The brain says it carries three baselines; no `refs`, no hashes. Make them refs on the `brain` record, or mark the prose as narrative.

**dhaupin/.this#37 - external PR, changes requested, do not merge yet.** Defines `this:unclaimed` as a non-addressable sentinel. Correct shape. Waiting on: (1) a refusal code for the registry-index case, (2) a fixture proving the new `meta.identity` pattern bites.

## The honest metric

**20 of 43 refusals are thrown by code here.** The other 23 say who throws them. The next jumps, in order of cost:

1. `this_record_missing` - blocked on a definition ("what counts as an artifact"), and note it would make our own `boot/README.md` red today, which is the right outcome but needs the rule sharpened first.
2. `this_escalation_scope` - the scope is `<verb>:<scope>` and the manifest already names states and taxonomy groups, so this is a file check.
3. `this_origin_drift`, `this_identity_drift` - need #35 and a claim index the doctor can read; the root formula is now stable (claims are excluded), so the second half is unblocked.
4. The rest are genuinely other repos' work: forges, write paths, profiles.

## The biggest correctness hole - closed 2026-12-21

`kinds/*.schema.json` now validate. `scripts/schema.cjs` is a dependency-free subset validator; the doctor checks `this.json` against `kinds/manifest.schema.json` and every record against its declared kind schema. An unimplemented keyword is an error, not a pass. Validating the real schemas found three contradictions, all fixed and recorded in `labs/TASKS.md`: body-addressed records could never verify (now §6.1), claiming a tree moved its own identity (claims are excluded from the content root), and a superseding claim overwrote the record it replaced (claim paths are now append-only).

## Family snapshot, 2026-12-18

Moving fast. Branches in flight, so do not assume `main` is where the work is:

| repo | branch | note |
| --- | --- | --- |
| coreforge | main | 1.8.4, renderer owns the dry-run guard |
| govstruct | fix/description-window | six-description sync |
| tresridge | fix/unknown-profile | `site.config.js` sync |
| packstruct | fix/dead-kit-nav | `site.config.js` sync |
| monoforge | fix/dead-kit-nav | `site.config.js` sync |
| vant | fix/horcrux-cli | the merged #766 commit; main has it |
| mycelium | feat/multi-registry-lane | coreforge 1.8.3 shell, multi-registry |
| freestruct / poststruct / prestruct / stegoframe | docs/readme-links | readme + shop links |
| gistory | ci/dependabot-main-and-docs-pr | bigdecimal for Ruby 3.4 |
| railyard | main | `labs: the directory is .this, the packages are this-core` - the yard already speaks `.this` |

The recurring `site.config.js` sync across govstruct, tresridge, packstruct and monoforge is one template change propagating; treat it as one item, not four.

## Traps this session paid for

1. **Git identity disappears.** `git commit` failed with "Author identity unknown". Set `user.name`/`user.email` per repo before committing.
2. **The token in the remote URL goes stale.** `gh` working does not mean `git` will. Re-set the remote with the current `$GITHUB_TOKEN` at the start of a session: `git remote set-url origin "https://x-access-token:${GITHUB_TOKEN}@github.com/<org>/<repo>.git"`.
3. **Never PR from a long-lived branch.** Reusing vant's `axolotl` head produced a PR carrying the whole branch. Cut a branch from `main`, cherry-pick, then PR.
4. **Never close an issue on a red test.** It happened twice here. Gate the commit on the test passing, then close.
5. **A wrong fixture looks exactly like a product bug.** Both doctor failures were fixture paths, not code. Check the fixture's path arithmetic before changing the product.
6. **A guard inside a branch that already requires the condition is dead code.** My first vant patch nested `if (!isTTY)` inside `if (isTTY)`. It shipped, then got removed. Read the enclosing condition.

## Verify in one block

    node scripts/check-refusals.cjs SPEC.md AGENTS.md
    node scripts/check-coverage.cjs
    node scripts/doctor.cjs .this
    node scripts/content-root.cjs .this
    node scripts/check-refusals.test.cjs && node scripts/check-coverage.test.cjs \
      && node scripts/schema.test.cjs && node scripts/secrets.test.cjs \
      && node scripts/doctor.test.cjs && node scripts/content-root.test.cjs \
      && node scripts/registry.test.cjs

All green is the baseline. Anything red is a regression, not a discovery.

## Reading order for the next session

1. `AGENTS.md` - laws, do-nots, working practice, tracker workflow
2. `SPEC.md` - §0 conformance, §18 refusals, §18.1 the doctor
3. `REFUSALS.md` - what is enforced and what is promised
4. `labs/coverage.md` - SPEC'D / TBA / OPEN with owners
5. `labs/build-plan.md` - W1-W11 with exit criteria
6. `CONTRIBUTING.md` - how to propose, and what gets refused

## Definition of done for V3

> Every refusal is either implemented with a test that fails without it, or explicitly marked adopter-enforced with the reason. The doctor validates against the real schemas. The dogfood tree passes with an actual recorded artifact. `this-core` installs and runs `doctor`. CI is green on main.

Five sentences, each currently *almost* true.
