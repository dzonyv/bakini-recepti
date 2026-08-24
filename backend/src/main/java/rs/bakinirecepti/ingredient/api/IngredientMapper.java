package rs.bakinirecepti.ingredient.api;

import org.springframework.stereotype.Component;
import rs.bakinirecepti.ingredient.domain.Ingredient;

@Component
public class IngredientMapper {

  public IngredientSummaryResponse toSummaryResponse(Ingredient ingredient) {
    return new IngredientSummaryResponse(ingredient.getId(), ingredient.getName());
  }
}