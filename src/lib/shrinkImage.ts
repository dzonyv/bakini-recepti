// Re-encodes a photo as JPEG through a canvas: drops all metadata, applies the EXIF
// orientation and scales the longest side down to MAX_SIDE, lowering quality until it fits.

const MAX_SIDE = 2560

const QUALITIES = [0.85, 0.7, 0.55]

export async function shrinkImage(file: File, maxBytes: number): Promise<File> {
  // "from-image" applies EXIF orientation, so the re-encoded photo is upright.
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  })

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))

    const canvas = document.createElement("canvas")

    canvas.width = Math.max(1, Math.round(bitmap.width * scale))

    canvas.height = Math.max(1, Math.round(bitmap.height * scale))

    const context = canvas.getContext("2d")

    if (!context) throw new Error("Canvas is not available")

    // JPEG has no transparency; a white background keeps transparent PNG areas readable.
    context.fillStyle = "#ffffff"

    context.fillRect(0, 0, canvas.width, canvas.height)

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    for (const quality of QUALITIES) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      )

      if (blob && blob.size <= maxBytes)
        return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
          type: "image/jpeg",
        })
    }

    throw new Error("Image is still too large")
  } finally {
    bitmap.close()
  }
}
