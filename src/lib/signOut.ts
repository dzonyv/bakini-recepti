import { clearOfflineData } from "./offlineStore"
import { forgetScreens } from "./screenMemory"
import { setMemberDevice } from "./shareLink"

/**
 * Signs out after deleting the recipes and photos saved for reading without the internet, and
 * the searches and lists remembered for "Nazad", so the next person on a shared device does not
 * see them.
 */
export default async function signOut(clerk: { signOut: () => Promise<unknown> }) {
  await clearOfflineData()
  forgetScreens()
  setMemberDevice(false)
  await clerk.signOut()
}
