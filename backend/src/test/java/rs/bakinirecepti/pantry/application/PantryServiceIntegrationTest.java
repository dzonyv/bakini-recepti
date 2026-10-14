package rs.bakinirecepti.pantry.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;

@Testcontainers
class PantryServiceIntegrationTest {
  @Container
  static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

  @Test
  void isolatesUsersAndCountsRepeatedRecipeIngredientsOnce() {
    var source = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    Flyway.configure().dataSource(source).load().migrate();
    JdbcTemplate jdbc = new JdbcTemplate(source);
    Long alice = jdbc.queryForObject("""
        INSERT INTO app_user(email, normalized_email, display_name, password_hash, role, status)
        VALUES ('alice@test.invalid','alice@test.invalid','Alice','hash','USER','ACTIVE') RETURNING id
        """, Long.class);
    Long bob = jdbc.queryForObject("""
        INSERT INTO app_user(email, normalized_email, display_name, password_hash, role, status)
        VALUES ('bob@test.invalid','bob@test.invalid','Bob','hash','USER','ACTIVE') RETURNING id
        """, Long.class);
    Long recipe = jdbc.queryForObject("""
        INSERT INTO recipe(owner_id, category_id, title, prep_time_minutes, servings, difficulty)
        VALUES (?, 1, 'Soup', 20, 2, 'EASY') RETURNING id
        """, Long.class, bob);
    jdbc.update("INSERT INTO recipe_ingredient(recipe_id, ingredient_id, position) VALUES (?, 1, 1), (?, 1, 2), (?, 2, 3)",
        recipe, recipe, recipe);
    // A recipe without ingredient lines can never be suggested, so it must not inflate the total.
    jdbc.update("""
        INSERT INTO recipe(owner_id, category_id, title, prep_time_minutes, servings, difficulty)
        VALUES (?, 1, 'No lines', 5, 1, 'EASY')
        """, bob);
    jdbc.update("INSERT INTO pantry_item(user_id, ingredient_id) VALUES (?, 1)", alice);
    PantryService service = new PantryService(jdbc, mock(IngredientRepository.class));
    var aliceResults = service.suggest(alice, 0, 10);
    var bobResults = service.suggest(bob, 0, 10);
    assertThat(aliceResults.totalElements()).isEqualTo(4).isEqualTo(aliceResults.content().size());
    assertThat(aliceResults.content()).filteredOn(item -> item.recipeId().equals(recipe)).singleElement().satisfies(item -> {
      assertThat(item.matchedCount()).isEqualTo(1);
      assertThat(item.totalCount()).isEqualTo(2);
      assertThat(item.matchPercent()).isEqualTo(50);
      assertThat(item.missingIngredients()).hasSize(1);
    });
    assertThat(bobResults.content()).filteredOn(item -> item.recipeId().equals(recipe)).singleElement()
        .satisfies(item -> assertThat(item.matchedCount()).isZero());
  }
}
