# Nimba Web — Claude Code Instructions

This file configures Claude Code for the Nimba frontend service. It includes all project
context from `AGENTS.md`.

@AGENTS.md

## Claude-Specific Instructions

### Before Writing Any Code

1. Read `AGENTS.md` fully — do not skip this step
2. Read the [roadmap](https://github.com/mrvin100/nimba_app/blob/main/docs/roadmap.md) and `docs/architecture.md` (the layer system)
3. Confirm the backend endpoint(s) the change consumes exist and check their contract
4. Check whether the component/type/schema you are about to create already exists

### Code Style

- TypeScript strict; no `any` without a justified, commented reason
- Functional components, Server Components by default; add `"use client"` only when a
  component needs interactivity or browser APIs
- Colocate Zod schemas with their module; derive types with `z.infer` — one source of
  truth for validation and typing
- Use `cn()` from `@/lib/utils` for conditional class names
- Add shadcn/ui primitives via the shadcn CLI into `components/ui/`; do not hand-edit
  generated primitives (they are ESLint-ignored)

### Hard Constraints

- **Never** add PWA artifacts (service worker, manifest, offline caching) — this is a
  full web client by design
- Server state goes through TanStack Query (one hook file per module); add Zustand only
  when a change truly needs shared client state
- Authentication is a backend session cookie; never store tokens client-side or add a
  frontend auth library

### PR & Commit Rules

- Branch naming: `nimba-{number}-{slug}`
- Pull requests target `main`; the description gives « Before », « After » and « How »
- Run `pnpm lint` and `pnpm build` before opening a PR — both must pass
- **Never** include AI authorship traces in any artifact

### When Stuck

- If a business rule is unclear, stop and present options — do not guess
- If a backend endpoint the change needs is not available, stop and report
- If unsure about a Next.js 16 / React 19 API, verify against the installed version
  rather than assuming older behavior
