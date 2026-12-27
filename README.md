# this

`.this` is a project-context container and record store. One folder says what a project is, what it holds, and what was done to it - in shapes a machine can check, with no server, no service and no vendor.

**Status:** `3.0.0-rc1` - a complete rewrite. The folder name is the only thing 0.2 kept.

## The idea in four lines

- **Four states** - `public/`, `private/`, `local/`, `staging/`. The path is the claim about who may read it.
- **Five types** - state, namespace, `boot/` (an artifact that runs something), `snapshots/` (immutable history), records (what the tree holds).
- **Records** - content-addressed and kind-scoped, provenance required, refs through one resolver.
- **Adoption costs a link** - a symlink or a pointer file, read-only by default. Nobody refactors a working tree for an untested folder.

## What a tree can prove

| claim | how |
| --- | --- |
| **what it holds** | records: one shape for a release, a brain, a database, a subscription |
| **who blessed it** | receipts, approvals, and escalations that expire at use |
| **what made it** | `origin` and `recipe` records, verifiable offline with no forge installed |
| **that it was adopted** | a conformant `.this/` reports zero refusals - there is no ladder and no partial credit |
| **at any scope** | scale, taxonomy and nodes: sharding, mesh, pods, cascade and remote stores are instances |
| **without trusting a server** | every rule reduces to a file, a hash, and a refusal |

## Quick start

From a checkout of this repository, in the project you want to describe:

    mkdir -p .this/private/keystone .this/util/kinds
    printf '# Project identity\n' > .this/private/keystone/identity.md
    printf '# How to work here\n' > .this/private/keystone/guidance.md
    printf '# In scope\n' > .this/private/keystone/scope.md
    cp <this-repo>/kinds/tombstone.schema.json <this-repo>/kinds/brain.schema.json .this/util/kinds/

Declare what the tree holds:

    cat > .this/this.json <<'JSON'
    { "spec": "3.0.0",
      "kinds": {
        "tombstone": { "purpose": "a deleted subject, recorded", "schema": "util/kinds/tombstone.schema.json" },
        "brain":     { "purpose": "an encrypted agent brain",   "schema": "util/kinds/brain.schema.json" } } }
    JSON

Check it:

    node <this-repo>/scripts/doctor.cjs .this     # DOCTOR: PASS (0 refusals)

`tombstone` is required in every tree, because deletion has to be recordable. Every other kind you declare needs a schema: copy a shipped one, or write your own and point the manifest at it.

If the memory is plaintext markdown rather than a packed image, declare `keystone` instead of `brain` and point its record at the directory: `kinds/README.md` has the shape, the hash rule, and the filename mapping.

Adopt an existing directory without moving it, instead of creating `private/keystone` above:

    ln -s ../../models/public/keystone .this/private/keystone

## The folder

    .this/
      this.json        the manifest: spec, states, kinds, dialects, taxonomy, forges
      util/            tooling and scratch, never content
      public/          a state
      staging/         a state, explicitly disposable
      private/         a state
      local/           a state, never committed
      private/keystone/
        identity.md guidance.md scope.md chain.md
        boot/keystone-p_<password>.svg
        snapshots/2026-12-05T21-40Z-9f2c/
          snapshot.json  brain.svg

Nothing else lives at the root.

## Read next

- **[SPEC.md](SPEC.md)** - 21 sections, 12 laws, 46 named refusals. The rules.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** - how to report a gap or propose a direction, and what will be refused.
- **[AGENTS.md](AGENTS.md)** - for agents working in this repository.
- **[labs/coverage.md](labs/coverage.md)** - what is defined, stubbed, TBA and open, with owners.
- **[labs/build-plan.md](labs/build-plan.md)** - workstreams W1-W11 and their exit criteria.
- **[CHANGELOG.md](CHANGELOG.md)** - what 3.0 added, and what it threw away on purpose.

## The family it runs with

`.this` defines the shapes. The colleagues implement and judge them, each inside its own boundary:

| repo | role |
| --- | --- |
| `this-core` | the validator, resolver and verbs |
| `tresridge` | the judgment: data, conformance, stability |
| `govstruct` | the framing: taxonomy, scale, profiles |
| `packstruct` | the primitive: packs, states, reserved names |
| `vant` | the producer: brains, horcrux, records |
| `memstruct` | the merge contract |
| `railyard` | the router: lane receipts as records |
| `synmergia` | the first major adopter |
| coreforge, monoforge, creadev | the forges: recipes and origin records |

## Non-goals

Not a package registry, not a server, not a service, not a vendor. It does not define recipes, builds, retention or a sandbox, does not police what is inside a namespace, and does not migrate anyone.

## License

See [LICENSE](LICENSE).
