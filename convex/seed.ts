import type { Id } from "./_generated/dataModel"
import { internalMutation } from "./_generated/server"

// Initial shared catalog and demo content, carried over from Flyway V5, V7 and V10.
// Idempotent: existing rows are kept, so it is safe to run on every deploy:
// `npx convex run seed:run`.

const CATEGORIES = [
  ["Glavno jelo", "glavno-jelo", 10],
  ["Supe i čorbe", "supe-i-corbe", 20],
  ["Pecivo", "pecivo", 30],
  ["Deserti", "deserti", 40],
  ["Salate", "salate", 50],
  ["Doručak", "dorucak", 60],
] as const

const INGREDIENTS = [
  ["So", "so"],
  ["Biber", "biber"],
  ["Ulje", "ulje"],
  ["Voda", "voda"],
  ["Brašno", "brasno"],
  ["Šećer", "secer"],
  ["Jaja", "jaja"],
  ["Mleko", "mleko"],
  ["Puter", "puter"],
  ["Kisela pavlaka", "kisela-pavlaka"],
  ["Beli sir", "beli-sir"],
  ["Crni luk", "crni-luk"],
  ["Beli luk", "beli-luk"],
  ["Šargarepa", "sargarepa"],
  ["Krompir", "krompir"],
  ["Celer", "celer"],
  ["Grašak", "grasak"],
  ["Peršun", "persun"],
  ["Paradajz", "paradajz"],
  ["Paprika", "paprika"],
  ["Pasulj", "pasulj"],
  ["Pirinač", "pirinac"],
  ["Piletina", "piletina"],
  ["Mleveno meso", "mleveno-meso"],
  ["Suvo meso", "suvo-meso"],
  ["Jabuke", "jabuke"],
  ["Cimet", "cimet"],
  ["Aleva paprika", "aleva-paprika"],
  ["Lovorov list", "lovorov-list"],
  ["Prašak za pecivo", "prasak-za-pecivo"],
  ["Kore za pitu", "kore-za-pitu"],
  ["Rezanci", "rezanci"],
] as const

type Line = [ingredientKey: string, quantity: number, unit: string]

const DEMO_RECIPES: {
  title: string
  image: string
  categorySlug: string
  description: string
  prepTimeMinutes: number
  servings: number
  difficulty: "EASY" | "MEDIUM" | "HARD"
  ingredients: Line[]
  steps: string[]
}[] = [
  {
    title: "Prebranac iz rerne",
    image: "prebranac",
    categorySlug: "glavno-jelo",
    description: "Zapečeni pasulj sa obiljem crnog luka i alevom paprikom.",
    prepTimeMinutes: 150,
    servings: 6,
    difficulty: "EASY",
    ingredients: [
      ["pasulj", 500, "g"],
      ["crni-luk", 600, "g"],
      ["ulje", 80, "ml"],
      ["aleva-paprika", 2, "kašičice"],
      ["lovorov-list", 2, "lista"],
      ["so", 1, "kašičica"],
      ["biber", 0.5, "kašičice"],
      ["voda", 1, "l"],
    ],
    steps: [
      "Pasulj potopite preko noći, prospite vodu i skuvajte ga u svežoj vodi dok ne omekša. Sačuvajte malo vode od kuvanja.",
      "Crni luk isecite na rebarca i polako pržite na ulju dok ne postane mekan i zlatan. Dodajte alevu papriku, so i biber.",
      "U vatrostalnu posudu ređajte pasulj i luk. Dodajte lovor i toliko vode od kuvanja da pasulj bude vlažan.",
      "Pecite oko 45 minuta na 200 °C, dok površina ne porumeni. Poslužite toplo.",
    ],
  },
  {
    title: "Pita sa jabukama i cimetom",
    image: "pita-sa-jabukama",
    categorySlug: "deserti",
    description: "Hrskave kore sa sočnim jabukama, cimetom i malo šećera.",
    prepTimeMinutes: 65,
    servings: 8,
    difficulty: "EASY",
    ingredients: [
      ["kore-za-pitu", 500, "g"],
      ["jabuke", 1000, "g"],
      ["secer", 120, "g"],
      ["cimet", 2, "kašičice"],
      ["ulje", 80, "ml"],
    ],
    steps: [
      "Jabuke oljuštite, krupno izrendajte i pomešajte sa šećerom i cimetom.",
      "Svaku koru blago premažite uljem, rasporedite fil od jabuka i uvijte u rolat.",
      "Rolajte poređajte u podmazan pleh i premažite preostalim uljem.",
      "Pecite 35–40 minuta na 190 °C, dok pita ne porumeni. Ohladite pre sečenja.",
    ],
  },
  {
    title: "Punjene paprike u paradajz sosu",
    image: "punjene-paprike",
    categorySlug: "glavno-jelo",
    description: "Paprika punjena mesom i pirinčem, kuvana u domaćem paradajz sosu.",
    prepTimeMinutes: 100,
    servings: 6,
    difficulty: "MEDIUM",
    ingredients: [
      ["paprika", 8, "komada"],
      ["mleveno-meso", 500, "g"],
      ["pirinac", 150, "g"],
      ["crni-luk", 1, "glavica"],
      ["paradajz", 500, "g"],
      ["ulje", 40, "ml"],
      ["so", 1, "kašičica"],
      ["biber", 0.5, "kašičice"],
      ["voda", 500, "ml"],
    ],
    steps: [
      "Paprikama odsecite vrhove i uklonite semenke. Pirinač operite, a crni luk sitno iseckajte.",
      "Na malo ulja omekšajte luk, pa pomešajte sa mlevenim mesom, pirinčem, solju i biberom.",
      "Napunite paprike do tri četvrtine i složite ih uspravno u šerpu. Dodajte usitnjen paradajz i vodu.",
      "Kuvajte poklopljeno na tihoj vatri oko 70 minuta, dok pirinač i meso ne budu sasvim kuvani.",
    ],
  },
]

