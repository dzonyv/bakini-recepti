package rs.bakinirecepti.recipe.infrastructure;

import rs.bakinirecepti.recipe.domain.Difficulty;

public record RecipeSearchFilter(
    String query,
    String category,
    Difficulty difficulty,
    Integer minPrepTime,
    Integer maxPrepTime,
    String ingredient,
    Boolean favorite
) {
}
