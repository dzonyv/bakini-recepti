package rs.bakinirecepti.recipe.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.common.domain.VersionedEntity;
import rs.bakinirecepti.user.domain.AppUser;

@Entity
@Table(name = "recipe")
public class Recipe extends VersionedEntity {

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "owner_id", nullable = false)
  private AppUser owner;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "category_id", nullable = false)
  private Category category;

  @NotBlank
  @Size(max = 160)
  @Column(nullable = false, length = 160)
  private String title;

  @Size(max = 2000)
  @Column(length = 2000)
  private String description;

  @Min(1)
  @Max(10080)
  @Column(name = "prep_time_minutes", nullable = false)
  private int prepTimeMinutes;

  @Min(1)
  @Max(1000)
  @Column(nullable = false)
  private int servings;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  private Difficulty difficulty;

  @Size(max = 2048)
  @Column(name = "image_url", length = 2048)
  private String imageUrl;

  @OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true)
  @jakarta.persistence.OrderBy("position ASC")
  private List<RecipeStep> steps = new ArrayList<>();

  @OneToMany(mappedBy = "recipe", cascade = CascadeType.ALL, orphanRemoval = true)
  @jakarta.persistence.OrderBy("position ASC")
  private List<RecipeIngredient> ingredients = new ArrayList<>();

  protected Recipe() {
  }
  public Recipe(AppUser owner, Category category, String title, String description, int prepTimeMinutes, int servings, Difficulty difficulty, String imageUrl) {
    this.owner = Objects.requireNonNull(owner, "owner must not be null");
    this.category = Objects.requireNonNull(category, "category must not be null");
    this.title = title;
    this.description = description;
    this.prepTimeMinutes = prepTimeMinutes;
    this.servings = servings;
    this.difficulty = Objects.requireNonNull(difficulty, "difficulty must not be null");
    this.imageUrl = imageUrl;
  }

  public void addStep(RecipeStep step) {
    Objects.requireNonNull(step, "step must not be null");
    if (steps.stream().anyMatch(existing -> existing.getPosition() == step.getPosition())) {
      throw new IllegalArgumentException("recipe step positions must be unique");
    }
    step.assignTo(this);
    steps.add(step);
  }

  public void addIngredient(RecipeIngredient ingredient) {
    Objects.requireNonNull(ingredient, "ingredient must not be null");
    if (ingredients.stream().anyMatch(existing -> existing.getPosition() == ingredient.getPosition())) {
      throw new IllegalArgumentException("recipe ingredient positions must be unique");
    }
    ingredient.assignTo(this);
    ingredients.add(ingredient);
  }

  public void updateDetails(Category category, String title, String description, int prepTimeMinutes,
      int servings, Difficulty difficulty, String imageUrl) {
    this.category = Objects.requireNonNull(category, "category must not be null");
    this.title = title;
    this.description = description;
    this.prepTimeMinutes = prepTimeMinutes;
    this.servings = servings;
    this.difficulty = Objects.requireNonNull(difficulty, "difficulty must not be null");
    this.imageUrl = imageUrl;
    // Dirty the aggregate even for a preparation-only edit so @Version protects the whole recipe.
    updateTimestamp();
  }

  public void clearPreparation() {
    steps.clear();
    ingredients.clear();
  }

  public AppUser getOwner() {
    return owner;
  }

  public Category getCategory() {
    return category;
  }

  public String getTitle() {
    return title;
  }

  public String getDescription() {
    return description;
  }

  public int getPrepTimeMinutes() {
    return prepTimeMinutes;
  }

  public int getServings() {
    return servings;
  }

  public Difficulty getDifficulty() {
    return difficulty;
  }

  public String getImageUrl() {
    return imageUrl;
  }

  public List<RecipeStep> getSteps() {
    return List.copyOf(steps);
  }

  public List<RecipeIngredient> getIngredients() {
    return List.copyOf(ingredients);
  }
}