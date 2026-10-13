package rs.bakinirecepti.recipe.api;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.ingredient.domain.Ingredient;
import rs.bakinirecepti.ingredient.infrastructure.IngredientRepository;

@Testcontainers
@SpringBootTest(properties = "auth.rate-limit.enabled=false")
@AutoConfigureMockMvc
class RecipeControllerIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_recipe_api_test")
      .withUsername("recepti_recipe_api_test")
      .withPassword("recepti_recipe_api_test");

  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Autowired
  private IngredientRepository ingredients;

  @Test
  void demoImagesRequireAuthenticationAndServePng() throws Exception {
    String token = register("demo-image-" + System.nanoTime() + "@example.test");
    mockMvc.perform(get("/api/v1/recipes").param("q", "Prebranac")
        .header("Authorization", bearer(token)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content[0].title").value("Prebranac iz rerne"))
        .andExpect(jsonPath("$.content[0].imageUrl").value("/api/v1/demo-images/prebranac"));
    mockMvc.perform(get("/api/v1/demo-images/prebranac"))
        .andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/v1/demo-images/prebranac").header("Authorization", bearer(token)))
        .andExpect(status().isOk())
        .andExpect(header().string("Content-Type", MediaType.IMAGE_PNG_VALUE));
    mockMvc.perform(get("/api/v1/demo-images/unknown").header("Authorization", bearer(token)))
        .andExpect(status().isNotFound());
  }

  @Test
  void createsReadsFavoritesAndDeletesOwnedRecipe() throws Exception {
    String suffix = String.valueOf(System.nanoTime());
    String ownerToken = register("recipe" + suffix + "@example.test");
    Ingredient ingredient = ingredients.save(new Ingredient("So " + suffix, "so-" + suffix));

    long recipeId = createRecipe(ownerToken, ingredient.getId());

    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.ingredients[0].name").value("So " + suffix));

    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isNoContent());
    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isNoContent());

    mockMvc.perform(delete("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isNoContent());
    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isNotFound());
  }

  @Test
  void detailIsSharedAndReflectsFavoriteStateForEachViewer() throws Exception {
    String suffix = String.valueOf(System.nanoTime());
    String ownerToken = register("favorite-owner" + suffix + "@example.test");
    String otherToken = register("favorite-other" + suffix + "@example.test");
    Ingredient ingredient = ingredients.save(new Ingredient("Favorite salt " + suffix, "favorite-salt-" + suffix));
    long recipeId = createRecipe(ownerToken, ingredient.getId());
    long otherRecipeId = createRecipe(otherToken, ingredient.getId());

    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.isFavorite").value(false));

    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isNoContent());

    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(ownerToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.isFavorite").value(true));
    mockMvc.perform(get("/api/v1/recipes/{id}", otherRecipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.isFavorite").value(false));
    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.isFavorite").value(false));
    mockMvc.perform(put("/api/v1/me/favorites/{id}", recipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isNoContent());
    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.isFavorite").value(true));
  }

  @Test
  void rejectsUnauthenticatedAndForeignMutations() throws Exception {
    String suffix = String.valueOf(System.nanoTime());
    String ownerToken = register("owner" + suffix + "@example.test");
    String otherToken = register("other" + suffix + "@example.test");
    Ingredient ingredient = ingredients.save(new Ingredient("Biber " + suffix, "biber-" + suffix));
    long recipeId = createRecipe(ownerToken, ingredient.getId());

    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId))
        .andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isOk());
    mockMvc.perform(delete("/api/v1/recipes/{id}", recipeId).header("Authorization", bearer(otherToken)))
        .andExpect(status().isNotFound());

    String invalidRecipe = "{\"title\":\"\",\"categoryId\":1,\"prepTimeMinutes\":0,\"servings\":0,"
        + "\"difficulty\":\"EASY\",\"ingredients\":[],\"steps\":[]}";
    mockMvc.perform(post("/api/v1/recipes").header("Authorization", bearer(ownerToken))
            .contentType(MediaType.APPLICATION_JSON).content(invalidRecipe))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));

    String nullElements = "{\"title\":\"Pita\",\"categoryId\":1,\"prepTimeMinutes\":10,\"servings\":2,"
        + "\"difficulty\":\"EASY\",\"ingredients\":[null],\"steps\":[null]}";
    mockMvc.perform(post("/api/v1/recipes").header("Authorization", bearer(ownerToken))
            .contentType(MediaType.APPLICATION_JSON).content(nullElements))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  private long createRecipe(String token, Long ingredientId) throws Exception {
    String recipeBody = "{\"title\":\"Test recept\",\"description\":\"Opis\",\"categoryId\":1,"
        + "\"prepTimeMinutes\":30,\"servings\":4,\"difficulty\":\"EASY\",\"imageUrl\":null,"
        + "\"ingredients\":[{\"ingredientId\":" + ingredientId
        + ",\"quantity\":1,\"unit\":\"kasika\",\"note\":null,\"position\":1}],"
        + "\"steps\":[{\"position\":1,\"instruction\":\"Promesati.\"}]}";
    var created = mockMvc.perform(post("/api/v1/recipes").header("Authorization", bearer(token))
            .contentType(MediaType.APPLICATION_JSON).content(recipeBody))
        .andExpect(status().isCreated())
        .andExpect(header().string("Location", matchesPattern(".*/api/v1/recipes/\\d+")))
        .andExpect(jsonPath("$.title").value("Test recept"))
        .andReturn();
    JsonNode createdJson = objectMapper.readTree(created.getResponse().getContentAsString());
    return createdJson.get("id").asLong();
  }

  private String register(String email) throws Exception {
    String body = "{\"email\":\"" + email + "\",\"displayName\":\"Owner\","
        + "\"password\":\"sigurna-lozinka-123\"}";
    var registration = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isCreated())
        .andReturn();
    return objectMapper.readTree(registration.getResponse().getContentAsString()).get("accessToken").asText();
  }

  private String bearer(String token) {
    return "Bearer " + token;
  }
}
