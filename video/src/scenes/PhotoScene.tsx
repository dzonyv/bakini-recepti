import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import { AppHeader, Caption, Phone, ramp, Spinner, Tap } from "../common"
import { FilledForm } from "./form"

const NOTE = ["Vanilice", "250 g masti", "500 g brašna", "150 g šećera", "1 kesica vanilin šećera", "pekmez od kajsija"]

/** Viewfinder corners: [left, top, isRight, isBottom]. */
const CORNERS: [number, number, number, number][] = [
  [36, 60, 0, 0],
  [364, 60, 1, 0],
  [36, 484, 0, 1],
  [364, 484, 1, 1],
]

export default function PhotoScene() {
  const frame = useCurrentFrame()
  const shot = 46
  const flash = frame >= shot && frame < shot + 10 ? ramp(frame, shot, shot + 10, [0.9, 0]) : 0
  const toForm = ramp(frame, 62, 76)
  const reading = frame < 98
  const inset = ramp(frame, 8, 30, [18, 0])
  return (
    <>
      <Caption text="Slikajte stranicu iz sveske, a AI prepiše recept" />
      <Phone>
        {/* Camera view of a notebook page. */}
        <div style={{ position: "absolute", inset: 0, background: "#2d2a27", opacity: 1 - toForm }}>
          <div
            style={{
              position: "absolute",
              left: 46,
              top: 70,
              width: 308,
              height: 400,
              background: "repeating-linear-gradient(180deg, #fffaf0 0 33px, #c9d8e8 33px 34px)",
              borderRadius: 6,
              transform: `rotate(-3deg) scale(${1 + ramp(frame, 0, 40) * 0.04})`,
              boxShadow: "0 18px 40px #0007",
              padding: "34px 26px",
              fontFamily: "Lora, serif",
              fontStyle: "italic",
              color: "#27407a",
            }}
          >
            {NOTE.map((line, i) => (
              <div key={line} style={{ height: 34, fontSize: i === 0 ? 26 : 19, fontWeight: i === 0 ? 700 : 500 }}>
                {line}
              </div>
            ))}
          </div>
          {CORNERS.map(([x, y, right, bottom]) => (
            <div
              key={`${x}-${y}`}
              style={{
                position: "absolute",
                left: x - right * 34 + (right ? -inset : inset),
                top: y - bottom * 34 + (bottom ? -inset : inset),
                width: 34,
                height: 34,
                borderColor: "#fff",
                borderStyle: "solid",
                borderWidth: `${bottom ? 0 : 4}px ${right ? 4 : 0}px ${bottom ? 4 : 0}px ${right ? 0 : 4}px`,
              }}
            />
          ))}
          <div
            style={{
              position: "absolute",
              left: 168,
              top: 540,
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "#fff",
              boxShadow: "0 0 0 5px #ffffff55",
              transform: `scale(${frame >= shot && frame < shot + 5 ? 0.88 : 1})`,
            }}
          />
          <Tap x={200} y={572} at={shot} />
          <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash }} />
        </div>
        {/* The recipe form the AI filled in. */}
        <div style={{ position: "absolute", inset: 0, opacity: toForm }}>
          <AppHeader title="Novi recept" />
          {reading ? (
            <Spinner icon={<Icon name="camera" size={20} />} text="AI čita fotografiju…" />
          ) : (
            <FilledForm
              start={98}
              title="Vanilice"
              category="Kolači"
              ingredients={[
                "250 g masti",
                "500 g brašna",
                "150 g šećera",
                "1 kesica vanilin šećera",
                "pekmez od kajsija",
              ]}
              steps={["Umesiti testo od masti, brašna i šećera.", "Vaditi modlom, peći pa spajati pekmezom."]}
            />
          )}
        </div>
      </Phone>
    </>
  )
}
