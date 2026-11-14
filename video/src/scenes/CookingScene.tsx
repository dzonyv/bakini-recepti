import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import { Caption, color, Phone, ramp, Tap } from "../common"

const CHIP_TAP = 48
const TIMER_FROM = 54

function clock(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

export default function CookingScene() {
  const frame = useCurrentFrame()
  const running = frame >= TIMER_FROM
  const slide = ramp(frame, TIMER_FROM, TIMER_FROM + 12)
  // The countdown runs a little faster than real time so the ticking is easy to see.
  const left = 30 * 60 - Math.max(0, Math.floor((frame - TIMER_FROM - 8) / 12))
  const progress = (30 * 60 - left) / (30 * 60)
  const ring = 2 * Math.PI * 34
  return (
    <>
      <Caption text="Tajmer pokrećete dodirom na vreme u koraku" />
      <Phone style={{ background: "#fffaf4" }}>
        <div
          style={{
            height: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 18px",
            borderBottom: `1px solid ${color.border}`,
            fontWeight: 800,
            color: color.secondaryDark,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Icon name="chef" size={20} /> Režim kuvanja
          </span>
          <span style={{ color: color.muted, fontWeight: 700 }}>Palačinke</span>
        </div>
        <div style={{ padding: "26px 24px" }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  background: i <= 1 ? color.primary : color.border,
                }}
              />
            ))}
          </div>
          <div style={{ color: color.secondaryDark, fontWeight: 800, fontSize: 14, letterSpacing: ".08em" }}>
            KORAK 2 OD 3
          </div>
          <div style={{ fontFamily: "Lora, serif", fontWeight: 600, fontSize: 30, lineHeight: 1.35, marginTop: 10 }}>
            Ostavite smesu da odmori{" "}
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "0 10px",
                borderRadius: 10,
                fontFamily: "Nunito, sans-serif",
                fontWeight: 800,
                fontSize: 24,
                color: running ? "#fff" : "#995133",
                background: running ? color.primary : "#fdf0e9",
                border: `2px solid ${color.primary}`,
              }}
            >
              <Icon name="clock" size={20} /> 30 min
            </span>
            , pa pecite tanke palačinke.
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            bottom: 26,
            padding: 18,
            borderRadius: 18,
            background: "#fff",
            border: `1px solid ${color.border}`,
            boxShadow: "0 14px 34px #4f38271f",
            display: "flex",
            alignItems: "center",
            gap: 18,
            opacity: slide,
            transform: `translateY(${(1 - slide) * 160}px)`,
          }}
        >
          <svg width={80} height={80} viewBox="0 0 80 80">
            <circle cx={40} cy={40} r={34} fill="none" stroke={color.mint} strokeWidth={8} />
            <circle
              cx={40}
              cy={40}
              r={34}
              fill="none"
              stroke={color.secondary}
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={ring}
              strokeDashoffset={ring * progress}
              transform="rotate(-90 40 40)"
            />
          </svg>
          <div>
            <div style={{ color: color.muted, fontWeight: 700, fontSize: 14 }}>Odmor smese</div>
            <div style={{ fontWeight: 800, fontSize: 40, fontVariantNumeric: "tabular-nums", color: color.text }}>
              {clock(left)}
            </div>
          </div>
        </div>
        <Tap x={206} y={203} at={CHIP_TAP} />
      </Phone>
    </>
  )
}
