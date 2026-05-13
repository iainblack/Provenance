# Provenance — Claude Code Working Context

This file is the standing context for working on this repository. Read it at the start of every session. It tells you what the project is, how it's structured, what conventions to follow, and what the hard rules are.

For task-specific work, read the relevant file in `/specs/`. For the reasoning behind significant technical decisions, read `/docs/decisions/`.

---

## 1. What this project is

**Provenance** is a C2PA-compliant content authentication platform for independent creators and small businesses. The core user flow:

1. A creator uploads an original media file (image, video, document).
2. Provenance fingerprints the file (SHA-256), embeds a signed C2PA manifest, timestamps the hash with an RFC 3161 Timestamp Authority, and anchors the hash on the Polygon blockchain via Merkle batching.
3. The creator receives the signed file, a downloadable PDF certificate, and a persistent public verification URL.

The product's value is not the cryptographic standards themselves — it's the accessible workflow that makes those standards usable by people who don't understand them. Keep that framing in mind when making implementation tradeoffs: anything that leaks cryptographic or blockchain complexity into the user's experience is a bug.

The detailed product context lives in `/docs/overview.md`. The phased implementation plan lives in `/docs/implementation-plan.md`. Architecture decisions live in `/docs/decisions/`.

---

## 2. Architecture at a glance

```
USER LAYER
  Web upload → Dashboard → Asset history → Certificate download
        │
        ▼ HTTPS
API SERVER (Next.js App Router)
  Auth (Clerk) │ Upload API │ Verification API
        │
        ▼ internal service calls
PROCESSING SERVICES
  C2PA Signing  │  RFC 3161 TSA  │  Polygon Anchor  │  PDF Generator
  (Rust/WASM)      Client            (Merkle-batched)   (Puppeteer or @react-pdf)
        │
        ▼
DATA LAYER
  PostgreSQL (Supabase)  │  Cloudflare R2 (file storage)  │  Redis (queue, optional)
```

### Service responsibilities

| Service | Owns | Notes |
|---|---|---|
| Next.js API | HTTP endpoints, auth, presigned URLs | All user-facing requests enter here |
| C2PA Signing Service | Manifest construction, embedding, signing | `c2pa-rs` via WASM; key material is *never* in app code |
| RFC 3161 Client | Timestamp request/response to TSA | **Primary** evidentiary timestamp (per ADR 0001) |
| Polygon Anchor Service | Merkle tree construction, root submission, proof storage | **Secondary** durability layer; batched (per ADR 0002) |
| PDF Generator | Certificate rendering | Output must be deterministic for snapshot testing |
| PostgreSQL | Asset metadata, audit trail, inclusion proofs | Source of truth for everything except file bytes |
| Cloudflare R2 | Original files, signed files, certificates | S3-compatible API |

### Critical data flow

A successful upload produces, in order:
1. File hash (SHA-256) computed and stored.
2. C2PA manifest constructed, signed with Provenance's signing key, embedded into the file.
3. RFC 3161 timestamp obtained from the TSA for the file hash. **This is the legally-binding timestamp.** It completes within seconds; the user sees "registered" status immediately.
4. File hash queued for the next Merkle batch.
5. Within the batch window (default 5 minutes), the batch job builds a Merkle tree, submits the root to Polygon, and stores each file's inclusion proof. The user sees "permanently anchored" status when this completes.
6. PDF certificate generated with both timestamps and the verification URL.

Steps 1–3 are synchronous and must complete before the user gets a success response. Steps 4–6 are async; the user can navigate away.

---

