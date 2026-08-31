package rs.bakinirecepti.category.application;

import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.category.api.CategoryMapper;
import rs.bakinirecepti.category.api.CategoryResponse;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;

@Service
@Profile("!test")
public class CategoryQueryService {

  private final CategoryRepository categoryRepository;
  private final CategoryMapper categoryMapper;

  public CategoryQueryService(CategoryRepository categoryRepository, CategoryMapper categoryMapper) {
    this.categoryRepository = categoryRepository;
    this.categoryMapper = categoryMapper;
  }

  @Transactional(readOnly = true)
  public List<CategoryResponse> findActive() {
    return categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc().stream()
        .map(categoryMapper::toResponse)
        .toList();
  }
}