import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import { color, ramp } from "../common"

function Field({ label, value, at }: { label: string; value: string; at: number }) {
  const frame = useCurrentFrame()
  const shown = ramp(frame, at, at + 6)
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{label}</div>
      <div
        style={{
          height: 38,
          display: "flex",
          alignItems: "center",
          padding: "0 12px",
          borderRadius: 10,
          border: `1.5px solid ${shown > 0.5 ? color.secondary : color.border}`,
          background: shown > 0.5 ? "#f6fbf9" : "#fff",
          fontSize: 15,
        }}
      >
        <span style={{ opacity: shown, transform: `translateX(${(1 - shown) * 10}px)` }}>{value}</span>
      </div>
    </div>
  )
}

/** The recipe form with fields appearing one by one from `start`, as when the AI fills it in. */
export function FilledForm({
  start,
  title,
  category,
  ingredients,
  steps,
}: {
  start: number
  title: string
  category: string
  ingredients: string[]
  steps: string[]
}) {
  const frame = useCurrentFrame()
  const ingredientsAt = start + 10
  const stepsAt = ingredientsAt + ingredients.length * 5 + 4
  const done = stepsAt + steps.length * 6 + 6
  return (
    <div style={{ padding: "14px 18px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 10 }}>
        <Field label="Naziv" value={title} at={start} />
        <Field label="Kategorija" value={category} at={start + 4} />
      </div>
      <div style={{ fontWeight: 700, fontSize: 13, margin: "2px 0 6px" }}>Sastojci</div>
      {ingredients.map((item, i) => {
        const shown = ramp(frame, ingredientsAt + i * 5, ingredientsAt + i * 5 + 6)
        return (
          <div
            key={item}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 10px",
              marginBottom: 5,
              borderRadius: 8,
              background: "#fff",
              border: `1px solid ${color.border}`,
              fontSize: 14,
              opacity: shown,
              transform: `translateY(${(1 - shown) * 8}px)`,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: 3, background: color.primary }} />
            {item}
          </div>
        )
      })}
      <div style={{ fontWeight: 700, fontSize: 13, margin: "10px 0 6px" }}>Koraci</div>
      {steps.map((step, i) => {
        const shown = ramp(frame, stepsAt + i * 6, stepsAt + i * 6 + 6)
        return (
          <div key={step} style={{ display: "flex", gap: 8, fontSize: 14, marginBottom: 6, opacity: shown }}>
            <strong style={{ color: color.secondaryDark }}>{i + 1}.</strong>
            {step}
          </div>
        )
      })}
      <div
        style={{
          marginTop: 10,
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 12px",
          borderRadius: 20,
          background: color.mint,
          color: color.secondaryDark,
          fontWeight: 800,
          fontSize: 13,
          opacity: ramp(frame, done, done + 8),
        }}
      >
        <Icon name="check" size={16} /> Proverite predlog pa sačuvajte
      </div>
    </div>
  )
}
