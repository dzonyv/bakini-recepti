package rs.bakinirecepti.category.api;

import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.category.application.CategoryQueryService;

@RestController
@Profile("!test")
@RequestMapping("/api/v1/categories")
public class CategoryController {

  private final CategoryQueryService categoryQueryService;

  public CategoryController(CategoryQueryService categoryQueryService) {
    this.categoryQueryService = categoryQueryService;
  }

  @GetMapping
  public List<CategoryResponse> findActive() {
    return categoryQueryService.findActive();
  }
}