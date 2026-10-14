# ADR 0015 — Prelazak sa Spring Boot backend-a na Clerk + Convex

- Status: Prihvaćeno; vertikalni presek implementiran, ostale faze u toku
- Datum: 2026-10-14

## Kontekst

Aplikacija je namenjena porodici (10–30 korisnika, stotine recepata). Spring Boot backend sa
PostgreSQL-om i S3 skladištem traži server (VPS oko 5 € mesečno), održavanje, backup i
sertifikate. Vlasnik projekta prioritizuje nulti mesečni trošak i izostanak održavanja servera
nad brzinom puštanja u rad. Besplatni paketi (Clerk do 50.000 korisnika koji se vraćaju,
Convex oko 1M poziva i 0,5 GB baze mesečno, Vercel Hobby za nekomercijalnu upotrebu) pokrivaju
ovu veličinu sa velikom rezervom.

## Odluka

- Clerk preuzima naloge, prijavu, verifikaciju email-a i reset lozinke.
- Convex preuzima bazu, serverske funkcije, skladište fajlova i zakazane poslove.
- Vercel služi statički React build.
- Prelazak ide u fazama, počev od vertikalnog preseka (prijava, lista i prikaz recepta).
  Do završetka postojeća Spring Boot verzija ostaje u repozitorijumu i radi kada Convex
  promenljive nisu postavljene.
- Pristup podacima imaju samo odobreni nalozi: nov nalog je `PENDING`, administrator ga
  aktivira. Bootstrap administratora se oslanja na Clerk-ovu verifikaciju email adrese
  (`ADMIN_EMAIL`), čime nestaje rizik iz ADR 0014 da neko prvi registruje tuđu adresu.
- Recept je jedan Convex dokument sa sastojcima i koracima unutra; izmena je atomska bez
  tabela za spajanje.
- Pretraga radi u funkciji nad normalizovanim tekstom (bez dijakritika), jer Convex text search
  ne dokumentuje rad sa č/ć/š/ž/đ, a katalog je mali. Čitanje staje čim se nađe dovoljno
  rezultata.

## Posledice

- Projekat zavisi od dva spoljna servisa i njihovih besplatnih uslova; Convex je open source
  (FSL, kasnije Apache 2.0) i može se hostovati samostalno ako zatreba.
- Besplatni Convex nudi samo ručne backup-ove (do 2, čuvaju se 7 dana); potreban je zakazani
  izvoz podataka pre produkcije.
- Clerk produkcija traži sopstveni domen.
- Obrada slika (EXIF, ponovno kodiranje) seli se u browser; server proverava tip i veličinu.
- Stranice prelaze sa brojeva strana na „Učitaj još”.
- `AGENTS.md`, CI i dokumentacija Spring Boot steka menjaju se kada se prelazak završi.
