# BakiniRecepti

React + Vite + Tailwind CSS project running inside Figma Make.

**BakiniRecepti** is a family recipe app. Clerk handles accounts and sign-in; Convex holds the
database, server functions and file storage; the static frontend is built with Vite. The
frontend stays in the repository root because the Figma Make and Vite setup depends on that
layout. The earlier Spring Boot version is preserved in the `spring-boot` branch and the
`spring-boot-v1` tag; do not reintroduce it on `main`.

## Development Server

A Vite development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately
- Convex functions need `pnpm convex:dev` running (local or cloud deployment); it writes
  `VITE_CONVEX_URL` to `.env.local`. Without Convex and Clerk settings the app shows a
  configuration message.

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Clerk and Convex providers, sign-in, account status and screen switching
- `src/components/` - UI components (recipe list, detail, card, image, error boundaries)
- `src/lib/` - Browser helpers (Convex error messages, Serbian Latin Clerk localization, image shrinking)
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import
- `convex/schema.ts` - Convex tables, validators and indexes
- `convex/*.ts` - Convex queries, mutations and seed data; `convex/lib/` holds shared server helpers
- `convex/_generated/` - Generated Convex bindings; commit them, never edit by hand
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Dependencies and the Vite, Vitest, typecheck and Convex scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and Figma Make plugins plus the `@` alias for `src`
- `vitest.config.ts` - Two test projects: `web` (jsdom) and `convex` (convex-test on edge-runtime)
- `.mise.toml` - Toolchain versions for Node.js and pnpm
- `docs/14-convex-migration.md` - Architecture, setup steps and remaining migration phases
- `docs/adr/` - Architecture decision records; `docs/adr/README.md` lists them
- `SECURITY.md` - How to report a vulnerability privately; `LICENSE` - MIT
- `video/` - Remotion demo video, kept only on the developer's machine and ignored by git; do not commit it

## Dependencies

- Runtime: React 19, React DOM 19, `convex`, `@clerk/react`, `@clerk/localizations`
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5.7, and `@vitejs/plugin-react`
- Tests: Vitest, Testing Library, `convex-test`, `@edge-runtime/vm`
- Formatting: oxfmt 0.72.0, settings in `.oxfmtrc.json` (120 columns, no semicolons; CSS,
  Markdown, `index.html` and generated files are not formatted); CI runs `pnpm format:check`
- Toolchain: Node 22 and pnpm 11.19.0 (`.mise.toml`); CI uses the same versions

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

## Code quality

- Use double quotes for strings containing apostrophes (`"We're here to help"`), or escape them in single-quoted strings. An unescaped apostrophe in a single-quoted string breaks the build.
- Ensure JSX tags are closed and braces are balanced.
- Export components as default exports.
- Run `pnpm format` before committing; formatting-only commits go into `.git-blame-ignore-revs`.
- UI text is Serbian in Latin script.

## Commands

From the repository root:

- Install: `pnpm install --frozen-lockfile`
- Develop: `pnpm dev` (frontend) and `pnpm convex:dev` (Convex functions)
- Seed data: `pnpm convex:seed`
- Typecheck: `pnpm typecheck` (frontend and `convex/`)
- Test: `pnpm test`
- Build: `pnpm build`
- Format: `pnpm format` (CI checks with `pnpm format:check`)

## Coding Conventions

- Keep TypeScript strict and avoid `any` unless an integration boundary requires it and the
  reason is documented.
- Every Convex function that reads or writes family data starts with `requireUser` from
  `convex/lib/access.ts`; only `ACTIVE` accounts get data. Enforce ownership in the function,
  never in the UI alone. The one exception is `shares.open`, which returns a listed set of
  fields of one recipe to whoever has its share link (ADR 0024).
- Validate every public function's arguments with `v` validators and check business limits
  (lengths, ranges) in the handler; report failures with `fail(code, message)` so the UI can
  show the Serbian message.
- Use `internalMutation`/`internalQuery` for administration or maintenance functions that the
  browser must not call.
