# ADR 0005 — Modularni monolith

## Status

Accepted.

## Kontekst

Domen ima više capability oblasti, ali mali očekivani tim, jednu aplikaciju i
bez potvrđenih nezavisnih scaling/deployment zahteva. Microservices bi uveli
mrežu, distributed consistency, observability i deployment overhead pre nego
što postoji poslovna potreba.

## Odluka

Jedan Spring Boot artifact i jedna PostgreSQL baza organizuju se u module
`recipe`, `ingredient`, `category`, `user`, `auth` i `common`. Svaki poslovni
modul ima API, application, domain i infrastructure odgovornosti. Cross-module
pozivi koriste javni application API, ne controller/repository prečice.

## Razmotrene alternative

- **Layered monolith sa globalnim paketima:** jednostavan početak, ali granice
  capability-ja brzo postaju nejasne.
- **Microservices:** mogu nezavisno skalirati/deploy-ovati module, ali trenutni
  obim ne opravdava operativni trošak.
- **Serverless funkcije po endpoint-u:** lako početno objavljivanje, ali
  transaction/domain granice i lokalni razvoj postaju fragmentisani.

## Posledice

- Jednostavan lokalni razvoj, transakcije i deployment.
- Module discipline mora biti sprovedena review-em i eventualno ArchUnit-om.
- Jedna greška ili scaling granica utiče na ceo servis.
- Modul se kasnije može izdvojiti tek kada metrics i organizacione potrebe to
  opravdaju; izdvajanje nije cilj samo po sebi.
