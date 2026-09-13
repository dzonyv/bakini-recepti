package rs.bakinirecepti.recipe.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import rs.bakinirecepti.category.api.CategoryMapper;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;
import rs.bakinirecepti.recipe.domain.RecipeStep;

class RecipeMapperTest {

  private final RecipeMapper mapper = new RecipeMapper(new CategoryMapper());

  @Test
  void mapsCreateRequestToServiceCommandWithOwnerSuppliedByCaller() {
    CreateRecipeRequest request = new CreateRecipeRequest("Pita", "Topla pita", 2L, 45, 6, Difficulty.MEDIUM, null,
        List.of(new RecipeIngredientRequest(3L, new BigDecimal("500.000"), "g", null, 1)),
        List.of(new RecipeStepRequest(1, "Ispeći.")));

    var command = mapper.toCreateCommand(request, 9L);

    assertThat(command.ownerId()).isEqualTo(9L);
    assertThat(command.categoryId()).isEqualTo(2L);
    assertThat(command.ingredients()).containsExactly(new rs.bakinirecepti.recipe.application.CreateRecipeCommand.RecipeIngredientCommand(
        3L, 1, new BigDecimal("500.000"), "g", null));
    assertThat(command.steps()).containsExactly(new rs.bakinirecepti.recipe.application.CreateRecipeCommand.RecipeStepCommand(1, "Ispeći."));
  }

  @Test
  void mapsRecipeDetailWithoutExposingEntities() {
    OffsetDateTime createdAt = OffsetDateTime.parse("2026-08-24T10:15:30Z");
    OffsetDateTime updatedAt = OffsetDateTime.parse("2026-08-24T11:15:30Z");
    Recipe recipe = Mockito.mock(Recipe.class);
    Category category = Mockito.mock(Category.class);
    Ingredient ingredient = Mockito.mock(Ingredient.class);
    RecipeIngredient recipeIngredient = Mockito.mock(RecipeIngredient.class);
    RecipeStep step = Mockito.mock(RecipeStep.class);
    var owner = Mockito.mock(rs.bakinirecepti.user.domain.AppUser.class);

    when(recipe.getId()).thenReturn(42L);
    when(recipe.getOwner()).thenReturn(owner);
    when(owner.getId()).thenReturn(7L);
    when(recipe.getTitle()).thenReturn("Pasulj");
    when(recipe.getDescription()).thenReturn("Kuvan polako.");
    when(recipe.getCategory()).thenReturn(category);
    when(recipe.getPrepTimeMinutes()).thenReturn(90);
    when(recipe.getServings()).thenReturn(6);
    when(recipe.getDifficulty()).thenReturn(Difficulty.MEDIUM);
    when(recipe.getImageUrl()).thenReturn("https://images.example.test/pasulj.jpg");
    when(recipe.getIngredients()).thenReturn(List.of(recipeIngredient));
    when(recipe.getSteps()).thenReturn(List.of(step));
    when(recipe.getCreatedAt()).thenReturn(createdAt);
    when(recipe.getUpdatedAt()).thenReturn(updatedAt);
    when(recipe.getVersion()).thenReturn(3L);
    when(category.getId()).thenReturn(1L);
    when(category.getName()).thenReturn("Glavno jelo");
    when(category.getSlug()).thenReturn("glavno-jelo");
    when(recipeIngredient.getIngredient()).thenReturn(ingredient);
    when(recipeIngredient.getQuantity()).thenReturn(new BigDecimal("500.000"));
    when(recipeIngredient.getUnit()).thenReturn("g");
    when(recipeIngredient.getNote()).thenReturn("potopljen");
    when(recipeIngredient.getPosition()).thenReturn(1);
    when(ingredient.getId()).thenReturn(12L);
    when(ingredient.getName()).thenReturn("beli pasulj");
    when(step.getPosition()).thenReturn(1);
    when(step.getInstruction()).thenReturn("Potopiti preko noći.");

    RecipeDetailResponse response = mapper.toDetailResponse(recipe, true, 7L);

    assertThat(response.id()).isEqualTo(42L);
    assertThat(response.category().slug()).isEqualTo("glavno-jelo");
    assertThat(response.ingredients()).containsExactly(new RecipeIngredientResponse(12L, "beli pasulj",
        new BigDecimal("500.000"), "g", "potopljen", 1));
    assertThat(response.steps()).containsExactly(new RecipeStepResponse(1, "Potopiti preko noći."));
    assertThat(response.isFavorite()).isTrue();
    assertThat(response.canEdit()).isTrue();
    assertThat(response.version()).isEqualTo(3L);
    assertThat(response.createdAt()).isEqualTo(createdAt);
    assertThat(response.updatedAt()).isEqualTo(updatedAt);
  }
  @Test
  void mapsUpdateIdentityFromCallerAndVersionFromRequest() {
    var request = new UpdateRecipeRequest("Updated", null, 3L, 30, 4, Difficulty.EASY, null,
        List.of(new RecipeIngredientRequest(4L, BigDecimal.ONE, "g", "Note", 1)),
        List.of(new RecipeStepRequest(1, "Mix.")), 7L);
    var command = mapper.toUpdateCommand(request, 42L, 9L);
    assertThat(command.recipeId()).isEqualTo(42L);
    assertThat(command.version()).isEqualTo(7L);
    assertThat(command.content().ownerId()).isEqualTo(9L);
    assertThat(command.content().categoryId()).isEqualTo(3L);
    assertThat(command.content().ingredients().getFirst().ingredientId()).isEqualTo(4L);
    assertThat(command.content().steps().getFirst().instruction()).isEqualTo("Mix.");
  }
}
