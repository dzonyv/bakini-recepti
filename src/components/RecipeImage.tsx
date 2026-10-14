import { useEffect, useState } from "react"

import Icon from "./Icon"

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

  // A new image gets a fresh chance to load.
  useEffect(() => setFailed(false), [imageUrl])

  if (!imageUrl || failed)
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
      src={imageUrl}
      alt={decorative ? "" : alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
