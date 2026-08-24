package rs.bakinirecepti.recipe.api;

import java.math.BigDecimal;

public record RecipeIngredientRequest(Long ingredientId, BigDecimal quantity, String unit, String note, int position) {
}