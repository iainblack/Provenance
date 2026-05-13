# ADR 0004 — Certificate Legal Claims and Attestation Framing

**Status**: Accepted
**Date**: 2026-05-12
**Deciders**: Project owner

---

## Context

Provenance's certificate is the primary user-facing artifact of the product. It is what creators download, share with clients, attach to invoices, and produce in disputes. Its evidentiary value depends entirely on what it claims and whether those claims are substantiated.

The challenge: Provenance can technically observe only a narrow set of facts.

**What Provenance verifies:**

- A specific file (by SHA-256 hash) was uploaded to the platform.
- The upload was made by a specific authenticated account.
- The upload occurred at a specific time (attested by RFC 3161 TSA per ADR 0001 and anchored on Polygon per ADR 0002).
- The account holder agreed to Provenance's Terms of Service.

**What Provenance does NOT verify:**

- Whether the uploader created the file.
- Whether the uploader has legal rights to the file.
- Whether the file existed before being uploaded.
- The real-world identity of the account holder (no KYC in MVP).
- Whether anyone else has a competing claim to the file.

A certificate that asserts more than Provenance can substantiate is both legally fragile (claims can be challenged and the certificate's evidentiary value collapses if successfully challenged) and a liability surface for Provenance itself (false assertions can create direct claims against the platform).

The question is how the certificate frames the relationship between what the user claims and what Provenance documents.

## Decision

**Provenance uses an attestation framing.** The certificate documents that the user made a claim of authorship at a specific time; it does not independently assert authorship.

Certificate text adheres to this structure:

> This file was registered with Provenance by **[Account Holder Name]** on **[ISO 8601 Timestamp]**.
>
> At the time of registration, the account holder attested under Provenance's Terms of Service that they are the original creator of this work, or have the legal right to register it on the creator's behalf.
>
> The registration was timestamped by **[RFC 3161 TSA Name]** (token serial **[Serial]**) and permanently anchored on the Polygon blockchain (transaction **[TX Hash]**).
>
> Provenance documents the registration event and timestamps; it does not independently verify authorship.

### Required implementation properties

For the attestation framing to be legally coherent, three implementation requirements are non-negotiable:

1. **Explicit attestation moment in the UI.** Before the final registration step, the user must see and acknowledge clear language: "By registering this file, I attest that I am the original creator of this work, or have the legal right to register it on the creator's behalf." This must be a deliberate user action (checkbox, button-with-acknowledgment), not a buried ToS link.

2. **Terms of Service that backstop the attestation.** The ToS must (a) require the attestation as a condition of registration, (b) make false attestation a violation of the agreement with defined consequences, and (c) clearly state that Provenance does not independently verify authorship. The ToS is drafted in coordination with the certificate language — neither artifact stands alone.

3. **Attestation record on the asset.** The fact of attestation, the exact attestation text shown to the user at registration time, and a timestamp of acknowledgment are stored on the asset record. This becomes part of the evidentiary package if a dispute arises later.

## Consequences

### Positive

- **Technically honest.** Provenance only asserts what it can substantiate. The certificate is not vulnerable to "you can't verify this" challenges because it doesn't claim to.
- **Legally coherent.** The user is the party making the authorship claim; Provenance is the party documenting the claim. This is structurally similar to notarization: a notary doesn't certify document truth, they certify that someone signed it in their presence. The legal weight comes from documented attestation under penalty of ToS violation.
- **Useful in disputes.** Most IP disputes turn on "who had this first" and "who claims to have made this." The certificate answers both, with strong timestamp evidence backing each answer.
- **Matches industry pattern.** Adobe Content Credentials, most C2PA implementations, and digital notarization services generally use attestation-style framing. Users encountering Provenance certificates will find the language familiar rather than novel.
- **Bounds Provenance's liability.** False attestation exposes the user (who made the claim), not Provenance (which documented but did not verify it). This is appropriate — the user is the only party in a position to know whether they actually created the work.
- **Reads as a meaningful document to non-lawyers.** "Registered creator who attested to authorship" is a real status that feels worth having. The certificate is something a user wants to receive, not just a legal disclaimer.

### Negative

- **Requires careful ToS drafting.** The attestation framing depends on a ToS that actually does the legal work. A weak or generic ToS undermines the certificate. This makes ToS drafting a critical-path item with legal review required before launch.
- **Requires UI discipline.** The attestation moment must be surfaced clearly. If the registration flow buries it or makes it feel like throwaway boilerplate, the legal structure weakens proportionally. Design must support legal intent.
- **Cannot claim what users might want.** The certificate cannot read "X is the creator of Y." Some users will find this less satisfying than they hoped. Marketing materials should be careful not to imply stronger claims than the certificate makes.

### Operational requirements

- The exact attestation text shown to a user at registration is stored with the asset record, not just referenced. ToS language can evolve; the user's attestation must be evaluable against the text *they actually saw*.
- ToS versioning: every published version of the ToS is preserved with a version identifier. Asset records reference the ToS version in force at the time of attestation.
- The verification page surfaces the attestation framing prominently. Third-party verifiers (lawyers, opposing counsel, mediators) seeing the public verification URL must understand immediately that the certificate documents a claim by the user, not a verification by Provenance.

## Alternatives considered

- **Conservative ("file existence") framing**: Rejected. The certificate would read as a pure timestamp record with no authorship narrative. Technically strongest, but creates cognitive friction with marketing positioning and reads as a legal disclaimer rather than a meaningful document. Appropriate for B2B/legal-professional audiences; mismatched for creator-facing product.
- **Strong ("authorship") framing**: Rejected. Asserts more than Provenance can substantiate. Vulnerable to challenge — once a skilled opposing party demonstrates that Provenance did not verify authorship, the certificate's evidentiary value collapses entirely. Also creates direct liability exposure for Provenance for false claims. The strong claim ultimately produces a *weaker* document than the standard claim.
- **No certificate, verification URL only**: Considered. Simpler, avoids the certificate framing question entirely. Rejected because the downloadable certificate is a key part of the product's perceived value and a standard expected artifact for IP/legal use cases.

## Future considerations

The attestation framing is correct for the MVP and remains correct as long as Provenance does not perform identity verification or content originality checks. Several post-MVP capabilities could justifiably strengthen the certificate's claims:

- **KYC / identity verification**: Would allow the certificate to assert verified identity of the registrant (e.g., "registered by [verified] [Name]"). Still does not extend to authorship — the user is still the only party who knows whether they created the work — but adds substance to *who* made the claim.
- **Reverse image / content matching at upload**: Could let Provenance flag (not assert) that a file appears to be a duplicate of existing registered content. This becomes useful evidence, but is information *for* the user, not a claim *by* Provenance.
- **C2PA Trust List sub-CA**: Would change *who* the signature is verifiable against (broader institutional trust), but not *what* the certificate claims.

Each of these can be added without changing the underlying attestation structure. The framing is forward-compatible.

## Implementation notes

- The certificate template lives in `src/services/certificate/templates/`. Changes to certificate text require ADR amendment or new ADR — this is not a casual UI change.
- The attestation text shown at registration is defined in a single source of truth (`src/lib/legal/attestation.ts`) and consumed by both the registration UI and the asset record's stored attestation snapshot.
- ToS drafting is tracked separately under legal review and must be completed before Phase 3 launch prep. The ToS version identifier scheme is `vYYYY-MM-DD` (e.g., `v2026-08-01`).
- The verification page renders the certificate's attestation framing prominently. Avoid copy that softens this ("Provenance verifies...", "we confirm...", etc.) — language must consistently reflect that Provenance documents the user's claim.
- Marketing site copy is reviewed against this ADR. The product can be marketed as "proving when you registered your work" or "establishing your registration record" — not "proving you created your work."

## References

- ADR 0001 — RFC 3161 as Primary Evidentiary Timestamp
- ADR 0002 — Merkle-Batched Polygon Anchoring
- C2PA specification, section on claim generators and assertions: https://c2pa.org/specifications/
- Adobe Content Credentials attestation pattern: https://contentcredentials.org/
- USPTO guidance on attestation and copyright registration (for distinction): https://www.copyright.gov/