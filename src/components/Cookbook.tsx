import { useQuery } from "convex/react"
import { useDeferredValue, useEffect, useRef, useState } from "react"

import { api } from "../../convex/_generated/api"
import {
  defaultCookbookTitle,
  MAX_COOKBOOK_RECIPES,
  MAX_DEDICATION_LENGTH,
  MAX_TITLE_LENGTH,
  readCookbookSettings,
  recipeCountLabel,
  saveCookbookSettings,
  waitForImages,
  type CookbookSettings,
} from "../lib/cookbook"
import usePages from "../lib/usePages"
import CookbookBooklet from "./CookbookBooklet"
import Icon from "./Icon"
import IncompleteNotice from "./IncompleteNotice"
import QueryBoundary from "./QueryBoundary"
import RecipeImage from "./RecipeImage"

const PAGE = 30

type Source = "favorites" | "mine" | "all"

const SOURCES: { value: Source; label: string }[] = [
  { value: "favorites", label: "Moji omiljeni" },
  { value: "mine", label: "Moji recepti" },
  { value: "all", label: "Svi recepti" },
]

/**
 * "Porodični kuvar": the member picks recipes and gets a booklet to print or save as PDF, with
 * a cover, the contents and one recipe per page. Simple mode skips the picking and makes the
 * booklet from the member's favorites.
 */
export default function Cookbook({ name, simple = false }: { name: string; simple?: boolean }) {
  const [settings, setSettings] = useState<CookbookSettings>(readCookbookSettings)

  const [stage, setStage] = useState<"pick" | "preview">("pick")

  useEffect(() => saveCookbookSettings(settings), [settings])

  const update = (change: Partial<CookbookSettings>) => setSettings((old) => ({ ...old, ...change }))

  if (simple)
    return <FavoritesCookbook settings={settings} defaultTitle={defaultCookbookTitle(name)} onChange={update} />

  if (stage === "pick")
    return (
      <CookbookPicker
        selected={settings.ids}
        onChange={(next) => update({ ids: next })}
        onDone={() => {
          setStage("preview")
          document.documentElement.scrollTop = 0
        }}
      />
    )

  const back = () => setStage("pick")

  // A selection the server cannot put together (too long in all) keeps the way back to the picker.
  return (
    <QueryBoundary
      resetKey={settings.ids.join()}
      action={
        <button type="button" onClick={back}>
          Promeni izbor
        </button>
      }
    >
      <CookbookPreview
        ids={settings.ids}
        settings={settings}
        defaultTitle={defaultCookbookTitle(name)}
        simple={false}
        onChange={update}
        onBack={back}
      />
    </QueryBoundary>
  )
}

/**
 * A page of favorites can end early when the server goes past very long recipes; the simple
 * cookbook then reads on from the page's cursor, up to this many pages before it asks the member.
 */
const FAVORITE_PAGES = 10

/**
 * Simple mode: a booklet of the member's favorites, newest first, up to the cookbook's limit.
 * When they are too long together for one booklet, the member can make it from fewer.
 */
