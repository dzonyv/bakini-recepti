package rs.bakinirecepti.recipe.infrastructure;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rs.bakinirecepti.recipe.domain.Recipe;

public interface RecipeRepository extends JpaRepository<Recipe, Long>, JpaSpecificationExecutor<Recipe> {
  boolean existsByCategoryId(Long categoryId);

  @Override
  @EntityGraph(attributePaths = "category")
  Page<Recipe> findAll(Specification<Recipe> specification, Pageable pageable);

  @EntityGraph(attributePaths = {"owner", "category"})
  Optional<Recipe> findByIdAndOwnerId(Long id, Long ownerId);

  @EntityGraph(attributePaths = {"owner", "category"})
  Optional<Recipe> findVisibleById(Long id);

  @Query("""
      select recipe
      from Recipe recipe
      where recipe.owner.id = :ownerId
        and (:#{#filter.categoryId} is null or recipe.category.id = :#{#filter.categoryId})
        and (:#{#filter.difficulty} is null or recipe.difficulty = :#{#filter.difficulty})
        and (:#{#filter.maxPrepTimeMinutes} is null or recipe.prepTimeMinutes <= :#{#filter.maxPrepTimeMinutes})
      """)
  Page<Recipe> findOwnedByFilter(
      @Param("ownerId") Long ownerId,
      @Param("filter") RecipeFilter filter,
      Pageable pageable
  );
}
