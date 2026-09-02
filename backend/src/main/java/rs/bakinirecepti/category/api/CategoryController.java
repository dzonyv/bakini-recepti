package rs.bakinirecepti.category.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.category.application.CategoryQueryService;

@RestController
@Profile("!test")
@Tag(name = "Categories", description = "Public recipe category catalog")
@RequestMapping("/api/v1/categories")
public class CategoryController {

  private final CategoryQueryService categoryQueryService;

  public CategoryController(CategoryQueryService categoryQueryService) {
    this.categoryQueryService = categoryQueryService;
  }

  @GetMapping
  @Operation(summary = "List active categories")
  @ApiResponses(@ApiResponse(responseCode = "200", description = "Active categories", content = @Content(
      array = @ArraySchema(schema = @Schema(implementation = CategoryResponse.class)))))
  public List<CategoryResponse> findActive() {
    return categoryQueryService.findActive();
  }
}