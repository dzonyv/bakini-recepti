package rs.bakinirecepti.recipe.api;

import java.math.BigDecimal;

public record RecipeIngredientResponse(Long ingredientId, String name, BigDecimal quantity, String unit, String note, int position) {
}