import type { CSSProperties, ReactNode } from "react"
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"

export const color = {
  primary: "#E88D67",
  primaryDark: "#D47A56",
  secondary: "#5B8C85",
  secondaryDark: "#426c65",
  background: "#FDF8F3",
  text: "#2D2D2D",
  muted: "#66615d",
  border: "#E5E0D8",
  cream: "#f5ede3",
  mint: "#e3f0ec",
}

/** Logical phone screen, scaled up so the app's 16 px text reads well in a 1080 px wide video. */
export const SCREEN = { width: 400, height: 640, scale: 2.1 }

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const

export function ramp(frame: number, from: number, to: number, out: [number, number] = [0, 1]) {
  return interpolate(frame, [from, to], out, clamp)
}

export function useSpring(delay = 0, damping = 14) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  return spring({ frame: frame - delay, fps, config: { damping } })
}

/** The part of `text` typed by `frame`, at `perSecond` characters per second. */
export function typed(text: string, frame: number, start: number, perSecond = 18, fps = 30) {
  const count = Math.floor(((frame - start) / fps) * perSecond)
  return text.slice(0, Math.max(0, Math.min(text.length, count)))
}

/** Scene wrapper: fades the scene in and out so cuts feel soft. */
export function Scene({ duration, children }: { duration: number; children: ReactNode }) {
  const frame = useCurrentFrame()
  const opacity = Math.min(ramp(frame, 0, 8), ramp(frame, duration - 8, duration, [1, 0]))
  return <div style={{ position: "absolute", inset: 0, opacity }}>{children}</div>
}

export function Caption({ text, delay = 4 }: { text: string; delay?: number }) {
  const s = useSpring(delay, 16)
  return (
    <div
      style={{
        position: "absolute",
        top: 150,
        left: 80,
        right: 80,
        textAlign: "center",
        fontFamily: "Lora, serif",
        fontWeight: 700,
        fontSize: 68,
        lineHeight: 1.2,
        textWrap: "balance",
        color: "#355f58",
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px)`,
      }}
    >
      {text}
    </div>
  )
}

/** A phone-shaped frame holding a logical SCREEN, positioned under the caption. */
export function Phone({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const s = useSpring(0, 18)
  const width = SCREEN.width * SCREEN.scale
  const height = SCREEN.height * SCREEN.scale
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - width) / 2,
        top: 440,
        width,
        height,
        borderRadius: 64,
        overflow: "hidden",
        background: "linear-gradient(180deg, #fffdf9 0, #fdf8f3 600px)",
        boxShadow: "0 40px 90px #5a413033, 0 0 0 14px #fff, 0 0 0 16px #ead8c9",
        transform: `translateY(${(1 - s) * 120}px)`,
        ...style,
      }}
    >
      <div
        style={{
          width: SCREEN.width,
          height: SCREEN.height,
          transform: `scale(${SCREEN.scale})`,
          transformOrigin: "top left",
          position: "relative",
        }}
      >
        {children}
      </div>
    </div>
  )
}

/** A finger tap at logical screen coordinates: a dot that appears, presses and leaves a ripple. */
export function Tap({ x, y, at }: { x: number; y: number; at: number }) {
  const frame = useCurrentFrame()
  const local = frame - at
  if (local < -12 || local > 24) return null
  const appear = ramp(local, -12, -2)
  const press = local >= 0 && local < 6 ? 0.82 : 1
  const ripple = ramp(local, 0, 18)
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - 24,
          top: y - 24,
          width: 48,
          height: 48,
          borderRadius: "50%",
          border: `3px solid ${color.primary}`,
          opacity: local >= 0 ? 1 - ripple : 0,
          transform: `scale(${0.6 + ripple * 1.2})`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: x - 15,
          top: y - 15,
          width: 30,
          height: 30,
          borderRadius: "50%",
          background: "#2d2d2d55",
          boxShadow: "0 0 0 3px #ffffffaa",
          opacity: appear * (local > 14 ? ramp(local, 14, 24, [1, 0]) : 1),
          transform: `scale(${press})`,
          pointerEvents: "none",
        }}
      />
    </>
  )
}

/** Header strip like the app's: leaf mark and the brand name. */
export function AppHeader({ title = "BakiniRecepti" }: { title?: string }) {
  return (
    <div
      style={{
        height: 56,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 18px",
        borderBottom: `1px solid ${color.border}`,
        background: "#fffdf9",
        fontFamily: "Lora, serif",
        fontWeight: 700,
        fontSize: 20,
        color: "#355f58",
      }}
    >
      <LeafMark size={24} />
      {title}
    </div>
  )
}

/** Centered "AI is working" state with a turning ring. */
export function Spinner({ icon, text }: { icon: ReactNode; text: string }) {
  const frame = useCurrentFrame()
  return (
    <div style={{ display: "grid", placeItems: "center", height: 500 }}>
      <div style={{ textAlign: "center", color: color.secondaryDark, fontWeight: 800, fontSize: 18 }}>
        <div
          style={{
            width: 58,
            height: 58,
            margin: "0 auto 16px",
            borderRadius: "50%",
            border: `5px solid ${color.mint}`,
            borderTopColor: color.secondary,
            transform: `rotate(${frame * 14}deg)`,
          }}
        />
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          {icon} {text}
        </span>
      </div>
    </div>
  )
}

export function LeafMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color.secondary} strokeWidth={2}>
      <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15Z" fill="#e3f0ec" strokeLinejoin="round" />
      <path d="M5 19c3-4 6-7 10-10" strokeLinecap="round" />
    </svg>
  )
}

/** A small illustrated plate as a data URI, so recipe cards have warm, varied "photos". */
export function foodArt(hue: number, garnish: number) {
  const bg = `hsl(${hue} 60% 88%)`
  const food = `hsl(${hue} 55% 58%)`
  const accent = `hsl(${(hue + 100) % 360} 40% 50%)`
  const dots = Array.from({ length: garnish }, (_, i) => {
    const a = (i / garnish) * Math.PI * 2
    return `<circle cx="${160 + Math.cos(a) * 34}" cy="${100 + Math.sin(a) * 22}" r="7" fill="${accent}"/>`
  }).join("")
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="${bg}"/><ellipse cx="160" cy="108" rx="96" ry="66" fill="#00000012"/><ellipse cx="160" cy="100" rx="92" ry="62" fill="#fff"/><ellipse cx="160" cy="100" rx="66" ry="42" fill="${food}"/>${dots}</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
