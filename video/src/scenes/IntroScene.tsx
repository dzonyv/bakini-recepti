import { color, LeafMark, useSpring } from "../common"

export default function IntroScene() {
  const mark = useSpring(0, 10)
  const name = useSpring(10, 16)
  const line = useSpring(22, 16)
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 260,
            height: 260,
            margin: "0 auto 56px",
            borderRadius: "50%",
            background: "#fff",
            display: "grid",
            placeItems: "center",
            boxShadow: "0 30px 70px #5a41302b",
            transform: `scale(${mark}) rotate(${(1 - mark) * -25}deg)`,
          }}
        >
          <LeafMark size={150} />
        </div>
        <div
          style={{
            fontFamily: "Lora, serif",
            fontWeight: 700,
            fontSize: 112,
            letterSpacing: "-0.02em",
            color: "#355f58",
            opacity: name,
            transform: `translateY(${(1 - name) * 40}px)`,
          }}
        >
          BakiniRecepti
        </div>
        <div
          style={{
            marginTop: 28,
            fontSize: 52,
            fontWeight: 700,
            color: color.muted,
            lineHeight: 1.35,
            opacity: line,
            transform: `translateY(${(1 - line) * 30}px)`,
          }}
        >
          Recepti iz bakine sveske,
          <br />
          sada u telefonu cele porodice
        </div>
      </div>
    </div>
  )
}
