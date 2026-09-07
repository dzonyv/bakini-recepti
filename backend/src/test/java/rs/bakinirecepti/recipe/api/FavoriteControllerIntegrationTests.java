package rs.bakinirecepti.recipe.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManagerFactory;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import java.math.BigDecimal;
import java.util.UUID;
import java.util.stream.Stream;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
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
@SpringBootTest(properties = {
    "spring.jpa.properties.hibernate.generate_statistics=true",
    "spring.jpa.properties.hibernate.query.fail_on_pagination_over_collection_fetch=true",
    "logging.level.org.hibernate.stat=OFF",
    "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
})
@AutoConfigureMockMvc
class FavoriteControllerIntegrationTests {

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
  @Autowired private EntityManagerFactory entityManagerFactory;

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
  void listsOnlyVisibleCallerFavoritesAndRemovesOnlyCallerRelations() throws Exception {
    Recipe ownRecipe = recipe(owner, category, "Owned", 10, Difficulty.EASY, salt);
    Recipe foreign = recipe(other, category, "Foreign", 20, Difficulty.EASY, salt);
    recipe(owner, category, "Not favorite", 30, Difficulty.EASY, salt);
    favorites.save(new Favorite(owner, ownRecipe));
    favorites.save(new Favorite(other, foreign));
    // Legacy rows must neither expose foreign recipes nor bypass the ownership check on PUT.
    favorites.save(new Favorite(owner, foreign));
    favorites.save(new Favorite(other, ownRecipe));

    mockMvc.perform(list(token)).andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.content[0].id").value(ownRecipe.getId()))
        .andExpect(jsonPath("$.content[0].isFavorite").value(true));
    mockMvc.perform(list(jwt.createAccessToken(other))).andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.content[0].id").value(foreign.getId()));
    mockMvc.perform(put("/api/v1/me/favorites/{id}", foreign.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
    remove(ownRecipe.getId(), token);
    remove(ownRecipe.getId(), token);
    remove(foreign.getId(), token);
    remove(Long.MAX_VALUE, token);
    assertThat(favorites.existsByUserIdAndRecipeId(owner.getId(), ownRecipe.getId())).isFalse();
    assertThat(favorites.existsByUserIdAndRecipeId(owner.getId(), foreign.getId())).isFalse();
    assertThat(favorites.existsByUserIdAndRecipeId(other.getId(), ownRecipe.getId())).isTrue();
    assertThat(favorites.existsByUserIdAndRecipeId(other.getId(), foreign.getId())).isTrue();
    mockMvc.perform(get("/api/v1/recipes/{id}", ownRecipe.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isOk()).andExpect(jsonPath("$.isFavorite").value(false));
    mockMvc.perform(list(token)).andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(0)));
  }

  @Test
  void repeatedAndConcurrentPutsAndDeletesAreIdempotent() throws Exception {
    Recipe recipe = recipe(owner, category, "Owned", 10, Difficulty.EASY, salt);
    runConcurrentMutation(recipe.getId(), false);
    assertThat(jdbc.queryForObject("select count(*) from favorite where user_id = ? and recipe_id = ?", Long.class,
        owner.getId(), recipe.getId())).isEqualTo(1);
    var timestamps = jdbc.queryForMap("select created_at, updated_at from favorite where user_id = ? and recipe_id = ?",
        owner.getId(), recipe.getId());
    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipe.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isNoContent()).andExpect(content().string(""));
    assertThat(jdbc.queryForMap("select created_at, updated_at from favorite where user_id = ? and recipe_id = ?",
        owner.getId(), recipe.getId())).isEqualTo(timestamps);
    mockMvc.perform(list(token)).andExpect(status().isOk()).andExpect(jsonPath("$.content[0].isFavorite").value(true));
    runConcurrentMutation(recipe.getId(), true);
    assertThat(favorites.existsByUserIdAndRecipeId(owner.getId(), recipe.getId())).isFalse();
    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipe.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isNoContent());
    mockMvc.perform(delete("/api/v1/recipes/{id}", recipe.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isNoContent());
    assertThat(favorites.existsByUserIdAndRecipeId(owner.getId(), recipe.getId())).isFalse();
    remove(recipe.getId(), token);
    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipe.getId()).header("Authorization", "Bearer " + token))
        .andExpect(status().isNotFound());
  }

  @ParameterizedTest
  @ValueSource(strings = {"createdAt,asc", "createdAt,desc", "updatedAt,asc", "updatedAt,desc",
      "title,asc", "title,desc", "prepTime,asc", "prepTime,desc"})
  void favoritePaginationUsesRecipeSortAndStableIdTieBreak(String sort) throws Exception {
    Recipe first = recipe(owner, category, "Alpha", 10, Difficulty.EASY, salt);
    Recipe tied = recipe(owner, category, "Alpha", 10, Difficulty.EASY, salt);
    Recipe last = recipe(owner, category, "Zulu", 20, Difficulty.EASY, salt);
    for (Recipe recipe : List.of(first, tied, last)) {
      favorites.save(new Favorite(owner, recipe));
    }
    jdbc.update("update recipe set created_at = '2026-01-01T00:00:00Z', updated_at = '2026-01-01T00:00:00Z' where id in (?, ?)", first.getId(), tied.getId());
    jdbc.update("update recipe set created_at = '2026-01-02T00:00:00Z', updated_at = '2026-01-02T00:00:00Z' where id = ?", last.getId());
    Long[] expected = sort.endsWith("asc") ? new Long[] {first.getId(), tied.getId(), last.getId()}
        : new Long[] {last.getId(), first.getId(), tied.getId()};
    for (int page = 0; page < expected.length; page++) {
      mockMvc.perform(list(token).param("sort", sort).param("size", "1").param("page", String.valueOf(page)))
          .andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(1)))
          .andExpect(jsonPath("$.content[0].id").value(expected[page]))
          .andExpect(jsonPath("$.content[0].isFavorite").value(true))
          .andExpect(jsonPath("$.totalElements").value(3)).andExpect(jsonPath("$.totalPages").value(3))
          .andExpect(jsonPath("$.first").value(page == 0)).andExpect(jsonPath("$.last").value(page == 2))
          .andExpect(jsonPath("$.sort").value(sort + ";id,asc"));
    }
    mockMvc.perform(list(token).param("page", "3").param("size", "1"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(0)))
        .andExpect(jsonPath("$.totalElements").value(3));
  }

  @Test
  void defaultsEmptyPagesAndAuthenticationMatchTheContract() throws Exception {
    mockMvc.perform(list(token)).andExpect(status().isOk())
        .andExpect(jsonPath("$.content", hasSize(0))).andExpect(jsonPath("$.page").value(0))
        .andExpect(jsonPath("$.size").value(20)).andExpect(jsonPath("$.totalPages").value(0))
        .andExpect(jsonPath("$.sort").value("createdAt,desc;id,asc"));
    mockMvc.perform(get("/api/v1/me/favorites")).andExpect(status().isUnauthorized());
    mockMvc.perform(put("/api/v1/me/favorites/1")).andExpect(status().isUnauthorized());
    mockMvc.perform(delete("/api/v1/me/favorites/1")).andExpect(status().isUnauthorized());
    mockMvc.perform(list(token).param("size", "100")).andExpect(status().isOk());
  }

  @ParameterizedTest
  @MethodSource("invalidQueries")
  void invalidListQueriesReturnProblemDetails(String parameter, String value) throws Exception {
    mockMvc.perform(list(token).param(parameter, value)).andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"))
        .andExpect(jsonPath("$.traceId").isNotEmpty()).andExpect(jsonPath("$.timestamp").isNotEmpty());
  }

  static Stream<Arguments> invalidQueries() {
    return Stream.of(Arguments.of("page", "-1"), Arguments.of("page", "oops"), Arguments.of("size", "0"),
        Arguments.of("size", "101"), Arguments.of("page", "2147483647"), Arguments.of("sort", "owner.id,asc"),
        Arguments.of("sort", "title,sideways"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"0", "-1", "oops"})
  void mutationIdsMustBePositiveIntegers(String id) throws Exception {
    for (var request : List.of(put("/api/v1/me/favorites/{id}", id), delete("/api/v1/me/favorites/{id}", id))) {
      mockMvc.perform(request.header("Authorization", "Bearer " + token)).andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }
  }

  @Test
  void listDoesNotIssueQueriesPerRecipe() throws Exception {
    for (int i = 0; i < 6; i++) {
      Category distinct = categories.save(new Category("Favorite category " + i + suffix, "fav-" + i + suffix, 100));
      favorites.save(new Favorite(owner, recipe(owner, distinct, "Owned " + i, 10, Difficulty.EASY, salt)));
    }
    var statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.clear();
    mockMvc.perform(list(token).param("size", "5")).andExpect(status().isOk())
        .andExpect(jsonPath("$.content", hasSize(5))).andExpect(jsonPath("$.totalElements").value(6));
    assertThat(statistics.getPrepareStatementCount()).isLessThanOrEqualTo(4);
  }

  private void runConcurrentMutation(Long id, boolean removing) throws Exception {
    CyclicBarrier ready = new CyclicBarrier(2);
    Callable<Integer> mutation = () -> {
      ready.await(10, TimeUnit.SECONDS);
      var request = removing ? delete("/api/v1/me/favorites/{id}", id) : put("/api/v1/me/favorites/{id}", id);
      return mockMvc.perform(request.header("Authorization", "Bearer " + token)).andReturn().getResponse().getStatus();
    };
    try (var executor = Executors.newFixedThreadPool(2)) {
      var first = executor.submit(mutation);
      var second = executor.submit(mutation);
      assertThat(List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS))).containsExactly(204, 204);
    }
  }

  private MockHttpServletRequestBuilder list(String token) {
    return get("/api/v1/me/favorites").header("Authorization", "Bearer " + token);
  }

  private void remove(Long id, String token) throws Exception {
    mockMvc.perform(delete("/api/v1/me/favorites/{id}", id).header("Authorization", "Bearer " + token))
        .andExpect(status().isNoContent()).andExpect(content().string(""));
  }

  private AppUser user(String name) {
    String email = name + "@example.test";
    return users.save(new AppUser(email, email, name, "test-hash", Role.USER, UserStatus.ACTIVE));
  }

  private Recipe recipe(AppUser user, Category category, String title, int minutes, Difficulty difficulty,
      Ingredient... lines) {
    var recipe = new Recipe(user, category, title, null, minutes, 2, difficulty, null);
    for (int index = 0; index < lines.length; index++) {
      recipe.addIngredient(new RecipeIngredient(lines[index], index + 1, BigDecimal.ONE, "g", null));
    }
    recipe.addStep(new RecipeStep(1, "Mix."));
    return recipes.save(recipe);
  }
}