function FavoritesCookbook({
  settings,
  defaultTitle,
  onChange,
}: {
  settings: CookbookSettings

  defaultTitle: string

  onChange: (change: Partial<CookbookSettings>) => void
}) {
  const [count, setCount] = useState(MAX_COOKBOOK_RECIPES)

  const [pages, setPages] = useState(1)

  const [pageLimit, setPageLimit] = useState(FAVORITE_PAGES)

  const favorites = usePages(
    api.recipes.list,
    { favoritesOnly: true },
    MAX_COOKBOOK_RECIPES,
    pages,
    (recipe) => recipe.id,
  )

  // Fewer than a booklet's worth, and the server has more to read.
  const short = favorites !== undefined && favorites.hasMore && favorites.items.length < MAX_COOKBOOK_RECIPES

  const reading = short && pages < pageLimit

  // Each loaded page that still leaves room asks for the next one (also when it came at once).
  useEffect(() => {
    if (reading) setPages((value) => value + 1)
  }, [reading, pages])

  const settled = favorites !== undefined && !reading && !favorites.loadingMore

  const all = settled ? favorites.items.slice(0, MAX_COOKBOOK_RECIPES).map((recipe) => recipe.id) : undefined

  const ids = all?.slice(0, count)

  const fewer = ids !== undefined && ids.length > 1 ? Math.floor(ids.length / 2) : undefined

  // The reading stopped at the page limit with room left in the booklet: the member can read on.
  const readOn = () => setPageLimit((value) => value + FAVORITE_PAGES)

  // Nothing found yet is not "no favorites": the reading stopped before reaching them.
  if (settled && favorites.items.length === 0 && favorites.hasMore)
    return (
      <section className="cookbook-page">
        <div className="cookbook-tools">
          <h1>
            <Icon name="printer" size={28} />
            Kuvar od omiljenih
          </h1>
          <div className="panel empty">
            <Icon name="heart" size={50} />
            <h2>Omiljeni još nisu pronađeni</h2>
            <p>Recepata ima mnogo i neki su veoma dugački, pa je pregledan samo deo.</p>
            <button type="button" className="primary" onClick={readOn}>
              Traži dalje
            </button>
          </div>
        </div>
      </section>
    )

  return (
    <QueryBoundary
      resetKey={ids?.join()}
      action={
        fewer !== undefined && (
          <button type="button" onClick={() => setCount(fewer)}>
            Napravi od manje recepata
          </button>
        )
      }
    >
      <CookbookPreview
        ids={ids}
        settings={settings}
        defaultTitle={defaultTitle}
        simple
        incomplete={
          // The server read only part of them, the reading stopped before a booklet's worth,
          // or the member chose to make the booklet from fewer.
          settled &&
          (favorites.incomplete || short || (all !== undefined && ids !== undefined && ids.length < all.length))
        }
        onReadOn={settled && short ? readOn : undefined}
        onChange={onChange}
        onBack={() => {}}
      />
    </QueryBoundary>
  )
}

