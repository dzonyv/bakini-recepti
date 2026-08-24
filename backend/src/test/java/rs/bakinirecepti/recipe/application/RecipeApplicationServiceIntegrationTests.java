package rs.bakinirecepti.recipe.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.math.BigDecimal;
import java.util.List;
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
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;

@Testcontainers
@SpringBootTest
class RecipeApplicationServiceIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_service_test")
      .withUsername("recepti_service_test")
      .withPassword("recepti_service_test");

  @DynamicPropertySource
  static void configureProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired
  private RecipeApplicationService recipeService;

  @Autowired
  private FavoriteRepository favoriteRepository;

  @Autowired
  private EntityManager entityManager;

  @Test
  @Transactional
  void createsOwnedRecipeAndMakesFavoriteIdempotent() {
    TestData data = persistTestData(true);

    var recipe = recipeService.create(command(data.user().getId(), data.category().getId(), data.ingredient().getId()));
    entityManager.flush();

    assertThat(recipe.getSteps()).hasSize(1);

    recipeService.addFavorite(recipe.getId(), data.user().getId());
    recipeService.addFavorite(recipe.getId(), data.user().getId());

    assertThat(favoriteRepository.count()).isEqualTo(1);
  }

  @Test
  @Transactional
  void rejectsInactiveCategory() {
    TestData data = persistTestData(false);

    assertThatThrownBy(() -> recipeService.create(command(data.user().getId(), data.category().getId(), data.ingredient().getId())))
        .isInstanceOf(InactiveCategoryException.class);
  }

  private TestData persistTestData(boolean active) {
    long id = System.nanoTime();
    AppUser user = new AppUser("owner" + id + "@example.test", "owner" + id + "@example.test", "Owner", "hash", Role.USER,
        UserStatus.ACTIVE);
    Category category = new Category("Service", "service-" + id, 100);
    if (!active) {
      category.deactivate();
    }
    Ingredient ingredient = new Ingredient("So", "so-" + id);

    entityManager.persist(user);
    entityManager.persist(category);
    entityManager.persist(ingredient);
    entityManager.flush();

    return new TestData(user, category, ingredient);
  }

  private CreateRecipeCommand command(Long ownerId, Long categoryId, Long ingredientId) {
    return new CreateRecipeCommand(ownerId, categoryId, "Service recipe", null, 10, 2, Difficulty.EASY, null,
        List.of(new CreateRecipeCommand.RecipeStepCommand(1, "Promešati.")),
        List.of(new CreateRecipeCommand.RecipeIngredientCommand(ingredientId, 1, new BigDecimal("1.000"), "kašičica", null)));
  }

  private record TestData(AppUser user, Category category, Ingredient ingredient) {
  }
}