import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import { AppHeader, Caption, color, Phone, ramp, Spinner, Tap, typed } from "../common"
import { FilledForm } from "./form"

const SPOKEN =
  "Palačinke, za doručak. Dva jajeta, pola litre mleka, dvesta grama brašna i prstohvat soli. Sve izmutiš i pečeš u tiganju."

const START_TAP = 18
const SPEAK_FROM = 28
const STOP_TAP = 130
const SUGGEST_TAP = 144
const FORM_AT = 164

function WaveBars() {
  const frame = useCurrentFrame()
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, height: 18 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            background: "#fff",
            height: 6 + Math.abs(Math.sin(frame / 4 + i * 1.3)) * 12,
          }}
        />
      ))}
    </span>
  )
}

export default function DictationScene() {
  const frame = useCurrentFrame()
  const listening = frame >= START_TAP && frame < STOP_TAP
  const heard = typed(SPOKEN, frame, SPEAK_FROM, 38)
  const thinking = frame >= SUGGEST_TAP + 4 && frame < FORM_AT
  const showForm = frame >= FORM_AT
  const panelUp = ramp(frame, SUGGEST_TAP + 2, SUGGEST_TAP + 12)
  return (
    <>
      <Caption text="Ili izdiktirajte recept, a forma se popuni sama" />
      <Phone>
        <AppHeader title="Novi recept" />
        {showForm ? (
          <div style={{ opacity: ramp(frame, FORM_AT, FORM_AT + 6) }}>
            <FilledForm
              start={FORM_AT + 4}
              title="Palačinke"
              category="Doručak"
              ingredients={["2 jajeta", "500 ml mleka", "200 g brašna", "prstohvat soli"]}
              steps={[
                "Izmutiti jaja, mleko, brašno i so.",
                "Ostaviti smesu da odmori 30 min.",
                "Peći tanke palačinke u tiganju.",
              ]}
            />
          </div>
        ) : thinking ? (
          <Spinner icon={<Icon name="mic" size={20} />} text="AI analizira…" />
        ) : (
          <div style={{ padding: 18, opacity: 1 - panelUp, transform: `translateY(${-panelUp * 30}px)` }}>
            <div
              style={{
                border: `1px solid ${color.border}`,
                borderRadius: 16,
                background: "#fff",
                padding: 18,
                boxShadow: "0 5px 20px #4f38270a",
              }}
            >
              <div style={{ fontFamily: "Lora, serif", fontWeight: 700, fontSize: 20, marginBottom: 6 }}>
                AI pomoćnik
              </div>
              <div style={{ color: color.muted, fontSize: 14, lineHeight: 1.5, marginBottom: 14 }}>
                Navedite naziv, sastojke sa količinama i korake.
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  minHeight: 40,
                  padding: "8px 14px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: 15,
                  color: listening ? "#fff" : color.secondaryDark,
                  background: listening ? "#c0553a" : color.mint,
                  boxShadow: listening ? `0 0 0 ${4 + Math.sin(frame / 5) * 3}px #c0553a33` : "none",
                }}
              >
                <Icon name="mic" size={18} />
                {listening ? "Završi diktiranje" : "Diktiraj ceo recept"}
                {listening && <WaveBars />}
              </div>
              <div
                style={{
                  marginTop: 14,
                  minHeight: 150,
                  padding: 12,
                  borderRadius: 10,
                  border: `1.5px solid ${listening ? color.secondary : color.border}`,
                  background: "#fffdf9",
                  fontSize: 16,
                  lineHeight: 1.55,
                }}
              >
                {heard || (
                  <span style={{ color: "#9a948e" }}>Na primer: Posni pasulj je glavno jelo za četiri osobe…</span>
                )}
                {listening && heard && <span style={{ opacity: frame % 20 < 10 ? 1 : 0 }}>|</span>}
              </div>
              <div
                style={{
                  marginTop: 14,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  minHeight: 44,
                  borderRadius: 10,
                  fontWeight: 700,
                  color: "#fff",
                  background: color.primary,
                  boxShadow: "0 5px 12px #e88d6740",
                  opacity: frame >= STOP_TAP ? 1 : 0.45,
                }}
              >
                Napravi predlog
              </div>
            </div>
          </div>
        )}
        <Tap x={130} y={188} at={START_TAP} />
        <Tap x={130} y={188} at={STOP_TAP} />
        <Tap x={200} y={408} at={SUGGEST_TAP} />
      </Phone>
    </>
  )
}
