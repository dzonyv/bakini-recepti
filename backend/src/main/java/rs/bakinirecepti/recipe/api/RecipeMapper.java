package rs.bakinirecepti.recipe.api;

import java.util.List;
import org.springframework.stereotype.Component;
import rs.bakinirecepti.category.api.CategoryMapper;
import rs.bakinirecepti.recipe.application.CreateRecipeCommand;
import rs.bakinirecepti.recipe.application.UpdateRecipeCommand;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;
import rs.bakinirecepti.recipe.domain.RecipeStep;

@Component
public class RecipeMapper {

  private final CategoryMapper categoryMapper;

  public RecipeMapper(CategoryMapper categoryMapper) {
    this.categoryMapper = categoryMapper;
  }

  public CreateRecipeCommand toCreateCommand(CreateRecipeRequest request, Long ownerId) {
    return new CreateRecipeCommand(ownerId, request.categoryId(), request.title(), request.description(), request.prepTimeMinutes(),
        request.servings(), request.difficulty(), request.imageUrl(), toStepCommands(request.steps()),
        toIngredientCommands(request.ingredients()));
  }

  public UpdateRecipeCommand toUpdateCommand(UpdateRecipeRequest request, Long recipeId, Long ownerId) {
    var content = new CreateRecipeCommand(ownerId, request.categoryId(), request.title(), request.description(),
        request.prepTimeMinutes(), request.servings(), request.difficulty(), request.imageUrl(),
        toStepCommands(request.steps()), toIngredientCommands(request.ingredients()));
    return new UpdateRecipeCommand(recipeId, request.version(), content);
  }

  public RecipeSummaryResponse toSummaryResponse(Recipe recipe, boolean isFavorite) {
    return new RecipeSummaryResponse(recipe.getId(), recipe.getTitle(), categoryMapper.toResponse(recipe.getCategory()),
        recipe.getPrepTimeMinutes(), recipe.getServings(), recipe.getDifficulty(), recipe.getImageUrl(), isFavorite,
        recipe.getCreatedAt(), recipe.getUpdatedAt());
  }

  public RecipeDetailResponse toDetailResponse(Recipe recipe, boolean isFavorite, Long viewerId) {
    return new RecipeDetailResponse(recipe.getId(), recipe.getTitle(), recipe.getDescription(),
        categoryMapper.toResponse(recipe.getCategory()), recipe.getPrepTimeMinutes(), recipe.getServings(), recipe.getDifficulty(),
        recipe.getImageUrl(), toIngredientResponses(recipe.getIngredients()), toStepResponses(recipe.getSteps()), isFavorite, recipe.getOwner().getId().equals(viewerId),
        recipe.getCreatedAt(), recipe.getUpdatedAt(), recipe.getVersion());
  }

  private List<CreateRecipeCommand.RecipeStepCommand> toStepCommands(List<RecipeStepRequest> steps) {
    return steps.stream()
        .map(step -> new CreateRecipeCommand.RecipeStepCommand(step.position(), step.instruction()))
        .toList();
  }

  private List<CreateRecipeCommand.RecipeIngredientCommand> toIngredientCommands(List<RecipeIngredientRequest> ingredients) {
    return ingredients.stream()
        .map(ingredient -> new CreateRecipeCommand.RecipeIngredientCommand(ingredient.ingredientId(), ingredient.position(),
            ingredient.quantity(), ingredient.unit(), ingredient.note()))
        .toList();
  }

  private List<RecipeStepResponse> toStepResponses(List<RecipeStep> steps) {
    return steps.stream()
        .map(step -> new RecipeStepResponse(step.getPosition(), step.getInstruction()))
        .toList();
  }

  private List<RecipeIngredientResponse> toIngredientResponses(List<RecipeIngredient> ingredients) {
    return ingredients.stream()
        .map(ingredient -> toIngredientResponse(ingredient))
        .toList();
  }

  private RecipeIngredientResponse toIngredientResponse(RecipeIngredient ingredient) {
    return new RecipeIngredientResponse(ingredient.getIngredient().getId(), ingredient.getIngredient().getName(),
        ingredient.getQuantity(), ingredient.getUnit(), ingredient.getNote(), ingredient.getPosition());
  }
}