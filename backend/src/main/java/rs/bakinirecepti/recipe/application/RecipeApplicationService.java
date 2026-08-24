package rs.bakinirecepti.recipe.application;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;
import rs.bakinirecepti.recipe.domain.RecipeStep;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Service
@Profile("!test")
public class RecipeApplicationService {

  private final AppUserRepository userRepository;
  private final CategoryRepository categoryRepository;
  private final IngredientRepository ingredientRepository;
  private final RecipeRepository recipeRepository;
  private final FavoriteRepository favoriteRepository;

  public RecipeApplicationService(AppUserRepository userRepository, CategoryRepository categoryRepository,
      IngredientRepository ingredientRepository, RecipeRepository recipeRepository, FavoriteRepository favoriteRepository) {
    this.userRepository = userRepository;
    this.categoryRepository = categoryRepository;
    this.ingredientRepository = ingredientRepository;
    this.recipeRepository = recipeRepository;
    this.favoriteRepository = favoriteRepository;
  }

  @Transactional
  public Recipe create(CreateRecipeCommand command) {
    validateCreateCommand(command);

    var owner = userRepository.findById(command.ownerId())
        .orElseThrow(() -> new ResourceNotFoundException("owner %d was not found".formatted(command.ownerId())));
    var category = categoryRepository.findById(command.categoryId())
        .orElseThrow(() -> new ResourceNotFoundException("category %d was not found".formatted(command.categoryId())));
    if (!category.isActive()) {
      throw new InactiveCategoryException(command.categoryId());
    }
    var recipe = new Recipe(owner, category, command.title(), command.description(), command.prepTimeMinutes(),
        command.servings(), command.difficulty(), command.imageUrl());
    command.steps().forEach(step -> recipe.addStep(new RecipeStep(step.position(), step.instruction())));
    command.ingredients().forEach(line -> {
      var ingredient = ingredientRepository.findById(line.ingredientId())
          .orElseThrow(() -> new ResourceNotFoundException("ingredient %d was not found".formatted(line.ingredientId())));
      recipe.addIngredient(new RecipeIngredient(ingredient, line.position(), line.quantity(), line.unit(), line.note()));
    });
    return recipeRepository.save(recipe);
  }


  private void validateCreateCommand(CreateRecipeCommand command) {
    if (command.steps() == null || command.steps().isEmpty()) {
      throw new InvalidRecipeCommandException("recipe must contain at least one step");
    }
    if (command.ingredients() == null || command.ingredients().isEmpty()) {
      throw new InvalidRecipeCommandException("recipe must contain at least one ingredient");
    }
  }
  @Transactional(readOnly = true)
  public Recipe getOwned(Long recipeId, Long ownerId) {
    return recipeRepository.findByIdAndOwnerId(recipeId, ownerId)
        .orElseThrow(() -> new ResourceNotFoundException("recipe %d was not found".formatted(recipeId)));
  }

  @Transactional
  public void deleteOwned(Long recipeId, Long ownerId) {
    recipeRepository.delete(getOwned(recipeId, ownerId));
  }

  @Transactional
  public void addFavorite(Long recipeId, Long userId) {
    if (favoriteRepository.existsByUserIdAndRecipeId(userId, recipeId)) {
      return;
    }
    var user = userRepository.findById(userId)
        .orElseThrow(() -> new ResourceNotFoundException("user %d was not found".formatted(userId)));
    var recipe = recipeRepository.findById(recipeId)
        .orElseThrow(() -> new ResourceNotFoundException("recipe %d was not found".formatted(recipeId)));
    favoriteRepository.save(new Favorite(user, recipe));
  }
}