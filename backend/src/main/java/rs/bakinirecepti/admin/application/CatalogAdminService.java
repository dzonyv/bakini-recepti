package rs.bakinirecepti.admin.application;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;
import rs.bakinirecepti.recipe.infrastructure.RecipeIngredientRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Service
@Profile("!test")
public class CatalogAdminService {
  private final AppUserRepository users;
  private final CategoryRepository categories;
  private final IngredientRepository ingredients;
  private final RecipeRepository recipes;
  private final RecipeIngredientRepository recipeIngredients;

  public CatalogAdminService(AppUserRepository users, CategoryRepository categories,
      IngredientRepository ingredients, RecipeRepository recipes, RecipeIngredientRepository recipeIngredients) {
    this.users = users;
    this.categories = categories;
    this.ingredients = ingredients;
    this.recipes = recipes;
    this.recipeIngredients = recipeIngredients;
  }

  @Transactional(readOnly = true)
  public List<Category> categories(Long administratorId) {
    requireAdmin(administratorId);
    return categories.findAll();
  }

  @Transactional(readOnly = true)
  public List<Ingredient> ingredients(Long administratorId) {
    requireAdmin(administratorId);
    return ingredients.findAll();
  }

  @Transactional
  public Category createCategory(Long administratorId, String rawName, Integer order) {
    requireAdmin(administratorId);
    String name = clean(rawName, 100);
    String slug = normalize(name);
    if (categories.findBySlug(slug).isPresent()) throw new IllegalArgumentException("Category already exists.");
    return categories.saveAndFlush(new Category(name, slug, order == null ? 0 : order));
  }

  @Transactional
  public Category updateCategory(Long administratorId, Long id, String rawName, Integer order) {
    requireAdmin(administratorId);
    Category category = categories.findById(id).orElseThrow(() -> new ResourceNotFoundException("Category not found."));
    String name = clean(rawName, 100);
    String slug = normalize(name);
    if (categories.existsBySlugAndIdNot(slug, id)) throw new IllegalArgumentException("Category already exists.");
    category.rename(name, slug, order == null ? category.getDisplayOrder() : order);
    return categories.saveAndFlush(category);
  }

  @Transactional
  public Category setCategoryActive(Long administratorId, Long id, boolean active) {
    requireAdmin(administratorId);
    Category category = categories.findById(id).orElseThrow(() -> new ResourceNotFoundException("Category not found."));
    if (active) category.activate(); else category.deactivate();
    return categories.saveAndFlush(category);
  }

  @Transactional
  public void deleteCategory(Long administratorId, Long id) {
    requireAdmin(administratorId);
    Category category = categories.findById(id).orElseThrow(() -> new ResourceNotFoundException("Category not found."));
    if (recipes.existsByCategoryId(id)) throw new IllegalArgumentException("Category is used by recipes.");
    categories.delete(category);
    categories.flush();
  }

  @Transactional
  public Ingredient createIngredient(Long administratorId, String rawName) {
    requireAdmin(administratorId);
    String name = clean(rawName, 120);
    String key = normalize(name);
    if (ingredients.findByNormalizedName(key).isPresent()) throw new IllegalArgumentException("Ingredient already exists.");
    return ingredients.saveAndFlush(new Ingredient(name, key));
  }

  @Transactional
  public Ingredient updateIngredient(Long administratorId, Long id, String rawName) {
    requireAdmin(administratorId);
    Ingredient ingredient = ingredients.findById(id).orElseThrow(() -> new ResourceNotFoundException("Ingredient not found."));
    String name = clean(rawName, 120);
    String key = normalize(name);
    if (ingredients.existsByNormalizedNameAndIdNot(key, id)) throw new IllegalArgumentException("Ingredient already exists.");
    ingredient.rename(name, key);
    return ingredients.saveAndFlush(ingredient);
  }

  @Transactional
  public void deleteIngredient(Long administratorId, Long id) {
    requireAdmin(administratorId);
    Ingredient ingredient = ingredients.findById(id).orElseThrow(() -> new ResourceNotFoundException("Ingredient not found."));
    if (recipeIngredients.existsByIngredientId(id)) throw new IllegalArgumentException("Ingredient is used by recipes.");
    if (ingredients.isInAnyPantry(id)) throw new IllegalArgumentException("Ingredient is used in pantries.");
    ingredients.delete(ingredient);
    ingredients.flush();
  }

  private void requireAdmin(Long id) {
    var user = users.findById(id).orElseThrow(() -> new AccessDeniedException("Administrator required."));
    if (user.getRole() != Role.ADMIN || user.getStatus() != UserStatus.ACTIVE)
      throw new AccessDeniedException("Administrator required.");
  }

  private String clean(String raw, int max) {
    if (raw == null) throw new IllegalArgumentException("Name is required.");
    String value = raw.trim().replaceAll("\\s+", " ");
    if (value.isBlank() || value.length() > max) throw new IllegalArgumentException("Invalid name.");
    return value;
  }

  private String normalize(String value) {
    String key = Normalizer.normalize(value.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "").replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
    if (key.isBlank()) throw new IllegalArgumentException("Name must contain letters or digits.");
    return key;
  }
}
