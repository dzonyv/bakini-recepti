package rs.bakinirecepti.recipe.infrastructure;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.jpa.domain.Specification;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;

public final class RecipeSpecifications {

  private RecipeSpecifications() {
  }

  public static Specification<Recipe> ownedByFilter(Long ownerId, RecipeSearchFilter filter) {
    return (recipe, query, builder) -> {
      List<Predicate> predicates = new ArrayList<>();
      predicates.add(builder.equal(recipe.get("owner").get("id"), ownerId));
      if (filter.category() != null) {
        predicates.add(builder.equal(recipe.get("category").get("slug"), filter.category()));
        predicates.add(builder.isTrue(recipe.get("category").get("active")));
      }
      if (filter.difficulty() != null) {
        predicates.add(builder.equal(recipe.get("difficulty"), filter.difficulty()));
      }
      if (filter.minPrepTime() != null) {
        predicates.add(builder.ge(recipe.get("prepTimeMinutes"), filter.minPrepTime()));
      }
      if (filter.maxPrepTime() != null) {
        predicates.add(builder.le(recipe.get("prepTimeMinutes"), filter.maxPrepTime()));
      }
      if (filter.query() != null) {
        String pattern = containsPattern(filter.query());
        predicates.add(builder.or(
            builder.like(builder.lower(recipe.get("title")), pattern, '!'),
            builder.like(builder.lower(recipe.get("category").get("name")), pattern, '!'),
            ingredientMatches(recipe, query, builder, pattern)));
      }
      if (filter.ingredient() != null) {
        predicates.add(ingredientMatches(recipe, query, builder, containsPattern(filter.ingredient())));
      }
      if (filter.favorite() != null) {
        var favorites = query.subquery(Long.class);
        var favorite = favorites.from(Favorite.class);
        favorites.select(favorite.get("recipe").get("id"))
            .where(builder.equal(favorite.get("recipe").get("id"), recipe.get("id")),
                builder.equal(favorite.get("user").get("id"), ownerId));
        Predicate exists = builder.exists(favorites);
        predicates.add(filter.favorite() ? exists : builder.not(exists));
      }
      return builder.and(predicates.toArray(Predicate[]::new));
    };
  }

  private static Predicate ingredientMatches(Root<Recipe> recipe, CriteriaQuery<?> query,
      CriteriaBuilder builder, String pattern) {
    // EXISTS avoids duplicate recipes and inflated page counts when multiple lines match.
    var ingredients = query.subquery(Long.class);
    var line = ingredients.from(RecipeIngredient.class);
    ingredients.select(line.get("recipe").get("id"))
        .where(builder.equal(line.get("recipe").get("id"), recipe.get("id")),
            builder.or(
                builder.like(builder.lower(line.get("ingredient").get("name")), pattern, '!'),
                builder.like(builder.lower(line.get("ingredient").get("normalizedName")), pattern, '!')));
    return builder.exists(ingredients);
  }

  private static String containsPattern(String value) {
    return "%" + value.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
  }
}
