package rs.bakinirecepti.ai.application;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.ai.api.RecipeDraftIngredientResponse;
import rs.bakinirecepti.ai.api.RecipeDraftResponse;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Difficulty;

@Service
@Profile("!test")
public class RecipeDraftService {

  private final OpenRouterRecipeClient openRouterRecipeClient;
  private final CategoryRepository categoryRepository;
  private final IngredientRepository ingredientRepository;

  public RecipeDraftService(OpenRouterRecipeClient openRouterRecipeClient,
      CategoryRepository categoryRepository, IngredientRepository ingredientRepository) {
    this.openRouterRecipeClient = openRouterRecipeClient;
    this.categoryRepository = categoryRepository;
    this.ingredientRepository = ingredientRepository;
  }

  @Transactional(readOnly = true)
  public RecipeDraftResponse create(String transcript) {
    List<Category> categories = categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc();
    List<Ingredient> ingredients = ingredientRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));
    JsonNode draft = openRouterRecipeClient.createRecipeDraft(transcript,
        categories.stream().map(Category::getSlug).toList(),
        ingredients.stream().map(Ingredient::getName).toList());

    Map<String, Category> categoriesBySlug = categories.stream()
        .collect(Collectors.toMap(Category::getSlug, Function.identity()));
    Map<String, Ingredient> ingredientsByName = ingredients.stream()
        .collect(Collectors.toMap(item -> normalize(item.getName()), Function.identity()));

    List<String> warnings = new ArrayList<>();
    Category category = categoriesBySlug.get(text(draft, "categorySlug", 120));
    if (category == null) warnings.add("AI nije prepoznao kategoriju. Izaberite je ručno.");

    List<RecipeDraftIngredientResponse> matchedIngredients = new ArrayList<>();
    JsonNode ingredientNodes = draft.path("ingredients");
    if (ingredientNodes.isArray()) {
      for (JsonNode item : ingredientNodes) {
        String name = text(item, "name", 120);
        Ingredient ingredient = ingredientsByName.get(normalize(name));
        if (ingredient == null) {
          if (!name.isBlank()) warnings.add("Sastojak „" + name + "” nije pronađen u katalogu.");
          continue;
        }
        matchedIngredients.add(new RecipeDraftIngredientResponse(ingredient.getId(), ingredient.getName(),
            decimal(item, "quantity"), nullableText(item, "unit", 32), nullableText(item, "note", 255)));
      }
    }
    if (matchedIngredients.isEmpty()) warnings.add("AI nije povezao nijedan sastojak iz kataloga.");

    List<String> steps = new ArrayList<>();
    JsonNode stepNodes = draft.path("steps");
    if (stepNodes.isArray()) {
      for (JsonNode step : stepNodes) {
        String instruction = limit(step.asText(""), 2000).trim();
        if (!instruction.isBlank() && steps.size() < 100) steps.add(instruction);
      }
    }
    if (steps.isEmpty()) warnings.add("AI nije prepoznao korake pripreme.");

    String title = text(draft, "title", 160);
    if (title.isBlank()) throw new AiUnavailableException();
    String description = nullableText(draft, "description", 2000);
    if (description == null) description = "Domaći recept za " + title + ".";

    return new RecipeDraftResponse(title, description,
        category == null ? null : category.getId(), difficulty(draft.path("difficulty").asText()),
        integer(draft, "prepTimeMinutes", 30, 1, 10080),
        integer(draft, "servings", 4, 1, 1000), matchedIngredients, steps, warnings);
  }

  private Difficulty difficulty(String value) {
    try {
      return Difficulty.valueOf(value);
    } catch (IllegalArgumentException exception) {
      return Difficulty.EASY;
    }
  }

  private BigDecimal decimal(JsonNode node, String field) {
    JsonNode value = node.path(field);
    if (!value.isNumber()) return null;
    BigDecimal result = value.decimalValue();
    return result.signum() > 0 && result.scale() <= 3 ? result : null;
  }

  private int integer(JsonNode node, String field, int fallback, int min, int max) {
    JsonNode value = node.path(field);
    if (!value.canConvertToInt()) return fallback;
    return Math.clamp(value.intValue(), min, max);
  }

  private String nullableText(JsonNode node, String field, int maxLength) {
    String value = text(node, field, maxLength);
    return value.isBlank() ? null : value;
  }

  private String text(JsonNode node, String field, int maxLength) {
    return limit(node.path(field).asText(""), maxLength).trim();
  }

  private String limit(String value, int maxLength) {
    return value.length() <= maxLength ? value : value.substring(0, maxLength);
  }

  private String normalize(String value) {
    return Normalizer.normalize(value, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .toLowerCase(Locale.ROOT)
        .replaceAll("[^a-z0-9]+", "-")
        .replaceAll("(^-|-$)", "");
  }

}