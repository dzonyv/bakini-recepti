# ADR 0019 — Recept sa fotografije

- Status: Prihvaćeno
- Datum: 2026-10-20

## Kontekst

Mnogi porodični recepti postoje samo u sveskama, na karticama i u isečcima. Prepisivanje je
sporo, a AI nacrt iz diktata (`aiDrafts.createDraft`) već pretvara tekst recepta u formu na
proveru, uz proveru kataloga, padeža i dužine koja sprečava izmišljen sadržaj. Rukopis se često
pogrešno pročita, a model koji iz slike odmah sastavi nacrt nema tekst prema kome bi se nacrt
proverio.

## Odluka

- Fotografija se čita u dva koraka. `aiDrafts.readPhoto` šalje fotografiju modelu koji čita
  slike i vraća samo prepisan tekst recepta. Tekst se upisuje u postojeće polje „Tekst recepta”,
  gde ga član ispravi. Nacrt zatim pravi postojeći `createDraft`, sa svim proverama diktata.
- Browser fotografiju ponovo kodira u JPEG do 3 MB (`prepareImage`), čime uklanja EXIF podatke,
  uključujući lokaciju. Server prima samo JPEG do 4 MB (`v.bytes()`) i fotografiju ne čuva ni u
  bazi ni u storage-u.
- Prepisan tekst mora imati bar nekoliko reči i pomenuti sastojak iz kataloga, inače je odgovor
  `AI_NOT_A_RECIPE`. Tekst u fotografiji je nepouzdan podatak, kao i diktat.
- Čitanje troši istu AI kvotu kao nacrt (`aiUsage`), pa fotografija pa predlog troše dve.
- Modeli su posebna lista (`OPENROUTER_VISION_MODELS`), jer ne čita svaki besplatni model slike.

## Posledice

- Član vidi i ispravlja šta je AI pročitao pre nego što nastane nacrt, a provere nacrta ostaju
  na jednom mestu.
- Besplatni provajderi mogu da čuvaju poslatu fotografiju, kao i poslat tekst.
- Dva poziva modela traju duže od jednog.
