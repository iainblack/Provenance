# ADR 0001 — RFC 3161 as Primary Evidentiary Timestamp

**Status**: Accepted
**Date**: 2026-05-12
**Deciders**: Project owner

---

## Context

Provenance's core promise is that a creator can prove their work existed in a specific form at a specific time. The system needs at least one timestamp mechanism that is both technically verifiable and legally defensible — meaning a court, mediator, or opposing counsel reviewing a Provenance certificate years after issuance can accept it as evidence with minimal additional explanation.

Two mechanisms are candidates:

- **RFC 3161 trusted timestamping**: An internet standard (1999) where a Timestamp Authority (TSA) cryptographically signs `(hash, time)` tuples. TSAs like DigiCert and FreeTSA are accredited entities whose certificates chain back to commercially trusted roots. RFC 3161 timestamps are explicitly recognized as valid electronic evidence under eIDAS (EU) and have 25+ years of US case law behind them.

- **Blockchain anchoring (Polygon)**: A file's hash is written into a public blockchain transaction. The proof is that the hash exists in an immutable, publicly-queryable ledger at a known block height with a known timestamp. The trust model relies on the blockchain's continued operation rather than a specific institution.

Both produce a verifiable timestamp; they differ substantially in legal recognition, operational characteristics, and long-term durability.

## Decision

**RFC 3161 is the primary evidentiary timestamp.** Every registered file receives an RFC 3161 timestamp synchronously during registration. This is the timestamp the certificate leads with, the timestamp the verification page surfaces first, and the timestamp Provenance positions as legally meaningful.

**Polygon anchoring is the secondary durability layer.** It runs in parallel (per ADR 0002, in batches) and is presented to users as a complementary durability proof: "permanently anchored on Polygon, independently verifiable even if Provenance disappears."

A successful registration requires both. If the RFC 3161 timestamp fails, the registration fails — the user sees an error and retries. Provenance must never silently issue a registration without the RFC 3161 timestamp.

### Provider selection

- **Development**: FreeTSA (free, public, no account required). Acceptable for testing.
- **Production**: DigiCert TSA or equivalent commercial TSA. Free, but with a service-level expectation and accredited certificate chain.

The TSA is configurable via environment variable so providers can be swapped without code changes.

## Consequences

### Positive

- The certificate's primary timestamp claim is grounded in an established standard with broad legal recognition. Lawyers don't need to learn what a blockchain is to evaluate the certificate's weight.
- Registration completes in milliseconds rather than waiting for blockchain confirmation. The user-perceived "registered" moment is fast.
- RFC 3161 is free and operationally simple — a single HTTPS request, no wallet management, no gas price monitoring.
- The Polygon layer can fail gracefully (gas spike, RPC outage) without blocking registration — the legally-binding claim is already locked in.

### Negative

- Two parallel timestamping systems means two integrations to maintain, two failure modes to handle, and two timestamps on the certificate (which we'll need to explain clearly in the UI).
- RFC 3161 verification long-term depends on the TSA's certificate chain remaining valid. If a TSA disappears or its root is revoked, old timestamps become harder to verify independently. The Polygon layer mitigates this — see "durability" below.

### Durability tradeoff (explicit)

RFC 3161 is the stronger evidence *today*. Polygon is the stronger durability *in the long tail*. By doing both, we get today's legal recognition plus a fallback for the 2045 scenario where the original TSA no longer exists. The certificate language should reflect this: "timestamped by [TSA] and independently anchored on Polygon."

## Alternatives considered

- **Polygon primary, RFC 3161 fallback (original plan)**: Rejected. Leading with the legally weaker mechanism undermines the product's core promise. The "fallback only on gas spike" trigger means RFC 3161 code would rarely run in production and would silently rot.
- **Polygon only**: Rejected. Insufficient legal weight; relies on users (and their lawyers) being blockchain-literate, which is the exact friction the product is meant to eliminate.
- **RFC 3161 only**: Rejected. Loses the durability story and the "even if Provenance disappears" guarantee that's part of the product's positioning.

## References

- RFC 3161: https://datatracker.ietf.org/doc/html/rfc3161
- eIDAS Regulation Article 41–42: qualified electronic timestamps
- FreeTSA: https://freetsa.org/
- DigiCert TSA: https://knowledge.digicert.com/solution/SO26901