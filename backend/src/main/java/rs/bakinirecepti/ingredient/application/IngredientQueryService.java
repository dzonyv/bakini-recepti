package rs.bakinirecepti.ingredient.application;

import java.util.Locale;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.ingredient.api.IngredientMapper;
import rs.bakinirecepti.ingredient.api.IngredientSummaryResponse;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;

@Service
@Profile("!test")
public class IngredientQueryService {

  private final IngredientRepository ingredientRepository;
  private final IngredientMapper ingredientMapper;

  public IngredientQueryService(IngredientRepository ingredientRepository, IngredientMapper ingredientMapper) {
    this.ingredientRepository = ingredientRepository;
    this.ingredientMapper = ingredientMapper;
  }

  @Transactional(readOnly = true)
  public PageResponse<IngredientSummaryResponse> search(String query, Pageable pageable) {
    Page<Ingredient> ingredients = query == null || query.isBlank()
        ? ingredientRepository.findAll(pageable)
        : ingredientRepository.findByNameContainingIgnoreCaseOrderByNameAsc(query.trim(), pageable);

    return new PageResponse<>(ingredients.map(ingredientMapper::toSummaryResponse).getContent(), ingredients.getNumber(),
        ingredients.getSize(), ingredients.getTotalElements(), ingredients.getTotalPages(), ingredients.isFirst(), ingredients.isLast(),
        pageable.getSort().stream()
            .map(order -> order.getProperty() + "," + order.getDirection().name().toLowerCase(Locale.ROOT))
            .reduce((first, second) -> first + ";" + second)
            .orElse(""));
  }
}