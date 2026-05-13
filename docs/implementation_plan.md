# Provenance — Implementation Plan

**Status**: Draft
**Date**: 2026-05-10
**Scope**: Individual/Freelance tier — single-file and batch upload, C2PA signing, blockchain anchoring, PDF certificate, public verification URL

---

## Document Purpose

This plan defines the technical implementation for the Provenance MVP. It is structured to enable decomposition into discrete implementation tasks (epics, user stories, and sub-tasks) for sprint planning. Each phase contains specific deliverables with acceptance criteria, dependencies, and effort estimates.

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                           USER LAYER                                │
│  Web Upload → Dashboard → Asset History → Certificate Download     │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ HTTPS
┌──────────────────────────────▼──────────────────────────────────────┐
│                        API SERVER (Next.js)                         │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────────────┐  │
│  │ Auth Module │  │ Upload API   │  │ Verification API           │  │
│  │ (Clerk)     │  │ /api/upload  │  │ /api/verify/:asset_id       │  │
│  └─────────────┘  └──────────────┘  └────────────────────────────┘  │
└──────────────────────────────┬──────────────────────────────────────┘
                               │ Internal Service Calls
┌──────────────────────────────▼──────────────────────────────────────┐
│                      PROCESSING SERVICES                            │
│  ┌──────────────────┐    ┌──────────────────┐    ┌───────────────┐  │
│  │ C2PA Signing     │    │ Blockchain       │    │ PDF Generator │  │
│  │ Service          │    │ Anchor Service   │    │               │  │
│  │ (Rust/WASM)      │    │ (Polygon RPC)   │    │ (Puppeteer)    │  │
│  └──────────────────┘    └──────────────────┘    └───────────────┘  │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────┐
│                      DATA LAYER                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │ PostgreSQL   │  │ File Storage │  │ Verification Cache        │ │
│  │ (asset meta) │  │ (R2 / S3)    │  │ (Redis - optional)        │ │
│  └──────────────┘  └──────────────┘  └───────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

### Service Responsibilities

| Service | Responsibility | Technology |
|---------|---------------|------------|
| **Next.js API** | HTTP endpoints, auth, presigned URLs | Next.js App Router |
| **C2PA Signing Service** | Manifest creation, embedding, signing | Rust WASM module |
| **Polygon Anchor Service** | Transaction submission, confirmation | ethers.js + RPC |
| **PDF Generator** | Certificate creation | Puppeteer |
| **PostgreSQL** | Asset metadata, user data, audit trail | Supabase or Railway |
| **R2 / S3** | Original and signed file storage | Cloudflare R2 |

### Internal API Contracts

#### Upload Flow
```
POST /api/upload/presign
Request:  { "filename": "photo.jpg", "contentType": "image/jpeg" }
Response: { "uploadUrl": "https://...", "assetId": "uuid" }

POST /api/upload/complete
Request:  { "assetId": "uuid", "fileHash": "sha256:..." }
Response: { "status": "processing" }

GET /api/assets/:id/status
Response: { "status": "signed|anchored|complete", "verificationUrl": "...", "certificateUrl": "..." }
```

#### Verification Flow
```
GET /api/verify/:asset_id
Response: {
  "asset": { "filename", "createdAt", "creatorName" },
  "c2pa": { "valid": true, "signer": "...", "timestamp": "..." },
  "blockchain": { "txHash", "blockNumber", "timestamp", "network": "polygon" },
  "certificateUrl": "..."
}
```

---

## 2. Tech Stack

| Layer | Choice | Version / Notes |
|-------|--------|-----------------|
| **Backend** | Node.js | 20 LTS |
| **Framework** | Next.js | 14+ (App Router) |
| **C2PA SDK** | c2pa-rs (Rust) | WASM build for Node.js |
| **Database** | PostgreSQL | Via Supabase or Railway |
| **File Storage** | Cloudflare R2 | S3-compatible API |
| **Blockchain** | Polygon PoS | Mumbai testnet → Mainnet |
| **PDF Generation** | Puppeteer | 22.x |
| **Auth** | Clerk | Next.js SDK |
| **Email** | Resend | Transactional |
| **Hosting** | Vercel | Frontend + API routes |
| **Background Jobs** | BullMQ | Redis-backed queue |
| **State Management** | React Query / SWR | Client-side data fetching |

---

## 3. Development Phases

### Phase 1 — Foundation
**Duration**: 4 weeks | **Confidence**: 7/10

#### 1.1 Environment Setup

