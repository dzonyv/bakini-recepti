import Icon from "./Icon"
import MealPlan from "./MealPlan"
import Pantry from "./Pantry"
import ShoppingList from "./ShoppingList"

export type KitchenTab = "shopping" | "menu" | "pantry"

const TABS: {
  value: KitchenTab
  label: string
}[] = [
  { value: "shopping", label: "Spisak" },
  { value: "menu", label: "Jelovnik" },
  { value: "pantry", label: "Ostava" },
]

/** Everything around shopping in one place: the shopping list, the weekly menu and the pantry. */
export default function Kitchen({
  tab,
  onTab,
  onOpen,
}: {
  tab: KitchenTab

  onTab: (tab: KitchenTab) => void

  onOpen: (id: string) => void
}) {
  function moveFocus(index: number) {
    const next = TABS[(index + TABS.length) % TABS.length]
    onTab(next.value)
    document.getElementById(`kitchen-tab-${next.value}`)?.focus()
  }

  return (
    <section className="kitchen-page">
      <h1>
        <Icon name="home" size={28} />
        Kuhinja
      </h1>
      <div className="admin-tabs kitchen-tabs" role="tablist" aria-label="Delovi kuhinje">
        {TABS.map((item, index) => (
          <button
            key={item.value}
            id={`kitchen-tab-${item.value}`}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            aria-controls="kitchen-panel"
            tabIndex={tab === item.value ? 0 : -1}
            onClick={() => onTab(item.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") moveFocus(index + 1)
              if (event.key === "ArrowLeft") moveFocus(index - 1)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div id="kitchen-panel" role="tabpanel" aria-labelledby={`kitchen-tab-${tab}`}>
        {tab === "shopping" && <ShoppingList />}
        {tab === "menu" && <MealPlan onOpen={onOpen} />}
        {tab === "pantry" && <Pantry onOpen={onOpen} />}
      </div>
    </section>
  )
}
