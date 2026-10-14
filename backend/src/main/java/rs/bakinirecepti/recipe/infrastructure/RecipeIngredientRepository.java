package rs.bakinirecepti.recipe.infrastructure;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;

public interface RecipeIngredientRepository extends JpaRepository<RecipeIngredient, Long> {
  boolean existsByIngredientId(Long ingredientId);

  List<RecipeIngredient> findByRecipeIdOrderByPositionAsc(Long recipeId);
}
