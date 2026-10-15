import type { SVGProps } from "react"

type IconName = "arrowLeft" | "arrowRight" | "book" | "clock" | "heart" | "filter" | "home" | "leaf" | "mic" | "plus" | "search" | "shield" | "user" | "x"

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName
  size?: number
  filled?: boolean
}

export default function Icon({
  name,
  size = 20,
  filled = false,
  ...props
}: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: filled ? "currentColor" : "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
    ...props,
  }

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" />
        </svg>
      )
    case "book":
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22.5Z" />
          <path d="M4 5.5v14" />
        </svg>
      )
    case "plus":
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )
    case "heart":
      return (
        <svg {...common}>
          <path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.9-8.4a5.5 5.5 0 0 0-.1-7.8Z" />
        </svg>
      )
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3 20 6v5c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )
    case "user":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
        </svg>
      )
    case "filter":
      return (
        <svg {...common}>
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
      )
    case "leaf":
      return (
        <svg {...common}>
          <path d="M20.5 3.5C12 3.8 5.8 7.2 5.8 13c0 3.5 2.6 6 6 6 5.7 0 8.2-7.1 8.7-15.5Z" />
          <path d="M4 21c2.2-4.8 5.8-7.7 11.3-10.2" />
        </svg>
      )
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      )
    case "search":
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      )
    case "mic":
      return (
        <svg {...common}>
          <rect x="8" y="3" width="8" height="12" rx="4" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
        </svg>
      )
    case "arrowLeft":
      return (
        <svg {...common}>
          <path d="m14.5 5-7 7 7 7M8 12h12" />
        </svg>
      )
    case "arrowRight":
      return (
        <svg {...common}>
          <path d="m9.5 5 7 7-7 7M16 12H4" />
        </svg>
      )
    case "x":
      return (
        <svg {...common}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      )
  }
}
