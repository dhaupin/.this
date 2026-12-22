# RFC 0001 - Carrier metadata and nested containers

- **Status:** accepted, applied in SPEC 3.0.0-rc1
- **Issues:** #39 (law 1 has no refusal), #40 (a nested `.this/` is not representable)
- **Sections touched:** §2 law 1, §3, §5, §11, §15.1, §15.7, §18
- **Version:** additive to 3.0.0-rc1. No existing shape changes; two new refusal codes.

## Problem

Law 1 says:

> **Nothing at the root but states, `util/` and the manifest.**

It is read as if the container root is always the repository root. Two real layouts break that reading.

**Carrier metadata.** A container that is a repository root has `.git/` at its root. A forge requires `.github/`. An agent harness may require `.agents/`. A `.gitignore` at the root is how the tree keeps `local/` out of the carrier. None of these is content, and the container never reads them, but the law refuses them. The registry wrote `registry/` at the tree root (a real violation, fixed by splitting the store), and the doctor could not name the violation because law 1 has no code. #39.

**Nested containers.** A `.this/` inside a `.this/` is unspecified; §15.7 only asks whether a claim may point at a subtree. Today:

    outer/
      this.json
      private/vendor/inner/this.json
      private/vendor/inner/private/x.bin

`node scripts/doctor.cjs outer` returns `this_schema_invalid private/vendor/inner/this.json - not a record: no kind`, and `content-root.cjs outer` hashes the inner manifest and bytes, so the outer identity moves when the inner changes. The inner is not separable. #40.

## Proposal

### 1. Law 1 is scoped to the container and names the carrier

Definitions:

- A **container** is a directory with a `this.json` at its root.
- A **carrier** is whatever holds the container: a VCS, a forge, an archive, an agent harness.
- **Carrier metadata** is a root entry the carrier requires and the container never reads. It is not content, not a state, and not hashed.

Law 1 becomes:

> **Nothing at the container root but the manifest, the states, `util/`, and the carrier's metadata.**

The default carrier set is closed:

    .git/  .gitignore  .gitattributes  .gitmodules  .hg/  .svn/  .github/  .agents/

A manifest may declare additional entries:

```json
"carrier": [".vscode", ".idea"]
```

Names are one path segment, no `/`, not `.` or `..`, unique. The field is optional; absent means the default set only.

The lint refuses any other root entry with `this_root_entry`.

### 2. The layout rule

- If the repository root has other content (README, LICENSE, CI, `.agents/`), the container is a subdirectory: `repo/.this/`.
- If the repository exists only to hold the tree, the container may be the repository root: `repo/this.json`, `repo/public/`, `repo/.git/`.
- The container root is never a general project directory. A README, a license, CI config or agent skills are `util/` content or carrier metadata.

The sentence to put in §3: **nest the container unless the repo exists only to hold it.**

### 3. A nested container is a reference

A **nested container** is a directory inside a state that contains a `this.json`.

- The outer walker stops at it. It does not parse the inner manifest as a record and does not descend into the inner tree.
- The inner subtree is excluded from the outer content root, the same way `local/`, `util/` and `claim` records are excluded.
- The outer must point at the inner identity with an alias (`.this-alias` or symlink) or a claim. A nested container with neither is `this_nested_unreferenced`.
- The inner keeps its own carrier, claim and root. The outer doctor verifies the reference; the inner is verified by its own doctor.
- There is no containment mode. To absorb bytes, vendor them without a `this.json` (a tarball or a copy). A `this.json` means "a tree", and a tree is referenced, not absorbed.

Example:

    repo/                          # carrier root
      .git/                        # default carrier metadata
      .agents/                     # default carrier metadata
      this.json
      private/
        vendor/
          inner/                   # nested container, excluded from outer root
            this.json
            private/
          inner.this-alias         # or a claim record naming the inner identity

The alias is a file whose name ends in `.this-alias`; its `target` is the nested directory. The outer doctor reads the alias, checks the target resolves, and stops at the nested `this.json` when walking.

### 4. Refusals

| code | meaning | thrown by |
| --- | --- | --- |
| `this_root_entry` | a root entry is not the manifest, a state, `util/`, or carrier metadata | doctor |
| `this_nested_unreferenced` | a nested container has no alias or claim | doctor |

Both are additive to §18. The ledger goes 43 -> 45.

## Spec text (if accepted)

**§2, law 1** replace with:

> **Nothing at the container root but the manifest, the states, `util/`, and the carrier's metadata.**

**§3** add after the layout:

