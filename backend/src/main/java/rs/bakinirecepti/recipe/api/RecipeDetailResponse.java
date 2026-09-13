package rs.bakinirecepti.recipe.api;

import java.time.OffsetDateTime;
import java.util.List;
import rs.bakinirecepti.category.api.CategoryResponse;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record RecipeDetailResponse(
    Long id,
    String title,
    String description,
    CategoryResponse category,
    int prepTimeMinutes,
    int servings,
    Difficulty difficulty,
    String imageUrl,
    List<RecipeIngredientResponse> ingredients,
    List<RecipeStepResponse> steps,
    boolean isFavorite,
    boolean canEdit,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt,
    Long version
) {
}