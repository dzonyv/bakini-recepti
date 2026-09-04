package rs.bakinirecepti.recipe.api;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RecipeStepRequest(
    @Min(1) int position,
    @NotBlank @Size(max = 2000) String instruction
) {
}