## 3. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Runtime | Node.js 20 LTS | |
| Framework | Next.js 14+ (App Router) | API routes + frontend in one app |
| Language | TypeScript, strict mode | `any` permitted only in `*.test.ts` files |
| C2PA SDK | `c2pa-rs` (Rust) | WASM build for Node.js |
| Database | PostgreSQL via Supabase | Single source of truth for metadata |
| File storage | Cloudflare R2 | S3-compatible |
| RFC 3161 TSA | FreeTSA (dev), DigiCert TSA (prod) | Configurable via env |
| Blockchain | Polygon PoS (Amoy testnet → mainnet) | **Not** Mumbai — Mumbai is deprecated |
| Merkle library | `merkletreejs` | Pin version; this is a core trust dependency |
| PDF generation | `@react-pdf/renderer` (preferred) or Puppeteer | React-PDF avoids headless Chrome on Vercel |
| Auth | Clerk | |
| Email | Resend | |
| Hosting | Vercel | |
| Queue | BullMQ + Upstash Redis | For Merkle batching job |
| Testing | Vitest | Snapshot testing for PDF output |
| E2E testing | Playwright | |

---

## 4. Repository layout

```
/CLAUDE.md                          # This file
/README.md                          # Human-facing
/docs/
  overview.md                       # Product context
  implementation-plan.md            # Full phased plan
  architecture.md                   # Expanded architecture detail
  decisions/                        # Architecture Decision Records
    0001-rfc3161-primary-timestamp.md
    0002-merkle-batched-anchoring.md
    ...
/specs/
  README.md                         # Index of specs in dependency order
  1.1-environment-setup.md
  1.2-signing-infrastructure.md
  ...
/fixtures/                          # Test files for verification
  jpeg/                             # Clean, with-exif, corrupt, pre-signed
  png/
  webp/
  ...
/scripts/
  verify-c2pa.sh                    # Wrap c2pa-rs validator CLI
  anchor-local.sh                   # Start local Anvil node for blockchain dev
  ...
/src/
  app/                              # Next.js routes
  services/                         # Processing services (signing, anchoring, etc.)
  lib/                              # Shared utilities
  packages/                         # Internal packages (e.g., manifest types)
```

Keep the structure flat where possible. The `services/` directory is where signing, anchoring, and certificate logic live — **never** put cryptographic logic in API route handlers.

---

## 5. Conventions

### Code

- TypeScript strict mode. No `any` outside `*.test.ts`. No `@ts-ignore` without a comment explaining why.
- ESM imports throughout. No `require()`.
- Path aliases: `@/lib/*`, `@/services/*`, `@/app/*`. Configured in `tsconfig.json`.
- Service modules export a class or a factory function returning a typed interface. Consumers depend on the interface, not the implementation. This is what makes services replaceable (and testable).
- Errors: use typed error classes (`SigningError`, `AnchorError`, `TimestampError`) extending a base `ProvenanceError`. Never throw plain `Error` from service code.
- Logging: structured JSON via a single logger module. Never log file contents, key material, or full request bodies.

### File layout within a service

A service directory looks like this:

```
services/signing/
  index.ts              # Public interface (exports)
  signing.service.ts    # Implementation
  manifest.builder.ts   # Helper
  types.ts              # Service-specific types
  signing.test.ts       # Unit tests
  README.md             # Service-level docs (what it does, how to invoke)
```

The `index.ts` is the only file other modules import from. Internal helpers stay internal.

### Database

- Migrations live in `/src/db/migrations/`. Always reversible.
- No raw SQL in service code. Use the query builder / typed client.
- Every table has `created_at` and `updated_at`. Updates trigger `updated_at` via DB trigger, not application code.

### Commits

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- One logical change per commit. If a commit message needs "and," split it.

---

## 6. Commands

These are the commands you should run during development. Everything is wired through `npm scripts` so you don't need to remember underlying tooling.

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (run once after clone) |
| `npm run dev` | Start Next.js dev server on `localhost:3000` |
| `npm run build` | Production build |
| `npm test` | Run Vitest unit + integration tests |
| `npm test -- --watch` | Watch mode for active development |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run typecheck` | TypeScript check, no emit |
| `npm run lint` | ESLint |
| `npm run format` | Prettier write |
| `npm run verify <file>` | Run official `c2pa-rs` validator against a file. Exit 0 = valid manifest. **This is the ground-truth check for signing correctness.** |
| `npm run anchor:local` | Start a local Anvil EVM node for blockchain integration tests |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:reset` | Drop and rebuild the dev database |
| `npm run fixtures:check` | Run signing against every fixture file; assert all valid |

