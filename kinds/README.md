# Kinds

A kind is the tree's vocabulary, not the spec's: the manifest declares it, points at a schema, and the
spec never interprets it (law 10, adoption is one-way). These are the schemas that ship, plus the one
distinction that is easy to get wrong.

| kind | purpose | payload |
| --- | --- | --- |
| `tombstone` | a deleted subject, recorded | a pointer to the record of the deletion |
| `brain` | an encrypted agent brain | one packed artifact (`image/svg+xml`) |
| `keystone` | a plaintext, multi-file keystone | a directory of markdown, hashed file by file |
| `snapshot` | a point-in-time capture | the capture |
| `receipt` | a state change, recorded | the change |
| `claim` | a name claimed for an identity | the claim |
| `grant` | a principal bound to a role | the binding |
| `approval` | an approval of a state transition | the approval |
| `escalation` | a scoped, expiring waiver | the waiver |
| `origin` | what forged a tree | the forge lineage |
| `recipe` | a template a forge understands | the template |

## `brain` or `keystone`

`brain` describes a **packed** brain: one artifact, `meta.encrypted` required, `mediaType`
`image/svg+xml`. It is the right kind when the memory is a single opaque file.

`keystone` describes a **plaintext** brain: a directory of markdown that a human reads with `cat` and
git diffs line by line. Its record proves the contents without packing them:

    {
      "id": "sha256:<hex over the canonical file list>:keystone",
      "kind": "keystone",
      "subject": "packing-arena",
      "producer": "theorums 1",
      "at": "2026-12-23T00:00:00Z",
      "payload": { "sha256": "<same hex>", "mediaType": "text/markdown",
                   "location": "private/keystone" },
      "meta": { "encrypted": false,
                "files": [ { "path": "identity.md", "sha256": "<hex>" },
                           { "path": "scope.md",    "sha256": "<hex>" } ] }
    }

`payload.sha256` is sha256 over the canonical file list: for each file in path order,
`path\0sha256\n`. `meta.files` is that list, so any reader can verify the directory offline without
trusting the producer, and a drift is visible as a stale record rather than a silent difference.

Choosing between them: if you would edit it in a pull request, it is a keystone. If you would attach
it, it is a brain.

## Vocabulary is not portable by itself

The keystone's four filenames are `identity.md`, `scope.md`, `guidance.md`, `chain.md`. Other brain
formats use other names for the same four jobs, and a reader should map by job, not by filename. The
common mapping:

| job | keystone | one common alternative |
| --- | --- | --- |
| who the reader is | `identity.md` | `identity.md` |
| what is in bounds, and the current milestone | `scope.md` | `goals.md` |
| how to work, and what already went wrong | `guidance.md` | `lessons.md` + `errors.md` |
| what changed, in order | `chain.md` | git log of the brain directory |

Nothing checks this table, and nothing should: it is guidance for whoever is reading two formats in
one repo. A tree that wants it checked declares its own kind and writes the mapping into the record.