const DEMO_OWNER_TOKEN = "seed:demo-recipes"

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const categoryIds = new Map<string, Id<"categories">>()
    for (const [name, slug, displayOrder] of CATEGORIES) {
      const existing = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique()
      categoryIds.set(
        slug,
        existing?._id ?? (await ctx.db.insert("categories", { name, slug, displayOrder, active: true })),
      )
    }

    const ingredientIds = new Map<string, Id<"ingredients">>()
    for (const [name, normalizedName] of INGREDIENTS) {
      const existing = await ctx.db
        .query("ingredients")
        .withIndex("by_normalized_name", (q) => q.eq("normalizedName", normalizedName))
        .unique()
      ingredientIds.set(normalizedName, existing?._id ?? (await ctx.db.insert("ingredients", { name, normalizedName })))
    }

    // Demo content belongs to a disabled system account: visible to everyone, editable by no one.
    const owner =
      (
        await ctx.db
          .query("users")
          .withIndex("by_token", (q) => q.eq("tokenIdentifier", DEMO_OWNER_TOKEN))
          .unique()
      )?._id ??
      (await ctx.db.insert("users", {
        tokenIdentifier: DEMO_OWNER_TOKEN,
        email: "demo-recipes@bakini-recepti.invalid",
        displayName: "Bakina kuhinja",
        role: "USER",
        status: "DISABLED",
      }))

    const ownRecipes = await ctx.db
      .query("recipes")
      .withIndex("by_owner", (q) => q.eq("ownerId", owner))
      .collect()
    let inserted = 0
    for (const recipe of DEMO_RECIPES) {
      // Bundled with the frontend (public/demo-images); relative, so it works under any base path.
      const imageUrl = `demo-images/${recipe.image}.jpg`
      const existing = ownRecipes.find((candidate) => candidate.title === recipe.title)
      if (existing) {
        // Demo recipes seeded before their photos existed get them now.
        if (existing.imageUrl === null) await ctx.db.patch(existing._id, { imageUrl })
        continue
      }
      await ctx.db.insert("recipes", {
        ownerId: owner,
        categoryId: categoryIds.get(recipe.categorySlug)!,
        title: recipe.title,
        description: recipe.description,
        prepTimeMinutes: recipe.prepTimeMinutes,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        imageUrl,
        ingredients: recipe.ingredients.map(([key, quantity, unit]) => ({
          ingredientId: ingredientIds.get(key)!,
          quantity,
          unit,
          note: null,
        })),
        steps: recipe.steps,
        version: 0,
      })
      inserted++
    }
    return { categories: categoryIds.size, ingredients: ingredientIds.size, recipesInserted: inserted }
  },
})
