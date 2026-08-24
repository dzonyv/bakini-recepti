package rs.bakinirecepti.recipe.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import rs.bakinirecepti.common.domain.BaseEntity;
import rs.bakinirecepti.ingredient.domain.Ingredient;

@Entity
@Table(name = "recipe_ingredient")
public class RecipeIngredient extends BaseEntity {

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "recipe_id", nullable = false)
  private Recipe recipe;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "ingredient_id", nullable = false)
  private Ingredient ingredient;

  @Min(1)
  @Column(nullable = false)
  private int position;

  @DecimalMin(value = "0.001", inclusive = true)
  @Column(precision = 10, scale = 3)
  private BigDecimal quantity;

  @Size(max = 32)
  @Column(length = 32)
  private String unit;

  @Size(max = 255)
  @Column(length = 255)
  private String note;

  protected RecipeIngredient() {
  }
  public RecipeIngredient(Ingredient ingredient, int position, BigDecimal quantity, String unit, String note) {
    this.ingredient = ingredient;
    this.position = position;
    this.quantity = quantity;
    this.unit = unit;
    this.note = note;
  }

  void assignTo(Recipe recipe) {
    this.recipe = recipe;
  }

  public Recipe getRecipe() {
    return recipe;
  }

  public Ingredient getIngredient() {
    return ingredient;
  }

  public int getPosition() {
    return position;
  }

  public BigDecimal getQuantity() {
    return quantity;
  }

  public String getUnit() {
    return unit;
  }

  public String getNote() {
    return note;
  }
}