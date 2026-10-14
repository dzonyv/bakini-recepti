package rs.bakinirecepti.recipe.application;

import java.util.Comparator;
import java.math.BigDecimal;
import jakarta.persistence.EntityManager;
import org.hibernate.Hibernate;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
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
  private final EntityManager entityManager;

  public RecipeApplicationService(AppUserRepository userRepository, CategoryRepository categoryRepository,
      IngredientRepository ingredientRepository, RecipeRepository recipeRepository, FavoriteRepository favoriteRepository, EntityManager entityManager) {
    this.userRepository = userRepository;
    this.categoryRepository = categoryRepository;
    this.ingredientRepository = ingredientRepository;
    this.recipeRepository = recipeRepository;
    this.favoriteRepository = favoriteRepository;
    this.entityManager = entityManager;
  }

  @Transactional
  public Recipe create(CreateRecipeCommand command) {
    if (command.imageUrl() != null && command.imageUrl().startsWith("/api/v1/"))
      throw new InvalidRecipeCommandException("imageUrl cannot reference an internal image on creation");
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
    if (command.title() == null || command.title().isBlank() || command.title().length() > 160) {
      throw new InvalidRecipeCommandException("title must contain between 1 and 160 characters");
    }
    if (command.description() != null && command.description().length() > 2000) {
      throw new InvalidRecipeCommandException("description must not exceed 2000 characters");
    }
    if (command.categoryId() == null || command.categoryId() < 1) {
      throw new InvalidRecipeCommandException("categoryId must be positive");
    }
    if (command.prepTimeMinutes() < 1 || command.prepTimeMinutes() > 10080) {
      throw new InvalidRecipeCommandException("prepTimeMinutes must be between 1 and 10080");
    }
    if (command.servings() < 1 || command.servings() > 1000) {
      throw new InvalidRecipeCommandException("servings must be between 1 and 1000");
    }
    if (command.difficulty() == null) {
      throw new InvalidRecipeCommandException("difficulty is required");
    }
    if (command.imageUrl() != null
        && (command.imageUrl().length() > 2048 || (!command.imageUrl().startsWith("https://")
            && !command.imageUrl().matches("/api/v1/(recipes/[0-9]+/image|demo-images/[a-z0-9-]+)")))) {
      throw new InvalidRecipeCommandException("imageUrl must be an HTTPS URL no longer than 2048 characters");
    }
    if (command.steps() == null || command.steps().isEmpty()) {
      throw new InvalidRecipeCommandException("recipe must contain at least one step");
    }
    if (command.steps().size() > 100) {
      throw new InvalidRecipeCommandException("recipe must not contain more than 100 steps");
    }
    if (command.ingredients() == null || command.ingredients().isEmpty()) {
      throw new InvalidRecipeCommandException("recipe must contain at least one ingredient");
    }
    if (command.ingredients().size() > 200) {
      throw new InvalidRecipeCommandException("recipe must not contain more than 200 ingredients");
    }
    command.steps().forEach(step -> {
      if (step.position() < 1 || step.instruction() == null || step.instruction().isBlank()
          || step.instruction().length() > 2000) {
        throw new InvalidRecipeCommandException("each step requires a positive position and instruction up to 2000 characters");
      }
    });
    command.ingredients().forEach(ingredient -> {
      if (ingredient.ingredientId() == null || ingredient.ingredientId() < 1 || ingredient.position() < 1
          || (ingredient.quantity() != null && ingredient.quantity().signum() <= 0)
          || (ingredient.unit() != null && ingredient.unit().length() > 32)
          || (ingredient.note() != null && ingredient.note().length() > 255)) {
        throw new InvalidRecipeCommandException("each ingredient line contains invalid data");
      }
    });
    if (command.ingredients().stream().anyMatch(line -> line.quantity() != null
        && (line.quantity().compareTo(new BigDecimal("9999999.999")) > 0
            || line.quantity().stripTrailingZeros().scale() > 3))) {
      throw new InvalidRecipeCommandException("quantity must fit NUMERIC(10,3) without rounding");
    }
    validateContinuousPositions(command.steps().stream().map(CreateRecipeCommand.RecipeStepCommand::position).toList(),
        "step");
    validateContinuousPositions(
        command.ingredients().stream().map(CreateRecipeCommand.RecipeIngredientCommand::position).toList(), "ingredient");
  }

  private void validateContinuousPositions(java.util.List<Integer> positions, String itemName) {
    var sorted = positions.stream().sorted().toList();
    for (int expected = 1; expected <= sorted.size(); expected++) {
      if (sorted.get(expected - 1) != expected) {
        throw new InvalidRecipeCommandException(itemName + " positions must be unique and continuous from 1");
      }
    }
  }
  @Transactional(readOnly = true)
  public Recipe getOwned(Long recipeId, Long ownerId) {
    Recipe recipe = recipeRepository.findByIdAndOwnerId(recipeId, ownerId)
        .orElseThrow(() -> new ResourceNotFoundException("recipe %d was not found".formatted(recipeId)));
    Hibernate.initialize(recipe.getSteps());
    Hibernate.initialize(recipe.getIngredients());
    recipe.getIngredients().forEach(line -> Hibernate.initialize(line.getIngredient()));
    return recipe;
  }

  @Transactional(readOnly = true)
  public OwnedRecipeDetail getVisibleDetail(Long recipeId, Long viewerId) {
    Recipe recipe = recipeRepository.findVisibleById(recipeId)
        .orElseThrow(() -> new ResourceNotFoundException("recipe %d was not found".formatted(recipeId)));
    Hibernate.initialize(recipe.getSteps());
    Hibernate.initialize(recipe.getIngredients());
    recipe.getIngredients().forEach(line -> Hibernate.initialize(line.getIngredient()));
    boolean isFavorite = favoriteRepository.existsByUserIdAndRecipeId(viewerId, recipeId);
    return new OwnedRecipeDetail(recipe, isFavorite);
  }
  @Transactional
  public OwnedRecipeDetail update(UpdateRecipeCommand command) {
    if (command.version() == null || command.version() < 0) {
      throw new InvalidRecipeCommandException("version must be non-negative and present");
    }
    var content = command.content();
    Recipe recipe = getOwned(command.recipeId(), content.ownerId());
    if (recipe.getImageUrl() != null && recipe.getImageUrl().startsWith("/api/v1/recipes/")
        && !recipe.getImageUrl().equals(content.imageUrl()))
      throw new InvalidRecipeCommandException("Use the image endpoint to change an uploaded image.");
    if (content.imageUrl() != null && content.imageUrl().startsWith("/api/v1/")
        && !content.imageUrl().equals(recipe.getImageUrl()))
      throw new InvalidRecipeCommandException("imageUrl must belong to this recipe.");
    if (!command.version().equals(recipe.getVersion())) {
      throw new RecipeVersionConflictException();
    }
    validateCreateCommand(content);
    var category = categoryRepository.findById(content.categoryId())
        .orElseThrow(() -> new ResourceNotFoundException("category %d was not found".formatted(content.categoryId())));
    if (!category.isActive() && !java.util.Objects.equals(content.categoryId(), recipe.getCategory().getId())) {
      throw new InactiveCategoryException(content.categoryId());
    }
    // Resolve every reference before changing the managed aggregate.
    var replacementIngredients = content.ingredients().stream()
        .sorted(Comparator.comparingInt(CreateRecipeCommand.RecipeIngredientCommand::position))
        .map(line -> {
          var ingredient = ingredientRepository.findById(line.ingredientId())
              .orElseThrow(() -> new ResourceNotFoundException("ingredient %d was not found".formatted(line.ingredientId())));
          return new RecipeIngredient(ingredient, line.position(), line.quantity(), line.unit(), line.note());
        }).toList();
    var replacementSteps = content.steps().stream()
        .sorted(Comparator.comparingInt(CreateRecipeCommand.RecipeStepCommand::position))
        .map(step -> new RecipeStep(step.position(), step.instruction())).toList();
    recipe.updateDetails(category, content.title(), content.description(), content.prepTimeMinutes(),
        content.servings(), content.difficulty(), content.imageUrl());
    recipe.clearPreparation();
    // Remove old positions before inserts to preserve immediate PostgreSQL unique constraints.
    // This flush also checks @Version; any concurrent conflict rolls back the entire transaction.
    recipeRepository.flush();
    replacementIngredients.forEach(recipe::addIngredient);
    replacementSteps.forEach(recipe::addStep);
    recipeRepository.flush();
    // Return the persisted timestamp/decimal precision and final version, just like a subsequent GET.
    entityManager.refresh(recipe);
    return new OwnedRecipeDetail(recipe, favoriteRepository.existsByUserIdAndRecipeId(content.ownerId(), recipe.getId()));
  }

  @Transactional
  public void deleteOwned(Long recipeId, Long ownerId) {
    recipeRepository.delete(getOwned(recipeId, ownerId));
  }

  @Transactional
  public void addFavorite(Long recipeId, Long userId) {
    validateFavoriteRecipeId(recipeId);
    recipeRepository.findVisibleById(recipeId)
        .orElseThrow(() -> new ResourceNotFoundException("recipe %d was not found".formatted(recipeId)));
    // The unique key handles simultaneous PUTs without a check-then-insert race.
    favoriteRepository.insertOwnedIfAbsent(userId, recipeId);
  }

  @Transactional
  public void removeFavorite(Long recipeId, Long userId) {
    validateFavoriteRecipeId(recipeId);
    // Do not reveal recipe existence; only the caller's relation can be removed.
    favoriteRepository.deleteForUser(userId, recipeId);
  }

  private void validateFavoriteRecipeId(Long recipeId) {
    if (recipeId == null || recipeId < 1) {
      throw new InvalidRecipeQueryException("recipeId must be positive.");
    }
  }
}
