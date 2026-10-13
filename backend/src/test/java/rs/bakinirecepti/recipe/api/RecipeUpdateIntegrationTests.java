package rs.bakinirecepti.recipe.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.dao.OptimisticLockingFailureException;
import jakarta.persistence.OptimisticLockException;
import rs.bakinirecepti.recipe.application.RecipeApplicationService;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.auth.security.JwtService;
import rs.bakinirecepti.category.domain.Category;
import rs.bakinirecepti.category.infrastructure.CategoryRepository;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;
import rs.bakinirecepti.recipe.domain.Difficulty;
import rs.bakinirecepti.recipe.domain.Favorite;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.domain.RecipeIngredient;
import rs.bakinirecepti.recipe.domain.RecipeStep;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
class RecipeUpdateIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"));

  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired private MockMvc mockMvc;
  @Autowired private AppUserRepository users;
  @Autowired private CategoryRepository categories;
  @Autowired private IngredientRepository ingredients;
  @Autowired private RecipeRepository recipes;
  @Autowired private FavoriteRepository favorites;
  @Autowired private JwtService jwt;
  @Autowired private JdbcTemplate jdbc;

  @Autowired private ObjectMapper objectMapper;
  @Autowired private RecipeApplicationService service;
  @Autowired private RecipeMapper recipeMapper;
  @Autowired private PlatformTransactionManager transactions;

  private AppUser owner;
  private AppUser other;
  private String token;
  private Category category;
  private Ingredient salt;
  private String suffix;

  @BeforeEach
  void setUp() {
    suffix = UUID.randomUUID().toString();
    owner = user("owner-" + suffix);
    other = user("other-" + suffix);
    token = jwt.createAccessToken(owner);
    category = categories.save(new Category("List category " + suffix, "list-" + suffix, 100));
    salt = ingredients.save(new Ingredient("Sea salt " + suffix, "sea-salt-" + suffix));
  }

  @Test
  void replacesAllEditableContentPreservingIdentityOwnerAndFavorites() throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    favorites.save(new Favorite(owner, recipe));
    JsonNode before = read(recipe.getId());
    var oldSteps = jdbc.queryForList("select id from recipe_step where recipe_id = ?", Long.class, recipe.getId());
    var oldLines = jdbc.queryForList("select id from recipe_ingredient where recipe_id = ?", Long.class, recipe.getId());
    Category replacementCategory = categories.save(new Category("Replacement " + suffix, "replacement-" + suffix, 110));
    Ingredient sugar = ingredients.save(new Ingredient("Sugar " + suffix, "sugar-" + suffix));
    ObjectNode body = body(before.path("version").asLong());
    body.put("categoryId", replacementCategory.getId());
    var lines = body.putArray("ingredients");
    lines.addObject().put("ingredientId", sugar.getId()).put("position", 2).put("quantity", 1.25).put("unit", "kg");
    lines.addObject().put("ingredientId", salt.getId()).put("position", 1).putNull("quantity").putNull("unit").put("note", "To taste");
    var steps = body.putArray("steps");
    steps.addObject().put("position", 2).put("instruction", "Bake.");
    steps.addObject().put("position", 1).put("instruction", "Mix.");

    JsonNode updated = update(recipe.getId(), body, token, 200);

    assertThat(updated.path("id")).isEqualTo(before.path("id"));
    assertThat(updated.path("createdAt")).isEqualTo(before.path("createdAt"));
    assertThat(updated.path("version").asLong()).isGreaterThan(before.path("version").asLong());
    assertThat(updated.path("updatedAt").asText()).isNotEqualTo(before.path("updatedAt").asText());
    assertThat(updated.path("title").asText()).isEqualTo("Updated");
    assertThat(updated.path("description").asText()).isEqualTo("New description");
    assertThat(updated.path("prepTimeMinutes").asInt()).isEqualTo(45);
    assertThat(updated.path("servings").asInt()).isEqualTo(4);
    assertThat(updated.path("difficulty").asText()).isEqualTo("MEDIUM");
    assertThat(updated.path("imageUrl").asText()).isEqualTo("https://example.test/image.jpg");
    assertThat(updated.at("/category/id").asLong()).isEqualTo(replacementCategory.getId());
    assertThat(updated.path("isFavorite").asBoolean()).isTrue();
    assertThat(updated.at("/ingredients/0/ingredientId").asLong()).isEqualTo(salt.getId());
    assertThat(updated.at("/ingredients/1/ingredientId").asLong()).isEqualTo(sugar.getId());
    assertThat(updated.at("/steps/0/instruction").asText()).isEqualTo("Mix.");
    assertThat(updated.path("ingredients").size()).isEqualTo(2);
    assertThat(updated.path("steps").size()).isEqualTo(2);
    assertThat(read(recipe.getId())).isEqualTo(updated);
    assertThat(jdbc.queryForList("select id from recipe_step where recipe_id = ?", Long.class, recipe.getId()))
        .doesNotContainAnyElementsOf(oldSteps).hasSize(2);
    assertThat(jdbc.queryForList("select id from recipe_ingredient where recipe_id = ?", Long.class, recipe.getId()))
        .doesNotContainAnyElementsOf(oldLines).hasSize(2);
    assertThat(recipes.findByIdAndOwnerId(recipe.getId(), owner.getId())).isPresent();

    // A preparation-only edit still increments the aggregate version; optional fields can be cleared.
    body.put("version", updated.path("version").asLong());
    body.putArray("steps").addObject().put("position", 1).put("instruction", "Serve.");
    JsonNode childOnly = update(recipe.getId(), body, token, 200);
    assertThat(childOnly.path("version").asLong()).isGreaterThan(updated.path("version").asLong());
    assertThat(childOnly.path("steps").size()).isEqualTo(1);
    body.put("version", childOnly.path("version").asLong()).putNull("description").putNull("imageUrl");
    JsonNode cleared = update(recipe.getId(), body, token, 200);
    assertThat(cleared.path("description").isNull()).isTrue();
    assertThat(cleared.path("imageUrl").isNull()).isTrue();
    assertThat(cleared.path("isFavorite").asBoolean()).isTrue();
  }

  @Test
  void keepsOrClearsInternalImageButRejectsForeignInternalImage() throws Exception {
    Recipe recipe = recipes.save(withLines(new Recipe(owner, category, "Demo", null, 10, 2, Difficulty.EASY,
        "/api/v1/demo-images/prebranac"), salt));
    ObjectNode body = body(recipe.getVersion());
    body.put("imageUrl", "/api/v1/demo-images/prebranac");
    JsonNode kept = update(recipe.getId(), body, token, 200);
    assertThat(kept.path("imageUrl").asText()).isEqualTo("/api/v1/demo-images/prebranac");

    body.put("version", kept.path("version").asLong()).put("imageUrl", "/api/v1/recipes/" + Long.MAX_VALUE + "/image");
    assertThat(update(recipe.getId(), body, token, 422).path("code").asText()).isEqualTo("VALIDATION_FAILED");

    body.putNull("imageUrl");
    assertThat(update(recipe.getId(), body, token, 200).path("imageUrl").isNull()).isTrue();
  }

  @Test
  void staleVersionReturns409WithoutChangingPersistedContent() throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    ObjectNode request = body(recipe.getVersion());
    JsonNode current = update(recipe.getId(), request, token, 200);
    request.put("title", "Must not overwrite");
    JsonNode problem = update(recipe.getId(), request, token, 409);
    assertThat(problem.path("code").asText()).isEqualTo("RECIPE_VERSION_CONFLICT");
    assertThat(problem.path("traceId").asText()).isNotBlank();
    assertThat(read(recipe.getId())).isEqualTo(current);
  }

  @Test
  void rejectsAnonymousForeignMissingAndMalformedRequests() throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    JsonNode before = read(recipe.getId());
    ObjectNode request = body(recipe.getVersion());
    mockMvc.perform(put("/api/v1/recipes/{id}", recipe.getId()).contentType(MediaType.APPLICATION_JSON)
        .content(request.toString())).andExpect(status().isUnauthorized());
    request.put("version", 999);
    assertThat(update(recipe.getId(), request, jwt.createAccessToken(other), 404).path("code").asText())
        .isEqualTo("RESOURCE_NOT_FOUND");
    update(Long.MAX_VALUE, request, token, 404);
    mockMvc.perform(put("/api/v1/recipes/{id}", recipe.getId()).header("Authorization", "Bearer " + token)
        .contentType(MediaType.APPLICATION_JSON).content("{"))
        .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    assertThat(read(recipe.getId())).isEqualTo(before);
  }

  @ParameterizedTest
  @ValueSource(strings = {"missingVersion", "negativeVersion", "nullVersion", "blankTitle", "missingTime", "emptySteps",
      "nullStep", "nullIngredient", "duplicatePositions", "gap", "invalidQuantity", "badImage", "missingCategory", "quantityOverflow", "quantityPrecision"})
  void invalidBodiesReturn422AndLeaveRecipeUntouched(String invalid) throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    JsonNode before = read(recipe.getId());
    ObjectNode request = body(recipe.getVersion());
    switch (invalid) {
      case "missingVersion" -> request.remove("version");
      case "negativeVersion" -> request.put("version", -1);
      case "nullVersion" -> request.putNull("version");
      case "blankTitle" -> request.put("title", " ");
      case "missingTime" -> request.remove("prepTimeMinutes");
      case "emptySteps" -> request.putArray("steps");
      case "nullStep" -> request.withArray("steps").addNull();
      case "nullIngredient" -> request.withArray("ingredients").addNull();
      case "duplicatePositions" -> request.withArray("steps").addObject().put("position", 1).put("instruction", "Duplicate");
      case "gap" -> ((ObjectNode) request.at("/ingredients/0")).put("position", 2);
      case "invalidQuantity" -> ((ObjectNode) request.at("/ingredients/0")).put("quantity", 0);
      case "quantityOverflow" -> ((ObjectNode) request.at("/ingredients/0")).put("quantity", 10000000);
      case "quantityPrecision" -> ((ObjectNode) request.at("/ingredients/0")).put("quantity", new BigDecimal("0.0001"));
      case "badImage" -> request.put("imageUrl", "http://example.test/image.jpg");
      case "missingCategory" -> request.remove("categoryId");
      default -> throw new IllegalArgumentException(invalid);
    }
    assertThat(update(recipe.getId(), request, token, 422).path("code").asText()).isEqualTo("VALIDATION_FAILED");
    assertThat(read(recipe.getId())).isEqualTo(before);
  }

  @Test
  void invalidReferencesAndInactiveCategoryRollBackTheWholeReplacement() throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    JsonNode before = read(recipe.getId());
    ObjectNode request = body(recipe.getVersion());
    request.put("categoryId", Long.MAX_VALUE);
    update(recipe.getId(), request, token, 404);
    request.put("categoryId", category.getId());
    ((ObjectNode) request.at("/ingredients/0")).put("ingredientId", Long.MAX_VALUE);
    update(recipe.getId(), request, token, 404);
    request = body(recipe.getVersion());
    category.deactivate();
    categories.save(category);
    update(recipe.getId(), request, token, 200);
    assertThat(read(recipe.getId()).path("category").path("id").asLong()).isEqualTo(category.getId());
  }

  @Test
  void simultaneousUpdatesFromTheSameVersionCommitExactlyOneReplacement() throws Exception {
    Recipe recipe = recipe(owner, category, "Original", 10, Difficulty.EASY, salt);
    CyclicBarrier loaded = new CyclicBarrier(2);
    Callable<String> writer = () -> {
      try {
        new TransactionTemplate(transactions).executeWithoutResult(transaction -> {
          service.getOwned(recipe.getId(), owner.getId());
          try {
            loaded.await(10, TimeUnit.SECONDS);
          } catch (Exception exception) {
            throw new IllegalStateException(exception);
          }
          try {
            var request = objectMapper.treeToValue(body(recipe.getVersion()), UpdateRecipeRequest.class);
            service.update(recipeMapper.toUpdateCommand(request, recipe.getId(), owner.getId()));
          } catch (com.fasterxml.jackson.core.JsonProcessingException exception) {
            throw new IllegalStateException(exception);
          }
        });
        return "updated";
      } catch (OptimisticLockingFailureException | OptimisticLockException exception) {
        return "conflict";
      }
    };
    try (var executor = Executors.newFixedThreadPool(2)) {
      var first = executor.submit(writer);
      var second = executor.submit(writer);
      assertThat(List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
          .containsExactlyInAnyOrder("updated", "conflict");
    }
    JsonNode current = read(recipe.getId());
    assertThat(current.path("title").asText()).isEqualTo("Updated");
    assertThat(current.path("steps").size()).isEqualTo(1);
    assertThat(current.path("ingredients").size()).isEqualTo(1);
    assertThat(current.path("version").asLong()).isGreaterThan(recipe.getVersion());
  }

  private JsonNode read(Long id) throws Exception {
    return objectMapper.readTree(mockMvc.perform(get("/api/v1/recipes/{id}", id)
        .header("Authorization", "Bearer " + token)).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
  }

  private JsonNode update(Long id, ObjectNode body, String token, int expectedStatus) throws Exception {
    var result = mockMvc.perform(put("/api/v1/recipes/{id}", id).header("Authorization", "Bearer " + token)
        .contentType(MediaType.APPLICATION_JSON).content(body.toString()))
        .andExpect(status().is(expectedStatus))
        .andExpect(content().contentTypeCompatibleWith(expectedStatus == 200 ? MediaType.APPLICATION_JSON : MediaType.APPLICATION_PROBLEM_JSON))
        .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString());
  }

  private ObjectNode body(long version) {
    ObjectNode body = objectMapper.createObjectNode();
    body.put("title", "Updated").put("description", "New description").put("categoryId", category.getId())
        .put("prepTimeMinutes", 45).put("servings", 4).put("difficulty", "MEDIUM")
        .put("imageUrl", "https://example.test/image.jpg").put("version", version);
    body.putArray("ingredients").addObject().put("ingredientId", salt.getId()).put("quantity", 1).put("unit", "g").put("position", 1);
    body.putArray("steps").addObject().put("position", 1).put("instruction", "Mix.");
    return body;
  }

  private AppUser user(String name) {
    String email = name + "@example.test";
    return users.save(new AppUser(email, email, name, "test-hash", Role.USER, UserStatus.ACTIVE));
  }

  private Recipe recipe(AppUser user, Category category, String title, int minutes, Difficulty difficulty,
      Ingredient... lines) {
    return recipes.save(withLines(new Recipe(user, category, title, null, minutes, 2, difficulty, null), lines));
  }

  private Recipe withLines(Recipe recipe, Ingredient... lines) {
    for (int index = 0; index < lines.length; index++) {
      recipe.addIngredient(new RecipeIngredient(lines[index], index + 1, BigDecimal.ONE, "g", null));
    }
    recipe.addStep(new RecipeStep(1, "Mix."));
    return recipe;
  }
}
