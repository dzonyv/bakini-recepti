package rs.bakinirecepti.recipe.infrastructure;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.recipe.domain.RecipeStep;

public interface RecipeStepRepository extends JpaRepository<RecipeStep, Long> {

  List<RecipeStep> findByRecipeIdOrderByPositionAsc(Long recipeId);
}