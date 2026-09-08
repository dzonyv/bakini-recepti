# ADR 0011 — Frontend sesija i API integracija

- Status: Prihvaćeno i implementirano
- Datum: 2026-09-07

## Kontekst

MVP backend koristi privatne recepte i rotating refresh sesije. Frontend prototip
je imao demo podatke i string sastojke. Neophodno je povezati postojeće ugovore
bez čuvanja credential-a u browser storage-u.

## Odluka

Typed API klijent čuva access token samo u memoriji i koristi HttpOnly refresh
kolačić. Paralelni 401 zahtevi dele refresh, a generacija sesije sprečava prikaz
odgovora prethodnog korisnika. Lokalna integracija koristi same-origin Vite proxy.
Produkcijski reverse proxy i cookie/CSRF hardening proveravaju se u deployment fazi.

Liste koriste serversku pretragu i paginaciju; detail i mutation odgovori su
autoritativni. Edit čuva draft na 409 i ne pokušava automatski overwrite.
Katalog je zajednički i čita se preko postojećeg API-ja. V7 popunjava osnovne
sastojke uz očuvanje postojećih redova; schema i REST ugovor se ne menjaju.

## Posledice

Reload obnavlja sesiju bez localStorage tokena. UI koristi DTO polja i stabilne
serverske ID-jeve. Cross-tab refresh koordinacija, URL routing, trajna ostava i
uređivanje kataloga kroz UI ostaju odvojeni zadaci. Frontend ostaje u root-u.
