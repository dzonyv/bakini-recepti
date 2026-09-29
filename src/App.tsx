import { useEffect, useState, useSyncExternalStore } from "react"

import { api } from "./api/client"

import type { RecipeDetail as Detail } from "./api/types"

import AuthScreen from "./components/AuthScreen"

import Feedback from "./components/Feedback"

import RecipeList from "./components/RecipeList"

import RecipeDetail from "./components/RecipeDetail"

import RecipeForm from "./components/RecipeForm"

import Pantry from "./components/Pantry"
import AdminUsers from "./components/AdminUsers"

import Icon from "./components/Icon"

type Screen = "home" | "recipes" | "favorites" | "add" | "pantry" | "profile" | "admin" | "detail" | "edit"

export default function App() {
  const user = useSyncExternalStore(api.subscribe, api.snapshot)

  const [ready, setReady] = useState(false)

  const [startupError, setStartupError] = useState<unknown>()

  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true

    setStartupError(undefined)

    api

      .restore()

      .then(() => {
        if (active) setReady(true)
      })

      .catch((error: unknown) => {
        if (active) setStartupError(error)
      })

    return () => {
      active = false
    }
  }, [retry])

  if (!ready)
    return (
      <main className="auth-shell">
        <h1>BakiniRecepti</h1>
        {startupError !== undefined ? (
          <Feedback
            error={startupError}
            retry={() => setRetry((value) => value + 1)}
          />
        ) : (
          <p role="status">Provera sesije…</p>
        )}
      </main>
    )

  return user ? <SignedIn key={user.id} /> : <AuthScreen />
}

function SignedIn() {
  const user = useSyncExternalStore(api.subscribe, api.snapshot)!

  const [screen, setScreen] = useState<Screen>("home")

  const [back, setBack] = useState<Screen>("recipes")

  const [id, setId] = useState(0)

  const [editing, setEditing] = useState<Detail>()

  const [pantryItems, setPantryItems] = useState<string[]>([])

  const [logoutError, setLogoutError] = useState<unknown>()

  const [loggingOut, setLoggingOut] = useState(false)

  const nav: {
    screen: Screen

    label: string

    icon: "home" | "book" | "plus" | "heart" | "shield" | "user"
  }[] = [
    { screen: "home", label: "Početna", icon: "home" },

    { screen: "recipes", label: "Recepti", icon: "book" },

    { screen: "add", label: "Dodaj", icon: "plus" },

    { screen: "favorites", label: "Omiljeni", icon: "heart" },

    ...(user.role === "ADMIN" ? [{ screen: "admin" as Screen, label: "Admin", icon: "shield" as const }] : []),

    { screen: "profile", label: "Profil", icon: "user" },
  ]

  function open(recipeId: number) {
    setId(recipeId)

    setBack(screen)

    setScreen("detail")
  }

  async function logout() {
    setLoggingOut(true)

    setLogoutError(undefined)

    try {
      await api.logout()
    } catch (error) {
      setLogoutError(error)
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <button className="brand" onClick={() => setScreen("home")}>
          <Icon name="leaf" size={25} />
          <span>BakiniRecepti</span>
        </button>
        <span className="greeting">Zdravo, {user.displayName}</span>
      </header>
      <nav className="app-nav" aria-label="Glavna navigacija">
        {nav.map((item) => (
          <button
            key={item.screen}
            aria-current={screen === item.screen ? "page" : undefined}
            onClick={() => setScreen(item.screen)}
          >
            <Icon name={item.icon} size={20} />
            {item.label}
          </button>
        ))}
      </nav>
      <main className="app-content">
        {(screen === "home" ||
          screen === "recipes" ||
          screen === "favorites") && (
          <RecipeList
            key={screen}
            home={screen === "home"}
            favorites={screen === "favorites"}
            onOpen={open}
          />
        )}
        {screen === "detail" && (
          <RecipeDetail
            key={id}
            id={id}
            onBack={() => setScreen(back)}
            onEdit={(recipe) => {
              setEditing(recipe)

              setScreen("edit")
            }}
            onDeleted={() => setScreen("recipes")}
          />
        )}
        {(screen === "add" || screen === "edit") && (
          <RecipeForm
            key={screen === "add" ? "new" : editing?.id}
            initial={screen === "edit" ? editing : undefined}
            onCancel={() => setScreen(screen === "edit" ? "detail" : "recipes")}
            onSaved={(recipe) => {
              setId(recipe.id)

              setBack("recipes")

              setScreen("detail")
            }}
          />
        )}
        {screen === "pantry" && (
          <Pantry items={pantryItems} setItems={setPantryItems} />
        )}
        {screen === "admin" && user.role === "ADMIN" && <AdminUsers />}
        {screen === "profile" && (
          <section>
            <h1>Moj profil</h1>
            <div className="panel">
              <h2>{user.displayName}</h2>
              <p>{user.email}</p>
              <div className="actions">
                <button onClick={() => setScreen("favorites")}>
                  Omiljeni recepti
                </button>
                <button onClick={() => setScreen("pantry")}>Moja ostava</button>
                <button disabled={loggingOut} onClick={() => void logout()}>
                  {loggingOut ? "Odjavljivanje…" : "Odjavi se"}
                </button>
              </div>
              {logoutError !== undefined && <Feedback error={logoutError} />}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
