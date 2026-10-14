import { ClerkProvider, SignIn, UserButton, useAuth } from "@clerk/react"
import {
  Authenticated,
  AuthLoading,
  ConvexReactClient,
  Unauthenticated,
  useMutation,
  useQuery,
} from "convex/react"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { useEffect, useState, type ReactNode } from "react"

import { api } from "../convex/_generated/api"
import Icon from "./components/Icon"
import QueryBoundary from "./components/QueryBoundary"
import RecipeDetail from "./components/RecipeDetail"
import RecipeForm, { type RecipeDetailData } from "./components/RecipeForm"
import RecipeList from "./components/RecipeList"
import { convexErrorMessage } from "./lib/errors"
import { srLatin } from "./lib/latin"

/** Clerk handles accounts; Convex holds the family data and server functions. */
export default function App({
  convexUrl,
  clerkPublishableKey,
}: {
  convexUrl: string
  clerkPublishableKey: string
}) {
  const [client] = useState(() => new ConvexReactClient(convexUrl))

  return (
    <ClerkProvider publishableKey={clerkPublishableKey} localization={srLatin}>
      <ConvexProviderWithClerk client={client} useAuth={useAuth}>
        <AuthLoading>
          <Shell>
            <p role="status">Provera sesije…</p>
          </Shell>
        </AuthLoading>
        <Unauthenticated>
          <Shell>
            <SignIn routing="hash" />
          </Shell>
        </Unauthenticated>
        <Authenticated>
          <SignedInApp />
        </Authenticated>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <div className="brand">
        <Icon name="leaf" size={26} />
        <span>BakiniRecepti</span>
      </div>
      {children}
    </main>
  )
}

type RecipeScreen = {
  kind: "detail" | "edit"

  id: string
}

type Screen = { kind: "list" } | { kind: "new" } | RecipeScreen

/**
 * Edits a snapshot of the recipe: the live query keeps updating, but the form must not change
 * under the user's hands. After a version conflict the snapshot is replaced by the latest data.
 */
function EditRecipe({
  id,
  onDone,
}: {
  id: string

  onDone: () => void
}) {
  const latest = useQuery(api.recipes.get, { id })

  const [snapshot, setSnapshot] = useState<RecipeDetailData>()

  const recipe = snapshot ?? latest

  if (recipe === undefined) return <p role="status">Učitavanje recepta…</p>

  if (!snapshot) setSnapshot(recipe)

  return (
    <RecipeForm
      key={recipe.version}
      initial={recipe}
      onSaved={onDone}
      onCancel={onDone}
      onReloadLatest={() => latest && setSnapshot(latest)}
    />
  )
}

export function SignedInApp() {
  const ensure = useMutation(api.users.ensure)

  const me = useQuery(api.users.me)

  const [linkError, setLinkError] = useState<unknown>()

  const [screen, setScreen] = useState<Screen>({ kind: "list" })

  useEffect(() => {
    // Links the Clerk account to an application user; the first sign-in creates a pending account.
    ensure().catch(setLinkError)
  }, [ensure])

  if (linkError !== undefined)
    return (
      <Shell>
        <p role="alert" className="notice error">
          {convexErrorMessage(linkError)}
        </p>
        <UserButton />
      </Shell>
    )

  if (!me)
    return (
      <Shell>
        <p role="status">Povezivanje naloga…</p>
      </Shell>
    )

  if (me.status !== "ACTIVE")
    return (
      <Shell>
        <div className="panel">
          <h1>Zdravo, {me.displayName}</h1>
          <p role="status">
            {me.status === "PENDING"
              ? "Nalog čeka odobrenje administratora. Javite se osobi koja vodi porodične recepte."
              : "Nalog je onemogućen."}
          </p>
        </div>
        <UserButton />
      </Shell>
    )

  return (
    <div className="app-shell">
      <header className="app-header">
        <button
          type="button"
          className="brand"
          onClick={() => setScreen({ kind: "list" })}
        >
          <Icon name="leaf" size={25} />
          <span>BakiniRecepti</span>
        </button>
        <span className="greeting">Zdravo, {me.displayName}</span>
        <UserButton />
      </header>
      <nav className="app-nav" aria-label="Glavna navigacija">
        <button
          type="button"
          aria-current={screen.kind === "list" ? "page" : undefined}
          onClick={() => setScreen({ kind: "list" })}
        >
          <Icon name="book" size={20} />
          Recepti
        </button>
        <button
          type="button"
          aria-current={screen.kind === "new" ? "page" : undefined}
          onClick={() => setScreen({ kind: "new" })}
        >
          <Icon name="plus" size={20} />
          Dodaj recept
        </button>
      </nav>
      <main className="app-content">
        <QueryBoundary resetKey={screen.kind + ("id" in screen ? screen.id : "")}>
          {screen.kind === "list" && (
            <RecipeList onOpen={(id) => setScreen({ kind: "detail", id })} />
          )}
          {screen.kind === "detail" && (
            <RecipeDetail
              id={screen.id}
              onBack={() => setScreen({ kind: "list" })}
              onEdit={() => setScreen({ kind: "edit", id: screen.id })}
            />
          )}
          {screen.kind === "new" && (
            <RecipeForm
              onSaved={(id) => setScreen({ kind: "detail", id })}
              onCancel={() => setScreen({ kind: "list" })}
            />
          )}
          {screen.kind === "edit" && (
            <EditRecipe
              id={screen.id}
              onDone={() => setScreen({ kind: "detail", id: screen.id })}
            />
          )}
        </QueryBoundary>
      </main>
    </div>
  )
}
