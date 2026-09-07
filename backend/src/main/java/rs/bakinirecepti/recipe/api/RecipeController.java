package rs.bakinirecepti.recipe.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.recipe.application.RecipeApplicationService;
import rs.bakinirecepti.recipe.application.RecipeQueryService;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.infrastructure.RecipeSearchFilter;

@RestController
@Profile("!test")
@RequestMapping("/api/v1")
@Tag(name = "Recipes")
public class RecipeController {

  private final RecipeApplicationService service;
  private final RecipeMapper mapper;
  private final RecipeQueryService queryService;

  public RecipeController(RecipeApplicationService service, RecipeMapper mapper, RecipeQueryService queryService) {
    this.service = service;
    this.mapper = mapper;
    this.queryService = queryService;
  }

  @GetMapping(value = "/recipes", produces = "application/json")
  @Operation(summary = "List and search owned recipes", operationId = "listRecipes",
      description = "Returns only the authenticated owner's recipes. Blank text filters are ignored; searches are case-insensitive literal substrings.")
  @SecurityRequirement(name = "bearerAuth")
  @ApiResponses({
      @ApiResponse(responseCode = "200", description = "Recipe summary page"),
      @ApiResponse(responseCode = "400", description = "Malformed or unsupported query",
          content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
      @ApiResponse(responseCode = "401", description = "Authentication required", content = @Content)
  })
  public PageResponse<RecipeSummaryResponse> list(
      @Parameter(hidden = true) @AuthenticationPrincipal Long userId,
      @Parameter(description = "Search title, category or ingredient", schema = @Schema(maxLength = 100))
      @RequestParam(required = false) String q,
      @Parameter(description = "Active category slug", schema = @Schema(maxLength = 120))
      @RequestParam(required = false) String category,
      @RequestParam(required = false) Difficulty difficulty,
      @Parameter(schema = @Schema(implementation = Integer.class, minimum = "1", maximum = "10080"))
      @RequestParam(required = false) Integer minPrepTime,
      @Parameter(description = "Must be at least minPrepTime", schema = @Schema(implementation = Integer.class, minimum = "1", maximum = "10080"))
      @RequestParam(required = false) Integer maxPrepTime,
      @Parameter(description = "Ingredient name or normalized name fragment", schema = @Schema(maxLength = 100))
      @RequestParam(required = false) String ingredient,
      @Parameter(description = "true: favorites; false: non-favorites; omitted: both")
      @RequestParam(required = false) Boolean favorite,
      @Parameter(description = "Single sort order; id,asc is appended to break ties", schema = @Schema(implementation = String.class, defaultValue = "createdAt,desc", allowableValues = {
          "createdAt,asc", "createdAt,desc", "updatedAt,asc", "updatedAt,desc", "title,asc", "title,desc", "prepTime,asc", "prepTime,desc"}))
      @RequestParam(defaultValue = "createdAt,desc") String sort,
      @Parameter(schema = @Schema(implementation = Integer.class, minimum = "0", defaultValue = "0")) @RequestParam(defaultValue = "0") int page,
      @Parameter(schema = @Schema(implementation = Integer.class, minimum = "1", maximum = "100", defaultValue = "20")) @RequestParam(defaultValue = "20") int size
  ) {
    return queryService.search(userId, new RecipeSearchFilter(q, category, difficulty, minPrepTime, maxPrepTime,
        ingredient, favorite), page, size, sort);
  }

  @PostMapping("/recipes")
  @Operation(summary = "Create a recipe")
  public ResponseEntity<RecipeDetailResponse> create(@AuthenticationPrincipal Long userId,
      @Valid @RequestBody CreateRecipeRequest request) {
    var recipe = service.create(mapper.toCreateCommand(request, userId));
    return ResponseEntity.created(URI.create("/api/v1/recipes/" + recipe.getId()))
        .body(mapper.toDetailResponse(recipe, false));
  }

  @GetMapping("/recipes/{recipeId}")
  @Operation(summary = "Get an owned recipe")
  public RecipeDetailResponse get(@AuthenticationPrincipal Long userId, @PathVariable Long recipeId) {
    var detail = service.getOwnedDetail(recipeId, userId);
    return mapper.toDetailResponse(detail.recipe(), detail.isFavorite());
  }

  @PutMapping(value = "/recipes/{recipeId}", produces = "application/json")
  @Operation(summary = "Replace an owned recipe", operationId = "updateRecipe",
      description = "Replaces all editable content. The current version is required; stale or concurrent edits return 409.")
  @SecurityRequirement(name = "bearerAuth")
  @ApiResponses({
      @ApiResponse(responseCode = "200", description = "Updated recipe with its new version"),
      @ApiResponse(responseCode = "400", description = "Malformed request", content = @Content),
      @ApiResponse(responseCode = "401", description = "Authentication required", content = @Content),
      @ApiResponse(responseCode = "404", description = "Recipe not owned or referenced resource missing", content = @Content),
      @ApiResponse(responseCode = "409", description = "Recipe version conflict", content = @Content(
          mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
      @ApiResponse(responseCode = "422", description = "Invalid replacement content", content = @Content)
  })
  public RecipeDetailResponse update(@Parameter(hidden = true) @AuthenticationPrincipal Long userId,
      @PathVariable Long recipeId, @Valid @RequestBody UpdateRecipeRequest request) {
    var detail = service.update(mapper.toUpdateCommand(request, recipeId, userId));
    return mapper.toDetailResponse(detail.recipe(), detail.isFavorite());
  }

  @DeleteMapping("/recipes/{recipeId}")
  @Operation(summary = "Delete an owned recipe")
  public ResponseEntity<Void> delete(@AuthenticationPrincipal Long userId, @PathVariable Long recipeId) {
    service.deleteOwned(recipeId, userId);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/me/favorites/{recipeId}")
  @Operation(summary = "Add a recipe to favorites")
  public ResponseEntity<Void> addFavorite(@AuthenticationPrincipal Long userId, @PathVariable Long recipeId) {
    service.addFavorite(recipeId, userId);
    return ResponseEntity.noContent().build();
  }
}
