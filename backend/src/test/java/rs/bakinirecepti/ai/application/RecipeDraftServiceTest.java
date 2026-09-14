package rs.bakinirecepti.ai.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;

class RecipeDraftServiceTest {

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void mapsOnlyCatalogCategoriesAndIngredientsFromAiDraft() throws Exception {
    OpenRouterRecipeClient client = mock(OpenRouterRecipeClient.class);
    CategoryRepository categories = mock(CategoryRepository.class);
    IngredientRepository ingredients = mock(IngredientRepository.class);
    Category mainDish = mock(Category.class);
    Ingredient bean = mock(Ingredient.class);

    when(mainDish.getId()).thenReturn(1L);
    when(mainDish.getSlug()).thenReturn("glavno-jelo");
    when(bean.getId()).thenReturn(7L);
    when(bean.getName()).thenReturn("Pasulj");
    when(categories.findByActiveTrueOrderByDisplayOrderAscNameAsc()).thenReturn(java.util.List.of(mainDish));
    when(ingredients.findAll(any(org.springframework.data.domain.Sort.class))).thenReturn(java.util.List.of(bean));
    when(client.createRecipeDraft(any(), any(), any())).thenReturn(objectMapper.readTree("""
        {
          "title":"Posni pasulj",
          "description":"",
          "categorySlug":"glavno-jelo",
          "difficulty":"EASY",
          "prepTimeMinutes":90,
          "servings":4,
          "ingredients":[
            {"name":"Pasulj","quantity":500,"unit":"g","note":"potopljen"},
            {"name":"Nepostojeći sastojak","quantity":1,"unit":"kom","note":null}
          ],
          "steps":["Potopiti pasulj.", "Kuvati dok ne omekša."]
        }
        """));

    var draft = new RecipeDraftService(client, categories, ingredients)
        .create("Ispričani recept");

    assertThat(draft.title()).isEqualTo("Posni pasulj");
    assertThat(draft.description()).isEqualTo("Domaći recept za Posni pasulj.");
    assertThat(draft.categoryId()).isEqualTo(1L);
    assertThat(draft.ingredients()).singleElement()
        .extracting(item -> item.ingredientId(), item -> item.quantity())
        .containsExactly(7L, new java.math.BigDecimal("500"));
    assertThat(draft.steps()).containsExactly("Potopiti pasulj.", "Kuvati dok ne omekša.");
    assertThat(draft.warnings()).anyMatch(message -> message.contains("Nepostojeći sastojak"));
  }
}