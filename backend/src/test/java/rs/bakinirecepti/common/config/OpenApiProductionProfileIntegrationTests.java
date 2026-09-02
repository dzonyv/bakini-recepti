package rs.bakinirecepti.common.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("prod")
class OpenApiProductionProfileIntegrationTests {

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_openapi_prod_test")
      .withUsername("recepti_openapi_prod_test")
      .withPassword("recepti_openapi_prod_test");

  @DynamicPropertySource
  static void configureProperties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("app.production.database.url", POSTGRES::getJdbcUrl);
    registry.add("app.production.database.username", POSTGRES::getUsername);
    registry.add("app.production.database.password", POSTGRES::getPassword);
    registry.add("cors.allowed-origins", () -> "https://frontend.example.test");
    registry.add("auth.jwt-secret", () -> "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=");
  }

  @Autowired
  private MockMvc mockMvc;

  @Test
  void disablesOpenApiEndpointsInProductionProfile() throws Exception {
    mockMvc.perform(get("/api-docs"))
        .andExpect(status().isNotFound());

    mockMvc.perform(get("/swagger-ui/index.html"))
        .andExpect(status().isNotFound());
  }
}