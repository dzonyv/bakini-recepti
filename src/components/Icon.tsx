import type { SVGProps } from "react"

export type IconName =
  | "arrowLeft"
  | "arrowRight"
  | "arrowDown"
  | "arrowUp"
  | "basket"
  | "book"
  | "bulb"
  | "calendar"
  | "camera"
  | "check"
  | "chevronDown"
  | "chef"
  | "clock"
  | "dice"
  | "heart"
  | "help"
  | "filter"
  | "home"
  | "leaf"
  | "logout"
  | "mic"
  | "offline"
  | "minus"
  | "pencil"
  | "plus"
  | "printer"
  | "refresh"
  | "search"
  | "share"
  | "shield"
  | "sun"
  | "textSize"
  | "trash"
  | "user"
  | "x"

type IconProps = SVGProps<SVGSVGElement> & {
  name: IconName
  size?: number
  filled?: boolean
}

export default function Icon({ name, size = 20, filled = false, ...props }: IconProps) {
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
    case "offline":
      // A Wi-Fi fan crossed out: no connection.
      return (
        <svg {...common}>
          <path d="M2 8.8a15 15 0 0 1 4.2-2.7M10.7 5.1A15 15 0 0 1 22 8.8" />
          <path d="M5 12.6a10 10 0 0 1 5.2-2.6M16.8 11.1a10 10 0 0 1 2.2 1.5" />
          <path d="M8.5 16.4a5 5 0 0 1 7 0" />
          <path d="M12 20h.01M3 3l18 18" />
        </svg>
      )
    case "refresh":
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 0 0-14.9-4M4 4v3h3" />
          <path d="M4 13a8 8 0 0 0 14.9 4M20 20v-3h-3" />
        </svg>
      )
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
    case "arrowUp":
      return (
        <svg {...common}>
          <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
      )
    case "arrowDown":
      return (
        <svg {...common}>
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
      )
    case "camera":
      return (
        <svg {...common}>
          <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
          <circle cx="12" cy="13.5" r="3.5" />
        </svg>
      )
    case "minus":
      return (
        <svg {...common}>
          <path d="M5 12h14" />
        </svg>
      )
    case "pencil":
      return (
        <svg {...common}>
          <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />
        </svg>
      )
    case "textSize":
      return (
        <svg {...common}>
          <path d="M3 19 8.5 5 14 19M5.2 14h6.6M15 19l3.5-8 3.5 8M16.2 16.5h4.6" />
        </svg>
      )
    case "trash":
      return (
        <svg {...common}>
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
        </svg>
      )
    case "chevronDown":
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      )
    case "logout":
      return (
        <svg {...common}>
          <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />
        </svg>
      )
    case "check":
      return (
        <svg {...common}>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      )
    case "chef":
      return (
        <svg {...common}>
          <path d="M7 14.5a4 4 0 1 1 1.6-7.7 4 4 0 0 1 6.8 0A4 4 0 1 1 17 14.5V20H7Z" />
          <path d="M7 16.5h10" />
        </svg>
      )
    case "dice":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
          <circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="12" r="1.1" fill="currentColor" />
          <circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" />
        </svg>
      )
    case "printer":
      return (
        <svg {...common}>
          <path d="M7 9V3.5h10V9" />
          <rect x="3.5" y="9" width="17" height="8" rx="2" />
          <path d="M7 14.5h10v6H7Z" />
        </svg>
      )
    case "basket":
      return (
        <svg {...common}>
          <path d="M3.5 9.5h17l-1.8 9.2a2 2 0 0 1-2 1.6H7.3a2 2 0 0 1-2-1.6Z" />
          <path d="m8 9.5 3-6M16 9.5l-3-6M9.5 13.5v3M14.5 13.5v3" />
        </svg>
      )
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      )
    case "bulb":
      return (
        <svg {...common}>
          <path d="M9 18h6M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
        </svg>
      )
    case "help":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.3" />
          <circle cx="12" cy="17" r=".6" fill="currentColor" />
        </svg>
      )
    case "share":
      return (
        <svg {...common}>
          <circle cx="18" cy="5.5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="18.5" r="2.5" />
          <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
        </svg>
      )
    case "sun":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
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
