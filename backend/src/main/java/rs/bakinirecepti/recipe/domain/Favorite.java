package rs.bakinirecepti.recipe.domain;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import rs.bakinirecepti.user.domain.AppUser;

@Entity
@Table(name = "favorite")
public class Favorite {

  @EmbeddedId
  private FavoriteId id;

  @MapsId("userId")
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  private AppUser user;

  @MapsId("recipeId")
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "recipe_id", nullable = false)
  private Recipe recipe;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt;

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt;

  protected Favorite() {
  }

  public Favorite(AppUser user, Recipe recipe) {
    this.user = user;
    this.recipe = recipe;
    this.id = new FavoriteId();
  }

  @PrePersist
  protected void initializeTimestamps() {
    OffsetDateTime now = OffsetDateTime.now();
    createdAt = now;
    updatedAt = now;
  }

  @PreUpdate
  protected void updateTimestamp() {
    updatedAt = OffsetDateTime.now();
  }

  public AppUser getUser() {
    return user;
  }

  public Recipe getRecipe() {
    return recipe;
  }
}