package rs.bakinirecepti.recipe.application;

import java.math.BigDecimal;
import java.util.List;
import rs.bakinirecepti.recipe.domain.Difficulty;

public record CreateRecipeCommand(
    Long ownerId,
    Long categoryId,
    String title,
    String description,
    int prepTimeMinutes,
    int servings,
    Difficulty difficulty,
    String imageUrl,
    List<RecipeStepCommand> steps,
    List<RecipeIngredientCommand> ingredients
) {

  public record RecipeStepCommand(int position, String instruction) {
  }

  public record RecipeIngredientCommand(Long ingredientId, int position, BigDecimal quantity, String unit, String note) {
  }
}