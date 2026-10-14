## Sažetak

<!-- Šta se menja i zašto? -->

## Povezani issue

Closes #

## Vrsta promene

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [ ] Test
- [ ] Dokumentacija
- [ ] CI/infrastruktura

## Provera

- [ ] `pnpm typecheck`
- [ ] `pnpm test` (frontend i Convex funkcije)
- [ ] `pnpm build`
- [ ] `convex/_generated/` je osvežen (`pnpm convex:dev`) ako su se menjale funkcije ili šema
- [ ] Relevantni ručni scenario

Komande i rezultati:

```text

```

## Šema i dokumentacija

- [ ] Promena šeme je kompatibilna sa postojećim dokumentima ili ima plan migracije
- [ ] `docs/14-convex-migration.md` / ADR su usklađeni ili nije primenljivo
- [ ] CHANGELOG je ažuriran ili nije primenljivo

## Rizici

<!-- Kompatibilnost, bezbednost, migracija podataka ili deployment rizici. -->

## Checklist

- [ ] Nema tajni, lokalnih `.env` fajlova ni build artefakata
- [ ] Svaka funkcija sa porodičnim podacima koristi `requireUser`
- [ ] Dodati su relevantni pozitivni i negativni testovi
- [ ] Definition of Done je ispunjen
