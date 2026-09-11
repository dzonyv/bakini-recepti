package rs.bakinirecepti.recipe.application;

import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.recipe.api.RecipeMapper;
import rs.bakinirecepti.recipe.api.RecipeSummaryResponse;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeSearchFilter;
import rs.bakinirecepti.recipe.infrastructure.RecipeSpecifications;

@Service
@Profile("!test")
public class RecipeQueryService {

  private static final Map<String, String> SORT_FIELDS = Map.of(
      "createdAt", "createdAt", "updatedAt", "updatedAt", "title", "title", "prepTime", "prepTimeMinutes");

  private final RecipeRepository recipeRepository;
  private final FavoriteRepository favoriteRepository;
  private final RecipeMapper mapper;

  public RecipeQueryService(RecipeRepository recipeRepository, FavoriteRepository favoriteRepository, RecipeMapper mapper) {
    this.recipeRepository = recipeRepository;
    this.favoriteRepository = favoriteRepository;
    this.mapper = mapper;
  }

  @Transactional(readOnly = true)
  public PageResponse<RecipeSummaryResponse> search(Long viewerId, RecipeSearchFilter filter, int page, int size, String sort) {
    if (viewerId == null) {
      throw new InvalidRecipeQueryException("An authenticated user is required.");
    }
    if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
      throw new InvalidRecipeQueryException("page must be non-negative, size must be 1–100 and offset must fit a 32-bit integer.");
    }
    validateTime(filter.minPrepTime(), "minPrepTime");
    validateTime(filter.maxPrepTime(), "maxPrepTime");
    if (filter.minPrepTime() != null && filter.maxPrepTime() != null && filter.minPrepTime() > filter.maxPrepTime()) {
      throw new InvalidRecipeQueryException("minPrepTime must not exceed maxPrepTime.");
    }
    var normalized = new RecipeSearchFilter(normalize(filter.query(), "q", 100),
        normalize(filter.category(), "category", 120), filter.difficulty(), filter.minPrepTime(), filter.maxPrepTime(),
        normalize(filter.ingredient(), "ingredient", 100), filter.favorite());
    String requestedSort = sort == null ? "createdAt,desc" : sort;
    String[] parts = requestedSort.split(",", -1);
    if (parts.length != 2 || !SORT_FIELDS.containsKey(parts[0]) || !(parts[1].equals("asc") || parts[1].equals("desc"))) {
      throw new InvalidRecipeQueryException("sort must use createdAt, updatedAt, title or prepTime followed by ,asc or ,desc.");
    }
    Sort ordering = Sort.by(new Sort.Order(Sort.Direction.fromString(parts[1]), SORT_FIELDS.get(parts[0])),
        Sort.Order.asc("id"));
    var recipes = recipeRepository.findAll(RecipeSpecifications.visibleToFilter(viewerId, normalized),
        PageRequest.of(page, size, ordering));
    Set<Long> favorites = recipes.isEmpty() ? Set.of()
        : favoriteRepository.findFavoriteRecipeIds(viewerId, recipes.getContent().stream().map(Recipe::getId).toList());
    var content = recipes.getContent().stream()
        .map(recipe -> mapper.toSummaryResponse(recipe, favorites.contains(recipe.getId())))
        .toList();
    return new PageResponse<>(content, page, size, recipes.getTotalElements(), recipes.getTotalPages(),
        recipes.isFirst(), recipes.isLast(), requestedSort + ";id,asc");
  }

  private String normalize(String value, String parameter, int maxLength) {
    if (value == null) {
      return null;
    }
    if (value.length() > maxLength) {
      throw new InvalidRecipeQueryException(parameter + " must not exceed " + maxLength + " characters.");
    }
    return value.isBlank() ? null : value.strip().toLowerCase(Locale.ROOT);
  }

  private void validateTime(Integer value, String parameter) {
    if (value != null && (value < 1 || value > 10080)) {
      throw new InvalidRecipeQueryException(parameter + " must be between 1 and 10080.");
    }
  }
}