- Keep queries bounded: use indexes, stop iterating once enough rows are found, and avoid
  `collect()` on tables that grow with usage unless the size is known to stay small.
- Normalize search text with `convex/lib/normalize.ts` (case- and diacritic-insensitive).

## Schema Rules

- `convex/schema.ts` is the source of truth; schema changes deploy with `npx convex dev` or
  `npx convex deploy`.
- Changes that existing documents would violate (new required field, narrowed type) need a
  migration plan: add the field as optional, backfill with an internal mutation, then make it
  required.
- Keep `convex/seed.ts` idempotent.

## Test Rules

- Convex functions require `convex-test` tests covering success, validation failures and
  access control (anonymous, unknown, pending and other users).
- UI behavior requires Vitest + Testing Library tests; Convex hooks are mocked by function name.
- Authentication and authorization changes require both positive and negative tests.
- Tests must pass on Node 22 (CI); do not build test `Response` objects from jsdom `Blob`s.
- A task is not complete while relevant tests or builds fail.

## Documentation Rules

- Update `docs/14-convex-migration.md` when architecture, setup or the remaining phases change.
- Add an ADR under `docs/adr/` when a durable data-model or architectural decision changes.
- Record user-visible changes in `CHANGELOG.md` under `Unreleased`.
- Clearly label proposals that have not yet been implemented.
- ADRs 0001–0014 describe the Spring Boot phase and are historical; do not update them. The rest
  of the Spring Boot documentation lives only in the `spring-boot` branch.
- Production backups run in the separate private repository `bakini-recepti-backup`; never add
  a workflow here that uploads exported data, since this repository is public.

## Versioning

- `package.json` holds the release in Semantic Versioning; the footer shows it and
  `CHANGELOG.md` has one `## [X.Y.Z] - YYYY-MM-DD` section per release.
- MAJOR: a change to the whole experience or the data (such as the move to Convex). MINOR: a
  feature members will notice. PATCH: fixes and small refinements.
- Pull requests keep writing to `Unreleased`; the version does not change in every PR.
- Every merge to `main` deploys, so a release travels inside a pull request: on its branch run
  `pnpm release patch|minor|major` (bumps `package.json`, moves `Unreleased` under the new
  version, commits `chore(release): X.Y.Z`). After the merge run `pnpm release tag` on `main`
  and push the tag.
- "Šta je novo" (`src/help/whatsNew.ts`) has one entry per release with something members
  should know, keyed by the same version and written in plain words, not copied from the
  changelog. A MINOR or MAJOR release normally has one; add it on the release branch before
  `pnpm release`. Tests check that every entry has a released changelog section.

## Git Convention

- Use Conventional Commits, for example `feat(recipe): add recipe creation`
  or `docs(architecture): record storage decision`.
- Work on short-lived `feature/*`, `fix/*`, or `docs/*` branches and merge by
  Pull Request into `main`.
- Do not commit secrets, generated build output, local databases, or `.env`
  files (`.env.local` holds Convex and Clerk settings).
- Do not run `git commit`, `git push`, rewrite history, or create remote
  repositories unless the user explicitly authorizes that action.

## Security

- Secrets live in Convex environment variables (`npx convex env set`) or Clerk; only the
  Clerk publishable key and Convex URL reach the browser. Examples must contain placeholders.
- New accounts are `PENDING` until an administrator approves them; the administrator
  bootstrap trusts only Clerk-verified e-mail addresses (`ADMIN_EMAIL`).
- Never trust client-supplied user ids; derive the user from `ctx.auth`.
- Avoid logging tokens, e-mail addresses or other personal data in Convex functions.

## Definition of Verified Work

Before declaring an implementation task complete:

1. Confirm only intended files changed.
2. Run `pnpm typecheck`, `pnpm test` and `pnpm build`.
3. Keep `convex/_generated/` in sync (run `pnpm convex:dev` when functions or the schema change).
4. Confirm documentation matches behavior.
5. Report commands run, results, assumptions, and any unverified risks.
