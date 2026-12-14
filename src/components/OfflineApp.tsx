import { useEffect, useState } from "react"

import { listOfflineRecipes, type OfflineRecipe } from "../lib/offlineStore"
import { parseHash, screenHash } from "../lib/route"
import { readSimpleMode } from "../lib/simpleMode"
import useOnline from "../lib/useOnline"
import ConfirmProvider from "./ConfirmDialog"
import Footer from "./Footer"
import Icon from "./Icon"
import OfflineBanner from "./OfflineBanner"
import RecipeCard from "./RecipeCard"
import { RecipeView } from "./RecipeDetail"
import TimerProvider from "./Timers"

function openedId() {
  const screen = parseHash(window.location.hash)
  return screen.kind === "detail" ? screen.id : undefined
}

/**
 * The app opened without the internet: sign-in and the server are out of reach, so it shows only
 * the recipes this device saved while the member was signed in (src/lib/offlineStore.ts).
 * Reading, servings, ticking, cooking step by step and timers work; changes do not.
 */
export default function OfflineApp() {
  const online = useOnline()

  const [recipes, setRecipes] = useState<OfflineRecipe[]>()

  // The open recipe lives in the hash like in the full app, so the back button works.
  const [openId, setOpenId] = useState(openedId)

  useEffect(() => {
    void listOfflineRecipes().then(setRecipes)
  }, [])

  useEffect(() => {
    const onHash = () => setOpenId(openedId())
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  const open = (id: string | undefined) => {
    window.location.hash = id ? screenHash({ kind: "detail", id }) : ""
    setOpenId(id)
  }

  const recipe = recipes?.find((item) => item.id === openId)

  const simple = readSimpleMode()

  return (
    <ConfirmProvider>
      <TimerProvider>
        <div className="app-shell offline-app">
          {/* Simple mode has no "Nazad" on the recipe itself, so its header leads back to the list. */}
          <header className={simple ? "simple-header" : "app-header"}>
            {simple && recipe ? (
              <button type="button" className="simple-nav-button" onClick={() => open(undefined)}>
                <Icon name="arrowLeft" size={26} />
                Sačuvani recepti
              </button>
            ) : (
              <button type="button" className="brand" onClick={() => open(undefined)}>
                <Icon name="leaf" size={25} />
                <span>BakiniRecepti</span>
              </button>
            )}
          </header>
          <main className="app-content">
            <div className="app-screen">
              <OfflineBanner online={online} restored />
              {recipes === undefined ? (
                <p role="status">Učitavanje sačuvanih recepata…</p>
              ) : recipe ? (
                <RecipeView
                  key={recipe.id}
                  id={recipe.id}
                  recipe={recipe}
                  offline
                  simple={simple}
                  onBack={() => open(undefined)}
                  onEdit={() => undefined}
                />
              ) : (
                <section>
                  <h1>Sačuvani recepti</h1>
                  {openId && (
                    <p role="alert" className="notice">
                      Ovaj recept nije sačuvan na uređaju. Otvorite ga kada se veza vrati.
                    </p>
                  )}
                  {recipes.length === 0 ? (
                    <div className="empty">
                      <span>
                        <Icon name="offline" size={48} />
                      </span>
                      <p>
                        Na ovom uređaju još nema sačuvanih recepata. Kada se veza vrati, otvorite recepte koje želite da
                        imate i bez interneta.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="muted">Recepti koje ste nedavno otvorili na ovom uređaju.</p>
                      <div className="recipe-grid">
                        {recipes.map((item) => (
                          <RecipeCard key={item.id} recipe={item} onOpen={() => open(item.id)} />
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}
            </div>
            <Footer />
          </main>
        </div>
      </TimerProvider>
    </ConfirmProvider>
  )
}
