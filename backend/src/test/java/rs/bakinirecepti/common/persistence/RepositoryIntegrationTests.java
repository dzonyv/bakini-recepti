package rs.bakinirecepti.common.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeFilter;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;

@Testcontainers
@SpringBootTest
class RepositoryIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_repository_test")
      .withUsername("recepti_repository_test")
      .withPassword("recepti_repository_test");

  @DynamicPropertySource
  static void configureProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired
  private EntityManager entityManager;

  @Autowired
  private RecipeRepository recipeRepository;

  @Autowired
  private FavoriteRepository favoriteRepository;

  @Autowired
  private IngredientRepository ingredientRepository;

  @Test
  @Transactional
  void filtersOwnedRecipesAndKeepsFavoriteLookupIdempotent() {
    AppUser user = new AppUser("user@example.test", "user@example.test", "User", "hash", Role.USER, UserStatus.ACTIVE);
    Category category = new Category("Test", "repository-test", 100);
    entityManager.persist(user);
    entityManager.persist(category);

    Recipe matching = new Recipe(user, category, "Brzi recept", null, 15, 2, Difficulty.EASY, null);
    Recipe excludedByDifficulty = new Recipe(user, category, "Teži recept", null, 15, 2, Difficulty.HARD, null);
    entityManager.persist(matching);
    entityManager.persist(excludedByDifficulty);
    entityManager.flush();

    Favorite favorite = new Favorite(user, matching);
    entityManager.persist(favorite);
    entityManager.flush();
    entityManager.clear();

    var page = recipeRepository.findOwnedByFilter(
        user.getId(),
        new RecipeFilter(category.getId(), Difficulty.EASY, 20),
        PageRequest.of(0, 20, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")))
    );

    assertThat(page.getContent()).extracting(Recipe::getTitle).containsExactly("Brzi recept");
    assertThat(favoriteRepository.existsByUserIdAndRecipeId(user.getId(), matching.getId())).isTrue();
    assertThat(favoriteRepository.findByUserIdAndRecipeId(user.getId(), matching.getId())).isPresent();
  }
  @Test
  @Transactional
  void searchesIngredientsWithStablePagination() {
    Ingredient first = new Ingredient("Repository pasulj beli", "repository-pasulj-beli");
    Ingredient second = new Ingredient("Repository pasulj tetovac", "repository-pasulj-tetovac");
    Ingredient excluded = new Ingredient("Repository luk", "repository-luk");
    entityManager.persist(first);
    entityManager.persist(second);
    entityManager.persist(excluded);
    entityManager.flush();
    entityManager.clear();

    var page = ingredientRepository.findByNameContainingIgnoreCaseOrderByNameAsc("repository pasulj", PageRequest.of(0, 1));

    assertThat(page.getTotalElements()).isEqualTo(2);
    assertThat(page.getContent()).extracting(Ingredient::getName).containsExactly("Repository pasulj beli");
  }
}
