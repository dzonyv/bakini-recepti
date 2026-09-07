package rs.bakinirecepti.recipe.infrastructure;

import java.util.Collection;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.repository.query.Param;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.FavoriteId;

public interface FavoriteRepository extends JpaRepository<Favorite, FavoriteId> {

  @Query("select favorite.recipe.id from Favorite favorite where favorite.user.id = :userId and favorite.recipe.id in :recipeIds")
  Set<Long> findFavoriteRecipeIds(@Param("userId") Long userId, @Param("recipeIds") Collection<Long> recipeIds);

  @Modifying(flushAutomatically = true)
  @Query(value = """
      insert into favorite (user_id, recipe_id)
      select :userId, recipe.id from recipe
      where recipe.id = :recipeId and recipe.owner_id = :userId
      on conflict (user_id, recipe_id) do nothing
      """, nativeQuery = true)
  int insertOwnedIfAbsent(@Param("userId") Long userId, @Param("recipeId") Long recipeId);

  @Modifying(flushAutomatically = true)
  @Query("delete from Favorite favorite where favorite.user.id = :userId and favorite.recipe.id = :recipeId")
  int deleteForUser(@Param("userId") Long userId, @Param("recipeId") Long recipeId);

  boolean existsByUserIdAndRecipeId(Long userId, Long recipeId);

  Optional<Favorite> findByUserIdAndRecipeId(Long userId, Long recipeId);
}
