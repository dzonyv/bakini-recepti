# Demo video (Remotion)

A short vertical demo of BakiniRecepti: 1080 × 1920, 30 fps, 39 seconds. It is a separate pnpm
project so Remotion never enters the app's dependencies, lockfile, build or CI.

| # | Seconds | Scene | Caption |
|---|---|---|---|
| 1 | 0–3.5 | Intro | Recepti iz bakine sveske, sada u telefonu cele porodice |
| 2 | 3.5–9 | Kitchen and search for "sarma" | Ukucate „sarma” i recept je tu |
| 3 | 9–15 | Recipe from a notebook photo | Slikajte stranicu iz sveske, a AI prepiše recept |
| 4 | 15–23 | Recipe by dictation, AI fills the form | Ili izdiktirajte recept, a forma se popuni sama |
| 5 | 23–29.5 | Cooking mode, timer from a step | Tajmer pokrećete dodirom na vreme u koraku |
| 6 | 29.5–35.5 | Meal plan to shopping list, pantry items crossed out | Plan za nedelju, a na spisku samo ono što fali |
| 7 | 35.5–39 | Closing | Kuvajmo kao baka |

The scenes reuse `Icon` and `RecipeCard` from `../src/components` and the app's `src/index.css`;
the remaining screens are drawn to match the app. All data is made up, and nothing calls Convex,
Clerk or a real AI model.

## Commands

Run from `video/`:

- `pnpm install` installs Remotion (once).
- `pnpm studio` opens Remotion Studio for editing with a live preview.
- `pnpm render` writes `out/bakini-recepti-demo.mp4`.
- `pnpm still -- --frame=500` writes a single frame to `out/still.png`.
- `pnpm typecheck` checks the scenes.

Scene lengths live in `src/Demo.tsx`; the total must stay under 40 seconds.

## Music

There is no soundtrack yet; the track is still to be agreed. Once it is, put a licensed file in
`public/` and add `<Audio src={staticFile("music.mp3")} />` to `src/Demo.tsx`.

Remotion is free for individuals and companies of up to three people; see remotion.dev/license.