**Tasks:**
- [ ] Initialize Next.js project with TypeScript and App Router
- [ ] Configure ESLint, Prettier, Husky pre-commit hooks
- [ ] Set up Clerk authentication (email/password + OAuth)
- [ ] Configure Supabase PostgreSQL instance
- [ ] Set up Cloudflare R2 bucket with presigned URL workflow
- [ ] Create staging environment parity with dev

**Acceptance Criteria:**
- Dev environment reproducible via single `npm install && npm run dev`
- Clerk auth working with login/logout/signup flows
- Presigned upload URL generation working for R2

---

#### 1.2 Signing Infrastructure

**Tasks:**
- [ ] Integrate c2pa-rs WASM module into Node.js
- [ ] Generate self-signed CA keypair and X.509 certificate
  - [ ] Certificate subject: `CN=Provenance Self-Signed CA, O=Provenance, C=US`
  - [ ] Key usage: digital signature, non-repudiation
  - [ ] Validity: 2 years
- [ ] Implement manifest builder service with typed interfaces
- [ ] Implement signing service with HSM simulation (local keystore for MVP)
- [ ] Create manifest schema (see Section 4.1)
- [ ] Write unit tests for manifest generation and hash computation

**Acceptance Criteria:**
- c2pa-rs WASM loads and initializes without errors
- Self-signed CA certificate generated and persisted to keystore
- Manifest builder produces valid C2PA JSON structure
- Signing service can embed manifest into JPEG and return valid file
- Unit test coverage > 80% for signing module

**Dependencies:** 1.1

---

#### 1.3 File Processing Pipeline

**Tasks:**
- [ ] Build upload endpoint with presigned URL flow
- [ ] Implement C2PA manifest embedding for JPEG (priority 1)
- [ ] Add PNG support (priority 2)
- [ ] Add WebP support (priority 3)
- [ ] Validate embedded manifest using c2pa-rs validator before returning
- [ ] Implement file hash computation (SHA-256)
- [ ] Store signed file to R2 with path: `/signed/{asset_id}/{original_filename}`
- [ ] Create asset record in PostgreSQL with status tracking

**Acceptance Criteria:**
- Single JPEG upload → C2PA embed → R2 storage → DB record completes without error
- Embedded manifest passes c2pa-rs validation CLI
- Upload latency < 5s for files under 10MB (excluding network transfer)
- PNG and WebP formats embed and validate correctly

**Dependencies:** 1.2 (signing service must be operational)

---

#### 1.4 Blockchain Anchoring

**Tasks:**
- [ ] Configure Polygon RPC client (Alchemy or Infura)
  - [ ] Use Mumbai testnet first (`maticmumbai` chain)
  - [ ] Switch to Polygon PoS mainnet for production
- [ ] Implement hash anchoring transaction
  - [ ] Payload: `keccak256(fileHash + manifestHash)` stored as bytes32
  - [ ] Transaction gas limit: 21,000 (basic transfer) for MVP
- [ ] Implement finality wait (poll for 2 block confirmations)
- [ ] Store transaction hash, block number, timestamp in PostgreSQL
- [ ] Create background job for anchor confirmation
- [ ] Handle RPC failures with retry logic (exponential backoff)

**Acceptance Criteria:**
- Transaction submitted to Mumbai testnet and confirmed within 5 seconds
- Transaction hash, block number, and timestamp stored in `assets` table
- Failed transactions are retried up to 3 times with exponential backoff
- Anchor status is queryable via API

**Dependencies:** 1.3 (file hash and manifest hash required)

---

**Phase 1 Deliverable**: End-to-end single-file upload working in staging environment

---

### Phase 2 — Core MVP
**Duration**: 4 weeks | **Confidence**: 6/10

#### 2.1 Verification Endpoint

**Tasks:**
- [ ] Create public verification page (`/verify/[asset_id]`)
  - [ ] SSR for SEO-friendly indexing
  - [ ] No authentication required to access
- [ ] Implement `/api/verify/:asset_id` endpoint
  - [ ] Fetch manifest from file storage or DB cache
  - [ ] Return signer info, timestamp, blockchain anchor, file preview
- [ ] Add OG meta tags for social sharing
- [ ] Implement QR code generation for verification URL
- [ ] Add rate limiting to prevent abuse (10 req/min per IP)

**Acceptance Criteria:**
- Verification page loads in < 2 seconds for cached assets
- All verification data (creator, timestamp, blockchain tx) displayed correctly
- QR code is scannable and resolves to verification page
- Page works for logged-out third-party users
- OG tags generate rich previews when shared

---

#### 2.2 PDF Certificate Generation

