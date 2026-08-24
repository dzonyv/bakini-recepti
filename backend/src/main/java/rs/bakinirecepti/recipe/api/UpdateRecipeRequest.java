package rs.bakinirecepti.recipe.api;

import java.util.List;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record UpdateRecipeRequest(
    String title,
    String description,
    Long categoryId,
    int prepTimeMinutes,
    int servings,
    Difficulty difficulty,
    String imageUrl,
    List<RecipeIngredientRequest> ingredients,
    List<RecipeStepRequest> steps,
    Long version
) {
}