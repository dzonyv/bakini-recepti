package rs.bakinirecepti.recipe.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import org.springframework.test.util.ReflectionTestUtils;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class RecipeApplicationServiceTest {

  @Mock private jakarta.persistence.EntityManager entityManager;
  @Mock private AppUserRepository userRepository;
  @Mock private CategoryRepository categoryRepository;
  @Mock private IngredientRepository ingredientRepository;
  @Mock private RecipeRepository recipeRepository;
  @Mock private FavoriteRepository favoriteRepository;

  @InjectMocks private RecipeApplicationService recipeService;

  @Test
  void rejectsRecipeWithoutStepsBeforeAccessingPersistence() {
    CreateRecipeCommand command = new CreateRecipeCommand(1L, 2L, "Pita", null, 30, 4, Difficulty.EASY, null, List.of(),
        List.of(new CreateRecipeCommand.RecipeIngredientCommand(3L, 1, BigDecimal.ONE, "g", null)));

    assertThatThrownBy(() -> recipeService.create(command))
        .isInstanceOf(InvalidRecipeCommandException.class)
        .hasMessage("recipe must contain at least one step");

    verifyNoInteractions(userRepository, categoryRepository, ingredientRepository, recipeRepository, favoriteRepository);
  }

  @Test
  void createRejectsQuantitiesThatWouldBeRoundedOrOverflowBeforePersistence() {
    for (BigDecimal quantity : List.of(new BigDecimal("1.2345"), new BigDecimal("10000000"))) {
      CreateRecipeCommand command = new CreateRecipeCommand(1L, 2L, "Pita", null, 30, 4, Difficulty.EASY, null,
          List.of(new CreateRecipeCommand.RecipeStepCommand(1, "Mix.")),
          List.of(new CreateRecipeCommand.RecipeIngredientCommand(3L, 1, quantity, "g", null)));

      assertThatThrownBy(() -> recipeService.create(command))
          .isInstanceOf(InvalidRecipeCommandException.class)
          .hasMessage("quantity must fit NUMERIC(10,3) without rounding");
    }

    verifyNoInteractions(userRepository, categoryRepository, ingredientRepository, recipeRepository, favoriteRepository);
  }

  @Test
  void addsSharedRecipeToFavoritesUsingAtomicInsert() {
    when(recipeRepository.findVisibleById(2L)).thenReturn(Optional.of(mock(Recipe.class)));
    recipeService.addFavorite(2L, 1L);
    verify(favoriteRepository).insertOwnedIfAbsent(1L, 2L);
    verifyNoInteractions(userRepository);
  }

  @Test
  void rejectsMissingSharedRecipeBeforeWriting() {
    when(recipeRepository.findVisibleById(2L)).thenReturn(Optional.empty());
    assertThatThrownBy(() -> recipeService.addFavorite(2L, 1L)).isInstanceOf(ResourceNotFoundException.class);
    verifyNoInteractions(favoriteRepository, userRepository);
  }

  @Test
  void removesOnlyCallerRelationWithoutRevealingRecipeExistence() {
    recipeService.removeFavorite(2L, 1L);
    verify(favoriteRepository).deleteForUser(1L, 2L);
    verifyNoInteractions(recipeRepository, userRepository);
  }

  @Test
  void rejectsInvalidFavoriteIdsBeforePersistence() {
    assertThatThrownBy(() -> recipeService.addFavorite(0L, 1L)).isInstanceOf(InvalidRecipeQueryException.class);
    assertThatThrownBy(() -> recipeService.removeFavorite(-1L, 1L)).isInstanceOf(InvalidRecipeQueryException.class);
    verifyNoInteractions(recipeRepository, favoriteRepository);
  }

  @Test
  void rejectsAccessToRecipeOutsideOwnerScope() {
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> recipeService.getOwned(2L, 1L))
        .isInstanceOf(ResourceNotFoundException.class)
        .hasMessage("recipe 2 was not found");
  }

  @Test
  void detailUsesFavoriteStateOfTheViewer() {
    Recipe recipe = mock(Recipe.class);
    when(recipeRepository.findVisibleById(2L)).thenReturn(Optional.of(recipe));
    when(favoriteRepository.existsByUserIdAndRecipeId(1L, 2L)).thenReturn(true);

    OwnedRecipeDetail detail = recipeService.getVisibleDetail(2L, 1L);

    assertThat(detail.recipe()).isSameAs(recipe);
    assertThat(detail.isFavorite()).isTrue();
  }

  @Test
  void detailRejectsMissingRecipeBeforeReadingFavorites() {
    when(recipeRepository.findVisibleById(2L)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> recipeService.getVisibleDetail(2L, 1L))
        .isInstanceOf(ResourceNotFoundException.class);

    verifyNoInteractions(favoriteRepository);
  }
  @Test
  void deletesRecipeOnlyAfterOwnershipLookup() {
    Recipe recipe = mock(Recipe.class);
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));

    recipeService.deleteOwned(2L, 1L);

    verify(recipeRepository).delete(recipe);
  }
  @Test
  void updateChecksOwnershipBeforeVersionOrCatalogAccess() {
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.empty());
    assertThatThrownBy(() -> recipeService.update(updateCommand(99L)))
        .isInstanceOf(ResourceNotFoundException.class);
    verifyNoInteractions(categoryRepository, ingredientRepository, favoriteRepository);
  }

  @Test
  void staleUpdateDoesNotMutateRecipeOrAccessCatalogs() {
    Recipe recipe = ownedRecipe();
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));
    assertThatThrownBy(() -> recipeService.update(updateCommand(1L)))
        .isInstanceOf(RecipeVersionConflictException.class);
    assertThat(recipe.getTitle()).isEqualTo("Original");
    verifyNoInteractions(categoryRepository, ingredientRepository, favoriteRepository);
  }

  @Test
  void updateRejectsMissingVersionBeforePersistence() {
    assertThatThrownBy(() -> recipeService.update(updateCommand(null)))
        .isInstanceOf(InvalidRecipeCommandException.class);
    verifyNoInteractions(recipeRepository, categoryRepository, ingredientRepository, favoriteRepository);
  }

  @Test
  void updateRejectsInactiveCategoryWithoutMutatingRecipe() {
    Recipe recipe = ownedRecipe();
    Category category = new Category("Inactive", "inactive", 1);
    category.deactivate();
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));
    when(categoryRepository.findById(3L)).thenReturn(Optional.of(category));
    assertThatThrownBy(() -> recipeService.update(updateCommand(0L)))
        .isInstanceOf(InactiveCategoryException.class);
    assertThat(recipe.getTitle()).isEqualTo("Original");
    verifyNoInteractions(ingredientRepository, favoriteRepository);
  }

  @Test
  void updateResolvesAllReferencesBeforeMutatingRecipe() {
    Recipe recipe = ownedRecipe();
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));
    when(categoryRepository.findById(3L)).thenReturn(Optional.of(recipe.getCategory()));
    when(ingredientRepository.findById(4L)).thenReturn(Optional.empty());
    assertThatThrownBy(() -> recipeService.update(updateCommand(0L)))
        .isInstanceOf(ResourceNotFoundException.class);
    assertThat(recipe.getTitle()).isEqualTo("Original");
    assertThat(recipe.getUpdatedAt()).isNull();
    verifyNoInteractions(favoriteRepository);
  }

  @Test
  void updateReplacesContentAndReturnsOwnerFavoriteState() {
    Recipe recipe = ownedRecipe();
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));
    when(categoryRepository.findById(3L)).thenReturn(Optional.of(recipe.getCategory()));
    when(ingredientRepository.findById(4L)).thenReturn(Optional.of(new Ingredient("Salt", "salt")));
    when(favoriteRepository.existsByUserIdAndRecipeId(1L, 2L)).thenReturn(true);
    var result = recipeService.update(updateCommand(0L));
    assertThat(result.recipe()).isSameAs(recipe);
    assertThat(result.isFavorite()).isTrue();
    assertThat(recipe.getTitle()).isEqualTo("Updated");
    assertThat(recipe.getUpdatedAt()).isNotNull();
    assertThat(recipe.getSteps()).hasSize(1);
    assertThat(recipe.getIngredients()).hasSize(1);
    verify(recipeRepository, times(2)).flush();
    verifyNoInteractions(userRepository);
  }

  private UpdateRecipeCommand updateCommand(Long version) {
    var content = new CreateRecipeCommand(1L, 3L, "Updated", null, 30, 4, Difficulty.EASY, null,
        List.of(new CreateRecipeCommand.RecipeStepCommand(1, "Mix.")),
        List.of(new CreateRecipeCommand.RecipeIngredientCommand(4L, 1, BigDecimal.ONE, "g", null)));
    return new UpdateRecipeCommand(2L, version, content);
  }

  private Recipe ownedRecipe() {
    var owner = new AppUser("owner@example.test", "owner@example.test", "Owner", "hash", Role.USER, UserStatus.ACTIVE);
    var category = new Category("Category", "category", 1);
    var recipe = new Recipe(owner, category, "Original", null, 10, 2, Difficulty.EASY, null);
    ReflectionTestUtils.setField(recipe, "id", 2L);
    ReflectionTestUtils.setField(recipe, "version", 0L);
    return recipe;
  }
}
