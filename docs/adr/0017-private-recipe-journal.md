# ADR 0017 — Lični dnevnik recepta

- Status: Prihvaćeno
- Datum: 2026-10-16

## Kontekst

Članovi žele da beleže kada su kuvali recept i da uz recept zapišu svoju napomenu („manje
soli”). Napomene su mogle biti zajedničke porodične ili lične; vlasnik projekta je izabrao
lične.

## Odluka

- `cooked` ima jedan red po kuvanju (član, recept, vreme). Vreme postavlja server
  (`Date.now()` u mutaciji), pa klijent ne može da upiše proizvoljan datum.
- `recipeNotes` ima najviše jednu belešku po članu i receptu (do 2000 znakova). Prazna beleška
  briše red.
- Obe tabele čita i menja samo vlasnik reda (`requireUser`, provera `userId`). Brisanje recepta
  briše redove svih članova preko indeksa `by_recipe`.

## Posledice

- Porodične beleške (koje svi vide) bi tražile novu tabelu ili polje za vidljivost, kao i
  pravila ko sme da ih briše.
- Istorija je ograničena na poslednjih 100 kuvanja po receptu u prikazu.
