package rs.bakinirecepti.recipe.infrastructure;

import java.util.Collection;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.FavoriteId;

public interface FavoriteRepository extends JpaRepository<Favorite, FavoriteId> {

  @Query("select favorite.recipe.id from Favorite favorite where favorite.user.id = :userId and favorite.recipe.id in :recipeIds")
  Set<Long> findFavoriteRecipeIds(@Param("userId") Long userId, @Param("recipeIds") Collection<Long> recipeIds);

  boolean existsByUserIdAndRecipeId(Long userId, Long recipeId);

  Optional<Favorite> findByUserIdAndRecipeId(Long userId, Long recipeId);
}