**After any change to signing, anchoring, or certificate code, run `npm test` and `npm run fixtures:check` before declaring the task complete.** A change that passes `npm test` but fails `fixtures:check` is not done.

---

## 7. Hard rules

These are non-negotiable. Violating any of these is a serious bug, not a tradeoff.

1. **Never commit signing keys, wallet private keys, or any secrets** to the repository. Use `.env.local` (gitignored) for dev. Production secrets come from the Vercel environment.
2. **Never log file contents or key material.** Logging request bodies, file bytes, or anything derived from a private key is forbidden.
3. **Never weaken C2PA manifest validation to make a test pass.** If `c2pa-rs` rejects your manifest, the manifest is wrong, not the validator. Fix the manifest.
4. **Never make blockchain transactions outside the Polygon Anchor Service.** All on-chain writes flow through one place. This makes auditing tractable and prevents accidental double-spends.
5. **Never bypass the RFC 3161 timestamp.** Even if the TSA is slow or returns an error, the user-facing flow must surface the error rather than silently proceeding without the timestamp. RFC 3161 is the primary evidentiary layer (per ADR 0001); a registration without it is not a valid registration.
6. **Never store the original file outside R2.** No local disk, no logs, no DB blobs. R2 is the only place file bytes live.
7. **Never modify or delete past registrations.** Records in the `assets` table are append-only. Status changes are tracked via an audit log, not by mutating rows. The whole product premise depends on this.
8. **Never generate certificates with claims Provenance cannot substantiate.** The certificate asserts that "this file's hash was presented to Provenance at this timestamp." It does *not* assert that the uploader is the original creator (Provenance has no way to verify that). Certificate copy must reflect this precisely. If you find yourself writing language like "X is the original creator of this work," stop and read `/docs/decisions/` for the legal framing.

---

## 8. Working style — what good looks like

When you take on a task from `/specs/`, the working pattern is:

1. **Read the spec end-to-end before writing code.** Note the interface contract, the acceptance criteria, and the verification commands. If anything is ambiguous, ask before guessing.
2. **Read the relevant ADRs.** If a spec touches signing, anchoring, or certificates, the ADRs in `/docs/decisions/` are mandatory reading. They encode decisions you should not re-derive.
3. **Look at the existing code patterns.** If a similar service already exists, match its structure. Consistency beats cleverness.
4. **Write the interface first.** Types, exports, function signatures — get the shape right before filling in the implementation.
5. **Write tests as you implement, not after.** Especially for signing and anchoring: the test is often clearer than the implementation about what "correct" means.
6. **Run the verification commands from the spec.** A spec lists explicit commands that must pass. Run them. If they fail, the task is not done.
7. **Update docs as part of the task.** If you change a service interface, update its `README.md`. If you make a non-obvious decision, write an ADR (or a note pointing to where the decision was made).

When you're stuck or facing a real tradeoff that isn't covered by the spec or an ADR, stop and ask. Don't guess on cryptographic or legal-evidence-relevant decisions.

---

## 9. What lives where — quick reference

| If you need... | Look in... |
|---|---|
| Product framing, target users, positioning | `/docs/overview.md` |
| Phased plan, timeline, what's in scope per phase | `/docs/implementation-plan.md` |
| Why we chose X over Y for a specific technical decision | `/docs/decisions/` (ADRs) |
| The task I'm currently working on | `/specs/<task-id>.md` |
| What "done" looks like for a task | The spec's Acceptance Criteria and Verification Commands sections |
| How a service is meant to be used | That service's `README.md` |
| Test fixtures (good and bad files) | `/fixtures/` |
| Database schema | `/src/db/migrations/` (source of truth) |
| Environment variables | `.env.example` (committed; document every var) |