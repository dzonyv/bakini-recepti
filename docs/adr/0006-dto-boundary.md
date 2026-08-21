# ADR 0006 — DTO granica na REST API-ju

## Status

Accepted.

## Kontekst

JPA entities sadrže persistence detalje, lazy veze, ownership i interne kolone.
Frontend model je prezentaciono orijentisan i trenutno koristi lokalizovane
stringove. Direktna entity serijalizacija bi vezala API za schema-u i mogla da
otkrije osetljiva polja ili izazove N+1/rekurziju.

## Odluka

Controller-i koriste odvojene request/response DTO modele i eksplicitne mappers.
List i detail imaju različite response DTO-e. API koristi numeričko vreme,
strukturisane ingredients/steps, category objekat i `isFavorite`; frontend
adapter obavlja lokalizovano mapiranje.

Početni mapper-i su ručni. MapStruct se ne dodaje bez dokazane količine
ponavljanja.

## Razmotrene alternative

- **Direktno izlaganje entities:** najmanje koda, ali visok coupling i security/
  lazy-loading rizik.
- **Jedan DTO za request i response:** manje tipova, ali meša server-generated i
  user-editable polja.
- **MapStruct odmah:** generiše boilerplate, ali dodaje build dependency i može
  sakriti važne transformacije u malom modelu.
- **GraphQL:** fleksibilan client selection, ali ne rešava entity boundary i nije
  potreban za trenutne ekrane.

## Posledice

- Više eksplicitnih klasa i mapping testova.
- API može evoluirati nezavisnije od persistence modela.
- Frontend zahteva adapter umesto direktnog korišćenja trenutnog `Recipe` tipa.
- Security i performance review imaju jasnu serijalizacionu granicu.
