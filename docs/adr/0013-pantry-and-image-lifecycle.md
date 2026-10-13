# ADR 0013 — Trajna ostava i lifecycle slike

## Status

Accepted, 29. 9. 2026.

## Odluka

Ostava je relacija korisnika i kataloškog sastojka u PostgreSQL-u, jedinstvena po paru. Predlozi porede prisustvo jedinstvenih sastojaka svih recepata iz zajedničke zbirke; količine se ne konvertuju. Rangiranje je po udelu pogodaka, broju pogodaka i ID-u recepta.

Slika je privatni S3 kompatibilni objekat. Server generiše ključ, validira dekodirani JPEG/PNG i ponovo kodira piksele bez source metapodataka. PostgreSQL čuva stanje `PENDING`, `ACTIVE` ili `DELETE_PENDING`. Upload prvo rezerviše zapis, potom šalje objekat i tek po uspehu zamenjuje aktivnu sliku. Stari objekat se označava za naknadno brisanje. Periodični posao ponavlja brisanje do uspeha; trigger pri brisanju recepta zadržava cleanup zapis. Stari HTTPS URL-ovi ostaju u receptima tokom prelaza.

## Posledice

Recept se čuva pre slike i korisnik može ponoviti neuspeli upload uz isti ID. Privatni sadržaj se čita kroz autentifikovani API. Produkcijski provider, bucket politika, credentials i backup su operativna konfiguracija. S3 i PostgreSQL nisu jedna transakcija; stanje `PENDING` i idempotentni cleanup zatvaraju prekide u toku, uz potrebu za nadzorom trajno neuspelih brisanja.
