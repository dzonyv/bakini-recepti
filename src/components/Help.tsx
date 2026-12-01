import { useState } from "react"

import { normalize } from "../../convex/lib/normalize"
import { HELP_TOPICS } from "../help/topics"
import type { Screen } from "../lib/route"
import Icon from "./Icon"

/** "Pomoć": the user guide as topics with numbered steps, searchable and opened one at a time. */
export default function Help({
  isAdmin,
  initialTopic,
  onShow,
}: {
  isAdmin: boolean

  /** A topic to open right away, e.g. from "Šta je novo". */
  initialTopic?: string

  onShow: (screen: Screen) => void
}) {
  const [text, setText] = useState("")

  const [open, setOpen] = useState<string | undefined>(initialTopic)

  const key = normalize(text.trim())

  const topics = HELP_TOPICS.filter(
    (topic) =>
      (isAdmin || !topic.adminOnly) &&
      (!key || normalize(`${topic.title} ${topic.keywords} ${topic.steps.join(" ")}`).includes(key)),
  )

  return (
    <section className="help-page">
      <h1>
        <Icon name="help" size={30} />
        Pomoć
      </h1>
      <p className="muted help-intro">Izaberite temu. Koraci su napisani tačno kako piše na dugmadima.</p>
      <label className="search-field help-search">
        <Icon name="search" size={22} />
        <span className="sr-only">Pretraga uputstva</span>
        <input
          type="search"
          value={text}
          maxLength={100}
          placeholder="npr. tajmer, porcije, spisak"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {topics.length === 0 ? (
        <p className="panel">Nema teme za ovu pretragu. Pokušajte drugom rečju.</p>
      ) : (
        <ul className="help-topics">
          {topics.map((topic) => {
            // While searching every match is open, so the answer is visible right away.
            const expanded = key ? true : open === topic.id
            return (
              <li key={topic.id} className={expanded ? "is-open" : undefined}>
                <h2>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`help-${topic.id}`}
                    onClick={() => setOpen(open === topic.id ? undefined : topic.id)}
                  >
                    <Icon name={topic.icon} size={24} />
                    <span>{topic.title}</span>
                    <Icon name="chevronDown" size={22} />
                  </button>
                </h2>
                {expanded && (
                  <div id={`help-${topic.id}`} className="help-body">
                    <ol>
                      {topic.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    {topic.screen && (
                      <button type="button" className="help-show" onClick={() => onShow(topic.screen!)}>
                        Pokaži mi
                        <Icon name="arrowRight" size={20} />
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
