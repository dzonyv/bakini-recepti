package rs.bakinirecepti.ingredient.infrastructure;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rs.bakinirecepti.ingredient.domain.Ingredient;

public interface IngredientRepository extends JpaRepository<Ingredient, Long> {

  Optional<Ingredient> findByNormalizedName(String normalizedName);
  boolean existsByNormalizedNameAndIdNot(String normalizedName, Long id);

  Page<Ingredient> findByNameContainingIgnoreCaseOrderByNameAsc(String query, Pageable pageable);

  List<Ingredient> findTop20ByNameStartingWithIgnoreCaseOrderByNameAsc(String prefix);

  @Query(value = "select exists(select 1 from pantry_item where ingredient_id = :id)", nativeQuery = true)
  boolean isInAnyPantry(@Param("id") Long id);
}
