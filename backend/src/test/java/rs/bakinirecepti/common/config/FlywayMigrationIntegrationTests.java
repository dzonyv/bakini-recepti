package rs.bakinirecepti.common.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
class FlywayMigrationIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_test")
      .withUsername("recepti_test")
      .withPassword("recepti_test");

  @Test
  void migratesEmptyPostgreSqlAndEnforcesCoreConstraints() throws SQLException {
    Flyway flyway = Flyway.configure()
        .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
        .load();

    assertThat(flyway.migrate().migrationsExecuted).isEqualTo(11);

    try (Connection connection = DriverManager.getConnection(
        POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
      assertThat(categoryNames(connection)).containsExactly(
          "Glavno jelo", "Supe i čorbe", "Pecivo", "Deserti", "Salate", "Doručak");

      try (var statement = connection.createStatement();
          var rows = statement.executeQuery("SELECT count(*) FROM ingredient")) {
        rows.next();
        assertThat(rows.getInt(1)).isEqualTo(32);
      }
      try (var statement = connection.createStatement();
          var rows = statement.executeQuery("SELECT count(*) FROM recipe WHERE owner_id = "
              + "(SELECT id FROM app_user WHERE normalized_email = 'demo-recipes@bakini-recepti.invalid')")) {
        rows.next();
        assertThat(rows.getInt(1)).isEqualTo(3);
      }
      assertThat(flyway.migrate().migrationsExecuted).isZero();

      long userId = insertUser(connection);
      try (var statement = connection.createStatement()) {
        statement.executeUpdate("INSERT INTO pantry_item(user_id, ingredient_id) VALUES (" + userId + ", 1)");
        assertThatThrownBy(() -> statement.executeUpdate("INSERT INTO pantry_item(user_id, ingredient_id) VALUES (" + userId + ", 1)"))
            .isInstanceOf(SQLException.class);
      }
      long recipeId = insertRecipe(connection, userId, 1);

      assertThatThrownBy(() -> insertRecipe(connection, userId, 0))
          .isInstanceOf(SQLException.class);
      insertStep(connection, recipeId, 1);
      assertThatThrownBy(() -> insertStep(connection, recipeId, 1))
          .isInstanceOf(SQLException.class);
    }
  }

  @Test
  void seedsExistingDatabaseWithoutReplacingIngredientReferences() throws SQLException {
    Flyway.configure().dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("seed_upgrade").target("6").load().migrate();
    long originalId;
    try (var connection = DriverManager.getConnection(
        POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var statement = connection.createStatement()) {
      try (var rows = statement.executeQuery("INSERT INTO seed_upgrade.ingredient (name, normalized_name) "
          + "VALUES ('Existing salt', 'so') RETURNING id")) {
        rows.next();
        originalId = rows.getLong(1);
      }
    }
    var flyway = Flyway.configure()
        .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("seed_upgrade").load();
    assertThat(flyway.migrate().migrationsExecuted).isEqualTo(5);
    try (var connection = DriverManager.getConnection(
        POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var statement = connection.createStatement();
        var rows = statement.executeQuery("SELECT id, name FROM seed_upgrade.ingredient WHERE normalized_name = 'so'")) {
      assertThat(rows.next()).isTrue();
      assertThat(rows.getLong("id")).isEqualTo(originalId);
      assertThat(rows.getString("name")).isEqualTo("Existing salt");
      assertThat(rows.next()).isFalse();
    }
    assertThat(flyway.migrate().migrationsExecuted).isZero();
  }

  private List<String> categoryNames(Connection connection) throws SQLException {
    try (PreparedStatement statement = connection.prepareStatement(
        "SELECT name FROM category ORDER BY display_order");
        ResultSet resultSet = statement.executeQuery()) {
      java.util.ArrayList<String> names = new java.util.ArrayList<>();
      while (resultSet.next()) {
        names.add(resultSet.getString(1));
      }
      return names;
    }
  }

  private long insertUser(Connection connection) throws SQLException {
    try (PreparedStatement statement = connection.prepareStatement(
        "INSERT INTO app_user (email, normalized_email, display_name, password_hash, role, status) "
            + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id")) {
      statement.setString(1, "baka@example.test");
      statement.setString(2, "baka@example.test");
      statement.setString(3, "Baka");
      statement.setString(4, "not-a-real-password-hash");
      statement.setString(5, "USER");
      statement.setString(6, "ACTIVE");
      try (ResultSet resultSet = statement.executeQuery()) {
        resultSet.next();
        return resultSet.getLong(1);
      }
    }
  }

  private long insertRecipe(Connection connection, long userId, int prepTimeMinutes) throws SQLException {
    try (PreparedStatement statement = connection.prepareStatement(
        "INSERT INTO recipe (owner_id, category_id, title, prep_time_minutes, servings, difficulty) "
            + "VALUES (?, ?, ?, ?, ?, ?) RETURNING id")) {
      statement.setLong(1, userId);
      statement.setLong(2, 1);
      statement.setString(3, "Test recept");
      statement.setInt(4, prepTimeMinutes);
      statement.setInt(5, 4);
      statement.setString(6, "EASY");
      try (ResultSet resultSet = statement.executeQuery()) {
        resultSet.next();
        return resultSet.getLong(1);
      }
    }
  }

  private void insertStep(Connection connection, long recipeId, int position) throws SQLException {
    try (PreparedStatement statement = connection.prepareStatement(
        "INSERT INTO recipe_step (recipe_id, position, instruction) VALUES (?, ?, ?)")) {
      statement.setLong(1, recipeId);
      statement.setInt(2, position);
      statement.setString(3, "Drugi korak");
      statement.executeUpdate();
    }
  }
}
