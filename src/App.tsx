import { ClerkFailed, ClerkProvider, SignIn, useAuth, useClerk, Waitlist } from "@clerk/react"
import {
  Authenticated,
  AuthLoading,
  ConvexProvider,
  ConvexReactClient,
  Unauthenticated,
  useMutation,
  useQuery,
} from "convex/react"
import { ConvexProviderWithClerk } from "convex/react-clerk"
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react"

import { api } from "../convex/_generated/api"
import Footer from "./components/Footer"
import Icon from "./components/Icon"
import AccountMenu from "./components/AccountMenu"
import ConfirmProvider, { useConfirm } from "./components/ConfirmDialog"
import AppSkeleton, { ScreenLoading } from "./components/LoadingSkeleton"
import NotFound from "./components/NotFound"
import OfflineApp from "./components/OfflineApp"
import OfflineBanner from "./components/OfflineBanner"
import QueryBoundary from "./components/QueryBoundary"
import TimerProvider from "./components/Timers"
import RecipeDetail from "./components/RecipeDetail"
import type { RecipeDetailData } from "./components/RecipeForm"
import RecipeList from "./components/RecipeList"
import SharedRecipe from "./components/SharedRecipe"
import UpdateBanner from "./components/UpdateBanner"
import WhatsNew, { whatsNewPending } from "./components/WhatsNew"
import { convexErrorMessage } from "./lib/errors"
import { clerkAppearance } from "./lib/clerkAppearance"
import { srLatin } from "./lib/latin"
import { visitBaseline } from "./lib/lastVisit"
import { claimOfflineData, clearOfflineData } from "./lib/offlineStore"
import { rememberRequestedScreen, screenHash, useScreen, type Screen } from "./lib/route"
import { readSimpleMode, saveSimpleMode } from "./lib/simpleMode"
import { recipeSource, rememberScreensFor } from "./lib/screenMemory"
import { isMemberDevice, parseShareLink, setMemberDevice, type ShareLink } from "./lib/shareLink"
import signOut from "./lib/signOut"
import useNewVersion from "./lib/useNewVersion"
import useOnline from "./lib/useOnline"

// Screens most visits never open load on demand: the form (with the AI assistant and photo
// processing), the kitchen (shopping list, menu, pantry) and the administration.
const RecipeForm = lazy(() => import("./components/RecipeForm"))

const Kitchen = lazy(() => import("./components/Kitchen"))

const AdminScreen = lazy(() => import("./components/AdminScreen"))

const AccountScreen = lazy(() => import("./components/AccountScreen"))

const Help = lazy(() => import("./components/Help"))

const Cookbook = lazy(() => import("./components/Cookbook"))

// Only devices switched to simple mode load its screens.
const SimpleApp = lazy(() => import("./components/simple/SimpleApp"))

// Clerk's "Zatražite pristup" link opens the request form inside the app instead of Clerk's
// hosted page. A query parameter, because the hash belongs to Clerk's and the app's routing.
const REQUEST_ACCESS_URL = "/?pristup"

const SIGN_IN_URL = "/"

function wantsAccess() {
  return new URLSearchParams(window.location.search).has("pristup")
}

/** Clerk handles accounts; Convex holds the family data and server functions. */
export default function App({ convexUrl, clerkPublishableKey }: { convexUrl: string; clerkPublishableKey: string }) {
  // Without the internet Clerk cannot load, so sign-in never finishes: the app opens with the
  // recipes saved on this device instead. A Clerk that fails to load (weak signal) does the same.
  const [offline, setOffline] = useState(() => !navigator.onLine)

  // Leaving the shared page starts the app anew, with the connection as it is at that moment.
  const [shared, setShared] = useSharedLink(() => setOffline(!navigator.onLine))

  const [client] = useState(() => (offline && !shared ? undefined : new ConvexReactClient(convexUrl)))

  if (shared && client)
    return (
      <ConvexProvider client={client}>
        <SharedRecipe link={shared} />
      </ConvexProvider>
    )

  if (offline || !client) return <OfflineApp />

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      localization={srLatin}
      appearance={clerkAppearance}
      waitlistUrl={REQUEST_ACCESS_URL}
    >
      <ClerkFailed>
        <OnMount run={() => setOffline(true)} />
      </ClerkFailed>
      <ConvexProviderWithClerk client={client} useAuth={useAuth}>
        <AuthLoading>
          <AppSkeleton />
        </AuthLoading>
        <Unauthenticated>
          <SignedOut onShared={setShared}>
            {wantsAccess() ? (
              <Shell welcome="Novi ste? Pošaljite zahtev, a pristup vam odobrava osoba koja vodi porodične recepte.">
                <RequestAccessScreen />
              </Shell>
            ) : (
              <Shell welcome="Prijavite se da biste videli recepte i dodavali nove.">
                <SignInScreen />
              </Shell>
            )}
          </SignedOut>
        </Unauthenticated>
        <Authenticated>
          <SignedInApp />
        </Authenticated>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  )
}

