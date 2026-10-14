package rs.bakinirecepti.ingredient.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import rs.bakinirecepti.common.domain.BaseEntity;

@Entity
@Table(name = "ingredient")
public class Ingredient extends BaseEntity {

  @NotBlank
  @Size(max = 120)
  @Column(nullable = false, length = 120)
  private String name;

  @NotBlank
  @Size(max = 120)
  @Column(name = "normalized_name", nullable = false, unique = true, length = 120)
  private String normalizedName;

  protected Ingredient() {
  }
  public Ingredient(String name, String normalizedName) {
    this.name = name;
    this.normalizedName = normalizedName;
  }

  public String getName() {
    return name;
  }
  public void rename(String name, String normalizedName) {
    this.name = name;
    this.normalizedName = normalizedName;
  }

  public String getNormalizedName() {
    return normalizedName;
  }
}
