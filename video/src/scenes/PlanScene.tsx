import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import { AppHeader, Caption, color, Phone, ramp, Tap } from "../common"

const DAYS: [string, string | null][] = [
  ["Ponedeljak", "Sarma"],
  ["Utorak", "Pasulj prebranac"],
  ["Sreda", "Palačinke"],
  ["Četvrtak", "Supa od paradajza"],
  ["Petak", "Gibanica"],
  ["Subota", null],
  ["Nedelja", null],
]

const ITEMS: [string, string, boolean][] = [
  ["Kiseli kupus", "1 glavica", false],
  ["Mleveno meso", "500 g", false],
  ["Pasulj", "500 g", false],
  ["Brašno", "1 kg", true],
  ["Mleko", "1 l", false],
  ["Jaja", "6 kom", true],
  ["Paradajz", "1 kg", false],
  ["Sir", "300 g", false],
]

const LIST_TAP = 76
const SWITCH = 86
const PANTRY_AT = 128

export default function PlanScene() {
  const frame = useCurrentFrame()
  const swap = ramp(frame, SWITCH, SWITCH + 12)
  return (
    <>
      <Caption text="Plan za nedelju, a na spisku samo ono što fali" />
      <Phone>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${-swap * 400}px)` }}>
          <AppHeader title="Jelovnik" />
          <div style={{ padding: "10px 16px" }}>
            {DAYS.map(([day, meal], i) => {
              const drop = ramp(frame, 8 + i * 7, 18 + i * 7)
              return (
                <div
                  key={day}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    height: 54,
                    borderBottom: `1px solid ${color.border}`,
                  }}
                >
                  <span style={{ fontWeight: 800, fontSize: 15, width: 100 }}>{day}</span>
                  {meal ? (
                    <span
                      style={{
                        padding: "6px 12px",
                        borderRadius: 20,
                        background: "#fdf0e9",
                        color: "#995133",
                        fontWeight: 700,
                        fontSize: 14,
                        opacity: drop,
                        transform: `translateY(${(1 - drop) * -26}px) scale(${0.85 + drop * 0.15})`,
                      }}
                    >
                      {meal}
                    </span>
                  ) : (
                    <span style={{ color: "#b3aca5", fontSize: 14 }}>+ dodaj jelo</span>
                  )}
                </div>
              )
            })}
          </div>
          <div
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: 22,
              minHeight: 48,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 10,
              background: color.primary,
              color: "#fff",
              fontWeight: 800,
              boxShadow: "0 5px 12px #e88d6740",
              transform: `scale(${frame >= LIST_TAP && frame < LIST_TAP + 5 ? 0.96 : 1})`,
            }}
          >
            <Icon name="basket" size={20} /> Sve na spisak za kupovinu
          </div>
        </div>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${(1 - swap) * 400}px)` }}>
          <AppHeader title="Spisak za kupovinu" />
          <div style={{ padding: "10px 16px" }}>
            {ITEMS.map(([name, amount, inPantry], i) => {
              const shown = ramp(frame, SWITCH + 8 + i * 4, SWITCH + 16 + i * 4)
              const strike = inPantry ? ramp(frame, PANTRY_AT + i * 3, PANTRY_AT + 10 + i * 3) : 0
              return (
                <div
                  key={name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    height: 52,
                    borderBottom: `1px solid ${color.border}`,
                    opacity: shown * (1 - strike * 0.45),
                    transform: `translateX(${(1 - shown) * 30}px)`,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      display: "grid",
                      placeItems: "center",
                      border: `2px solid ${strike > 0.5 ? color.secondary : color.border}`,
                      background: strike > 0.5 ? color.secondary : "#fff",
                      color: "#fff",
                    }}
                  >
                    {strike > 0.5 && <Icon name="check" size={14} />}
                  </span>
                  <span style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>
                    <span style={{ position: "relative" }}>
                      {name}
                      <span
                        style={{
                          position: "absolute",
                          left: 0,
                          top: "52%",
                          height: 2,
                          width: `${strike * 100}%`,
                          background: color.text,
                        }}
                      />
                    </span>
                  </span>
                  {strike > 0.5 ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "3px 9px",
                        borderRadius: 12,
                        background: color.mint,
                        color: color.secondaryDark,
                        fontWeight: 800,
                        fontSize: 12,
                      }}
                    >
                      <Icon name="home" size={13} /> u ostavi
                    </span>
                  ) : (
                    <span style={{ color: color.muted, fontSize: 14 }}>{amount}</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <Tap x={200} y={594} at={LIST_TAP} />
      </Phone>
    </>
  )
}
