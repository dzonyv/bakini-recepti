/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminUsers from "../adminUsers.js";
import type * as aiDrafts from "../aiDrafts.js";
import type * as catalogAdmin from "../catalogAdmin.js";
import type * as categories from "../categories.js";
import type * as crons from "../crons.js";
import type * as favorites from "../favorites.js";
import type * as http from "../http.js";
import type * as images from "../images.js";
import type * as ingredients from "../ingredients.js";
import type * as journal from "../journal.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_aiDraft from "../lib/aiDraft.js";
import type * as lib_cookbook from "../lib/cookbook.js";
import type * as lib_day from "../lib/day.js";
import type * as lib_imageFile from "../lib/imageFile.js";
import type * as lib_normalize from "../lib/normalize.js";
import type * as lib_quantity from "../lib/quantity.js";
import type * as lib_recipeImage from "../lib/recipeImage.js";
import type * as lib_recipeInput from "../lib/recipeInput.js";
import type * as lib_shopping from "../lib/shopping.js";
import type * as mealPlan from "../mealPlan.js";
import type * as pantry from "../pantry.js";
import type * as recipes from "../recipes.js";
import type * as seed from "../seed.js";
import type * as shares from "../shares.js";
import type * as shopping from "../shopping.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminUsers: typeof adminUsers;
  aiDrafts: typeof aiDrafts;
  catalogAdmin: typeof catalogAdmin;
  categories: typeof categories;
  crons: typeof crons;
  favorites: typeof favorites;
  http: typeof http;
  images: typeof images;
  ingredients: typeof ingredients;
  journal: typeof journal;
  "lib/access": typeof lib_access;
  "lib/aiDraft": typeof lib_aiDraft;
  "lib/cookbook": typeof lib_cookbook;
  "lib/day": typeof lib_day;
  "lib/imageFile": typeof lib_imageFile;
  "lib/normalize": typeof lib_normalize;
  "lib/quantity": typeof lib_quantity;
  "lib/recipeImage": typeof lib_recipeImage;
  "lib/recipeInput": typeof lib_recipeInput;
  "lib/shopping": typeof lib_shopping;
  mealPlan: typeof mealPlan;
  pantry: typeof pantry;
  recipes: typeof recipes;
  seed: typeof seed;
  shares: typeof shares;
  shopping: typeof shopping;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
