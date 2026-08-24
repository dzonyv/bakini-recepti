package rs.bakinirecepti.recipe.infrastructure;

import org.springframework.lang.Nullable;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record RecipeFilter(
    @Nullable Long categoryId,
    @Nullable Difficulty difficulty,
    @Nullable Integer maxPrepTimeMinutes
) {
}