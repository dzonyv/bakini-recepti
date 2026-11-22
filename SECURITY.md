# Bezbednost

## Prijava ranjivosti

Ranjivost ne prijavljujte kroz javni issue ili Pull Request. Otvorite privatnu prijavu na
GitHub-u: **Security → Report a vulnerability** u ovom repozitorijumu. Prijava je vidljiva samo
održavaocu.

Navedite šta ste uočili, korake za ponavljanje i šta napadač time može da postigne. Odgovor
stiže u roku od nekoliko dana; ispravka se objavljuje pre javnog opisa problema.

Ne testirajte na produkcijskoj aplikaciji tuđe naloge ni porodične podatke. Za proveru je
dovoljan lokalni Convex deployment (`pnpm convex:dev`) sa demo receptima (`pnpm convex:seed`).

## Podržana verzija

Podržana je samo poslednja verzija na grani `main`. Spring Boot verzija u grani `spring-boot`
se ne održava.

## Šta je namerno javno

- Clerk publishable key i Convex URL su u browser-u po dizajnu; pristup podacima štiti provera
  naloga u svakoj Convex funkciji (`convex/lib/access.ts`).
- Adrese fotografija recepata su dugačke i nepogodive, ali ih Convex ne štiti prijavom.
