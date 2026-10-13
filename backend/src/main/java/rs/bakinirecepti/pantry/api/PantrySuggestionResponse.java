package rs.bakinirecepti.pantry.api;

import java.util.List;

public record PantrySuggestionResponse(Long recipeId, String title, int matchedCount, int totalCount,
    int matchPercent, List<String> missingIngredients) {
}
