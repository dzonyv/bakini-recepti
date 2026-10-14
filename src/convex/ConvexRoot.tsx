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

import { api } from "../../convex/_generated/api"
import Icon from "../components/Icon"
import FamilyRecipeDetail from "./FamilyRecipeDetail"
import FamilyRecipes from "./FamilyRecipes"
import QueryBoundary from "./QueryBoundary"
import { convexErrorMessage } from "./errors"
import { srLatin } from "./latin"

/** Clerk + Convex version of the app (vertical slice: sign-in, recipe list, recipe detail). */
export default function ConvexRoot({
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

export function SignedInApp() {
  const ensure = useMutation(api.users.ensure)

  const me = useQuery(api.users.me)

  const [linkError, setLinkError] = useState<unknown>()

  const [recipeId, setRecipeId] = useState<string>()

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
          onClick={() => setRecipeId(undefined)}
        >
          <Icon name="leaf" size={25} />
          <span>BakiniRecepti</span>
        </button>
        <span className="greeting">Zdravo, {me.displayName}</span>
        <UserButton />
      </header>
      <main className="app-content">
        <QueryBoundary resetKey={recipeId ?? "list"}>
          {recipeId ? (
            <FamilyRecipeDetail
              id={recipeId}
              onBack={() => setRecipeId(undefined)}
            />
          ) : (
            <FamilyRecipes onOpen={setRecipeId} />
          )}
        </QueryBoundary>
      </main>
    </div>
  )
}
