import type { ClerkProvider } from "@clerk/react"
import type { ComponentProps } from "react"

/**
 * Clerk's sign-in form and account dialog in the app's colors and type: terracotta buttons,
 * Nunito text, larger fields and buttons for older members.
 */
export const clerkAppearance: ComponentProps<typeof ClerkProvider>["appearance"] = {
  variables: {
    colorPrimary: "#B4532F",
    colorPrimaryForeground: "#FFFFFF",
    colorForeground: "#2B2622",
    colorMutedForeground: "#5F5750",
    colorBackground: "#FFFFFF",
    colorInput: "#FFFFFF",
    colorInputForeground: "#2B2622",
    colorBorder: "#D9CCBD",
    colorRing: "#3F6E67",
    colorDanger: "#A52525",
    fontFamily: "'Nunito Variable', system-ui, sans-serif",
    fontSize: "17px",
    borderRadius: "14px",
  },
  elements: {
    cardBox: "clerk-card",
    headerTitle: "clerk-title",
    formFieldInput: "clerk-input",
    formButtonPrimary: "clerk-primary",
    socialButtonsBlockButton: "clerk-social",
    footerActionLink: "clerk-link",
  },
}
