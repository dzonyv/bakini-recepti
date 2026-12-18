import { useQuery } from "convex/react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import type { OfflineRecipe } from "../lib/offlineStore"
import { screenHash } from "../lib/route"
import type { ShareLink } from "../lib/shareLink"
import useOnline from "../lib/useOnline"
import ConfirmProvider from "./ConfirmDialog"
import Footer from "./Footer"
import Icon from "./Icon"
import QueryBoundary from "./QueryBoundary"
import { RecipeView } from "./RecipeDetail"
import TimerProvider from "./Timers"

/**
 * One recipe opened from a shared link, without an account: reading, servings, cooking step by
 * step, timers and printing. Nothing else of the family's app is reachable from here.
 */
export default function SharedRecipe({ link }: { link: ShareLink }) {
  return (
    <ConfirmProvider>
      <TimerProvider>
        <div className="app-shell shared-app">
          <header className="app-header">
            <span className="brand">
              <Icon name="leaf" size={25} />
              <span>BakiniRecepti</span>
            </span>
            {/* The recipe's own address: the app opens it, after sign-in when needed. */}
            <a className="shared-sign-in" href={screenHash({ kind: "detail", id: link.recipeId })}>
              Imate nalog? Prijavite se
            </a>
          </header>
          <main className="app-content">
            <div className="app-screen">
              <QueryBoundary resetKey={link.token}>
                <Recipe key={link.token} link={link} />
              </QueryBoundary>
            </div>
            <Footer />
          </main>
        </div>
      </TimerProvider>
    </ConfirmProvider>
  )
}

function Recipe({ link }: { link: ShareLink }) {
  const shared = useQuery(api.shares.open, { token: link.token })

  const online = useOnline()

  if (shared === undefined)
    return (
      <p role="status">
        {online ? "Učitavanje recepta…" : "Niste povezani na internet. Recept će se otvoriti kada se veza vrati."}
      </p>
    )

  if (shared === null)
    return (
      <section className="shared-gone">
        <h1>Recept više nije dostupan</h1>
        <p>Link je istekao, deljenje je prekinuto ili je recept obrisan.</p>
        <p>Zamolite osobu koja vam je poslala recept da ga ponovo podeli.</p>
      </section>
    )

  const id = link.recipeId as Id<"recipes">

  // What the recipe page expects of a member's recipe; a visitor has none of the member's parts.
  const recipe: OfflineRecipe = {
    ...shared,
    id,
    category: shared.category === null ? null : { id: "" as Id<"categories">, name: shared.category, slug: "" },
    ingredients: shared.ingredients.map((line) => ({ ...line, ingredientId: "" as Id<"ingredients"> })),
    createdAt: 0,
    isFavorite: false,
    isMine: false,
    externalImageUrl: null,
    hasUploadedImage: false,
    ownerName: null,
    canEdit: false,
    canAdminRemove: false,
    version: 0,
  }

  return <RecipeView id={id} recipe={recipe} shared offline={false} onBack={() => undefined} onEdit={() => undefined} />
}
