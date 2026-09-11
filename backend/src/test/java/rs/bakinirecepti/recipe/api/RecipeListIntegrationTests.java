package rs.bakinirecepti.recipe.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManagerFactory;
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
class RecipeListIntegrationTests {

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
    jdbc.update("delete from favorite");
    jdbc.update("delete from recipe");
    suffix = UUID.randomUUID().toString();
    owner = user("owner-" + suffix);
    other = user("other-" + suffix);
    token = jwt.createAccessToken(owner);
    category = categories.save(new Category("List category " + suffix, "list-" + suffix, 100));
    salt = ingredients.save(new Ingredient("Sea salt " + suffix, "sea-salt-" + suffix));
  }

  @Test
  void listsSharedSummariesWithViewerSpecificFavoriteFlags() throws Exception {
    Recipe first = recipe(owner, category, "Alpha", 10, Difficulty.EASY, salt);
    Recipe second = recipe(owner, category, "Beta", 20, Difficulty.MEDIUM, salt);
    recipe(other, category, "Foreign", 30, Difficulty.HARD, salt);
    favorites.save(new Favorite(owner, first));
    favorites.save(new Favorite(other, second));

    mockMvc.perform(list().param("sort", "title,asc"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content", hasSize(3)))
        .andExpect(jsonPath("$.content[0].id").value(first.getId()))
        .andExpect(jsonPath("$.content[0].isFavorite").value(true))
        .andExpect(jsonPath("$.content[1].isFavorite").value(false))
        .andExpect(jsonPath("$.content[2].isFavorite").value(false))
        .andExpect(jsonPath("$.content[0].category.slug").value(category.getSlug()))
        .andExpect(jsonPath("$.content[0].ingredients").doesNotExist())
        .andExpect(jsonPath("$.content[0].owner").doesNotExist())
        .andExpect(jsonPath("$.page").value(0))
        .andExpect(jsonPath("$.size").value(20))
        .andExpect(jsonPath("$.totalElements").value(3))
        .andExpect(jsonPath("$.totalPages").value(1))
        .andExpect(jsonPath("$.first").value(true))
        .andExpect(jsonPath("$.last").value(true))
        .andExpect(jsonPath("$.sort").value("title,asc;id,asc"));
    mockMvc.perform(list().param("favorite", "true").param("sort", "title,asc"))
        .andExpect(jsonPath("$.content", hasSize(1)))
        .andExpect(jsonPath("$.content[0].id").value(first.getId()));
    mockMvc.perform(list().param("favorite", "false").param("sort", "title,asc"))
        .andExpect(jsonPath("$.content", hasSize(2)))
        .andExpect(jsonPath("$.content[0].id").value(second.getId()));
  }

  @Test
  void combinesFiltersWithoutDuplicateRowsOrInflatedCounts() throws Exception {
    Ingredient secondSalt = ingredients.save(new Ingredient("Rock salt " + suffix, "rock-salt-" + suffix));
    Recipe first = recipe(owner, category, "Soup one", 30, Difficulty.EASY, salt, secondSalt);
    Recipe second = recipe(owner, category, "Soup two", 30, Difficulty.EASY, salt, secondSalt);
    favorites.save(new Favorite(owner, first));
    favorites.save(new Favorite(owner, second));
    favorites.save(new Favorite(owner, recipe(owner, category, "Soup hard", 30, Difficulty.HARD, salt)));
    favorites.save(new Favorite(owner, recipe(owner, category, "Soup slow", 60, Difficulty.EASY, salt)));
    favorites.save(new Favorite(owner, recipe(owner, category, "Soup fast", 10, Difficulty.EASY, salt)));
    favorites.save(new Favorite(owner, recipe(owner, category, "Stew", 30, Difficulty.EASY, salt)));
    var anotherCategory = categories.save(new Category("Another " + suffix, "another-" + suffix, 100));
    favorites.save(new Favorite(owner, recipe(owner, anotherCategory, "Soup other category", 30, Difficulty.EASY, salt)));
    var sugar = ingredients.save(new Ingredient("Sugar " + suffix, "sugar-" + suffix));
    favorites.save(new Favorite(owner, recipe(owner, category, "Soup sugar", 30, Difficulty.EASY, sugar)));
    recipe(owner, category, "Soup not favorite", 30, Difficulty.EASY, salt);
    recipe(other, category, "Soup foreign", 30, Difficulty.EASY, salt);

    for (int page = 0; page < 2; page++) {
      mockMvc.perform(list().param("q", " SOUP ").param("category", category.getSlug().toUpperCase())
              .param("difficulty", "EASY").param("minPrepTime", "30").param("maxPrepTime", "30")
              .param("ingredient", " SALT ").param("favorite", "true").param("sort", "title,asc")
              .param("size", "1").param("page", String.valueOf(page)))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.content", hasSize(1)))
          .andExpect(jsonPath("$.content[0].id").value(page == 0 ? first.getId() : second.getId()))
          .andExpect(jsonPath("$.totalElements").value(2))
          .andExpect(jsonPath("$.totalPages").value(2))
          .andExpect(jsonPath("$.first").value(page == 0))
          .andExpect(jsonPath("$.last").value(page == 1));
    }
  }

  @Test
  void searchesTitleCategoryAndIngredientsAndTreatsWildcardsLiterally() throws Exception {
    Recipe match = recipe(owner, category, "100%_Soup!", 30, Difficulty.EASY, salt);
    recipe(owner, category, "100XXSoup!", 40, Difficulty.HARD, salt);
    for (String query : new String[] {"100%_", "100%_SOUP!"}) {
      mockMvc.perform(list().param("q", query))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.totalElements").value(1))
          .andExpect(jsonPath("$.content[0].id").value(match.getId()));
    }
    for (String query : new String[] {" LIST CATEGORY ", " SEA SALT ", "sea-salt-", "  "}) {
      mockMvc.perform(list().param("q", query))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.totalElements").value(2));
    }
    mockMvc.perform(list().param("ingredient", "sea-salt-"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
    mockMvc.perform(list().param("ingredient", "%"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
  }

  @Test
  void categoryFilterRequiresMatchingActiveSlugButUnfilteredListRetainsExistingRecipes() throws Exception {
    recipe(owner, category, "Soup", 30, Difficulty.EASY, salt);
    mockMvc.perform(list().param("category", "missing"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
    category.deactivate();
    categories.save(category);
    mockMvc.perform(list().param("category", category.getSlug()))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
    mockMvc.perform(list().param("category", " ").param("ingredient", " "))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
  }

  @ParameterizedTest
  @ValueSource(strings = {"title,asc", "title,desc", "prepTime,asc", "prepTime,desc",
      "createdAt,asc", "createdAt,desc", "updatedAt,asc", "updatedAt,desc"})
  void supportsSortAllowlistAndStableTieBreakingAcrossPages(String sort) throws Exception {
    Recipe first = recipe(owner, category, "Alpha", 10, Difficulty.EASY, salt);
    Recipe tied = recipe(owner, category, "Alpha", 10, Difficulty.EASY, salt);
    Recipe last = recipe(owner, category, "Zulu", 90, Difficulty.HARD, salt);
    jdbc.update("update recipe set created_at = '2026-01-01T00:00:00Z', updated_at = '2026-01-01T00:00:00Z' where id in (?, ?)", first.getId(), tied.getId());
    jdbc.update("update recipe set created_at = '2026-01-02T00:00:00Z', updated_at = '2026-01-02T00:00:00Z' where id = ?", last.getId());
    Long[] expected = sort.endsWith("asc") ? new Long[] {first.getId(), tied.getId(), last.getId()}
        : new Long[] {last.getId(), first.getId(), tied.getId()};
    for (int page = 0; page < expected.length; page++) {
      mockMvc.perform(list().param("sort", sort).param("size", "1").param("page", String.valueOf(page)))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.content[0].id").value(expected[page]))
          .andExpect(jsonPath("$.totalElements").value(3));
    }
  }

  @Test
  void returnsDefaultSortAndEmptyPagesAndRejectsAnonymousAccess() throws Exception {
    mockMvc.perform(get("/api/v1/recipes")).andExpect(status().isUnauthorized());
    mockMvc.perform(list())
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content", hasSize(0)))
        .andExpect(jsonPath("$.sort").value("createdAt,desc;id,asc"))
        .andExpect(jsonPath("$.totalPages").value(0));
    recipe(owner, category, "Only", 10, Difficulty.EASY, salt);
    mockMvc.perform(list().param("page", "2").param("size", "1"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content", hasSize(0)))
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.last").value(true));
    mockMvc.perform(list().param("size", "100").param("minPrepTime", "1").param("maxPrepTime", "10080"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(1)));
  }

  @ParameterizedTest
  @MethodSource("invalidQueries")
  void rejectsMalformedAndUnsupportedQueriesWithProblemDetails(String parameter, String value) throws Exception {
    mockMvc.perform(list().param(parameter, value))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"))
        .andExpect(jsonPath("$.traceId").isNotEmpty())
        .andExpect(jsonPath("$.timestamp").isNotEmpty())
        .andExpect(jsonPath("$.instance").value("/api/v1/recipes"));
  }

  static Stream<Arguments> invalidQueries() {
    return Stream.of(Arguments.of("page", "-1"), Arguments.of("page", "oops"),
        Arguments.of("size", "0"), Arguments.of("size", "101"), Arguments.of("page", "2147483647"),
        Arguments.of("difficulty", "IMPOSSIBLE"), Arguments.of("favorite", "maybe"),
        Arguments.of("minPrepTime", "0"), Arguments.of("maxPrepTime", "10081"),
        Arguments.of("minPrepTime", "1.5"), Arguments.of("q", "x".repeat(101)),
        Arguments.of("ingredient", "x".repeat(101)), Arguments.of("category", "x".repeat(121)),
        Arguments.of("sort", "owner.id,asc"), Arguments.of("sort", "title,sideways"),
        Arguments.of("sort", "title,asc,id,desc"));
  }

  @Test
  void rejectsInvertedTimeRange() throws Exception {
    mockMvc.perform(list().param("minPrepTime", "60").param("maxPrepTime", "30"))
        .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
  }

  @Test
  void listQueryCountDoesNotGrowWithCategoryAndFavoriteCount() throws Exception {
    for (int i = 0; i < 6; i++) {
      var distinctCategory = categories.save(new Category("Count " + i + suffix, "count-" + i + suffix, 100));
      var recipe = recipe(owner, distinctCategory, "Recipe " + i, 10, Difficulty.EASY, salt);
      favorites.save(new Favorite(owner, recipe));
    }
    var statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    statistics.clear();
    mockMvc.perform(list().param("size", "5"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(5)))
        .andExpect(jsonPath("$.totalElements").value(6));
    // Page content (including categories), count, batch favorites, plus at most one auth lookup.
    assertThat(statistics.getPrepareStatementCount()).isLessThanOrEqualTo(4);
  }

  private MockHttpServletRequestBuilder list() {
    return get("/api/v1/recipes").header("Authorization", "Bearer " + token);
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
