# ADR 0010 — Transakciona zamena recipe sadržaja

## Status

Accepted; implementirano 7. 9. 2026.

## Odluka

PUT je potpuna zamena editabilnih polja i children kolekcija. Zadržavaju se recipe
identitet, vlasnik, createdAt i favorite veze. Postojeći @Version štiti ceo agregat;
svaki update označava roditelja kao izmenjenog, čak i kada se menjaju samo children.
Provera vlasništva prethodi poređenju verzije. Provera verzije iz zahteva daje rani
409, a Hibernate optimistic locking pokriva trku između čitanja i upisa.

Reference i sadržaj se validiraju pre mutacije. Orphan removal i eksplicitni flush
uklanjaju stare pozicije pre insert-a novih. Oba flush-a su unutar jedne service
transakcije; nijedan nije commit. Time se izbegava konflikt sa postojećim immediate
UNIQUE(recipe_id, position) ograničenjima bez promene schema-e. Posle završnog
flush-a refresh vraća sačuvanu preciznost timestamp/decimal vrednosti i verziju.

## Posledice i alternative

Child ID-evi se ne izlažu u API-ju i mogu biti zamenjeni. In-place diff/reorder bi
zahtevao dodatno rešavanje privremenih kolizija pozicija; odložen je dok obim upisa
ne opravda složenost. Dodatni flush/refresh upiti su ograničeni na update tok.
Klijent koristi verziju iz poslednjeg odgovora. Stale i konkurentni konflikti
imaju isti bezbedan RECIPE_VERSION_CONFLICT odgovor; neuspeh vraća celu transakciju.

PostgreSQL testovi proveravaju zamenu istih pozicija, čuvanje favorita, edit samo
koraka, rollback i dva upisa koji istovremeno polaze od iste verzije.
