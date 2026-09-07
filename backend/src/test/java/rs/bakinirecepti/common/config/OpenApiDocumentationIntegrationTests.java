package rs.bakinirecepti.common.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import org.yaml.snakeyaml.Yaml;

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
class OpenApiDocumentationIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_openapi_test")
      .withUsername("recepti_openapi_test")
      .withPassword("recepti_openapi_test");

  @DynamicPropertySource
  static void configureProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired
  private MockMvc mockMvc;

  @Test
  void exposesGeneratedDocumentationForImplementedPublicEndpoints() throws Exception {
    mockMvc.perform(get("/api-docs"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.info.title").value("BakiniRecepti API"))
        .andExpect(jsonPath("$.paths['/api/v1/categories']").exists())
        .andExpect(jsonPath("$.paths['/api/v1/ingredients']").exists())
        .andExpect(jsonPath("$.paths['/api/v1/recipes']").exists())
        .andExpect(jsonPath("$.paths['/api/v1/me/favorites/{recipeId}']").exists());
  }

  @Test
  void recipeListMatchesCommittedParametersAndDocumentsTypedResponseAndSecurity() throws Exception {
    var response = mockMvc.perform(get("/api-docs")).andExpect(status().isOk()).andReturn();
    var mapper = new ObjectMapper();
    JsonNode generated = mapper.readTree(response.getResponse().getContentAsString());
    Files.writeString(Path.of("target/recipe-list-openapi.json"), generated.toPrettyString());
    JsonNode committed;
    try (var source = Files.newInputStream(Path.of("../docs/openapi.yaml"))) {
      committed = mapper.valueToTree(new Yaml().load(source));
    }
    JsonNode operation = generated.at("/paths/~1api~1v1~1recipes/get");
    assertThat(operation.path("operationId").asText()).isEqualTo("listRecipes");
    assertThat(operation.at("/security/0/bearerAuth").isArray()).isTrue();
    List<String> actualNames = new ArrayList<>();
    operation.path("parameters").forEach(parameter -> actualNames.add(parameter.path("name").asText()));
    List<String> expectedNames = new ArrayList<>();
    for (JsonNode reference : committed.at("/paths/~1api~1v1~1recipes/get/parameters")) {
      JsonNode expected = committed.at(reference.path("$ref").asText().substring(1));
      String name = expected.path("name").asText();
      expectedNames.add(name);
      JsonNode actual = null;
      for (JsonNode parameter : operation.path("parameters")) {
        if (parameter.path("name").asText().equals(name)) {
          actual = parameter.path("schema");
        }
      }
      assertThat(actual).as("Schema for %s", name).isNotNull();
      for (String attribute : List.of("type", "minimum", "maximum", "maxLength", "default", "enum")) {
        if (expected.path("schema").has(attribute)) {
          assertThat(actual.path(attribute)).as("%s.%s", name, attribute).isEqualTo(expected.path("schema").path(attribute));
        }
      }
    }
    assertThat(actualNames).containsExactlyInAnyOrderElementsOf(expectedNames);
    assertThat(operation.path("responses").has("400")).isTrue();
    assertThat(operation.path("responses").has("401")).isTrue();
    String pageRef = operation.at("/responses/200/content/application~1json/schema/$ref").asText();
    assertThat(pageRef).startsWith("#/components/schemas/");
    JsonNode page = generated.at(pageRef.substring(1));
    String itemRef = page.at("/properties/content/items/$ref").asText();
    assertThat(itemRef).endsWith("/RecipeSummaryResponse");
    assertThat(generated.at(itemRef.substring(1)).at("/properties/isFavorite/type").asText()).isEqualTo("boolean");
  }

  @Test
  void documentsRecipeUpdateVersionValidationAndConflict() throws Exception {
    var response = mockMvc.perform(get("/api-docs")).andExpect(status().isOk()).andReturn();
    JsonNode generated = new ObjectMapper().readTree(response.getResponse().getContentAsString());
    JsonNode operation = generated.at("/paths/~1api~1v1~1recipes~1{recipeId}/put");
    assertThat(operation.path("operationId").asText()).isEqualTo("updateRecipe");
    assertThat(operation.at("/security/0/bearerAuth").isArray()).isTrue();
    String requestRef = operation.at("/requestBody/content/application~1json/schema/$ref").asText();
    assertThat(requestRef).endsWith("/UpdateRecipeRequest");
    JsonNode request = generated.at(requestRef.substring(1));
    List<String> required = new ArrayList<>();
    request.path("required").forEach(field -> required.add(field.asText()));
    assertThat(required).contains("version", "title", "categoryId", "difficulty", "ingredients", "steps");
    assertThat(request.at("/properties/version/type").asText()).isEqualTo("integer");
    assertThat(request.at("/properties/version/minimum").asInt()).isZero();
    for (String status : List.of("200", "400", "401", "404", "409", "422")) {
      assertThat(operation.path("responses").has(status)).as(status).isTrue();
    }
    assertThat(operation.at("/responses/200/content/application~1json/schema/$ref").asText())
        .endsWith("/RecipeDetailResponse");
  }

  @Test
  void documentsFavoriteRoutesAndMatchesCommittedPaginationContract() throws Exception {
    var response = mockMvc.perform(get("/api-docs")).andExpect(status().isOk()).andReturn();
    var mapper = new ObjectMapper();
    JsonNode generated = mapper.readTree(response.getResponse().getContentAsString());
    JsonNode committed;
    try (var source = Files.newInputStream(Path.of("../docs/openapi.yaml"))) {
      committed = mapper.valueToTree(new Yaml().load(source));
    }
    JsonNode list = generated.at("/paths/~1api~1v1~1me~1favorites/get");
    assertThat(list.path("operationId").asText()).isEqualTo("listFavorites");
    assertThat(list.at("/security/0/bearerAuth").isArray()).isTrue();
    assertThat(list.path("parameters").size()).isEqualTo(3);
    for (JsonNode reference : committed.at("/paths/~1api~1v1~1me~1favorites/get/parameters")) {
      JsonNode expected = committed.at(reference.path("$ref").asText().substring(1));
      JsonNode actual = null;
      for (JsonNode parameter : list.path("parameters")) {
        if (parameter.path("name").asText().equals(expected.path("name").asText())) {
          actual = parameter.path("schema");
        }
      }
      assertThat(actual).isNotNull();
      for (String attribute : List.of("type", "minimum", "maximum", "default", "enum")) {
        if (expected.path("schema").has(attribute)) {
          assertThat(actual.path(attribute)).as(expected.path("name").asText() + "." + attribute)
              .isEqualTo(expected.path("schema").path(attribute));
        }
      }
    }
    String pageRef = list.at("/responses/200/content/application~1json/schema/$ref").asText();
    assertThat(pageRef).startsWith("#/components/schemas/");
    assertThat(generated.at(pageRef.substring(1)).at("/properties/content/items/$ref").asText())
        .endsWith("/RecipeSummaryResponse");
    for (String method : List.of("put", "delete")) {
      JsonNode operation = generated.at("/paths/~1api~1v1~1me~1favorites~1{recipeId}/" + method);
      assertThat(operation.at("/security/0/bearerAuth").isArray()).isTrue();
      assertThat(operation.path("operationId").asText()).isEqualTo(method.equals("put") ? "addFavorite" : "removeFavorite");
      assertThat(operation.at("/responses/204").isObject()).isTrue();
      assertThat(operation.at("/responses/204").has("content")).isFalse();
      assertThat(operation.path("responses").has("400")).isTrue();
      assertThat(operation.path("responses").has("401")).isTrue();
      assertThat(operation.path("parameters").size()).isEqualTo(1);
      assertThat(operation.at("/parameters/0/schema/type").asText()).isEqualTo("integer");
      assertThat(operation.at("/parameters/0/schema/minimum").asInt()).isEqualTo(1);
    }
  }

  @Test
  void exposesSwaggerUiOutsideProductionProfile() throws Exception {
    mockMvc.perform(get("/swagger-ui/index.html"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith("text/html"));
  }
}
