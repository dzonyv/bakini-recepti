package rs.bakinirecepti.category.api;

import org.springframework.stereotype.Component;
import rs.bakinirecepti.category.domain.Category;

@Component
public class CategoryMapper {

  public CategoryResponse toResponse(Category category) {
    return new CategoryResponse(category.getId(), category.getName(), category.getSlug());
  }
}