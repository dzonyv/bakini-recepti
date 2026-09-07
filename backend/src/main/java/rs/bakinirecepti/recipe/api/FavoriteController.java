package rs.bakinirecepti.recipe.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.recipe.application.RecipeApplicationService;
import rs.bakinirecepti.recipe.application.RecipeQueryService;
import rs.bakinirecepti.recipe.infrastructure.RecipeSearchFilter;

@RestController
@Profile("!test")
@RequestMapping("/api/v1/me/favorites")
@Tag(name = "Favorites")
@SecurityRequirement(name = "bearerAuth")
public class FavoriteController {

  private final RecipeApplicationService service;
  private final RecipeQueryService queryService;

  public FavoriteController(RecipeApplicationService service, RecipeQueryService queryService) {
    this.service = service;
    this.queryService = queryService;
  }

  @GetMapping(produces = "application/json")
  @Operation(summary = "List owned favorite recipes", operationId = "listFavorites",
      description = "Only the authenticated user's visible favorites are returned. Every item has isFavorite=true.")
  @ApiResponses({
      @ApiResponse(responseCode = "200", description = "Favorite recipe page"),
      @ApiResponse(responseCode = "400", description = "Invalid query", content = @Content(
          mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
      @ApiResponse(responseCode = "401", description = "Authentication required", content = @Content)
  })
  public PageResponse<RecipeSummaryResponse> list(
      @Parameter(hidden = true) @AuthenticationPrincipal Long userId,
      @Parameter(description = "Single order; id,asc breaks ties", schema = @Schema(implementation = String.class,
          defaultValue = "createdAt,desc", allowableValues = {"createdAt,asc", "createdAt,desc", "updatedAt,asc",
              "updatedAt,desc", "title,asc", "title,desc", "prepTime,asc", "prepTime,desc"}))
      @RequestParam(defaultValue = "createdAt,desc") String sort,
      @Parameter(schema = @Schema(implementation = Integer.class, minimum = "0", defaultValue = "0"))
      @RequestParam(defaultValue = "0") int page,
      @Parameter(schema = @Schema(implementation = Integer.class, minimum = "1", maximum = "100", defaultValue = "20"))
      @RequestParam(defaultValue = "20") int size
  ) {
    return queryService.search(userId, new RecipeSearchFilter(null, null, null, null, null, null, true), page, size, sort);
  }

  @PutMapping("/{recipeId}")
  @Operation(summary = "Add an owned recipe to favorites idempotently", operationId = "addFavorite")
  @ApiResponses({
      @ApiResponse(responseCode = "204", description = "Favorite exists", content = @Content),
      @ApiResponse(responseCode = "400", description = "Invalid recipe ID", content = @Content),
      @ApiResponse(responseCode = "401", description = "Authentication required", content = @Content),
      @ApiResponse(responseCode = "404", description = "Recipe missing or not owned", content = @Content)
  })
  public ResponseEntity<Void> add(@Parameter(hidden = true) @AuthenticationPrincipal Long userId,
      @Parameter(schema = @Schema(implementation = Long.class, minimum = "1")) @PathVariable Long recipeId) {
    service.addFavorite(recipeId, userId);
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{recipeId}")
  @Operation(summary = "Remove the current user's favorite idempotently", operationId = "removeFavorite",
      description = "Returns 204 even for an absent relation, missing recipe or foreign recipe; other users' favorites are unchanged.")
  @ApiResponses({
      @ApiResponse(responseCode = "204", description = "Favorite is absent", content = @Content),
      @ApiResponse(responseCode = "400", description = "Invalid recipe ID", content = @Content),
      @ApiResponse(responseCode = "401", description = "Authentication required", content = @Content)
  })
  public ResponseEntity<Void> remove(@Parameter(hidden = true) @AuthenticationPrincipal Long userId,
      @Parameter(schema = @Schema(implementation = Long.class, minimum = "1")) @PathVariable Long recipeId) {
    service.removeFavorite(recipeId, userId);
    return ResponseEntity.noContent().build();
  }
}
