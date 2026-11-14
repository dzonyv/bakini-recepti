import { color, LeafMark, useSpring } from "../common"

export default function OutroScene() {
  const mark = useSpring(0, 12)
  const text = useSpring(8, 16)
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
      <div>
        <div style={{ transform: `scale(${mark})`, marginBottom: 40 }}>
          <LeafMark size={200} />
        </div>
        <div
          style={{
            fontFamily: "Lora, serif",
            fontWeight: 700,
            fontSize: 104,
            color: "#355f58",
            opacity: text,
          }}
        >
          BakiniRecepti
        </div>
        <div
          style={{
            marginTop: 24,
            fontFamily: "Lora, serif",
            fontStyle: "italic",
            fontWeight: 500,
            fontSize: 64,
            color: color.primaryDark,
            opacity: text,
            transform: `translateY(${(1 - text) * 30}px)`,
          }}
        >
          Kuvajmo kao baka
        </div>
      </div>
    </div>
  )
}
