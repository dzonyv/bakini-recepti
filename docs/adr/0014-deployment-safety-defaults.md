# ADR 0014 — Bezbedni podrazumevani deployment i bootstrap administratora

- Status: Prihvaćeno i implementirano
- Datum: 2026-10-14

## Kontekst

Pregled bezbednosti je pokazao tri rizika koja zavise od načina pokretanja:

1. `application.yml` je imao `spring.profiles.default: local` i javni razvojni
   JWT ključ kao fallback. Jar pokrenut bez `SPRING_PROFILES_ACTIVE=prod` prihvatao
   bi tokene koje svako može da potpiše, uključujući token administratora.
2. Bootstrap administratora unapređivao je nalog samo po `ADMIN_BOOTSTRAP_EMAIL`.
   Registracija ne verifikuje vlasništvo nad email adresom, pa je nalog mogao
   preuzeti onaj ko prvi registruje tu adresu.
3. Auth rate limiter (ADR 0012) koristi `getRemoteAddr()`; iza reverse proxy-ja svi
   klijenti dele adresu proxy-ja i zajednički limit.

## Odluka

- Glavna konfiguracija nema podrazumevani profil ni JWT fallback. Razvojni ključ
  postoji samo u `application-local.yml`; `mvnw spring-boot:run` bira `local` kroz
  Maven property `spring-boot.run.profiles`, a testovi kroz
  `src/test/resources/config/application.yml`.
- Bootstrap zahteva `ADMIN_BOOTSTRAP_EMAIL` i `ADMIN_BOOTSTRAP_PASSWORD`; nalog se
  unapređuje samo ako lozinka odgovara njegovom BCrypt hash-u. Limit od dva aktivna
  administratora i advisory lock ostaju.
- `prod` profil koristi `server.forward-headers-strategy=native`, pa Tomcat
  `RemoteIpValve` prihvata `X-Forwarded-For` samo od internih proxy adresa.

## Posledice

Pokretanje iz IDE-a ili kao jar mora eksplicitno navesti profil. Operator za
bootstrap privremeno drži lozinku administratora u environment-u i uklanja je posle
prvog starta. Ako proxy nije na internoj adresi, potrebno je podesiti trusted proxy
listu (`server.tomcat.remoteip.internal-proxies`). Verifikacija email adrese i
distribuirani limiter ostaju otvorena pitanja.
