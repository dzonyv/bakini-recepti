package rs.bakinirecepti.category.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import rs.bakinirecepti.category.api.CategoryMapper;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;

@ExtendWith(MockitoExtension.class)
class CategoryQueryServiceTest {

  @Mock private CategoryRepository categoryRepository;
  @InjectMocks private CategoryQueryService categoryQueryService;

  @Test
  void mapsActiveCategoriesInRepositoryOrder() {
    Category first = new Category("Glavno jelo", "glavno-jelo", 10);
    Category second = new Category("Deserti", "deserti", 20);
    when(categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc()).thenReturn(List.of(first, second));

    CategoryQueryService service = new CategoryQueryService(categoryRepository, new CategoryMapper());

    assertThat(service.findActive()).extracting("name").containsExactly("Glavno jelo", "Deserti");
  }
}