package rs.bakinirecepti.recipe.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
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
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class RecipeApplicationServiceTest {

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
  void leavesFavoriteUnchangedWhenItAlreadyExists() {
    when(favoriteRepository.existsByUserIdAndRecipeId(1L, 2L)).thenReturn(true);

    recipeService.addFavorite(2L, 1L);

    verify(favoriteRepository).existsByUserIdAndRecipeId(1L, 2L);
    verifyNoInteractions(userRepository, recipeRepository);
  }

  @Test
  void rejectsAccessToRecipeOutsideOwnerScope() {
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> recipeService.getOwned(2L, 1L))
        .isInstanceOf(ResourceNotFoundException.class)
        .hasMessage("recipe 2 was not found");
  }

  @Test
  void detailUsesFavoriteStateOfTheOwner() {
    Recipe recipe = mock(Recipe.class);
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.of(recipe));
    when(favoriteRepository.existsByUserIdAndRecipeId(1L, 2L)).thenReturn(true);

    OwnedRecipeDetail detail = recipeService.getOwnedDetail(2L, 1L);

    assertThat(detail.recipe()).isSameAs(recipe);
    assertThat(detail.isFavorite()).isTrue();
  }

  @Test
  void detailRejectsForeignRecipeBeforeReadingFavorites() {
    when(recipeRepository.findByIdAndOwnerId(2L, 1L)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> recipeService.getOwnedDetail(2L, 1L))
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
}