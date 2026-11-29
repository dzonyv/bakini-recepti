import { clearOfflineData } from "./offlineStore"

/**
 * Signs out after deleting the recipes and photos saved for reading without the internet, so the
 * next person on a shared device does not see them.
 */
export default async function signOut(clerk: { signOut: () => Promise<unknown> }) {
  await clearOfflineData()
  await clerk.signOut()
}
