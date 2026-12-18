// "Podeli" sends one link for everyone: #/deljeno/<recipe id>/<token>. The token opens the
// recipe without an account (convex/shares.ts); the id lets members open it in the app, also
// after the token stopped working. Both live in the hash, which browsers never send to a server.

export type ShareLink = {
  recipeId: string

  token: string
}

/** 128 random bits in base64url. `getRandomValues` also works on a phone testing over plain HTTP. */
export function newShareToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

export function shareUrl({ recipeId, token }: ShareLink) {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/deljeno/${encodeURIComponent(recipeId)}/${token}`
}

/** The share link in this hash, if it is one; a link cut off in a message has an empty token. */
export function parseShareLink(hash: string): ShareLink | undefined {
  const match = /^#\/?deljeno\/([^/]+)(?:\/([^/]*))?$/.exec(hash)
  if (!match) return undefined
  try {
    return { recipeId: decodeURIComponent(match[1]), token: decodeURIComponent(match[2] ?? "") }
  } catch {
    return undefined
  }
}

const MEMBER_KEY = "bakini-recepti:member"

// Also kept in memory: without storage, a shared link opened in this tab must still open in the
// signed-in app and not replace it, with its running timers, by the shared page.
let memberHere = false

/**
 * Whether an approved member uses this device. Only then does a shared link wait for the sign-in
 * check and open in the app; everyone else sees the shared recipe at once, without Clerk.
 */
export function isMemberDevice() {
  if (memberHere) return true
  try {
    return localStorage.getItem(MEMBER_KEY) === "yes"
  } catch {
    return false
  }
}

export function setMemberDevice(member: boolean) {
  memberHere = member
  try {
    if (member) localStorage.setItem(MEMBER_KEY, "yes")
    else localStorage.removeItem(MEMBER_KEY)
  } catch {
    // Storage can be unavailable (private mode); after a reload shared links open without the app.
  }
}
