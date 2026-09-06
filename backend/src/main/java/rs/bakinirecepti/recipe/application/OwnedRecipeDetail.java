package rs.bakinirecepti.recipe.application;

import rs.bakinirecepti.recipe.domain.Recipe;

public record OwnedRecipeDetail(Recipe recipe, boolean isFavorite) {
}
