package rs.bakinirecepti.ai.api;

import java.util.List;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record RecipeDraftResponse(
    String title,
    String description,
    Long categoryId,
    Difficulty difficulty,
    int prepTimeMinutes,
    int servings,
    List<RecipeDraftIngredientResponse> ingredients,
    List<String> steps,
    List<String> warnings
) {
}