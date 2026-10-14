package rs.bakinirecepti.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeIngredientRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class CatalogAdminServiceTest {
  @Mock AppUserRepository users;
  @Mock CategoryRepository categories;
  @Mock IngredientRepository ingredients;
  @Mock RecipeRepository recipes;
  @Mock RecipeIngredientRepository recipeIngredients;
  @InjectMocks CatalogAdminService service;

  @Test void deniesNonAdmin() {
    when(users.findById(1L)).thenReturn(Optional.of(user(Role.USER)));
    assertThatThrownBy(() -> service.createCategory(1L, "Supe", null))
        .isInstanceOf(AccessDeniedException.class);
  }

  @Test void normalizesAndRejectsDuplicateIngredient() {
    when(users.findById(1L)).thenReturn(Optional.of(user(Role.ADMIN)));
    when(ingredients.findByNormalizedName("crni-luk")).thenReturn(Optional.empty());
    when(ingredients.saveAndFlush(any(Ingredient.class))).thenAnswer(invocation -> invocation.getArgument(0));
    Ingredient created = service.createIngredient(1L, "  Crni   luk  ");
    assertThat(created.getName()).isEqualTo("Crni luk");
    assertThat(created.getNormalizedName()).isEqualTo("crni-luk");
    when(ingredients.findByNormalizedName("crni-luk")).thenReturn(Optional.of(created));
    assertThatThrownBy(() -> service.createIngredient(1L, "crni LUK"))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test void preservesIngredientKeptInPantry() {
    when(users.findById(1L)).thenReturn(Optional.of(user(Role.ADMIN)));
    when(ingredients.findById(4L)).thenReturn(Optional.of(new Ingredient("So", "so")));
    when(recipeIngredients.existsByIngredientId(4L)).thenReturn(false);
    when(ingredients.isInAnyPantry(4L)).thenReturn(true);
    assertThatThrownBy(() -> service.deleteIngredient(1L, 4L))
        .isInstanceOf(IllegalArgumentException.class).hasMessage("Ingredient is used in pantries.");
  }

  @Test void preservesUsedCategory() {
    when(users.findById(1L)).thenReturn(Optional.of(user(Role.ADMIN)));
    when(categories.findById(3L)).thenReturn(Optional.of(new Category("Supe", "supe", 0)));
    when(recipes.existsByCategoryId(3L)).thenReturn(true);
    assertThatThrownBy(() -> service.deleteCategory(1L, 3L))
        .isInstanceOf(IllegalArgumentException.class);
  }

  private AppUser user(Role role) {
    return new AppUser("a@example.test", "a@example.test", "Admin", "hash", role, UserStatus.ACTIVE);
  }
}
