package rs.bakinirecepti.admin.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
class AdminCatalogControllerIntegrationTest {
  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_admin_catalog_test")
      .withUsername("recepti_admin_catalog_test")
      .withPassword("recepti_admin_catalog_test");

  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper mapper;
  @Autowired AppUserRepository users;

  @Test void enforcesAdminValidationAndDuplicateRules() throws Exception {
    String suffix = String.valueOf(System.nanoTime());
    String adminEmail = "admin-catalog-" + suffix + "@example.test";
    String adminToken = register(adminEmail);
    String memberToken = register("member-catalog-" + suffix + "@example.test");
    var admin = users.findByNormalizedEmail(adminEmail).orElseThrow();
    admin.changeRole(Role.ADMIN);
    users.saveAndFlush(admin);

    mockMvc.perform(get("/api/v1/admin/catalog/categories"))
        .andExpect(status().isUnauthorized());
    mockMvc.perform(get("/api/v1/admin/catalog/categories").header("Authorization", bearer(memberToken)))
        .andExpect(status().isForbidden());
    mockMvc.perform(get("/api/v1/admin/catalog/categories").header("Authorization", bearer(adminToken)))
        .andExpect(status().isOk());

    String body = "{\"name\":\"  Probna   kategorija " + suffix + "  \"}";
    mockMvc.perform(post("/api/v1/admin/catalog/categories").header("Authorization", bearer(adminToken))
        .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.name").value("Probna kategorija " + suffix));
    mockMvc.perform(post("/api/v1/admin/catalog/categories").header("Authorization", bearer(adminToken))
        .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isUnprocessableEntity());
    mockMvc.perform(post("/api/v1/admin/catalog/categories").header("Authorization", bearer(adminToken))
        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"\"}"))
        .andExpect(status().isUnprocessableEntity());
  }

  private String register(String email) throws Exception {
    var result = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"" + email + "\",\"displayName\":\"Tester\",\"password\":\"sigurna-lozinka-123\"}"))
        .andExpect(status().isCreated()).andReturn();
    return mapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
  }

  private String bearer(String token) { return "Bearer " + token; }
}
