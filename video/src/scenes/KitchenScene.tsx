import { useCurrentFrame } from "remotion"

import Icon from "../../../src/components/Icon"
import RecipeCard from "../../../src/components/RecipeCard"
import { AppHeader, Caption, color, foodArt, Phone, Tap, typed } from "../common"

type Difficulty = "EASY" | "MEDIUM" | "HARD"

const RECIPES: {
  title: string
  category: string
  time: number
  servings: number
  difficulty: Difficulty
  hue: number
}[] = [
  { title: "Vanilice", category: "Kolači", time: 60, servings: 40, difficulty: "MEDIUM", hue: 38 },
  { title: "Gibanica", category: "Pite", time: 75, servings: 8, difficulty: "MEDIUM", hue: 45 },
  { title: "Supa od paradajza", category: "Supe", time: 35, servings: 4, difficulty: "EASY", hue: 8 },
  { title: "Sarma", category: "Glavna jela", time: 180, servings: 6, difficulty: "HARD", hue: 95 },
  { title: "Pasulj prebranac", category: "Glavna jela", time: 120, servings: 6, difficulty: "MEDIUM", hue: 22 },
  { title: "Krofne", category: "Kolači", time: 90, servings: 20, difficulty: "MEDIUM", hue: 30 },
]

const QUERY = "sarma"
const TYPE_START = 62
// Two rows fill the screen; the third row starts just below it, as if the list continues.
const CARD = { width: 180, height: 236, gap: 16, top: 128 }

/** The app's card is sized for a wider screen; in the two-column phone view it gets a little air. */
const COMPACT_CARD = `
.video-card .recipe-photo { aspect-ratio: 16 / 9; }
.video-card .heart { width: 34px; height: 34px; min-height: 0; top: 8px; right: 8px; }
.video-card .heart svg { width: 17px; height: 17px; }
.video-card .category-badge { top: 9px; left: 8px; font-size: 11px; padding: 3px 8px; }
.video-card .card-content { min-height: 0; padding: 12px 14px 14px; }
.video-card .recipe-title { font-size: 17px; margin-bottom: 8px; }
.video-card .recipe-meta { gap: 6px 10px; font-size: 13px; }
`

function layout(frame: number) {
  const query = typed(QUERY, frame, TYPE_START, 5)
  const visible = RECIPES.map((recipe) => recipe.title.toLowerCase().includes(query))
  const slots: number[] = []
  let next = 0
  for (const shown of visible) slots.push(shown ? next++ : -1)
  return { query, visible, slots }
}

/** Average a few past frames so cards glide to their new place instead of jumping. */
function smoothed(frame: number, index: number) {
  let x = 0
  let y = 0
  let opacity = 0
  const samples = 8
  for (let k = 0; k < samples; k++) {
    const { visible, slots } = layout(frame - k)
    const slot = slots[index] >= 0 ? slots[index] : index
    x += 14 + (slot % 2) * (CARD.width + CARD.gap)
    y += CARD.top + Math.floor(slot / 2) * (CARD.height + CARD.gap)
    opacity += visible[index] ? 1 : 0
  }
  return { x: x / samples, y: y / samples, opacity: opacity / samples }
}

export default function KitchenScene() {
  const frame = useCurrentFrame()
  const { query } = layout(frame)
  return (
    <>
      <Caption text="Ukucate „sarma” i recept je tu" />
      <Phone>
        <style>{COMPACT_CARD}</style>
        <AppHeader />
        <div style={{ padding: "14px 14px 0" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              height: 44,
              padding: "0 12px",
              borderRadius: 10,
              border: `1.5px solid ${query ? color.secondary : color.border}`,
              background: "#fff",
              fontSize: 16,
            }}
          >
            <Icon name="search" size={19} style={{ color: color.muted }} />
            {query ? (
              <span>
                {query}
                <span style={{ opacity: frame % 20 < 10 ? 1 : 0 }}>|</span>
              </span>
            ) : (
              <span style={{ color: "#9a948e" }}>Potražite recept…</span>
            )}
          </div>
        </div>
        {RECIPES.map((recipe, index) => {
          const enter = Math.min(1, Math.max(0, (frame - 6 - index * 4) / 10))
          const { x, y, opacity } = smoothed(frame, index)
          return (
            <div
              key={recipe.title}
              className="video-card"
              style={{
                position: "absolute",
                left: x,
                top: y + (1 - enter) * 40,
                width: CARD.width,
                height: CARD.height,
                opacity: enter * opacity,
                transform: `scale(${0.9 + 0.1 * opacity})`,
                fontSize: 15,
              }}
            >
              <RecipeCard
                recipe={{
                  title: recipe.title,
                  imageUrl: foodArt(recipe.hue, 5 + (index % 3)),
                  prepTimeMinutes: recipe.time,
                  servings: recipe.servings,
                  difficulty: recipe.difficulty,
                  category: { name: recipe.category },
                  isFavorite: recipe.title === "Sarma",
                }}
                onOpen={() => undefined}
                onFavorite={() => undefined}
              />
            </div>
          )
        })}
        <Tap x={104} y={250} at={136} />
      </Phone>
    </>
  )
}
