package rs.bakinirecepti.ingredient.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.ingredient.application.IngredientQueryService;

@RestController
@Profile("!test")
@Tag(name = "Ingredients", description = "Public ingredient catalog")
@RequestMapping("/api/v1/ingredients")
@Validated
public class IngredientController {

  private final IngredientQueryService ingredientQueryService;

  public IngredientController(IngredientQueryService ingredientQueryService) {
    this.ingredientQueryService = ingredientQueryService;
  }

  @GetMapping
  @Operation(summary = "Search ingredients")
  @ApiResponses({
      @ApiResponse(responseCode = "200", description = "Ingredient page", content = @Content(
          schema = @Schema(implementation = PageResponse.class))),
      @ApiResponse(responseCode = "400", description = "Malformed query parameter"),
      @ApiResponse(responseCode = "422", description = "Query parameter validation failed")
  })
  public PageResponse<IngredientSummaryResponse> search(
      @Parameter(description = "Name fragment, up to 100 characters")
      @RequestParam(name = "q", defaultValue = "") @Size(max = 100) String query,
      @Parameter(description = "Zero-based page index")
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @Parameter(description = "Page size from 1 to 100")
      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
  ) {
    return ingredientQueryService.search(query, PageRequest.of(page, size, Sort.by("name").ascending()));
  }
}