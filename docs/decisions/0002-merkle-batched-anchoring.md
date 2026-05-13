# ADR 0002 — Merkle-Batched Polygon Anchoring

**Status**: Accepted
**Date**: 2026-05-12
**Deciders**: Project owner

---

## Context

Per ADR 0001, Polygon serves as the secondary durability layer for Provenance registrations. The remaining design question is how files are anchored: one transaction per file, or many files aggregated into a single transaction via a Merkle tree.

The choice has significant implications for:

- **Cost economics**: Per-file anchoring scales linearly with volume. At 10,000 files/month and ~$0.005/transaction, that's ~$50/month, increasing without bound.
- **Freemium viability**: A hobbyist bulk-registering a 500-photo wedding shoot costs ~$2.50 in transaction fees on a free account. Per-file anchoring makes a free tier expensive to serve.
- **Migration risk**: Switching anchoring schemes later requires maintaining two verification paths (one for old per-file anchors, one for new Merkle anchors) indefinitely, since past registrations cannot be re-anchored without breaking their original timestamp.

## Decision

**Polygon anchoring is Merkle-batched from day one.** File hashes are queued upon registration; a background job runs every 5 minutes (or when the queue reaches a configurable threshold), constructs a Merkle tree from all pending hashes, and submits the Merkle root in a single Polygon transaction. Each file's inclusion proof is stored in PostgreSQL alongside the asset record.

### Batching parameters (initial)

- **Batch window**: 5 minutes maximum.
- **Batch size cap**: 10,000 hashes per batch (well below practical Merkle tree limits; chosen for predictable proof sizes).
- **Trigger**: whichever occurs first — window elapsed or size cap reached.

These are tunable via configuration. Initial values are conservative; we'll adjust based on real volume patterns.

### Verification flow

A third-party verifying a registration:

1. Retrieves the file's stored inclusion proof and the Merkle root from the verification API.
2. Locally re-derives the root from the file's hash + the inclusion proof.
3. Queries Polygon for the transaction containing the root, retrieving the block timestamp.
4. Confirms the locally-derived root matches the on-chain root.

This is two steps instead of one, but both are deterministic and fast (milliseconds). The verification page and SDK abstract this from end users.

### Why this works given ADR 0001

The 5-minute batching window introduces a delay between registration and Polygon anchor completion. This is acceptable because RFC 3161 (per ADR 0001) provides the *primary* legally-binding timestamp synchronously during registration. The user sees "registered and timestamped" within seconds; the Polygon anchor's "permanently anchored" status arrives a few minutes later as a complementary, asynchronous proof.

The user is never told "wait for blockchain" before they can use their registration. The blockchain anchor is positioned as durability, not urgency.

## Consequences

### Positive

- **Flat blockchain costs at any scale.** 10,000 files/month produces ~144 transactions (every 5 minutes for 30 days), totaling under $1/month. Per-file would be ~$50/month and growing.
- **Freemium tier is economically viable.** Bulk uploads from hobbyists don't generate per-file blockchain costs.
- **One verification mechanism, forever.** No migration debt. The Merkle proof format is stable; verification code remains unchanged as the system scales.
- **Resilience against gas spikes.** A single transaction in a batch window absorbs the spike; cost amortizes across all files in the batch rather than multiplying.
- **Stronger product story**: "your hash is provably part of a Merkle root anchored on Polygon, verifiable independently and forever" is more durable than per-file claims tied to a specific transaction format.

### Negative

- **Higher implementation complexity at MVP**: ~5 extra days of engineering versus per-file. Requires a queue (BullMQ), a tree library (`merkletreejs`), inclusion proof storage, and a more complex verification path.
- **Delayed blockchain confirmation**: Up to 5 minutes between registration and Polygon anchor. Mitigated by RFC 3161 being the primary timestamp, but the UI must clearly distinguish the two states.
- **Inclusion proofs must be preserved**: If proof data is lost, the link between a file and its on-chain root is broken. This adds a backup/durability requirement for the PostgreSQL inclusion proof column.

## Alternatives considered

- **Per-file anchoring**: Rejected. Costs scale linearly, breaks freemium economics at modest volume, and creates migration debt if (when) we switch to batching later.
- **Per-file now, migrate later**: Rejected as worst-of-both-worlds. Pays full per-file costs upfront *and* full migration costs later, while requiring two permanent verification paths.
- **Larger batch windows (e.g., hourly)**: Considered. Lower cost, but the "permanently anchored" UI state would lag too long. 5 minutes is a reasonable compromise; the cost difference between 5-minute and 60-minute batching is negligible at MVP scale.
- **Off-chain Merkle aggregation services (e.g., OpenTimestamps)**: Considered. OpenTimestamps batches into Bitcoin and is well-established. Rejected for MVP because (a) it adds a third-party dependency on the durability path, and (b) controlling our own batching gives us tighter UX feedback for the user-facing "anchored" state. Worth revisiting post-MVP as a complementary or replacement anchor.

## Implementation notes

- The Polygon Anchor Service is the *only* place that constructs Merkle trees or submits transactions. No other code path writes to the blockchain.
- Inclusion proofs are stored as `bytea` in PostgreSQL alongside the asset record, indexed by `asset_id`.
- The batching job is idempotent: re-running a batch after a partial failure produces the same Merkle root and the same on-chain result. This is essential for crash recovery.
- The Polygon contract used for anchoring (or, for MVP, the simple data-carrying transaction format) is a stable interface. Changing it counts as a breaking change to past registrations and requires migration planning.

## References

- `merkletreejs`: https://github.com/miguelmota/merkletreejs
- OpenTimestamps (for reference on the batching pattern): https://opentimestamps.org/
- Polygon PoS docs: https://docs.polygon.technology/pos/