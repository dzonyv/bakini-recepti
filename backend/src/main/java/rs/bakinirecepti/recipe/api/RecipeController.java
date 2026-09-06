package rs.bakinirecepti.recipe.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.recipe.application.RecipeApplicationService;

@RestController
@Profile("!test")
@RequestMapping("/api/v1")
@Tag(name = "Recipes")
public class RecipeController {

  private final RecipeApplicationService service;
  private final RecipeMapper mapper;

  public RecipeController(RecipeApplicationService service, RecipeMapper mapper) {
    this.service = service;
    this.mapper = mapper;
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
