package rs.bakinirecepti.recipe.domain;

import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class FavoriteId implements Serializable {

  private Long userId;
  private Long recipeId;

  protected FavoriteId() {
  }

  public FavoriteId(Long userId, Long recipeId) {
    this.userId = userId;
    this.recipeId = recipeId;
  }

  @Override
  public boolean equals(Object other) {
    if (this == other) {
      return true;
    }
    if (!(other instanceof FavoriteId that)) {
      return false;
    }
    return Objects.equals(userId, that.userId) && Objects.equals(recipeId, that.recipeId);
  }

  @Override
  public int hashCode() {
    return Objects.hash(userId, recipeId);
  }
}