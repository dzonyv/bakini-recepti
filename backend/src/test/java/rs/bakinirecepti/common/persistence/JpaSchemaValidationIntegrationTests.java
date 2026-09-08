package rs.bakinirecepti.common.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;
import rs.bakinirecepti.recipe.domain.RecipeStep;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;

@Testcontainers
@SpringBootTest
class JpaSchemaValidationIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_jpa_test")
      .withUsername("recepti_jpa_test")
      .withPassword("recepti_jpa_test");

  @DynamicPropertySource
  static void configureProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
  }

  @Autowired
  private EntityManagerFactory entityManagerFactory;

  @Autowired
  private EntityManager entityManager;

  @Test
  void startsAfterFlywayAndValidatesJpaMappings() {
    assertThat(entityManagerFactory.getMetamodel().getEntities())
        .extracting(entity -> entity.getName())
        .contains("AppUser", "Category", "Ingredient", "Recipe", "RecipeStep", "RecipeIngredient", "Favorite");
  }

  @Test
  @Transactional
  void persistsRecipeWithOrderedChildrenThroughAggregateMethods() {
    AppUser user = new AppUser(
        "baka@example.test", "baka@example.test", "Baka", "not-a-real-password-hash", Role.USER, UserStatus.ACTIVE);
    Category category = new Category("Test kategorija", "test-kategorija", 100);
    Ingredient ingredient = new Ingredient("Brašno", "schema-test-brasno");
    entityManager.persist(user);
    entityManager.persist(category);
    entityManager.persist(ingredient);

    Recipe recipe = new Recipe(user, category, "Test recept", null, 15, 4, Difficulty.EASY, null);
    recipe.addStep(new RecipeStep(1, "Promešati sastojke."));
    recipe.addIngredient(new RecipeIngredient(ingredient, 1, new BigDecimal("200.000"), "g", null));
    entityManager.persist(recipe);
    entityManager.flush();
    Long recipeId = recipe.getId();
    entityManager.clear();

    Recipe persistedRecipe = entityManager.find(Recipe.class, recipeId);
    assertThat(persistedRecipe.getSteps()).hasSize(1);
    assertThat(persistedRecipe.getIngredients()).hasSize(1);
    assertThat(persistedRecipe.getSteps().getFirst().getPosition()).isEqualTo(1);
    assertThat(persistedRecipe.getIngredients().getFirst().getIngredient().getNormalizedName()).isEqualTo("schema-test-brasno");
  }
}