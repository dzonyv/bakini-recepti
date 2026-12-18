# Arhitektonske odluke (ADR)

Svaka trajna odluka o modelu podataka ili arhitekturi ima svoj zapis. Prihvaćen ADR se ne
prepisuje; kada se odluka promeni, novi ADR je zamenjuje i navodi koju.

## Važeće (Clerk + Convex)

| ADR | Odluka |
| --- | --- |
| [0015](0015-clerk-convex-migration.md) | Prelazak sa Spring Boot backend-a na Clerk + Convex |
| [0016](0016-private-shopping-list-and-menu.md) | Lični spisak za kupovinu i nedeljni jelovnik |
| [0017](0017-private-recipe-journal.md) | Lični dnevnik recepta |
| [0018](0018-one-cooked-entry-per-day.md) | Jedan zapis „skuvano” dnevno (menja deo ADR 0017) |
| [0019](0019-recipe-from-photo.md) | Recept sa fotografije |
| [0020](0020-offline-reading.md) | Rad bez interneta |
| [0021](0021-photo-upload-limits.md) | Otpremanje fotografija preko HTTP akcije |
| [0022](0022-recipe-size-and-count-limits.md) | Granice veličine i broja recepata |
| [0023](0023-recipe-origin.md) | Od koga je recept |
| [0024](0024-shared-recipe-links.md) | Deljenje recepta bez naloga |

## Istorijske (Spring Boot verzija)

ADR-ovi 0001–0014 opisuju prvu verziju aplikacije sa Spring Boot backend-om i PostgreSQL-om.
Ta verzija se ne razvija dalje i sačuvana je u grani `spring-boot` i tagu `spring-boot-v1`,
zajedno sa ostalom dokumentacijom iz te faze. ADR 0015 ih zamenjuje na grani `main`; ovde su
ostali da bi se videlo odakle današnje odluke potiču.

| ADR | Odluka |
| --- | --- |
| [0001](0001-backend-framework-spring-boot.md) | Spring Boot kao backend |
| [0002](0002-postgresql.md) | PostgreSQL |
| [0003](0003-maven.md) | Maven |
| [0004](0004-flyway.md) | Flyway migracije |
| [0005](0005-modular-monolith.md) | Modularni monolit |
| [0006](0006-dto-boundary.md) | DTO granica |
| [0007](0007-testcontainers.md) | Testcontainers |
| [0008](0008-authentication.md) | Prijava i tokeni |
| [0009](0009-image-storage.md) | Skladište fotografija |
| [0010](0010-recipe-update-transactions.md) | Transakcije pri izmeni recepta |
| [0011](0011-frontend-api-integration.md) | Povezivanje frontenda sa API-jem |
| [0012](0012-auth-rate-limiting.md) | Ograničenje pokušaja prijave |
| [0013](0013-pantry-and-image-lifecycle.md) | Ostava i životni ciklus fotografija |
| [0014](0014-deployment-safety-defaults.md) | Bezbedni podrazumevani deployment |
