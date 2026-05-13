# Provenance

**Digital Media Authentication Platform**

> Provenance makes it effortless for creators to protect their work with verifiable, industry-standard proof of origin — so they can prove what they created, when they created it, and that it was theirs.

Confidential — Draft v1.0 | 2026

---

## 1. The Problem

### 1.1 Content Theft is Systemic

Unauthorized use of original media — images, video, illustrations, written content — represents a significant and largely unaddressed economic harm for independent creators and small businesses. Stock photographers lose licensing revenue. Agencies face IP disputes with former clients. Illustrators discover their work being sold by third parties without compensation or credit.

The pain is real, but the response is typically passive. Most creators who experience content theft lack the tools, process, or documentation to take effective action. The gap is not legal — copyright law protects creators — it is evidentiary and procedural.

### 1.2 Existing Solutions Fall Short

- **Blockchain notarization tools**: Technical tools exist but require crypto or developer literacy most creators don't have
- **C2PA and Adobe CAI**: The standard is emerging but has no accessible consumer-facing implementation
- **Formal copyright registration**: Expensive, slow, and impractical for routine content protection
- **DMCA takedowns**: Only addresses infringement after it occurs, not prevention or proof

### 1.3 The Core Gap

The technology to establish verifiable content provenance already exists. What does not exist is an accessible, well-designed product that makes that technology usable by the people who need it — without requiring them to understand how it works.

---

## 2. The Solution

### 2.1 What Provenance Does

Provenance is a C2PA-compliant content authentication platform. The core function is simple: a creator uploads an original asset, and Provenance returns a file that carries its own verifiable proof of origin — embedded, signed, and backed by an open industry standard.

Two complementary layers work together:

**Primary Layer — C2PA Signing**
A cryptographic manifest is constructed and embedded directly into the file, containing creator identity, timestamp, and provenance metadata. For MVP, it is signed using a self-generated CA certificate. The manifest is technically valid under the C2PA specification — the chain simply does not trace to a commercial trusted root. An upgrade to a subordinate CA certificate from a C2PA Trust List member is planned once revenue justifies the investment.

The long-term goal is full C2PA Trust List membership, which provides externally verifiable certificates backed by the same open standard used by Adobe, Microsoft, Google, and Sony — independent of Provenance as a platform.

**Secondary Layer — Blockchain Anchoring**
The file hash and C2PA manifest are also anchored to a blockchain, creating a permanent, immutable timestamp record that exists outside of Provenance's own infrastructure. This means that even if Provenance ceased to exist, the registration record would remain independently verifiable.

### 2.2 Why C2PA Compliance is the Foundation

Building around the C2PA standard rather than a proprietary system is a deliberate and critical decision. A certificate issued by an unknown platform carries limited weight in a legal or commercial dispute. A certificate issued under an open standard backed by the world's largest software and media companies carries institutional credibility that no startup could build independently.

Provenance's value is not the standard itself, nor the blockchain — it is the accessible interface that makes C2PA compliance available to users who could never navigate it alone, reinforced by an independent timestamp layer they never have to think about. The technical layers are replicable; the workflow, organization, and presentation of certified assets is what makes Provenance irreplaceable.

---

## 3. What the Application Does

### 3.1 Core User Flow

The product experience is deliberately minimal:

1. User uploads an original media file (image, video, document)
2. Provenance fingerprints, signs, and registers the asset in seconds
3. User receives a certificate — downloadable PDF and persistent verification URL
4. The file itself is returned with the C2PA manifest embedded
5. The registration is permanently recorded on the blockchain

From the user's perspective, neither layer requires any understanding of cryptography or blockchain. They upload a file; they receive a signed certificate and a verified asset.

### 3.2 MVP Features

- Single-file and batch upload
- C2PA-compliant signing and manifest embedding
- Blockchain timestamp anchor
- Downloadable ownership certificate (PDF)
- Shareable public verification URL
- Asset history dashboard

**Future phases** (post-MVP)
- Team accounts with role permissions
- Project-based asset organization
- API access for workflow integration

---

## 4. Implementation Considerations

### 4.1 Technical Requirements

- **C2PA SDK integration and signing service** — core platform function
- **Signing credentials** — self-signed CA for MVP; upgrade path to sub-CA from Trust List member once revenue justifies it
- **Blockchain integration** — as timestamp anchor (Polygon PoS; ~$0.002–$0.02 per transaction, ~2 sec finality)
- **File handling pipeline** — supporting images (JPEG, PNG, WebP), video (MP4, MOV), and documents across both layers
- **Identity verification (KYC)** — to ensure C2PA signatures are meaningfully backed (deferred to post-MVP)
- **Public verification endpoint** — readable by third parties without a Provenance account
- **User experience** — must completely abstract both layers; no blockchain or crypto literacy required

### 4.2 Legal & Compliance Requirements

- Legal review of certificate language — what claims can and cannot be made
- CA accreditation process and C2PA Trust List membership — deferred; self-signed manifests viable for MVP
- Privacy policy and data retention approach for registered assets
- Terms of service covering IP, liability, and certificate limitations
- Jurisdiction analysis for DMCA workflow tooling (future phase)

### 4.3 Certificate Design

- Must read as professional and credible to non-users (lawyers, mediators, opposing parties)
- Public verification page must be usable without an account

---

## 5. Key Risks

| Risk | Mitigation |
|------|------------|
| C2PA becomes natively embedded in creation tools, commoditizing registration | Position as the management, workflow, and legal layer — not just registration |
| Certificate chain not commercially trusted at launch | Self-signed CA for MVP; upgrade path to sub-CA from Trust List member; blockchain anchoring provides independent timestamp layer |
| CA accreditation process is slow or complex | Begin sub-CA discussions early; self-signed manifests viable for beta period |
| Blockchain fees are volatile or too high | Fallback to RFC 3161 trusted timestamping (DigiCert free TSA); Polygon costs are currently low but EVM fees can spike |
| Creator awareness of C2PA is low; adoption may be slow | Lead with education content; target early adopters who understand the value proposition |