import type { Screen } from "../../lib/route"
import { useConfirm } from "../ConfirmDialog"
import Icon, { type IconName } from "../Icon"
import { greeting } from "../RecipeList"

const CHOICES: {
  screen: Screen

  icon: IconName

  label: string
}[] = [
  { screen: { kind: "favorites" }, icon: "heart", label: "Moji omiljeni" },
  { screen: { kind: "search" }, icon: "search", label: "Nađi recept" },
  { screen: { kind: "categories" }, icon: "book", label: "Svi recepti" },
]

/** Simple mode's start screen: a few large choices and a quiet way back to the full app. */
export default function SimpleHome({
  name,
  onShow,
  onFullApp,
}: {
  name: string

  onShow: (screen: Screen) => void

  onFullApp: () => void
}) {
  const confirm = useConfirm()

  async function leave() {
    if (
      await confirm({
        title: "Preći na običan prikaz?",
        message: "Videćete sve mogućnosti aplikacije. Jednostavan prikaz ponovo uključujete u „Nalog”.",
        confirmLabel: "Da, običan prikaz",
        cancelLabel: "Ostani ovde",
      })
    )
      onFullApp()
  }

  return (
    <section className="simple-home">
      <h1>
        {greeting()}, {name}
      </h1>
      <div className="simple-choices">
        {CHOICES.map((choice) => (
          <button key={choice.label} type="button" className="simple-choice" onClick={() => onShow(choice.screen)}>
            <Icon name={choice.icon} size={32} />
            {choice.label}
          </button>
        ))}
        <button type="button" className="simple-choice primary" onClick={() => onShow({ kind: "new" })}>
          <Icon name="plus" size={32} />
          Dodaj recept
        </button>
      </div>
      <div className="simple-home-links">
        <button type="button" className="link-button" onClick={() => onShow({ kind: "account" })}>
          <Icon name="user" size={22} />
          Nalog i pomoć
        </button>
        <button type="button" className="link-button" onClick={() => void leave()}>
          <Icon name="refresh" size={22} />
          Običan prikaz
        </button>
      </div>
    </section>
  )
}
