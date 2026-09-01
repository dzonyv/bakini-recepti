package rs.bakinirecepti.ingredient.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.ingredient.application.IngredientQueryService;

@RestController
@Profile("!test")
@RequestMapping("/api/v1/ingredients")
@Validated
public class IngredientController {

  private final IngredientQueryService ingredientQueryService;

  public IngredientController(IngredientQueryService ingredientQueryService) {
    this.ingredientQueryService = ingredientQueryService;
  }

  @GetMapping
  public PageResponse<IngredientSummaryResponse> search(
      @RequestParam(name = "q", defaultValue = "") @Size(max = 100) String query,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
  ) {
    return ingredientQueryService.search(query, PageRequest.of(page, size, Sort.by("name").ascending()));
  }
}