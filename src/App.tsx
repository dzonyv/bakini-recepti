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
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react"

import { api } from "../convex/_generated/api"
import Icon from "./components/Icon"
import AccountMenu from "./components/AccountMenu"
import AppSkeleton, { ScreenLoading } from "./components/LoadingSkeleton"
import QueryBoundary from "./components/QueryBoundary"
import RecipeDetail from "./components/RecipeDetail"
import type { RecipeDetailData } from "./components/RecipeForm"
import RecipeList from "./components/RecipeList"
import { convexErrorMessage } from "./lib/errors"
import { srLatin } from "./lib/latin"
import { rememberRequestedScreen, useScreen } from "./lib/route"

// Screens most visits never open load on demand: the form (with the AI assistant and photo
// processing), the pantry and the administration.
const RecipeForm = lazy(() => import("./components/RecipeForm"))

const Pantry = lazy(() => import("./components/Pantry"))

const AdminScreen = lazy(() => import("./components/AdminScreen"))

const AccountScreen = lazy(() => import("./components/AccountScreen"))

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
          <AppSkeleton />
        </AuthLoading>
        <Unauthenticated>
          <Shell>
            <SignInScreen />
          </Shell>
        </Unauthenticated>
        <Authenticated>
          <SignedInApp />
        </Authenticated>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  )
}

function SignInScreen() {
  // Runs before Clerk renders: Clerk's hash routing must start from an empty hash, while the
  // screen the visitor asked for (e.g. #/omiljeni) is reopened after sign-in.
  useState(rememberRequestedScreen)

  return <SignIn routing="hash" />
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

  const [screen, setScreen] = useScreen()

  // Admins see how many accounts wait for approval; others never run the admin query.
  const pending = useQuery(
    api.adminUsers.list,
    me?.role === "ADMIN" && me.status === "ACTIVE" ? { status: "PENDING" } : "skip",
  )?.pending

  // The list a recipe was opened from, so "Nazad" returns there.
  const [back, setBack] = useState<"list" | "favorites" | "pantry">("list")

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

  // The account record arrives right after the session; keep showing the same skeleton.
  if (!me) return <AppSkeleton />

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
        <AccountMenu
          name={me.displayName}
          email={me.email}
          isAdmin={me.role === "ADMIN"}
          pending={pending ?? 0}
          onAdmin={() => setScreen({ kind: "admin" })}
        />
      </header>
      <nav className="app-nav" aria-label="Glavna navigacija">
        <button
          type="button"
          aria-current={screen.kind === "list" ? "page" : undefined}
          onClick={() => setScreen({ kind: "list" })}
        >
          <Icon name="book" size={24} />
          Recepti
        </button>
        <button
          type="button"
          aria-current={screen.kind === "favorites" ? "page" : undefined}
          onClick={() => setScreen({ kind: "favorites" })}
        >
          <Icon name="heart" size={24} />
          Omiljeni
        </button>
        <button
          type="button"
          className="nav-add"
          aria-label="Dodaj recept"
          aria-current={screen.kind === "new" ? "page" : undefined}
          onClick={() => setScreen({ kind: "new" })}
        >
          <span className="nav-add-icon">
            <Icon name="plus" size={26} />
          </span>
          <span className="desktop-only">Dodaj recept</span>
          <span className="mobile-only">Dodaj</span>
        </button>
        <button
          type="button"
          aria-current={screen.kind === "pantry" ? "page" : undefined}
          onClick={() => setScreen({ kind: "pantry" })}
        >
          <Icon name="home" size={24} />
          Ostava
        </button>
        {/* On phones the account lives in the bottom bar; on wider screens in the header. */}
        <button
          type="button"
          className="mobile-only"
          aria-current={screen.kind === "account" ? "page" : undefined}
          onClick={() => setScreen({ kind: "account" })}
        >
          <Icon name="user" size={24} />
          Nalog
        </button>
      </nav>
      <main className="app-content">
        <QueryBoundary resetKey={screen.kind + ("id" in screen ? screen.id : "")}>
          <Suspense fallback={<ScreenLoading />}>
          {(screen.kind === "list" || screen.kind === "favorites") && (
            <RecipeList
              key={screen.kind}
              favoritesOnly={screen.kind === "favorites"}
              name={me.displayName}
              onOpen={(id) => {
                setBack(screen.kind as "list" | "favorites")
                setScreen({ kind: "detail", id })
              }}
            />
          )}
          {screen.kind === "detail" && (
            <RecipeDetail
              id={screen.id}
              onBack={() => setScreen({ kind: back })}
              onEdit={() => setScreen({ kind: "edit", id: screen.id })}
            />
          )}
          {screen.kind === "pantry" && (
            <Pantry
              onOpen={(id) => {
                setBack("pantry")
                setScreen({ kind: "detail", id })
              }}
            />
          )}
          {screen.kind === "account" && (
            <AccountScreen
              name={me.displayName}
              email={me.email}
              isAdmin={me.role === "ADMIN"}
              pending={pending ?? 0}
              onAdmin={() => setScreen({ kind: "admin" })}
            />
          )}
          {screen.kind === "admin" &&
            (me.role === "ADMIN" ? (
              <AdminScreen />
            ) : (
              <p role="alert" className="notice error">
                Ova stranica je dostupna samo administratoru.
              </p>
            ))}
          {screen.kind === "new" && (
            <RecipeForm
              onSaved={(id) => setScreen({ kind: "detail", id }, { replace: true })}
              onCancel={() => setScreen({ kind: "list" })}
            />
          )}
          {screen.kind === "edit" && (
            <EditRecipe
              id={screen.id}
              onDone={() =>
                setScreen({ kind: "detail", id: screen.id }, { replace: true })
              }
            />
          )}
          </Suspense>
        </QueryBoundary>
      </main>
    </div>
  )
}
