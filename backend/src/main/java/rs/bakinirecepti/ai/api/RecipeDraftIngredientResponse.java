package rs.bakinirecepti.ai.api;

import java.math.BigDecimal;

public record RecipeDraftIngredientResponse(
    Long ingredientId,
    String name,
    BigDecimal quantity,
    String unit,
    String note
) {
}