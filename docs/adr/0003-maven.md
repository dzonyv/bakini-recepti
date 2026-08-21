# ADR 0003 — Maven kao backend build alat

## Status

Accepted.

## Kontekst

Backend treba reproducibilan build za development, CI, unit testove i
Testcontainers integration testove. Projekat treba da bude razumljiv novim
saradnicima i akademskom evaluatoru.

## Odluka

Koristi se Maven sa committed Maven Wrapper-om. `test` pokreće Surefire unit
testove, a `verify` i Failsafe integration testove. CI i dokumentacija koriste
Wrapper kada backend postoji.

## Razmotrene alternative

- **Gradle Kotlin DSL:** fleksibilan i koncizan, ali ta fleksibilnost nije
  potrebna za jedan standardan Spring Boot servis.
- **Sistemski Maven bez Wrapper-a:** jednostavniji repository, ali verzija nije
  reproducibilna između developera i CI-a.

## Posledice

- Dobija se predvidljiv lifecycle i laka CI komanda `./mvnw verify`.
- `pom.xml` može biti opširniji od Gradle build-a.
- Maven Wrapper fajlovi moraju biti tracked i povremeno kontrolisano ažurirani.
- CI fallback na sistemski Maven treba ukloniti kada Wrapper bude dodat.
