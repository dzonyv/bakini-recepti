import { loadFont as loadLora } from "@remotion/google-fonts/Lora"
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito"
import { AbsoluteFill, Series } from "remotion"

import "../../src/index.css"
import { Scene } from "./common"
import CookingScene from "./scenes/CookingScene"
import DictationScene from "./scenes/DictationScene"
import IntroScene from "./scenes/IntroScene"
import KitchenScene from "./scenes/KitchenScene"
import OutroScene from "./scenes/OutroScene"
import PhotoScene from "./scenes/PhotoScene"
import PlanScene from "./scenes/PlanScene"

loadNunito("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin", "latin-ext"] })
loadLora("normal", { weights: ["600", "700"], subsets: ["latin", "latin-ext"] })
loadLora("italic", { weights: ["500"], subsets: ["latin", "latin-ext"] })

export const FPS = 30

/** Scene order and length in frames; the whole video stays under 40 seconds. */
const SCENES = [
  { component: IntroScene, frames: 105 },
  { component: KitchenScene, frames: 165 },
  { component: PhotoScene, frames: 180 },
  { component: DictationScene, frames: 240 },
  { component: CookingScene, frames: 195 },
  { component: PlanScene, frames: 180 },
  { component: OutroScene, frames: 105 },
]

export const DEMO_FRAMES = SCENES.reduce((sum, scene) => sum + scene.frames, 0)

export default function Demo() {
  return (
    <AbsoluteFill
      style={{
        fontFamily: "Nunito, sans-serif",
        color: "#2D2D2D",
        background:
          "radial-gradient(circle at 88% 8%, #f8d9c8 0, transparent 30%), radial-gradient(circle at 6% 92%, #dcebe6 0, transparent 32%), linear-gradient(160deg, #f9efe6, #fdf8f3 55%, #f6ede2)",
      }}
    >
      <Series>
        {SCENES.map(({ component: Component, frames }, index) => (
          <Series.Sequence key={index} durationInFrames={frames}>
            <Scene duration={frames}>
              <Component />
            </Scene>
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  )
}
