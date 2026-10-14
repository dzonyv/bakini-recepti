import { shrinkImage } from "./shrinkImage"

// Same limit as convex/images.ts.
export const MAX_IMAGE_BYTES = 5_000_000

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

/**
 * Re-encodes every photo before upload: strips EXIF metadata (including the GPS location
 * phones store), applies the orientation and shrinks large photos. Returns the file to upload
 * or a Serbian error message. Browsers without canvas support send small originals unchanged.
 */
export async function prepareImage(file: File): Promise<File | string> {
  if (!IMAGE_TYPES.includes(file.type)) return "Izaberite JPEG, PNG ili WebP fotografiju."

  try {
    return await shrinkImage(file, MAX_IMAGE_BYTES)
  } catch {
    return file.size <= MAX_IMAGE_BYTES ? file : "Fotografija je prevelika. Izaberite fotografiju do 5 MB."
  }
}
