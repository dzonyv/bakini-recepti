package rs.bakinirecepti.category.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import rs.bakinirecepti.common.domain.BaseEntity;

@Entity
@Table(name = "category")
public class Category extends BaseEntity {

  @NotBlank
  @Size(max = 100)
  @Column(nullable = false, length = 100)
  private String name;

  @NotBlank
  @Size(max = 120)
  @Column(nullable = false, unique = true, length = 120)
  private String slug;

  @Column(nullable = false)
  private boolean active;

  @Column(name = "display_order", nullable = false)
  private int displayOrder;

  protected Category() {
  }
  public Category(String name, String slug, int displayOrder) {
    this.name = name;
    this.slug = slug;
    this.active = true;
    this.displayOrder = displayOrder;
  }

  public void deactivate() {
    active = false;
  }
  public void activate() { active = true; }
  public void rename(String name, String slug, int displayOrder) {
    this.name = name;
    this.slug = slug;
    this.displayOrder = displayOrder;
  }

  public String getName() {
    return name;
  }

  public String getSlug() {
    return slug;
  }

  public boolean isActive() {
    return active;
  }

  public int getDisplayOrder() {
    return displayOrder;
  }
}
