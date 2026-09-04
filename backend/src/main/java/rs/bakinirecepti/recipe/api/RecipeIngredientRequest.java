package rs.bakinirecepti.recipe.api;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record RecipeIngredientRequest(
    @NotNull @Min(1) Long ingredientId,
    @DecimalMin(value = "0", inclusive = false) BigDecimal quantity,
    @Size(max = 32) String unit,
    @Size(max = 255) String note,
    @Min(1) int position
) {
}
