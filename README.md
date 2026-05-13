# Provenance

A C2PA-compliant content authentication platform for independent creators and small businesses. Provenance fingerprints media files, embeds signed C2PA manifests, timestamps hashes with RFC 3161 Timestamp Authorities, and anchors hashes on the Polygon blockchain.

## Getting started

### Prerequisites

- Node.js 20 LTS or higher
- npm

### Installation

```bash
npm install
```

### Environment setup

Copy `.env.example` to `.env.local` and fill in the required values:

```bash
cp .env.example .env.local
```

Required environment variables:

| Variable | Description | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key | Clerk dashboard |
| `CLERK_SECRET_KEY` | Clerk secret key | Clerk dashboard |
| `DATABASE_URL` | PostgreSQL connection string | Supabase dashboard |
| `SUPABASE_URL` | Supabase project URL | Supabase dashboard |
| `SUPABASE_ANON_KEY` | Supabase anon key | Supabase dashboard |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Supabase dashboard |
| `R2_ACCOUNT_ID` | Cloudflare R2 account ID | Cloudflare dashboard |
| `R2_ACCESS_KEY_ID` | R2 access key ID | Cloudflare dashboard |
| `R2_SECRET_ACCESS_KEY` | R2 secret access key | Cloudflare dashboard |
| `R2_BUCKET_NAME` | R2 bucket name (default: `provenance-assets`) | Cloudflare dashboard |
| `R2_PUBLIC_URL` | Public URL for R2 bucket | Cloudflare dashboard |

### Database setup

```bash
npm run db:migrate
```

### Start development server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Project structure

```
├── app/                    # Next.js App Router routes
│   ├── api/               # API routes
│   ├── dashboard/         # Dashboard (authenticated)
│   ├── sign-in/           # Clerk sign-in
│   └── sign-up/           # Clerk sign-up
├── lib/                    # Shared utilities
│   ├── db/                # Database client and migrations
│   └── storage/           # R2 storage helpers
├── services/              # Processing services (signing, anchoring)
├── docs/                  # Product context and architecture decisions
├── specs/                 # Implementation specs
└── fixtures/             # Test files for verification
```

## Working conventions

See [CLAUDE.md](./CLAUDE.md) for the full context on:
- Architecture decisions and ADRs
- Service patterns and conventions
- Hard rules for security and data handling
- Command reference

For product context and phased implementation, see [/docs](./docs/).

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Run production build |
| `npm test` | Run Vitest tests |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run format` | Prettier write |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:reset` | Reset database (dev only) |
| `npm run keys:generate-dev` | Generate dev signing keys |