**Tasks:**
- [ ] Design certificate template (HTML/CSS)
  - [ ] Asset preview thumbnail
  - [ ] Creator name and email
  - [ ] Registration timestamp (ISO 8601)
  - [ ] Blockchain transaction ID with explorer link
  - [ ] Verification URL with QR code
  - [ ] C2PA signature information
  - [ ] Professional layout suitable for legal contexts
- [ ] Implement Puppeteer rendering service
- [ ] Store generated PDFs in R2: `/certs/{asset_id}/certificate.pdf`
- [ ] Add certificate download endpoint
- [ ] Create PDF preview in dashboard

**Acceptance Criteria:**
- PDF is readable, professionally formatted, and includes all required fields
- Certificate can be opened in standard PDF readers (Adobe, Preview, etc.)
- Generation completes in < 10s per certificate
- PDF is downloadable from dashboard and verification page

---

#### 2.3 User Accounts & Dashboard

**Tasks:**
- [ ] Build dashboard layout with sidebar navigation
- [ ] Implement asset history list with filtering/sorting
  - [ ] Filter by: date range, file type, status
  - [ ] Sort by: date, filename, status
- [ ] Create asset detail page
  - [ ] File preview (image render or file icon)
  - [ ] C2PA manifest data (read-only display)
  - [ ] Blockchain anchor status
  - [ ] Certificate download button
  - [ ] Share verification URL button
- [ ] Implement batch view (list of assets per batch job)
- [ ] Add project/draft support (version chains)
  - [ ] `asset_versions` table with version_number
  - [ ] Version history display in asset detail

**Acceptance Criteria:**
- Dashboard loads asset list in < 1 second (cached)
- Asset detail shows all registration data
- Batch assets display grouped with job status
- Version history displays correctly for multi-version assets

---

#### 2.4 Batch Upload Processing

**Tasks:**
- [ ] Set up BullMQ with Redis
- [ ] Create upload queue with job types: `sign`, `anchor`, `certificate`
- [ ] Implement multi-file queue processing
- [ ] Add progress tracking per file
  - [ ] WebSocket or SSE for real-time progress updates
  - [ ] Job status: `pending`, `processing`, `completed`, `failed`
- [ ] Implement job retry logic for failed jobs
- [ ] Create batch job detail view in dashboard

**Acceptance Criteria:**
- Batch of 10 files processes to completion without failure
- Progress indicator updates in real-time during processing
- Failed jobs are retried automatically (up to 3 times)
- Batch job can be cancelled while in progress

---

**Phase 2 Deliverable**: Working MVP with complete single-user flow

---

### Phase 3 — Polish & Launch
**Duration**: 4 weeks | **Confidence**: 5/10

#### 3.1 Email Notifications

**Tasks:**
- [ ] Configure Resend for transactional email
- [ ] Implement batch completion notification
  - [ ] Send when all files in batch are processed
  - [ ] Include summary: success count, failure count
- [ ] Add verification email to self (optional link in cert)
- [ ] Create email templates with branded styling

**Acceptance Criteria:**
- Email sent within 30 seconds of batch completion
- Email contains accurate file counts and status
- Unsubscribe/link works correctly

---

#### 3.2 Custom Certificate Branding

**Tasks:**
- [ ] Add logo upload to user settings (stored in R2)
- [ ] Implement certificate template with custom logo slot
- [ ] Add custom colors (primary + secondary) to settings
- [ ] Generate branded certificate variants per user

**Acceptance Criteria:**
- User can upload logo via settings page
- Logo appears on certificate PDF
- Custom colors applied to certificate template

---

#### 3.3 Mobile-Friendly Upload

**Tasks:**
- [ ] Implement responsive dashboard layout
- [ ] Optimize upload flow for mobile
  - [ ] Direct file picker (no camera capture required)
  - [ ] Progress indicator for upload
- [ ] Test on iOS Safari and Android Chrome

**Acceptance Criteria:**
- Dashboard is usable on 375px width screens
- Upload flow completes on mobile without errors

---

#### 3.4 Launch Preparation

**Tasks:**
- [ ] Set up production environment
- [ ] Configure Polygon mainnet RPC (replace Mumbai)
- [ ] Set up domain + SSL (provenance.app)
- [ ] Implement rate limiting for production load
- [ ] Set up monitoring (Vercel Analytics + error tracking)
- [ ] Write Terms of Service and Privacy Policy
- [ ] Legal review of certificate language

**Acceptance Criteria:**
- Production deployment stable and performing
- Domain resolves correctly with HTTPS
- Terms and Privacy Policy accessible and legally reviewed

---

**Phase 3 Deliverable**: Beta launch-ready product

---

## 4. Data Models & Schemas

### 4.1 C2PA Manifest Structure (MVP)

