import { useEffect, useState } from "react"

import Icon from "./Icon"

import { api, isProtectedImageUrl } from "../api/client"

export default function RecipeImage({
  imageUrl,

  alt,

  className,

  decorative = false,
}: {
  imageUrl: string | null

  alt: string

  className: string

  decorative?: boolean
}) {
  const [failed, setFailed] = useState(false)

  // Protected images need the bearer token, so they are never put in <img src> directly:
  // that unauthenticated request would 401 and mark the image as failed.
  const [source, setSource] = useState<string | null>(() =>
    isProtectedImageUrl(imageUrl) ? null : imageUrl,
  )

  useEffect(() => {
    setFailed(false)

    if (!isProtectedImageUrl(imageUrl)) {
      setSource(imageUrl)
      return
    }

    setSource(null)

    let active = true

    let objectUrl: string | undefined

    void api
      .imageBlob(imageUrl)
      .then((blob) => {
        if (!active) return

        objectUrl = URL.createObjectURL(blob)

        setSource(objectUrl)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [imageUrl])

  if (!imageUrl || !source || failed)
    return (
      <div
        className={`${className} image-fallback`}
        {...(decorative
          ? { "aria-hidden": true }
          : { role: "img", "aria-label": alt })}
      >
        <Icon name="leaf" size={className === "detail-image" ? 64 : 58} />
      </div>
    )

  return (
    <img
      className={className}
      src={source}
      alt={decorative ? "" : alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
