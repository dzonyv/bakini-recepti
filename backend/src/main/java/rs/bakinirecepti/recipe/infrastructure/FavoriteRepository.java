package rs.bakinirecepti.recipe.infrastructure;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.FavoriteId;

public interface FavoriteRepository extends JpaRepository<Favorite, FavoriteId> {

  boolean existsByUserIdAndRecipeId(Long userId, Long recipeId);

  Optional<Favorite> findByUserIdAndRecipeId(Long userId, Long recipeId);
}