package rs.bakinirecepti.ingredient.infrastructure;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;

public interface IngredientRepository extends JpaRepository<Ingredient, Long> {

  Optional<Ingredient> findByNormalizedName(String normalizedName);

  List<Ingredient> findTop20ByNameStartingWithIgnoreCaseOrderByNameAsc(String prefix);
}