/**
 * The shared link to show without an account. On a member's device there is none at first: the
 * app opens the recipe, and `SignedOut` turns to the shared page only when the session ended.
 */
function useSharedLink(onLeave: () => void) {
  const [link, setLink] = useState(() => (isMemberDevice() ? undefined : parseShareLink(window.location.hash)))

  const current = useRef({ link, onLeave })

  current.current = { link, onLeave }

  useEffect(() => {
    // "Prijavite se" and another shared link only change the hash, without loading the page.
    const onHash = () => {
      const next = isMemberDevice() ? undefined : parseShareLink(window.location.hash)
      if (current.current.link && !next) current.current.onLeave()
      setLink(next)
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  return [link, setLink] as const
}

/** The sign-in screens, unless a shared link was opened: that recipe needs no account. */
function SignedOut({ onShared, children }: { onShared: (link: ShareLink) => void; children: ReactNode }) {
  // Read before the sign-in form renders, because the form clears the hash.
  const [link] = useState(() => parseShareLink(window.location.hash))

  useEffect(() => {
    setMemberDevice(false)
    // Signed out in another tab or the session ended: nothing of the account stays saved, also
    // when a shared recipe is shown next. Only with a connection, where "signed out" is Clerk's
    // real answer and not a failed request.
    if (navigator.onLine) void clearOfflineData()
    if (link) onShared(link)
  }, [link, onShared])

  return link ? <AppSkeleton /> : children
}

function OnMount({ run }: { run: () => void }) {
  useEffect(run, [run])
  return null
}

function SignInScreen() {
  // Runs before Clerk renders: Clerk's hash routing must start from an empty hash, while the
  // screen the visitor asked for (e.g. #/omiljeni) is reopened after sign-in.
  useState(rememberRequestedScreen)

  // Clerk's form is the front card of the recipe box; its title is the screen's heading.
  return (
    <div className="index-card-stack">
      {/* The card's own title says "Prijavite se"; the tab says whose recipe box this is. */}
      <span className="index-tab" aria-hidden="true">
        Samo za porodicu
      </span>
      <SignIn routing="hash" />
    </div>
  )
}

/** Clerk's waitlist: someone without an account asks for access; an administrator invites them. */
export function RequestAccessScreen() {
  return (
    <div className="index-card-stack">
      <span className="index-tab" aria-hidden="true">
        Pristup
      </span>
      <Waitlist signInUrl={SIGN_IN_URL} afterJoinWaitlistUrl={SIGN_IN_URL} />
    </div>
  )
}

// Cards peeking out of the recipe box beside the sign-in form on wide screens; decoration only.
const BOX_CARDS = ["Sarma", "Proja", "Vasina torta"]

/**
 * Screens outside the app: sign-in and the access request (with a short welcome), pending
 * account and link errors.
 */
function Shell({
  children,
  welcome,
}: {
  children: ReactNode

  /** The welcome's second line; without it the screen shows only the brand. */
  welcome?: string
}) {
  return (
    <main className={welcome ? "auth-shell auth-welcome" : "auth-shell"}>
      <div className="auth-content">
        <div className="auth-intro">
          <div className="brand">
            <Icon name="leaf" size={28} />
            <span>BakiniRecepti</span>
          </div>
          {welcome && (
            <>
              <p className="auth-lead">Porodični kuvar, na jednom mestu.</p>
              <p className="auth-sub">{welcome}</p>
              <div className="recipe-box" aria-hidden="true">
                {BOX_CARDS.map((name) => (
                  <span key={name} className="recipe-box-card">
                    {name}
                  </span>
                ))}
                <span className="recipe-box-front" />
              </div>
            </>
          )}
        </div>
        <div className="auth-main">{children}</div>
      </div>
      <Footer />
    </main>
  )
}

function SignOutButton() {
  const clerk = useClerk()

  return (
    <button type="button" className="sign-out" onClick={() => void signOut(clerk)}>
      <Icon name="logout" size={22} />
      Odjavi se
    </button>
  )
}

/**
 * Edits a snapshot of the recipe: the live query keeps updating, but the form must not change
 * under the user's hands. After a version conflict the snapshot is replaced by the latest data.
 * The caller keys it by id, so another recipe's address starts a fresh snapshot.
 */
function EditRecipe({
  id,
  onSaved,
  onCancel,
  onDirtyChange,
}: {
  id: string

  onSaved: () => void

  onCancel: () => void

  onDirtyChange: (dirty: boolean) => void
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
      routeId={id}
      onSaved={onSaved}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
      onReloadLatest={() => latest && setSnapshot(latest)}
    />
  )
}

/** The signed-in app with the app's own confirmation dialog available everywhere inside it. */
export function SignedInApp() {
  return (
    <ConfirmProvider>
      <TimerProvider>
        <FamilyApp />
      </TimerProvider>
    </ConfirmProvider>
  )
}

function FamilyApp() {
  const ensure = useMutation(api.users.ensure)

  const me = useQuery(api.users.me)

  const [linkError, setLinkError] = useState<unknown>()

  // The guide topic "Šta je novo" asked to open.
  const [helpTopic, setHelpTopic] = useState<string>()

  // "update": the newest release once after an update; "history": all releases, from the footer.
  const [news, setNews] = useState<"update" | "history" | null>(() =>
    whatsNewPending(visitBaseline() === null) ? "update" : null,
  )

  const closeNews = useCallback(() => setNews(null), [])

  // Simple mode is chosen per device (Nalog → "Jednostavan prikaz" or a "?prikaz=" link).
  const [simple, setSimple] = useState(readSimpleMode)

  const changeSimple = useCallback((on: boolean) => {
    saveSimpleMode(on)
    setSimple(on)
  }, [])

  const confirm = useConfirm()

  const newVersion = useNewVersion()

  const online = useOnline()

  // Set by the recipe form while it holds unsaved changes.
  const formDirty = useRef(false)

  const [screen, setScreen] = useScreen({
    blocks: () => formDirty.current,
    confirmLeave: async () => {
      const leave = await confirm({
        title: "Napustiti formu bez čuvanja?",
        message: "Recept koji ste uneli ili izmenili nije sačuvan i izgubiće se.",
        confirmLabel: "Da, napusti",
        cancelLabel: "Nastavi unos",
        danger: true,
      })
      if (leave) formDirty.current = false
      return leave
    },
  })

  const content = useRef<HTMLElement>(null)

  const screenKey = screenHash(screen)

  const shownScreen = useRef(screenKey)

  useEffect(() => {
    if (shownScreen.current === screenKey) return
    shownScreen.current = screenKey
    // Screen readers and keyboards continue from the new screen, not the button that opened it.
    content.current?.focus({ preventScroll: true })
  }, [screenKey])

  const setFormDirty = useCallback((dirty: boolean) => {
    formDirty.current = dirty
  }, [])

  useEffect(() => {
    // Closing or reloading the tab: the browser asks with its own (unchangeable) dialog.
    const warn = (event: BeforeUnloadEvent) => {
      if (formDirty.current) event.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [])

  // Admins see how many accounts wait for approval; others never run the admin query.
  const pending = useQuery(
    api.adminUsers.list,
    me?.role === "ADMIN" && me.status === "ACTIVE" ? { status: "PENDING" } : "skip",
  )?.pending

  // "Veličina slova" in the account menu opens the account screen at that setting.
  const [showTextSize, setShowTextSize] = useState(false)

  if (showTextSize && screen.kind !== "account") setShowTextSize(false)

  useEffect(() => {
    // Links the Clerk account to an application user; the first sign-in creates a pending account.
    ensure().catch(setLinkError)
  }, [ensure])

  const accountId = me?.id

  const active = me?.status === "ACTIVE"

  useEffect(() => {
    if (!accountId) return
    setMemberDevice(active)
    // Recipes opened from now on are saved for this account only; an account without access
    // keeps nothing on the device.
    if (active) void claimOfflineData(accountId)
    else void clearOfflineData()
  }, [accountId, active])

  if (linkError !== undefined)
    return (
      <Shell>
        <p role="alert" className="notice error">
          {convexErrorMessage(linkError)}
        </p>
        <SignOutButton />
      </Shell>
    )

  // The account record arrives right after the session; keep showing the same skeleton.
  if (!me) return <AppSkeleton />

  // Lists and the menu remembered for "Nazad" belong to this account only.
  rememberScreensFor(me.id)

  if (me.status !== "ACTIVE")
    return (
      <Shell>
        <div className="index-card-stack">
          <span className="index-tab" aria-hidden="true">
            Vaš nalog
          </span>
          <div className="index-card auth-status">
            <h1>Zdravo, {me.displayName}</h1>
            <p role="status">
              {me.status === "PENDING"
                ? "Nalog čeka odobrenje administratora. Javite se osobi koja vodi porodične recepte."
                : "Nalog je onemogućen."}
            </p>
            {me.status === "PENDING" && (
              <p className="muted">
                <Icon name="clock" size={22} />
                Ova stranica se sama osveži čim nalog bude odobren.
              </p>
            )}
          </div>
        </div>
        <SignOutButton />
      </Shell>
    )

  const overlays = (
    <>
      {/* Unasked, not over the recipe form, which the member may have reopened to finish. */}
      {(news === "history" || (news === "update" && screen.kind !== "new" && screen.kind !== "edit")) && (
        <WhatsNew
          history={news === "history"}
          onClose={closeNews}
          onHelp={(topic) => {
            setNews(null)
            setHelpTopic(topic)
            setScreen({ kind: "help" })
          }}
        />
      )}
      <OfflineBanner online={online} />
      {/* Never inside the recipe form: a reload there would lose what the user typed. */}
      {newVersion && screen.kind !== "new" && screen.kind !== "edit" && <UpdateBanner />}
    </>
  )

  const back: Screen = recipeSource()?.screen ?? { kind: "list" }

  // The navigation item for the current screen; a recipe (and its form) belongs to the list it
  // was opened from, marked as the current section rather than the current page.
  const navCurrent = (...kinds: Screen["kind"][]) =>
    kinds.includes(screen.kind)
      ? ("page" as const)
      : (screen.kind === "detail" || screen.kind === "edit") && kinds.includes(back.kind)
        ? ("true" as const)
        : undefined

  if (simple)
    return (
      <Suspense fallback={<AppSkeleton />}>
        <SimpleApp
          screen={screen}
          recipeFrom={back}
          navigate={setScreen}
          content={content}
          name={me.displayName}
          email={me.email}
          isAdmin={me.role === "ADMIN"}
          pending={pending ?? 0}
          helpTopic={helpTopic}
          onFormDirty={setFormDirty}
          onSimpleChange={changeSimple}
          onNews={() => setNews("history")}
        >
          {overlays}
        </SimpleApp>
      </Suspense>
    )

  return (
    <div className="app-shell">
      <header className="app-header">
        <button type="button" className="brand" onClick={() => setScreen({ kind: "list" })}>
          <Icon name="leaf" size={25} />
          <span>BakiniRecepti</span>
        </button>
        <AccountMenu
          name={me.displayName}
          email={me.email}
          isAdmin={me.role === "ADMIN"}
          pending={pending ?? 0}
          onAdmin={() => setScreen({ kind: "admin" })}
          onAccount={() => {
            setShowTextSize(true)
            setScreen({ kind: "account" })
          }}
          onHelp={() => setScreen({ kind: "help" })}
          onCookbook={() => setScreen({ kind: "cookbook" })}
        />
      </header>
      {/* On phones the sliding pill in src/index.css finds the current item by its place here. */}
      <nav className="app-nav" aria-label="Glavna navigacija">
        <button type="button" aria-current={navCurrent("list")} onClick={() => setScreen({ kind: "list" })}>
          <Icon name="book" size={24} />
          Recepti
        </button>
        <button type="button" aria-current={navCurrent("favorites")} onClick={() => setScreen({ kind: "favorites" })}>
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
          aria-current={navCurrent("shopping", "menu", "pantry")}
          onClick={() => setScreen({ kind: "shopping" })}
        >
          <Icon name="home" size={24} />
          Kuhinja
        </button>
        {/* On phones the account lives in the bottom bar; on wider screens in the header. */}
        <button
          type="button"
          className="mobile-only"
          aria-current={screen.kind === "account" || screen.kind === "help" ? "page" : undefined}
          onClick={() => setScreen({ kind: "account" })}
        >
          <span className="nav-icon">
            <Icon name="user" size={24} />
            {me.role === "ADMIN" && (pending ?? 0) > 0 && (
              <span className="nav-dot" aria-hidden="true">
                {pending}
              </span>
            )}
          </span>
          Nalog
          {me.role === "ADMIN" && (pending ?? 0) > 0 && <span className="sr-only">, čeka odobrenje: {pending}</span>}
        </button>
      </nav>
      <main className="app-content" ref={content} tabIndex={-1}>
        {/* Grows to fill short screens, so the footer stays at the bottom of the window. */}
        <div className="app-screen">
          <QueryBoundary
            resetKey={screenKey}
            notFound={
              screen.kind === "detail" || screen.kind === "edit" ? (
                <NotFound onHome={() => setScreen({ kind: "list" })} />
              ) : undefined
            }
          >
            <Suspense fallback={<ScreenLoading />}>
              {/* The simple-mode lists open the full recipe list in the full app. */}
              {(screen.kind === "categories" || screen.kind === "category" || screen.kind === "search") && (
                <RecipeList name={me.displayName} onOpen={(id) => setScreen({ kind: "detail", id })} />
              )}
              {(screen.kind === "list" || screen.kind === "favorites") && (
                <RecipeList
                  key={screen.kind}
                  favoritesOnly={screen.kind === "favorites"}
                  name={me.displayName}
                  onCookbook={() => setScreen({ kind: "cookbook" })}
                  onOpen={(id) => setScreen({ kind: "detail", id })}
                />
              )}
              {screen.kind === "detail" && (
                <RecipeDetail
                  key={screen.id}
                  id={screen.id}
                  onBack={() => setScreen(back, { back: true })}
                  onEdit={() => setScreen({ kind: "edit", id: screen.id })}
                />
              )}
              {(screen.kind === "shopping" || screen.kind === "menu" || screen.kind === "pantry") && (
                <Kitchen
                  tab={screen.kind}
                  onTab={(tab) => setScreen({ kind: tab }, { replace: true })}
                  onOpen={(id) => setScreen({ kind: "detail", id })}
                />
              )}
              {screen.kind === "account" && (
                <AccountScreen
                  name={me.displayName}
                  email={me.email}
                  isAdmin={me.role === "ADMIN"}
                  pending={pending ?? 0}
                  onAdmin={() => setScreen({ kind: "admin" })}
                  onHelp={() => setScreen({ kind: "help" })}
                  onCookbook={() => setScreen({ kind: "cookbook" })}
                  simple={false}
                  onSimpleChange={changeSimple}
                  showTextSize={showTextSize}
                />
              )}
              {screen.kind === "cookbook" && <Cookbook name={me.displayName} />}
              {screen.kind === "help" && (
                <Help isAdmin={me.role === "ADMIN"} initialTopic={helpTopic} onShow={(next) => setScreen(next)} />
              )}
              {screen.kind === "admin" &&
                (me.role === "ADMIN" ? (
                  <AdminScreen />
                ) : (
                  <p role="alert" className="notice error">
                    Ova stranica je dostupna samo administratoru.
                  </p>
                ))}
              {screen.kind === "notFound" && <NotFound onHome={() => setScreen({ kind: "list" })} />}
              {screen.kind === "new" && (
                <RecipeForm
                  onSaved={(id) => setScreen({ kind: "detail", id }, { replace: true, force: true })}
                  onCancel={() => setScreen({ kind: "list" })}
                  onDirtyChange={setFormDirty}
                />
              )}
              {screen.kind === "edit" && (
                <EditRecipe
                  key={screen.id}
                  id={screen.id}
                  onSaved={() => setScreen({ kind: "detail", id: screen.id }, { replace: true, force: true })}
                  onCancel={() => setScreen({ kind: "detail", id: screen.id }, { replace: true })}
                  onDirtyChange={setFormDirty}
                />
              )}
            </Suspense>
          </QueryBoundary>
        </div>
        <Footer onVersion={() => setNews("history")} />
      </main>
      {overlays}
    </div>
  )
}