```typescript
interface C2PAManifest {
  claim: {
    jumbf_io: "xmp";  // JUMBF box type
    dc:title: string;           // Asset filename
    claim_generator: string;     // "Provenance/1.0"
    asserted_entities?: string[];
    assertions: C2PAAssertion[];
  };
  signature_info: {
    issuer: string;             // "CN=Provenance Self-Signed CA"
    time: string;               // ISO 8601 timestamp
    cert_serial_number: string;
  };
}

interface C2PAAssertion {
  label: string;                // e.g., "c2pa.created", "stds.schema-org.CreativeWork"
  data: Record<string, unknown>;
}
```

**Standard Assertions (MVP):**

| Label | Data |
|-------|------|
| `c2pa.created` | `{ timestamp: ISO8601 }` |
| `stds.schema-org.CreativeWork` | `{ "@type": "CreativeWork", author: { "@type": "Person", name: string } }` |
| `stds.schema-org.ImageObject` | `{ "@type": "ImageObject", contentSize: string, width: number, height: number }` |

---

### 4.2 Database Schema

```sql
-- Users (managed by Clerk, minimal Provenance-specific data)
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id    VARCHAR(255) UNIQUE NOT NULL,
  email       VARCHAR(255) NOT NULL,
  name        VARCHAR(255),
  plan        VARCHAR(50) DEFAULT 'individual',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Assets (core registration record)
CREATE TABLE assets (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id),
  filename            VARCHAR(255) NOT NULL,
  file_hash           VARCHAR(64) NOT NULL,           -- SHA-256 hex
  manifest_hash       VARCHAR(64) NOT NULL,           -- SHA-256 of manifest JSON
  file_size           BIGINT NOT NULL,
  mime_type           VARCHAR(100) NOT NULL,
  status              VARCHAR(50) NOT NULL DEFAULT 'pending',
  -- C2PA
  c2pa_embedded_url   VARCHAR(500),
  signer_info         JSONB,
  -- Blockchain
  polygon_tx          VARCHAR(66),
  polygon_block       BIGINT,
  polygon_timestamp   TIMESTAMPTZ,
  -- Certificate
  certificate_url     VARCHAR(500),
  -- Verification
  verification_url    VARCHAR(500),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Asset versions (for drafts and updates)
CREATE TABLE asset_versions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id        UUID NOT NULL REFERENCES assets(id),
  version_number  INTEGER NOT NULL,
  file_hash       VARCHAR(64) NOT NULL,
  manifest_hash   VARCHAR(64) NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(asset_id, version_number)
);

-- Batch jobs
CREATE TABLE batch_jobs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id),
  status          VARCHAR(50) DEFAULT 'pending',
  total_files     INTEGER NOT NULL,
  processed_files INTEGER DEFAULT 0,
  failed_files    INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  completed_at    TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_assets_user_id ON assets(user_id);
CREATE INDEX idx_assets_status ON assets(status);
CREATE INDEX idx_assets_created_at ON assets(created_at DESC);
CREATE INDEX idx_asset_versions_asset_id ON asset_versions(asset_id);
CREATE INDEX idx_batch_jobs_user_id ON batch_jobs(user_id);
```

---

### 4.3 File Storage Structure

```
r2://provenance-assets/
├── originals/           # Unsigned original files
│   └── {user_id}/
│       └── {asset_id}/
│           └── {filename}
├── signed/              # C2PA-embedded files
│   └── {user_id}/
│       └── {asset_id}/
│           └── {filename}
└── certificates/        # Generated PDF certificates
    └── {user_id}/
        └── {asset_id}/
            └── certificate.pdf
```

---

## 5. Environment Configuration

### 5.1 Required Environment Variables

**Development (.env.local):**
```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# Database
DATABASE_URL=postgresql://user:pass@host:5432/provenance

# R2 / S3
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=provenance-assets
R2_PUBLIC_URL=https://assets.provenance.app

# Polygon
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
POLYGON_PRIVATE_KEY=0x...  # Use burner wallet, never real funds
POLYGON_CHAIN_ID=80001

# Signing
C2PA_SIGNING_KEY_PATH=./keys/signing.key
C2PA_CERT_PATH=./keys/signing.crt

# Resend
RESEND_API_KEY=re_...
```

**Staging/Production:** Same keys, production values from Vercel environment.

---

### 5.2 Service Accounts & Access

| Service | Access Required |
|---------|----------------|
| **Signing Service** | Read/write signing key (HSM in prod, local file in dev) |
| **Polygon Anchoring** | Transaction signing key (burner wallet, not main deployer) |
| **R2** | Read/write bucket, public read on signed files |
| **PostgreSQL** | Full schema access for app user |
| **Clerk** | API access for user management |

