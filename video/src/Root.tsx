import { Composition } from "remotion"

import Demo, { DEMO_FRAMES, FPS } from "./Demo"

export default function Root() {
  return <Composition id="Demo" component={Demo} durationInFrames={DEMO_FRAMES} fps={FPS} width={1080} height={1920} />
}
