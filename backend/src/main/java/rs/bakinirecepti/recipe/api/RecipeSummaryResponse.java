package rs.bakinirecepti.recipe.api;

import java.time.OffsetDateTime;
import rs.bakinirecepti.category.api.CategoryResponse;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record RecipeSummaryResponse(
    Long id,
    String title,
    CategoryResponse category,
    int prepTimeMinutes,
    int servings,
    Difficulty difficulty,
    String imageUrl,
    boolean isFavorite,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {
}