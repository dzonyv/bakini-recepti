# ADR 0001 — Spring Boot kao backend framework

## Status

Accepted for planning. Tačnu Spring Boot verziju potvrditi pri kreiranju
skeleton-a.

## Kontekst

React frontend nema backend i potreban mu je održiv REST API sa validacijom,
PostgreSQL persistence-om, security-jem, migrations, OpenAPI i kvalitetnim unit
i integration testovima. Projekat ima akademsku vrednost i treba jasno da
demonstrira arhitekturu, transakcije i test strategiju.

## Odluka

Backend se implementira u Java 21 LTS i Spring Boot-u, sa Spring Web, Spring
Data JPA i Bean Validation. Spring Security se uključuje kada auth scope bude
finalizovan. Backend je zaseban folder `backend/`, dok frontend ostaje u root-u.

## Razmotrene alternative

- **NestJS:** brži full-stack TypeScript početak, ali nema dovoljno jak razlog
  da zameni primarno traženi Java stack.
- **FastAPI:** odličan za mali API i budući ML rad, ali zahteva više lokalnih
  odluka za strukturu i persistence disciplinu.
- **ASP.NET Core:** tehnički ravnopravan kandidat, ali C# nije potvrđen kao
  projektni/timski standard.
- **Plain Spring bez Boot-a:** nepotrebna konfiguraciona složenost.

## Posledice

- Dobijaju se standardizovani HTTP, validation, transaction, security i test
  mehanizmi.
- Početni skeleton i security nose više boilerplate-a od minimalnih framework-a.
- JPA zahteva eksplicitno upravljanje lazy loading-om i N+1 problemom.
- Deployment ima veći memory footprint od FastAPI/NestJS alternativa.
- Compatibility i dependency verzije moraju se proveriti iz zvanične
  dokumentacije pre implementacije.
