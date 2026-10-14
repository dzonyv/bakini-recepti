package rs.bakinirecepti.recipe.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record UpdateRecipeRequest(
    @NotBlank @Size(max = 160) String title,
    @Size(max = 2000) String description,
    @NotNull @Min(1) Long categoryId,
    @Min(1) @Max(10080) int prepTimeMinutes,
    @Min(1) @Max(1000) int servings,
    @NotNull Difficulty difficulty,
    // The current internal image path is echoed back on edit; the service checks it belongs to this recipe.
    @Size(max = 2048) @Pattern(regexp = "https://.*|/api/v1/(recipes/\\d+/image|demo-images/[a-z0-9-]+)",
        message = "must be an HTTPS URL or this recipe's current image") String imageUrl,
    @NotEmpty @Size(max = 200) List<@NotNull @Valid RecipeIngredientRequest> ingredients,
    @NotEmpty @Size(max = 100) List<@NotNull @Valid RecipeStepRequest> steps,
    @NotNull @Min(0) Long version
) {
}
