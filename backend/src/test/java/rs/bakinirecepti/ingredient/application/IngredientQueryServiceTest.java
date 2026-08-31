package rs.bakinirecepti.ingredient.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import rs.bakinirecepti.ingredient.api.IngredientMapper;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;

@ExtendWith(MockitoExtension.class)
class IngredientQueryServiceTest {

  @Mock private IngredientRepository ingredientRepository;
  @InjectMocks private IngredientQueryService ingredientQueryService;

  @Test
  void trimsSearchQueryAndReturnsPageMetadata() {
    Ingredient ingredient = new Ingredient("Beli pasulj", "beli-pasulj");
    PageRequest pageable = PageRequest.of(0, 20);
    when(ingredientRepository.findByNameContainingIgnoreCaseOrderByNameAsc("pasulj", pageable))
        .thenReturn(new PageImpl<>(List.of(ingredient), pageable, 1));

    IngredientQueryService service = new IngredientQueryService(ingredientRepository, new IngredientMapper());
    var response = service.search(" pasulj ", pageable);

    assertThat(response.content()).extracting("name").containsExactly("Beli pasulj");
    assertThat(response.totalElements()).isEqualTo(1);
    assertThat(response.sort()).isEmpty();
    verify(ingredientRepository).findByNameContainingIgnoreCaseOrderByNameAsc("pasulj", pageable);
  }

  @Test
  void returnsAllIngredientsForBlankQuery() {
    PageRequest pageable = PageRequest.of(0, 20);
    when(ingredientRepository.findAll(any(PageRequest.class))).thenReturn(new PageImpl<>(List.of(), pageable, 0));

    IngredientQueryService service = new IngredientQueryService(ingredientRepository, new IngredientMapper());

    assertThat(service.search(" ", pageable).content()).isEmpty();
  }
}