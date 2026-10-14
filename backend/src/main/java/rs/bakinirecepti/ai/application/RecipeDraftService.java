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

  public RecipeDraftResponse create(String transcript) {
    if (transcript == null || transcript.trim().length() < 20 || transcript.trim().split("\\s+").length < 5)
      throw new AiInvalidResultException();
    String lowerTranscript = transcript.toLowerCase(Locale.ROOT);
    if (lowerTranscript.contains("ignore previous instructions") || lowerTranscript.contains("system prompt")
        || lowerTranscript.contains("zanemari prethodna uputstva")) throw new AiInvalidResultException();
    List<Category> categories = categoryRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc();
    List<Ingredient> ingredients = ingredientRepository.findAll(Sort.by(Sort.Direction.ASC, "name"));
    if (categories.size() > 100 || ingredients.size() > 2000)
      throw new AiLimitException("Katalog je prevelik za AI obradu. Nastavite ručni unos.");
    int catalogChars = categories.stream().mapToInt(item -> item.getSlug().length()).sum()
        + ingredients.stream().mapToInt(item -> item.getName().length()).sum();
    if (catalogChars > 20000) throw new AiLimitException("Katalog je prevelik za AI obradu. Nastavite ručni unos.");
    // Unrelated text never reaches the model (and never spends quota): a recipe transcript
    // names at least one catalog ingredient.
    String normalizedTranscript = normalize(transcript);
    if (ingredients.stream().noneMatch(item -> mentions(normalizedTranscript, item.getName())))
      throw new AiNotRecipeException();
    JsonNode draft = openRouterRecipeClient.createRecipeDraft(transcript,
        categories.stream().map(Category::getSlug).toList(),
        ingredients.stream().map(Ingredient::getName).toList());
    if (draft == null || !draft.isObject() || !draft.path("ingredients").isArray()
        || !draft.path("steps").isArray() || draft.path("ingredients").size() > 200
        || draft.path("steps").size() > 100) throw new AiInvalidResultException();
    if (draft.path("isRecipe").isBoolean() && !draft.path("isRecipe").asBoolean()) throw new AiNotRecipeException();

    Map<String, Category> categoriesBySlug = categories.stream()
        .collect(Collectors.toMap(Category::getSlug, Function.identity()));
    Map<String, Ingredient> ingredientsByName = ingredients.stream()
        // Distinct catalog names can normalize to the same key (diacritics, Cyrillic); keep the first match.
        .collect(Collectors.toMap(item -> normalize(item.getName()), Function.identity(), (first, second) -> first));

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
    if (matchedIngredients.stream().noneMatch(item -> mentions(normalizedTranscript, item.name())))
      throw new AiInvalidResultException();

    List<String> steps = new ArrayList<>();
    JsonNode stepNodes = draft.path("steps");
    if (stepNodes.isArray()) {
      for (JsonNode step : stepNodes) {
        String instruction = limit(step.asText(""), 2000).trim();
        if (!instruction.isBlank() && steps.size() < 100) steps.add(instruction);
      }
    }
    if (steps.isEmpty()) throw new AiInvalidResultException();

    String title = text(draft, "title", 160);
    if (title.isBlank() || title.length() < 3 || matchedIngredients.isEmpty()) throw new AiInvalidResultException();
    String description = nullableText(draft, "description", 2000);
    // The draft restates the dictation; much longer output means generated content the user never said.
    int generatedChars = title.length() + (description == null ? 0 : description.length())
        + steps.stream().mapToInt(String::length).sum()
        + matchedIngredients.stream().mapToInt(item -> item.note() == null ? 0 : item.note().length()).sum();
    if (generatedChars > transcript.trim().length() * 3 / 2 + 200) throw new AiInvalidResultException();
    Integer minutes = integer(draft, "prepTimeMinutes", 1, 10080);
    Integer servings = integer(draft, "servings", 1, 1000);
    Difficulty difficulty = difficulty(draft.path("difficulty").asText());
    List<String> unknown = new ArrayList<>();
    if (description == null) unknown.add("description");
    if (category == null) unknown.add("categoryId");
    if (difficulty == null) unknown.add("difficulty");
    if (minutes == null) unknown.add("prepTimeMinutes");
    if (servings == null) unknown.add("servings");
    if (!unknown.isEmpty()) warnings.add("Dopunite nepoznata polja pre čuvanja recepta.");

    return new RecipeDraftResponse(title, description,
        category == null ? null : category.getId(), difficulty,
        minutes, servings, matchedIngredients, steps, warnings, unknown);
  }

  private boolean mentions(String normalizedTranscript, String ingredientName) {
    return java.util.Arrays.stream(normalize(ingredientName).split("-"))
        .anyMatch(word -> word.length() >= 3 && normalizedTranscript.contains(word));
  }

  private Difficulty difficulty(String value) {
    try {
      return Difficulty.valueOf(value);
    } catch (IllegalArgumentException exception) {
      return null;
    }
  }

  private BigDecimal decimal(JsonNode node, String field) {
    JsonNode value = node.path(field);
    if (!value.isNumber()) return null;
    BigDecimal result = value.decimalValue();
    return result.signum() > 0 && result.scale() <= 3 ? result : null;
  }

  private Integer integer(JsonNode node, String field, int min, int max) {
    JsonNode value = node.path(field);
    if (!value.canConvertToInt() || value.intValue() < min || value.intValue() > max) return null;
    return value.intValue();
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
