# ADR 0012 — Početni auth rate limiting

- Status: Prihvaćeno i implementirano
- Datum: 2026-09-08

## Kontekst

MVP koristi sopstvene email/password naloge, pa register, login i refresh rute
moraju ograničiti brute-force i credential-stuffing pokušaje. Trenutni deployment
nema potvrđen Redis, API gateway ili više backend instanci.

## Odluka

U aplikaciji se koristi thread-safe in-memory fixed-window limiter po kombinaciji
rute i neposredne IP adrese (`request.getRemoteAddr()`). Register i login imaju
po 5 zahteva, a refresh 10 zahteva, u prozoru od 15 minuta. Prekoračenje vraća
`429 application/problem+json`, kod `RATE_LIMITED` i `Retry-After` u sekundama.

Granice, prozor i uključivanje limita dolaze iz `AUTH_RATE_LIMIT_*` environment
promenljivih. `AUTH_RATE_LIMIT_ENABLED=false` je dozvoljen samo za kontrolisani
lokalni razvoj i testiranje. Register password politika je 5–128 karaktera,
po potvrđenom početnom porodičnom MVP zahtevu.

## Posledice

Limiter ne deli stanje između instanci i ne zna stvarni klijentski IP iza reverse
proxy-ja bez eksplicitne trusted-proxy konfiguracije. Pre produkcijskog horizontalnog
skaliranja mora biti zamenjen gateway ili distribuiranim limiterom. Kratak minimum
lozinke ostaje svesno prihvaćen rizik i treba ga preispitati pre šire dostupnosti.

Dopuna (2026-10-14): `prod` profil sada poverava `X-Forwarded-*` zaglavljima internih
proxy adresa; vidi ADR 0014.
