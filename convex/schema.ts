import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export const role = v.union(v.literal("USER"), v.literal("ADMIN"))

// PENDING accounts wait for an administrator; DISABLED accounts are banned or system-owned.
export const status = v.union(v.literal("ACTIVE"), v.literal("PENDING"), v.literal("DISABLED"))

export const difficulty = v.union(v.literal("EASY"), v.literal("MEDIUM"), v.literal("HARD"))

export const recipeIngredient = v.object({
  ingredientId: v.id("ingredients"),
  quantity: v.union(v.number(), v.null()),
  unit: v.union(v.string(), v.null()),
  note: v.union(v.string(), v.null()),
})

export default defineSchema({
  users: defineTable({
    // Clerk identity of the account; system accounts (seed data) use a "seed:" prefix.
    tokenIdentifier: v.string(),
    email: v.string(),
    displayName: v.string(),
    role,
    status,
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_role_status", ["role", "status"]),

  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    displayOrder: v.number(),
    active: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_display_order", ["displayOrder"]),

  ingredients: defineTable({
    name: v.string(),
    normalizedName: v.string(),
  }).index("by_normalized_name", ["normalizedName"]),

  // Steps and ingredient lines live inside the recipe document: they are always read and
  // replaced together, so one document keeps edits atomic without join tables.
  recipes: defineTable({
    ownerId: v.id("users"),
    categoryId: v.id("categories"),
    title: v.string(),
    // Who the recipe comes from ("Baka Mila", "Tetka Vesna, Valjevo"): free text the author types,
    // not an account. Optional, so recipes saved before it need no migration; missing means unknown.
    origin: v.optional(v.string()),
    description: v.union(v.string(), v.null()),
    prepTimeMinutes: v.number(),
    servings: v.number(),
    difficulty,
    // External or bundled image address (demo recipes); an uploaded photo uses imageId instead.
    imageUrl: v.union(v.string(), v.null()),
    // Photo uploaded to Convex storage; optional so recipes without a photo need no migration.
    imageId: v.optional(v.id("_storage")),
    ingredients: v.array(recipeIngredient),
    steps: v.array(v.string()),
    version: v.number(),
  })
    .index("by_category", ["categoryId"])
    .index("by_owner", ["ownerId"])
    // "Moji recepti" in one category (cookbook picker), without reading the member's others.
    .index("by_owner_category", ["ownerId", "categoryId"])
    .index("by_prep_time", ["prepTimeMinutes"])
    .index("by_category_prep_time", ["categoryId", "prepTimeMinutes"])
    .index("by_image", ["imageId"]),

  // One row per AI draft request, for the per-member and global quotas (kept two days).
  aiUsage: defineTable({
    userId: v.id("users"),
    at: v.number(),
  })
    .index("by_user_at", ["userId", "at"])
    .index("by_at", ["at"]),

  // One row per photo upload URL handed out, for the per-member and global quotas (kept two days).
  imageUploads: defineTable({
    userId: v.id("users"),
    at: v.number(),
  })
    .index("by_user_at", ["userId", "at"])
    .index("by_at", ["at"]),

  // Ingredients a member has at home: presence only, no quantities. Private to each member.
  pantry: defineTable({
    userId: v.id("users"),
    ingredientId: v.id("ingredients"),
  })
    .index("by_user_ingredient", ["userId", "ingredientId"])
    .index("by_ingredient", ["ingredientId"]),

  // A member's private shopping list. The name is copied so the line survives catalog changes;
  // ingredientId and unit let lines from several recipes merge into one ("500 g + 250 g").
  shoppingItems: defineTable({
    userId: v.id("users"),
    name: v.string(),
    ingredientId: v.optional(v.id("ingredients")),
    quantity: v.union(v.number(), v.null()),
    unit: v.union(v.string(), v.null()),
    // Titles of the recipes the line came from, for "za: Prebranac".
    recipes: v.array(v.string()),
    checked: v.boolean(),
  }).index("by_user", ["userId"]),

  // A member's private weekly menu: one row per recipe planned on a day ("2026-10-19").
  mealPlan: defineTable({
    userId: v.id("users"),
    day: v.string(),
    recipeId: v.id("recipes"),
    // Servings planned for that day; missing (entries planned before servings) means the recipe's own.
    servings: v.optional(v.number()),
  })
    .index("by_user_day", ["userId", "day"])
    .index("by_recipe", ["recipeId"]),

  // "Skuvao/la sam": at most one row per member, recipe and day. Private to the member.
  cooked: defineTable({
    userId: v.id("users"),
    recipeId: v.id("recipes"),
    at: v.number(),
    // The member's local day ("YYYY-MM-DD").
    day: v.string(),
  })
    .index("by_user_recipe_at", ["userId", "recipeId", "at"])
    .index("by_user_recipe_day", ["userId", "recipeId", "day"])
    .index("by_recipe", ["recipeId"]),

  // A member's own note on a recipe ("manje soli, duže peći"); one per member and recipe.
  recipeNotes: defineTable({
    userId: v.id("users"),
    recipeId: v.id("recipes"),
    text: v.string(),
  })
    .index("by_user_recipe", ["userId", "recipeId"])
    .index("by_recipe", ["recipeId"]),

  // "Podeli": a secret link that opens one recipe without an account until it expires (ADR 0024).
  // Normally one row per recipe; two members sharing at the same moment, or a new link replacing
  // one in its last week, leave two.
  recipeShares: defineTable({
    recipeId: v.id("recipes"),
    // 128 random bits made by the sharing browser; whoever has it may read this one recipe.
    token: v.string(),
    createdBy: v.id("users"),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_recipe", ["recipeId"])
    .index("by_expires_at", ["expiresAt"]),

  // One row per member and favorite recipe; favorites are private to each member.
  favorites: defineTable({
    userId: v.id("users"),
    recipeId: v.id("recipes"),
  })
    .index("by_user_recipe", ["userId", "recipeId"])
    .index("by_recipe", ["recipeId"]),
})