function CookbookPicker({
  selected,
  onChange,
  onDone,
}: {
  selected: string[]

  onChange: (ids: string[]) => void

  onDone: () => void
}) {
  const [source, setSource] = useState<Source>("favorites")

  const [category, setCategory] = useState("")

  const [text, setText] = useState("")

  const [pages, setPages] = useState(1)

  // By title the server sorts what it read, so a list cut short by very long recipes cannot go
  // on; newest first reads on from a cursor. The chosen recipes stay either way.
  const [order, setOrder] = useState<"title" | "newest">("title")

  const q = useDeferredValue(text.trim())

  const categories = useQuery(api.categories.list)

  const result = usePages(
    api.recipes.list,
    {
      q: q || undefined,
      categorySlug: category || undefined,
      favoritesOnly: source === "favorites" || undefined,
      mineOnly: source === "mine" || undefined,
      sort: order,
    },
    PAGE,
    pages,
    (recipe) => recipe.id,
  )

  const chosen = new Set(selected)

  const switchOrder = (next: "title" | "newest") => {
    setOrder(next)
    setPages(1)
  }

  const full = selected.length >= MAX_COOKBOOK_RECIPES

  const toggle = (id: string) => {
    if (chosen.has(id)) onChange(selected.filter((item) => item !== id))
    else if (!full) onChange([...selected, id])
  }

  const shownIds = result?.items.map((recipe) => recipe.id) ?? []

  const allShownChosen = shownIds.length > 0 && shownIds.every((id) => chosen.has(id))

  const chooseShown = () => {
    const next = [...selected]
    for (const id of shownIds) if (!chosen.has(id) && next.length < MAX_COOKBOOK_RECIPES) next.push(id)
    onChange(next)
  }

  return (
    <section className="cookbook-page">
      <h1>
        <Icon name="printer" size={28} />
        Porodični kuvar
      </h1>
      <p className="cookbook-lead">
        Izaberite recepte, a aplikacija od njih složi knjižicu za štampu ili PDF: naslovna strana, sadržaj i po jedan
        recept na strani. Lep poklon za praznike.
      </p>

      {/* Where the recipes come from is a switch, unlike the category chips that narrow the list. */}
      <div className="cookbook-source" role="group" aria-label="Odakle birate">
        {SOURCES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={source === item.value}
            onClick={() => {
              setSource(item.value)
              setPages(1)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <form className="list-search" role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="search-field">
          <Icon name="search" size={24} />
          <span className="sr-only">Pretraga</span>
          <input
            type="search"
            value={text}
            maxLength={100}
            placeholder="Recept ili sastojak…"
            onChange={(event) => {
              setText(event.target.value)
              setPages(1)
            }}
          />
        </label>
      </form>
      <div className="chip-row" role="group" aria-label="Kategorije">
        <button
          type="button"
          className="chip"
          aria-pressed={category === ""}
          onClick={() => {
            setCategory("")
            setPages(1)
          }}
        >
          Sve kategorije
        </button>
        {categories?.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chip"
            aria-pressed={category === item.slug}
            onClick={() => {
              setCategory(item.slug)
              setPages(1)
            }}
          >
            {item.name}
          </button>
        ))}
      </div>

      {order === "newest" && (
        <div className="cookbook-order">
          <p className="muted">Recepti su poređani od najnovijih.</p>
          <button type="button" className="link-button" onClick={() => switchOrder("title")}>
            Poređaj po nazivu
          </button>
        </div>
      )}
      {result?.incomplete &&
        (order === "title" ? (
          <IncompleteNotice
            action={
              <button type="button" onClick={() => switchOrder("newest")}>
                Prikaži od najnovijih
              </button>
            }
          >
            Neki recepti su veoma dugački, pa je po nazivu pregledan samo deo kolekcije. Od najnovijih se može čitati
            dalje, a izabrani recepti ostaju izabrani.
          </IncompleteNotice>
        ) : (
          <IncompleteNotice />
        ))}
      {result === undefined ? (
        <p role="status">Učitavanje recepata…</p>
      ) : result.items.length === 0 && !result.hasMore ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <h2>
            {source === "favorites"
              ? "Još nema omiljenih"
              : source === "mine"
                ? "Još niste dodali recept"
                : "Nema recepata"}
          </h2>
          <p>
            {source === "favorites"
              ? "Izaberite „Svi recepti” ili dodajte recepte u omiljene pritiskom na srce."
              : "Promenite pretragu ili kategoriju."}
          </p>
        </div>
      ) : (
        <>
          {/* A page can end before any match when the server goes past very long recipes. */}
          {result.items.length === 0 ? (
            <p className="muted">Pregledan je deo recepata, a ovde još nema pogodaka. „Učitaj još” traži dalje.</p>
          ) : (
            <div className="cookbook-bulk">
              <button type="button" disabled={allShownChosen || full} onClick={chooseShown}>
                <Icon name="check" size={20} />
                Označi sve prikazane
              </button>
              {selected.length > 0 && (
                <button type="button" onClick={() => onChange([])}>
                  <Icon name="x" size={20} />
                  Poništi izbor
                </button>
              )}
            </div>
          )}
          <ul className="cookbook-choices">
            {result.items.map((recipe) => (
              <li key={recipe.id}>
                <label className={chosen.has(recipe.id) ? "is-chosen" : undefined}>
                  <input
                    type="checkbox"
                    checked={chosen.has(recipe.id)}
                    disabled={!chosen.has(recipe.id) && full}
                    onChange={() => toggle(recipe.id)}
                  />
                  <RecipeImage imageUrl={recipe.imageUrl} alt="" className="cookbook-thumb" decorative />
                  <span>
                    <strong>{recipe.title}</strong>
                    {recipe.category && <span className="muted">{recipe.category.name}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {result.hasMore && (
            <div className="pagination">
              <button type="button" onClick={() => setPages((value) => value + 1)}>
                Učitaj još
              </button>
            </div>
          )}
        </>
      )}

      <div className="cookbook-bar">
        <p role="status" aria-live="polite">
          {selected.length === 0
            ? "Još niste izabrali recept."
            : `Izabrano: ${recipeCountLabel(selected.length)}${full ? " (najviše)" : ""}`}
          <span className="muted"> Najviše {MAX_COOKBOOK_RECIPES}.</span>
        </p>
        <button type="button" className="primary" disabled={selected.length === 0} onClick={onDone}>
          Napravi knjižicu
        </button>
      </div>
    </section>
  )
}

function CookbookPreview({
  ids,
  settings,
  defaultTitle,
  simple,
  incomplete = false,
  onReadOn,
  onChange,
  onBack,
}: {
  /** Undefined while simple mode's favorites load. */
  ids: string[] | undefined

  settings: CookbookSettings

  defaultTitle: string

  simple: boolean

  /** Simple mode: the server read only part of the favorites. */
  incomplete?: boolean

  /** Simple mode: the reading stopped with room left in the booklet and can go on. */
  onReadOn?: () => void

  onChange: (change: Partial<CookbookSettings>) => void

  onBack: () => void
}) {
  const recipes = useQuery(api.recipes.cookbook, ids && ids.length > 0 ? { ids } : "skip")

  const booklet = useRef<HTMLDivElement>(null)

  const [preparing, setPreparing] = useState<string>()

  const title = settings.title ?? defaultTitle

  async function print() {
    if (booklet.current && settings.photos) {
      await waitForImages(booklet.current, (done, total) =>
        setPreparing(total ? `Pripremam fotografije… ${done}/${total}` : undefined),
      )
      setPreparing(undefined)
    }
    window.print()
  }

  const empty = ids !== undefined && ids.length === 0

  return (
    <section className="cookbook-page">
      <div className="cookbook-tools">
        {!simple && (
          <button type="button" className="back-button" onClick={onBack}>
            <Icon name="arrowLeft" size={20} />
            Promeni izbor
          </button>
        )}
        <h1>
          <Icon name="printer" size={28} />
          {simple ? "Kuvar od omiljenih" : "Porodični kuvar"}
        </h1>
        {incomplete && (
          <IncompleteNotice
            action={
              onReadOn && (
                <button type="button" onClick={onReadOn}>
                  Traži dalje
                </button>
              )
            }
          >
            Neki omiljeni recepti su veoma dugački, pa kuvar možda nema sve omiljene.
          </IncompleteNotice>
        )}
        {empty ? (
          <div className="panel empty">
            <Icon name="heart" size={50} />
            <h2>{simple ? "Još nema omiljenih" : "Nijedan recept nije izabran"}</h2>
            <p>
              {simple
                ? "Otvorite recept i dodirnite srce, pa će ući u kuvar."
                : "Vratite se na izbor i označite recepte."}
            </p>
          </div>
        ) : (
          <>
            <div className="cookbook-settings">
              <label>
                Naslov na prvoj strani
                <input
                  type="text"
                  value={title}
                  maxLength={MAX_TITLE_LENGTH}
                  onChange={(event) => onChange({ title: event.target.value })}
                />
              </label>
              <label>
                <span>
                  Posveta <span className="muted">(nije obavezna)</span>
                </span>
                <textarea
                  rows={2}
                  value={settings.dedication}
                  maxLength={MAX_DEDICATION_LENGTH}
                  placeholder="npr. Za unuke, za praznike"
                  onChange={(event) => onChange({ dedication: event.target.value })}
                />
              </label>
              <label className="cookbook-check">
                <input
                  type="checkbox"
                  checked={settings.photos}
                  onChange={(event) => onChange({ photos: event.target.checked })}
                />
                Sa fotografijama
              </label>
            </div>
            <div className="cookbook-actions">
              <button
                type="button"
                className={simple ? "primary simple-cook" : "primary"}
                disabled={recipes === undefined || recipes.length === 0 || preparing !== undefined}
                onClick={() => void print()}
              >
                <Icon name="printer" size={simple ? 30 : 22} />
                Štampaj ili sačuvaj PDF
              </button>
              {preparing && (
                <p role="status" className="muted">
                  {preparing}
                </p>
              )}
            </div>
            <p className="muted cookbook-hint">
              U prozoru za štampu izaberite štampač ili „Sačuvaj kao PDF”. Isključite „Zaglavlja i podnožja” da na
              stranama ne bude adresa sajta.
            </p>
          </>
        )}
      </div>

      {!empty &&
        (recipes === undefined ? (
          <p role="status">Slažem knjižicu…</p>
        ) : recipes.length === 0 ? (
          <p className="notice error" role="alert">
            Izabrani recepti su u međuvremenu obrisani. Izaberite druge.
          </p>
        ) : (
          <CookbookBooklet
            ref={booklet}
            recipes={recipes}
            title={title.trim() || defaultTitle}
            dedication={settings.dedication.trim()}
            photos={settings.photos}
          />
        ))}
    </section>
  )
}
