# ADR 0008 — Authentication i session/token pristup

## Status

Accepted. Potvrđeno za MVP 2. 9. 2026: 15-minutni JWT access token, 30-dnevni rotating refresh credential, HttpOnly Secure SameSite=Lax cookie u produkciji i environment JWT secret.

## Kontekst

Frontend prikazuje profil, logout i per-user favorites, ali nema login/register
ekrane. Recipe ownership i favorites zahtevaju pouzdan identitet. Frontend i
backend mogu biti na istom parent domenu ili različitim site-ovima, što direktno
utiče na CORS, cookies, SameSite i CSRF odluke.

## Prihvaćena odluka

Koristiti Spring Security sa kratkotrajnim JWT access token-om u Authorization
header-u i rotating refresh credential-om u `HttpOnly`, `Secure`, odgovarajuće
`SameSite` cookie vrednosti. Frontend drži access token u memoriji, ne u
`localStorage`. Server čuva hash refresh session/token vrednosti radi revocation,
reuse detection-a i logout-a.

Svi recipe/favorite endpoint-i su authenticated i proveravaju ownership. Javni
su register/login, minimalne categories metadata po potrebi i minimalni health
endpoint-i.

Auth osnova je prihvaćena i implementirana. Domeni, HTTPS topologija i MVP auth UI
još zahtevaju finalizaciju pre produkcije; account recovery ostaje zaseban scope.

## Razmotrene alternative

- **Server-side session cookie:** jednostavna revocation i manji token exposure;
  vrlo dobar kandidat ako frontend/backend mogu koristiti kompatibilan same-site
  cookie deployment. Zahteva CSRF zaštitu za state-changing requests.
- **JWT access + refresh u localStorage:** jednostavno za SPA, ali povećava XSS
  posledice i zato se ne preporučuje.
- **HTTP Basic:** prikladan samo za vrlo ograničen demo, nema dobar logout/session
  UX i nije ciljna user aplikacija.
- **External OIDC provider:** smanjuje password odgovornost, ali uvodi provider,
  mrežnu i deployment zavisnost koja nije potvrđena.
- **Bez auth-a u MVP-u:** smanjuje scope, ali favorites/ownership ostaju globalni
  ili mock i aplikacija ne ispunjava trenutno sugerisani user model.

## Posledice

- Potrebni su auth UI, HTTPS, CORS/cookie i security integration testovi.
- Refresh token rotation zahteva server-side session metadata i cleanup.
- JWT validacija je stateless za obične request-e, ali logout/revocation nije
  potpuno stateless.
- Ako deployment topologija otežava cross-site cookie, server-side same-site
  session ili BFF obrazac treba ponovo proceniti pre implementacije.
- Password reset/email verification nisu automatski deo odluke i zahtevaju
  zaseban product/infrastructure scope.
