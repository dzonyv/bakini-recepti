import { lazy, Suspense, useState, type ReactNode, type RefObject } from "react"

import { screenHash, type Screen } from "../../lib/route"
import Footer from "../Footer"
import Icon from "../Icon"
import { ScreenLoading } from "../LoadingSkeleton"
import NotFound from "../NotFound"
import QueryBoundary from "../QueryBoundary"
import RecipeDetail from "../RecipeDetail"
import SimpleCategories from "./SimpleCategories"
import SimpleHome from "./SimpleHome"
import SimpleRecipeList from "./SimpleRecipeList"

const SimpleRecipeForm = lazy(() => import("./SimpleRecipeForm"))

const AccountScreen = lazy(() => import("../AccountScreen"))

const Help = lazy(() => import("../Help"))

const Cookbook = lazy(() => import("../Cookbook"))

type Navigate = (screen: Screen, options?: { replace?: boolean; force?: boolean; back?: boolean }) => void

/** Where "Nazad" leads; undefined on the start screen. */
function parentOf(screen: Screen, recipeFrom: Screen): Screen | undefined {
  switch (screen.kind) {
    case "list":
      return undefined
    case "category":
      return { kind: "categories" }
    case "help":
      return { kind: "account" }
    case "cookbook":
      return { kind: "favorites" }
    case "detail":
      return recipeFrom
    default:
      return { kind: "list" }
  }
}

/**
 * Simple mode for members who find the full app hard to use: large buttons with words, one
 * column, and only recipes, cooking and adding a recipe. The screens share the full app's
 * addresses, so links and the browser's back button keep working.
 */
export default function SimpleApp({
  screen,
  navigate,
  content,
  name,
  email,
  isAdmin,
  pending,
  helpTopic,
  onFormDirty,
  onSimpleChange,
  onNews,
  children,
}: {
  screen: Screen

  navigate: Navigate

  content: RefObject<HTMLElement | null>

  name: string

  email: string

  isAdmin: boolean

  pending: number

  helpTopic?: string

  onFormDirty: (dirty: boolean) => void

  onSimpleChange: (on: boolean) => void

  onNews: () => void

  /** Dialogs and banners shown over every screen. */
  children?: ReactNode
}) {
  // The list a recipe was opened from, so "Nazad" returns there.
  const [recipeFrom, setRecipeFrom] = useState<Screen>({ kind: "list" })

  const parent = parentOf(screen, recipeFrom)

  const open = (id: string) => {
    setRecipeFrom(screen)
    navigate({ kind: "detail", id })
  }

  return (
    <div className="app-shell simple-app">
      <header className="simple-header">
        {screen.kind === "new" ? (
          <button type="button" className="simple-nav-button" onClick={() => navigate({ kind: "list" })}>
            <Icon name="x" size={26} />
            Odustani
          </button>
        ) : !parent ? (
          <span className="brand">
            <Icon name="leaf" size={25} />
            <span>BakiniRecepti</span>
          </span>
        ) : (
          parent.kind !== "list" && (
            <button type="button" className="simple-nav-button" onClick={() => navigate(parent, { back: true })}>
              <Icon name="arrowLeft" size={26} />
              Nazad
            </button>
          )
        )}
        {/* One level below the start screen "Početna" is the way back, so it stands alone. */}
        {parent && screen.kind !== "new" && (
          <button type="button" className="simple-nav-button" onClick={() => navigate({ kind: "list" })}>
            <Icon name="home" size={26} />
            Početna
          </button>
        )}
      </header>
      <main className="app-content" ref={content} tabIndex={-1}>
        <div className="app-screen">
          <QueryBoundary
            resetKey={screenHash(screen)}
            notFound={screen.kind === "detail" ? <NotFound onHome={() => navigate({ kind: "list" })} /> : undefined}
          >
            <Suspense fallback={<ScreenLoading />}>
              {screen.kind === "list" && <SimpleHome name={name} onShow={(next) => navigate(next)} />}
              {screen.kind === "categories" && (
                <SimpleCategories onPick={(slug) => navigate({ kind: "category", slug })} />
              )}
              {(screen.kind === "favorites" || screen.kind === "search" || screen.kind === "category") && (
                <SimpleRecipeList
                  key={screenHash(screen)}
                  mode={screen}
                  onOpen={open}
                  onCookbook={() => navigate({ kind: "cookbook" })}
                />
              )}
              {screen.kind === "detail" && (
                <RecipeDetail
                  simple
                  id={screen.id}
                  onBack={() => navigate(recipeFrom, { back: true })}
                  onEdit={() => navigate({ kind: "edit", id: screen.id })}
                />
              )}
              {screen.kind === "new" && (
                <SimpleRecipeForm
                  onSaved={(id) => {
                    setRecipeFrom({ kind: "list" })
                    navigate({ kind: "detail", id }, { replace: true, force: true })
                  }}
                  onDirtyChange={onFormDirty}
                />
              )}
              {screen.kind === "account" && (
                <AccountScreen
                  name={name}
                  email={email}
                  isAdmin={isAdmin}
                  pending={pending}
                  onAdmin={() => navigate({ kind: "admin" })}
                  onHelp={() => navigate({ kind: "help" })}
                  onCookbook={() => navigate({ kind: "cookbook" })}
                  simple
                  onSimpleChange={onSimpleChange}
                />
              )}
              {screen.kind === "help" && (
                <Help isAdmin={isAdmin} initialTopic={helpTopic} onShow={(next) => navigate(next)} />
              )}
              {screen.kind === "cookbook" && <Cookbook simple name={name} />}
              {screen.kind === "notFound" && <NotFound onHome={() => navigate({ kind: "list" })} />}
              {(screen.kind === "edit" ||
                screen.kind === "admin" ||
                screen.kind === "shopping" ||
                screen.kind === "menu" ||
                screen.kind === "pantry") && (
                <section className="panel simple-unavailable">
                  <h1>Ovo je u običnom prikazu</h1>
                  <p>Jednostavan prikaz ima samo recepte, kuvanje i dodavanje recepta.</p>
                  <div className="simple-actions">
                    <button type="button" className="primary" onClick={() => navigate({ kind: "list" })}>
                      <Icon name="home" size={24} />
                      Početna
                    </button>
                    <button type="button" onClick={() => onSimpleChange(false)}>
                      Pređi na običan prikaz
                    </button>
                  </div>
                </section>
              )}
            </Suspense>
          </QueryBoundary>
        </div>
        <Footer onVersion={onNews} />
      </main>
      {children}
    </div>
  )
}