---

## 6. External Dependencies

| Need | Provider | Priority | Notes |
|------|----------|----------|-------|
| C2PA SDK | contentauth/c2pa-rs | Required | WASM build for Node.js |
| Polygon RPC | Alchemy (free tier) | Required | 5M compute units/month |
| File Storage | Cloudflare R2 | Required | $0/mo at MVP scale |
| Auth | Clerk | Required | Free up to 10K MAU |
| Email | Resend | Required | 3K emails/month free |
| Hosting | Vercel | Required | Hobby tier viable for MVP |
| Background Jobs | Upstash Redis | Optional | Free tier 10K commands/day |
| Error Tracking | Sentry | Optional | Free tier 5K events/month |

---

## 7. Testing Strategy

### 7.1 Test Types & Coverage

| Test Type | Target | Coverage |
|-----------|--------|----------|
| **Unit** | Manifest building, hash computation, SDK bindings | > 80% |
| **Integration** | Full upload → embed → anchor → cert flow | All critical paths |
| **E2E** | User upload to certificate download | Playwright |
| **Verification** | C2PA validator CLI on embedded files | All file types |
| **Regression** | PDF cert content matches DB | Snapshot tests |

### 7.2 Validation Tools

| Tool | Purpose |
|------|---------|
| `c2pa-rs` validation CLI | Verify embedded C2PA manifests |
| Adobe Content Authenticity extension | Browser-based verification |
| C2PA spec test vectors | Specification compliance |

### 7.3 Test Environments

| Environment | Purpose | Data |
|------------|---------|------|
| **Dev** | Local development | Mock data, test images |
| **Staging** | Pre-production testing | Sanitized production-like |
| **Testnet** | Blockchain integration testing | Mumbai testnet (no real funds) |

---

## 8. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| C2PA SDK beta API instability | Medium | High | Pin to known-good version; wrap SDK behind interface; update on stable releases |
| Polygon gas fee spikes | Low | Medium | Fallback to RFC 3161 trusted timestamping (DigiCert TSA) |
| Self-signed cert not commercially trusted | High | Medium | Blockchain anchor provides independent verification; roadmap to sub-CA |
| File format edge cases causing embed failures | Medium | Low | Comprehensive test suite across file sizes, formats, EXIF data |
| R2 egress costs at scale | Low | Medium | Cache frequently accessed signed files; consider CDN |

---

## 9. Pre-Launch Checklist

- [ ] C2PA manifest verification passes official `c2pa-rs` validator
- [ ] Blockchain timestamp confirmed on Polygon block explorer
- [ ] PDF certificate reviewed by non-technical reviewer
- [ ] Verification URL works for logged-out third party
- [ ] No wallet/crypto UX required from user at any step
- [ ] Batch upload handles 10 files without failure
- [ ] Terms of Service and Privacy Policy in place
- [ ] All environment variables documented and configured in Vercel
- [ ] Rate limiting active on all public endpoints
- [ ] Error monitoring active (Sentry or equivalent)

---

## 10. Out of Scope for MVP

| Feature | Reason |
|---------|--------|
| Team permissions / role management | Phase 2+ |
| Client-facing portal | Phase 2+ |
| API access for third parties | Phase 2+ |
| DMCA workflow tooling | Future roadmap |
| Adobe Creative Cloud / Canva plugin | Future roadmap |
| Copyright Office registration | Not core to MVP |
| KYC / identity verification | Deferred; self-signed cert is disclosure |
| Enterprise SSO | Phase 2+ |

---

## 11. Timeline Summary

| Phase | Duration | Key Deliverables | Confidence |
|-------|----------|------------------|------------|
| Phase 1 — Foundation | 4 weeks | Dev env, signing service, file pipeline, blockchain anchor | 7/10 |
| Phase 2 — Core MVP | 4 weeks | Verification page, PDF cert, dashboard, batch upload | 6/10 |
| Phase 3 — Polish & Launch | 4 weeks | Email, branding, mobile, production launch | 5/10 |
| **Total** | **12 weeks** | — | **~6/10** |

**Main uncertainties:** C2PA SDK beta API stability, Polygon gas fee volatility, self-signed cert market reception.

---

## 12. Skills Required

| Phase | Primary Skills | Secondary Skills |
|-------|---------------|------------------|
| Phase 1 | Node.js, Rust/WASM, cryptographic signing, PostgreSQL | DevOps, blockchain basics |
| Phase 2 | Next.js, React, PDF generation (Puppeteer), BullMQ | SSE/WebSocket, PDF design |
| Phase 3 | DevOps, email integration, mobile UX | Legal review coordination |