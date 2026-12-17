/** "1 sastojak", "2 sastojka", "5 sastojaka", "21 sastojak". */
function ingredientCount(count: number) {
  const ones = count % 10
  const teen = count % 100 >= 11 && count % 100 <= 14
  return `${count} ${!teen && ones === 1 ? "sastojak" : !teen && ones >= 2 && ones <= 4 ? "sastojka" : "sastojaka"}`
}

/** After "iz": "1 recepta", "2 recepta", "5 recepata". */
function fromRecipes(count: number) {
  const ones = count % 10
  const teen = count % 100 >= 11 && count % 100 <= 14
  return `${count} ${!teen && ones >= 1 && ones <= 4 ? "recepta" : "recepata"}`
}

/** What went on the shopping list from one recipe, or from a week's menu when `recipes` is given. */
export function shoppingAddedMessage({
  added,
  recipes,
  skipped,
}: {
  added: number
  recipes?: number
  skipped: string[]
}) {
  return (
    `Dodato na spisak za kupovinu: ${ingredientCount(added)}` +
    (recipes === undefined ? "." : ` iz ${fromRecipes(recipes)}.`) +
    (skipped.length ? ` Preskočeno jer je u ostavi: ${skipped.join(", ")}.` : "")
  )
}
