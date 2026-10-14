# BakiniRecepti (Figma Make App)

React + Vite + Tailwind CSS project running inside Figma Make.

This repository is the planned **BakiniRecepti** application. The existing
frontend remains in the repository root because the Figma Make and Vite setup
depends on that layout. The Java/Spring Boot backend lives in `backend/` and
contains authentication, shared recipes, favorites, catalogs, administration,
AI drafts, pantry, and image metadata.

## Development Server

A Vite development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Primary application component and the usual starting point for UI work
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Project dependencies and the Vite build, development, preview, and formatting scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and Figma Make plugins plus the `@` alias for `src`
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Clerk + Convex migration (in progress)

The app is moving from the Spring Boot backend to Clerk (auth) + Convex (database and
server functions), see `docs/14-convex-migration.md` and ADR 0015. `convex/` holds the schema
and functions (tests: `convex/*.test.ts` via `convex-test`); `src/convex/` holds the Convex
frontend, enabled when `VITE_CONVEX_URL` and `VITE_CLERK_PUBLISHABLE_KEY` are set. Commit
`convex/_generated/`. Every family-data function must call `requireUser` from
`convex/lib/access.ts`. Until the migration finishes, keep the Spring Boot version working.

## Dependencies

- Runtime: React 19 and React DOM 19
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5.7, and `@vitejs/plugin-react`
- Formatting: oxfmt

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

## Code quality

- Use double quotes for strings containing apostrophes (`"We're here to help"`), or escape them in single-quoted strings. An unescaped apostrophe in a single-quoted string breaks the build.
- Ensure JSX tags are closed and braces are balanced.
- Export components as default exports.

## Planned Backend Stack

- Java 21 LTS
- Spring Boot, Spring Web, Spring Data JPA, Bean Validation
- PostgreSQL and Flyway
- Maven with Maven Wrapper
- JUnit 5, Mockito, MockMvc, and Testcontainers
- springdoc-openapi for generated API documentation

The backend is a modular monolith organized by business capability, including
`recipe`, `ingredient`, `category`, `user`, `auth`, `admin`, `ai`, `pantry`,
`image`, and `common`.

## Commands

Frontend commands from the repository root:

- Install: `pnpm install --frozen-lockfile`
- Develop: `pnpm dev`
- Build: `pnpm build`
- Format: `pnpm format`

Backend commands, run from `backend/`:

- Run: `cd backend && ./mvnw spring-boot:run`
- Test: `cd backend && ./mvnw verify`
- Unit tests only: `cd backend && ./mvnw test`

On Windows, use `mvnw.cmd` instead of `./mvnw`.

## Coding Conventions

- Keep frontend TypeScript strict and avoid `any` unless an integration
  boundary requires it and the reason is documented.
- In Java, use constructor injection, immutable DTOs where practical, and
  package-private implementation details when public visibility is not needed.
- Controllers validate and translate HTTP concerns; business rules belong in
  services; repositories only handle persistence.
- Never expose JPA entities directly from controllers. Use request/response
  DTOs and explicit mappers.
- Use `/api/v1` for public REST endpoints and RFC 9457-compatible Problem
  Details for errors.
- Keep transactions in the service layer. Read-only queries should use
  `@Transactional(readOnly = true)` when appropriate.

## Database Migration Rules

- Every schema change requires a new immutable Flyway migration under
  `backend/src/main/resources/db/migration/`.
- Never edit an already-shared migration; add the next version instead.
- Include constraints and indexes in migrations, not only in JPA annotations.
- Migrations must be verified against PostgreSQL through Testcontainers.
- Do not use `ddl-auto=create` or `update` outside disposable experiments;
  planned application profiles use `validate`.

## Test Rules

- Service business rules require unit tests.
- Controllers require MockMvc tests covering success, validation failures, and
  representative error responses.
- Persistence and migrations require PostgreSQL Testcontainers tests; H2 is not
  sufficient as the only database proof.
- Authentication and authorization changes require both positive and negative
  security tests.
- A task is not complete while relevant tests or builds fail.

## Documentation Rules

- Update `docs/06-api-specification.md` and `docs/openapi.yaml` when the API
  contract changes.
- Update `docs/07-database-design.md` and add an ADR when a durable data-model or
  architectural decision changes.
- Record user-visible changes in `CHANGELOG.md` under `Unreleased`.
- Clearly label proposals that have not yet been implemented.

## Git Convention

- Use Conventional Commits, for example `feat(recipe): add recipe creation API`
  or `docs(architecture): record Flyway decision`.
- Work on short-lived `feature/*`, `fix/*`, or `docs/*` branches and merge by
  Pull Request into `main`.
- Do not commit secrets, generated build output, local databases, or `.env`
  files.
- Do not run `git commit`, `git push`, rewrite history, or create remote
  repositories unless the user explicitly authorizes that action.

## Security

- Read credentials only from environment variables or an approved secret
  manager. Examples must contain placeholders, never usable secrets.
- Validate input at the API boundary and enforce ownership in the service or
  authorization layer.
- Restrict CORS to configured origins; never combine wildcard origins with
  credentialed requests.
- Avoid logging passwords, tokens, full authorization headers, or sensitive
  personal data.

## Definition of Verified Work

Before declaring an implementation task complete:

1. Confirm only intended files changed.
2. Run the relevant formatter and frontend build.
3. Run backend `mvnw verify` when the backend exists.
4. Check migrations on PostgreSQL/Testcontainers when persistence changed.
5. Confirm the OpenAPI contract and documentation match behavior.
6. Report commands run, results, assumptions, and any unverified risks.
