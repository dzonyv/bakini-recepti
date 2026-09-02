package rs.bakinirecepti.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerIntegrationTests {
  private static final Pattern REFRESH_COOKIE = Pattern.compile("refresh_token=([^;]+)");
  @Container private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine")).withDatabaseName("recepti_auth_test").withUsername("recepti_auth_test").withPassword("recepti_auth_test");
  @DynamicPropertySource static void configure(DynamicPropertyRegistry r) { r.add("spring.datasource.url", POSTGRES::getJdbcUrl); r.add("spring.datasource.username", POSTGRES::getUsername); r.add("spring.datasource.password", POSTGRES::getPassword); }
  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test void registersAuthenticatesRefreshesAndLogsOut() throws Exception {
    var register = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"marija@example.test\",\"displayName\":\"Marija\",\"password\":\"sigurna-lozinka-123\"}"))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.tokenType").value("Bearer")).andExpect(jsonPath("$.user.email").value("marija@example.test")).andReturn();
    JsonNode registered = objectMapper.readTree(register.getResponse().getContentAsString());
    String accessToken = registered.get("accessToken").asText();
    String firstRefresh = refreshToken(register.getResponse().getHeader("Set-Cookie"));
    mockMvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + accessToken)).andExpect(status().isOk()).andExpect(jsonPath("$.displayName").value("Marija"));
    var refresh = mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("refresh_token", firstRefresh))).andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isNotEmpty()).andReturn();
    String rotatedRefresh = refreshToken(refresh.getResponse().getHeader("Set-Cookie"));
    assertThat(rotatedRefresh).isNotEqualTo(firstRefresh);
    mockMvc.perform(post("/api/v1/auth/logout").cookie(new Cookie("refresh_token", rotatedRefresh))).andExpect(status().isNoContent());
    mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("refresh_token", rotatedRefresh))).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
  }

  @Test void rejectsDuplicateEmailAndInvalidLoginWithoutEnumeration() throws Exception {
    String body="{\"email\":\"duplicate@example.test\",\"displayName\":\"Duplikat\",\"password\":\"sigurna-lozinka-123\"}";
    mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated());
    mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));
    mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"nema@example.test\",\"password\":\"pogresna-lozinka\"}"))
        .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
  }
  private String refreshToken(String header) { Matcher m=REFRESH_COOKIE.matcher(header); assertThat(m.find()).isTrue(); return m.group(1); }
}