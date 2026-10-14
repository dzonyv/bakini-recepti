package rs.bakinirecepti.admin.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.admin.application.CatalogAdminService;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.ingredient.domain.Ingredient;

@RestController
@Validated
@Profile("!test")
@RequestMapping("/api/v1/admin/catalog")
public class AdminCatalogController {
  private final CatalogAdminService service;

  public AdminCatalogController(CatalogAdminService service) { this.service = service; }

  public record CategoryItem(Long id, String name, String slug, boolean active, int displayOrder) {
    static CategoryItem from(Category item) {
      return new CategoryItem(item.getId(), item.getName(), item.getSlug(), item.isActive(), item.getDisplayOrder());
    }
  }
  public record IngredientItem(Long id, String name) {
    static IngredientItem from(Ingredient item) { return new IngredientItem(item.getId(), item.getName()); }
  }

  @GetMapping("/categories")
  public List<CategoryItem> categories(@AuthenticationPrincipal Long userId) {
    return service.categories(userId).stream().map(CategoryItem::from).toList();
  }
  @PostMapping("/categories")
  @ResponseStatus(HttpStatus.CREATED)
  public CategoryItem createCategory(@AuthenticationPrincipal Long userId, @Valid @RequestBody CatalogItemRequest request) {
    return CategoryItem.from(service.createCategory(userId, request.name(), request.displayOrder()));
  }
  @PutMapping("/categories/{id}")
  public CategoryItem updateCategory(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long id,
      @Valid @RequestBody CatalogItemRequest request) {
    return CategoryItem.from(service.updateCategory(userId, id, request.name(), request.displayOrder()));
  }
  @PutMapping("/categories/{id}/status")
  public CategoryItem categoryStatus(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long id,
      @Valid @RequestBody CategoryStatusRequest request) {
    return CategoryItem.from(service.setCategoryActive(userId, id, request.active()));
  }
  @DeleteMapping("/categories/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteCategory(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long id) {
    service.deleteCategory(userId, id);
  }

  @GetMapping("/ingredients")
  public List<IngredientItem> ingredients(@AuthenticationPrincipal Long userId) {
    return service.ingredients(userId).stream().map(IngredientItem::from).toList();
  }
  @PostMapping("/ingredients")
  @ResponseStatus(HttpStatus.CREATED)
  public IngredientItem createIngredient(@AuthenticationPrincipal Long userId, @Valid @RequestBody CatalogItemRequest request) {
    return IngredientItem.from(service.createIngredient(userId, request.name()));
  }
  @PutMapping("/ingredients/{id}")
  public IngredientItem updateIngredient(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long id,
      @Valid @RequestBody CatalogItemRequest request) {
    return IngredientItem.from(service.updateIngredient(userId, id, request.name()));
  }
  @DeleteMapping("/ingredients/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteIngredient(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long id) {
    service.deleteIngredient(userId, id);
  }
}
