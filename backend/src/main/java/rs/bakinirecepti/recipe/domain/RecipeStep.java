package rs.bakinirecepti.recipe.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import rs.bakinirecepti.common.domain.BaseEntity;

@Entity
@Table(name = "recipe_step")
public class RecipeStep extends BaseEntity {

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "recipe_id", nullable = false)
  private Recipe recipe;

  @Min(1)
  @Column(nullable = false)
  private int position;

  @NotBlank
  @Size(max = 2000)
  @Column(nullable = false, length = 2000)
  private String instruction;

  protected RecipeStep() {
  }
  public RecipeStep(int position, String instruction) {
    this.position = position;
    this.instruction = instruction;
  }

  void assignTo(Recipe recipe) {
    this.recipe = recipe;
  }

  public Recipe getRecipe() {
    return recipe;
  }

  public int getPosition() {
    return position;
  }

  public String getInstruction() {
    return instruction;
  }
}