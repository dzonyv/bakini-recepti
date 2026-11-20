import type { Screen } from "../../lib/route"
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

/**
 * Simple mode's start screen: four large choices and, quieter below them, the account. The way
 * back to the full app is only the "Jednostavan prikaz" switch there, so it is not left by mistake.
 */
export default function SimpleHome({ name, onShow }: { name: string; onShow: (screen: Screen) => void }) {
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
      <button
        type="button"
        className="simple-more-row"
        aria-labelledby="simple-account-label"
        aria-describedby="simple-account-note"
        onClick={() => onShow({ kind: "account" })}
      >
        <span className="simple-more-icon" aria-hidden="true">
          <Icon name="user" size={24} />
        </span>
        <span className="simple-more-text">
          <span id="simple-account-label">Nalog i pomoć</span>
          <span id="simple-account-note" className="simple-more-note">
            Ime, veličina slova, prikaz i uputstvo
          </span>
        </span>
        <Icon name="arrowRight" size={22} />
      </button>
    </section>
  )
}
