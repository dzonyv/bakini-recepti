# ADR 0004 — Flyway za database migrations

## Status

Accepted.

## Kontekst

PostgreSQL schema zahteva verzionisane, reviewable i testabilne DDL promene.
Tim treba jednostavan model u kojem je redosled promena očigledan i migrations
rade automatski u integration testu.

## Odluka

Koristi se Flyway sa versioned SQL migrations u
`backend/src/main/resources/db/migration/`. JPA koristi `ddl-auto=validate`.
Jednom deljena migration datoteka je immutable; promena dobija novu verziju.

## Razmotrene alternative

- **Liquibase:** snažan rollback/changelog model i više formata, ali uvodi više
  DSL/metadata složenosti nego što ovaj projekat trenutno zahteva.
- **Hibernate ddl-auto:** pogodno za prototip, ali nije reviewable ni bezbedan
  production migration mehanizam.
- **Ručni SQL van aplikacije:** povećava rizik da lokalna, test i deployment
  schema divergiraju.

## Posledice

- SQL je eksplicitan i direktno koristi PostgreSQL capabilities.
- Rollback nije automatski ekvivalent za svaku migraciju; deployment koristi
  forward-fix i expand/contract strategiju.
- Testovi moraju pokretati migrations na praznoj PostgreSQL bazi.
- Checksum sprečava tiho menjanje istorije.
