export interface User {
  id: number

  email: string

  displayName: string

  role: string

  createdAt: string
}

export interface AuthResponse {
  accessToken: string

  tokenType: string

  expiresIn: number

  user: User
}

export interface Category {
  id: number

  name: string

  slug: string
}

export interface Ingredient {
  id: number

  name: string
}

export type Difficulty = "EASY" | "MEDIUM" | "HARD"

export interface Page<T> {
  content: T[]

  page: number

  size: number

  totalElements: number

  totalPages: number

  first: boolean

  last: boolean

  sort: string
}

export interface RecipeSummary {
  id: number

  title: string

  category: Category

  prepTimeMinutes: number

  servings: number

  difficulty: Difficulty

  imageUrl: string | null

  isFavorite: boolean

  createdAt: string

  updatedAt: string
}

export interface RecipeIngredient {
  ingredientId: number

  name: string

  quantity: number | null

  unit: string | null

  note: string | null

  position: number
}

export interface RecipeStep {
  position: number

  instruction: string
}

export interface RecipeDetail extends RecipeSummary {
  canEdit: boolean

  description: string | null

  ingredients: RecipeIngredient[]

  steps: RecipeStep[]

  version: number
}

export interface RecipeInput {
  title: string

  description: string | null

  categoryId: number

  prepTimeMinutes: number

  servings: number

  difficulty: Difficulty

  imageUrl: string | null

  ingredients: Omit<RecipeIngredient, "name">[]

  steps: RecipeStep[]

  version?: number
}

export interface RecipeDraftIngredient {
  ingredientId: number

  name: string

  quantity: number | null

  unit: string | null

  note: string | null
}

export interface RecipeDraft {
  title: string

  description: string | null

  categoryId: number | null

  difficulty: Difficulty | null

  prepTimeMinutes: number | null

  servings: number | null

  ingredients: RecipeDraftIngredient[]

  steps: string[]

  warnings: string[]

  unknownFields: string[]
}

export interface AdminUser extends User {
  status: "ACTIVE" | "DISABLED"
}
