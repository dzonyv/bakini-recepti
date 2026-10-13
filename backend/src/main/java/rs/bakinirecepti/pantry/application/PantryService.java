package rs.bakinirecepti.pantry.application;

import java.sql.Array;
import java.sql.SQLException;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.pantry.api.PantryItemResponse;
import rs.bakinirecepti.pantry.api.PantrySuggestionResponse;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;

@Service
@Profile("!test")
public class PantryService {
  private final JdbcTemplate jdbc;
  private final IngredientRepository ingredients;

  public PantryService(JdbcTemplate jdbc, IngredientRepository ingredients) {
    this.jdbc = jdbc;
    this.ingredients = ingredients;
  }

  @Transactional(readOnly = true)
  public List<PantryItemResponse> list(Long userId) {
    return jdbc.query("""
        SELECT i.id, i.name FROM pantry_item p JOIN ingredient i ON i.id = p.ingredient_id
        WHERE p.user_id = ? ORDER BY i.name, i.id
        """, (rs, row) -> new PantryItemResponse(rs.getLong(1), rs.getString(2)), userId);
  }

  @Transactional
  public void add(Long userId, Long ingredientId) {
    if (!ingredients.existsById(ingredientId)) throw new ResourceNotFoundException("Ingredient not found.");
    jdbc.update("INSERT INTO pantry_item (user_id, ingredient_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
        userId, ingredientId);
  }

  @Transactional
  public void remove(Long userId, Long ingredientId) {
    jdbc.update("DELETE FROM pantry_item WHERE user_id = ? AND ingredient_id = ?", userId, ingredientId);
  }

  @Transactional(readOnly = true)
  public PageResponse<PantrySuggestionResponse> suggest(Long userId, int page, int size) {
    if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
      throw new IllegalArgumentException("Invalid pantry pagination.");
    }
    // Count exactly the recipes the page query can return (those with at least one ingredient line).
    Long total = jdbc.queryForObject("SELECT count(DISTINCT recipe_id) FROM recipe_ingredient", Long.class);
    long count = total == null ? 0 : total;
    List<PantrySuggestionResponse> content = jdbc.query("""
        WITH unique_lines AS (
          SELECT DISTINCT recipe_id, ingredient_id FROM recipe_ingredient
        ), scores AS (
          SELECT r.id, r.title, count(u.ingredient_id)::int AS total_count,
            count(p.ingredient_id)::int AS matched_count,
            array_remove(array_agg(i.name ORDER BY i.name) FILTER (WHERE p.ingredient_id IS NULL), NULL) AS missing
          FROM recipe r
          JOIN unique_lines u ON u.recipe_id = r.id
          JOIN ingredient i ON i.id = u.ingredient_id
          LEFT JOIN pantry_item p ON p.user_id = ? AND p.ingredient_id = u.ingredient_id
          GROUP BY r.id, r.title
        )
        SELECT id, title, matched_count, total_count, missing FROM scores
        ORDER BY (matched_count::numeric / NULLIF(total_count, 0)) DESC,
          matched_count DESC, id ASC LIMIT ? OFFSET ?
        """, (rs, row) -> {
          int matched = rs.getInt("matched_count");
          int needed = rs.getInt("total_count");
          Array missing = rs.getArray("missing");
          List<String> names;
          try {
            names = missing == null ? List.of() : List.of((String[]) missing.getArray());
          } catch (SQLException exception) {
            throw new IllegalStateException("Cannot read suggestion ingredients.", exception);
          }
          return new PantrySuggestionResponse(rs.getLong("id"), rs.getString("title"), matched,
              needed, needed == 0 ? 0 : (int) Math.round(100.0 * matched / needed), names);
        }, userId, size, page * size);
    int totalPages = (int) ((count + size - 1) / size);
    return new PageResponse<>(content, page, size, count, totalPages, page == 0,
        page + 1 >= totalPages, "matchPercent,desc;matchedCount,desc;recipeId,asc");
  }
}