> A **carrier** is whatever holds the container: a VCS, a forge, an archive, an agent harness. **Carrier metadata** is a root entry the carrier requires and the container never reads. It is not content and it is not hashed. The default set is `.git/`, `.gitignore`, `.gitattributes`, `.gitmodules`, `.hg/`, `.svn/`, `.github/`, `.agents/`; a manifest may declare more under `carrier`. Any other root entry is `this_root_entry`.
>
> If the repository root holds anything else, the container is a subdirectory (`repo/.this/`). The container root is never a general project directory.

**§5** add to the manifest fields:

> `carrier` - optional. Root entries the carrier requires beyond the default set. One path segment each, no `/`, not `.` or `..`, unique.

**§15.1** add to the exclusions:

> A nested container (a directory containing `this.json`) is excluded from the content root. A tree is not content; it is referenced by its identity.

**§11** add:

> A nested container is a reference. The outer walker stops at it, the inner subtree is excluded from the outer root, and the outer points at the inner identity with an alias or a claim. A nested container with neither is `this_nested_unreferenced`. The inner keeps its own carrier, claim and root; the outer doctor verifies the reference, not the inner tree.

**§18** add:

> | `this_root_entry` | a root entry is not the manifest, a state, `util/`, or carrier metadata |
> | `this_nested_unreferenced` | a nested container has no alias or claim |

**§15.7** note: nested containers are not subtree claims; §15.7 remains about a claim pointing at a subtree.

## Who it helps

Every adopter whose container is a repository root, and every adopter with a monorepo or a separately managed tree. The `carrier` field is generic; `.vscode` is the example, while `.agents` is default because the fam's harness uses it. Enterprises get a container that can live at a repo root without renaming their tooling. The fam gets a brain that can be its own repo without a second copy.

## Cost

- `this_root_entry`: one `readdir`, an allowlist, one must-fail fixture. Our own tree passes (root: `this.json`, `private/`).
- `carrier`: a manifest schema property, the doctor's `ALLOWED` set, one fixture. A manifest change is visible in the root hash.
- Nested containers: stop the walker at a nested `this.json`, exclude the subtree from `contentRoot`, require an alias or claim, and add fixtures. Moderate. Trees with nested containers currently fail the doctor, so no working tree breaks; they gain a rule.
- The declared list weakens law 1 slightly: an adopter can declare `registry/` and evade the law. The default set keeps the common case strict, and the declaration is in the hashed manifest, so it is visible in review.
- Reference-only means a vendored dependency with a `this.json` cannot be absorbed. Vendor without the manifest or reference it. That is the point: a tree is not a file.

## Implementation plan (if accepted)

1. `SPEC.md`: law 1, §3 carrier paragraph, §5 `carrier`, §6.1 exclusion, §11 nested rule, §18 two rows, §21 note.
2. `kinds/manifest.schema.json`: add `carrier` (array of single-segment strings, unique), keep `additionalProperties: false`.
3. `scripts/doctor.cjs`: add `carrier` to `ALLOWED`; check root entries; stop `walk` at a nested `this.json`; require an alias or claim for each nested container.
4. `scripts/content-root.cjs`: stop `triples` at a nested `this.json`.
5. Fixtures: a root with `.git/` passes; a root with `notes/` fails `this_root_entry`; a default `.agents/` passes; a nested container with an alias passes; one without fails `this_nested_unreferenced`; a nested container no longer moves the outer root.
6. `REFUSALS.md`, `labs/coverage.md`: 45 codes, 24 implemented / 21 adopter.
7. `AGENTS.md`: law 1 wording, and the state-of-the-build counts.

## Applied

Applied in the same change that accepted this RFC: `SPEC.md` law 1, §3, §5, §11, §15.1, §15.7 and §18; `kinds/manifest.schema.json`; `scripts/doctor.cjs`; `scripts/content-root.cjs`; and fixtures in `scripts/doctor.test.cjs` and `scripts/content-root.test.cjs`. A standalone container puts its schemas under `util/kinds/`; the repository's own `kinds/` stays above `.this/`.

## Alternatives considered

- **Closed carrier list only.** Rejected: it forces a spec revision for every harness and makes a hardcoded tool directory force a nested container.
- **No list; carrier metadata is whatever the carrier needs.** Rejected: law 1 becomes unenforceable.
- **Containment by explicit marker.** Deferred: two modes, a marker and more surface. If an adopter needs to absorb a tree with its manifest, that is the RFC to write next.

## Open questions

- Should `.vscode/` and `.idea/` be default? No; they are declared. `.agents/` is default because the fam's harness uses it. If that changes, it can move to the declared list in a revision.
- Does the rule apply under `util/`? `util/` is tooling and not content; the nested rule applies to states. A nested container under `util/` is tooling.
- Should the outer doctor run the inner doctor? No. One resolver; the inner is a separate entity with its own conformance result.
