package rs.bakinirecepti.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.auth.config.AuthProperties;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerIntegrationTests {

  private static final Pattern REFRESH_COOKIE = Pattern.compile("refresh_token=([^;]+)");

  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
      DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_auth_test")
      .withUsername("recepti_auth_test")
      .withPassword("recepti_auth_test");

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
  private AuthProperties authProperties;

  @Autowired
  private AppUserRepository users;

  @Autowired
  private org.springframework.jdbc.core.JdbcTemplate jdbc;

  @Autowired
  private rs.bakinirecepti.auth.application.AuthService authService;

  @Test
  void purgesExpiredAndLongRevokedSessionsButKeepsUsableOnes() {
    Long userId = jdbc.queryForObject("""
        INSERT INTO app_user(email, normalized_email, display_name, password_hash, role, status)
        VALUES ('purge@example.test', 'purge@example.test', 'Purge', 'hash', 'USER', 'ACTIVE') RETURNING id
        """, Long.class);
    session(userId, "a", "now() + interval '10 days'", "NULL"); // usable
    session(userId, "b", "now() - interval '1 hour'", "NULL"); // expired
    session(userId, "c", "now() + interval '10 days'", "now() - interval '2 days'"); // revoked long ago
    session(userId, "d", "now() + interval '10 days'", "now() - interval '1 hour'"); // revoked recently

    assertThat(authService.purgeUnusableSessions()).isGreaterThanOrEqualTo(2);

    assertThat(jdbc.queryForList("SELECT token_hash FROM auth_session WHERE user_id = ?", String.class, userId))
        .containsExactlyInAnyOrder("a".repeat(64), "d".repeat(64));
  }

  private void session(Long userId, String hashChar, String expiresAt, String revokedAt) {
    // Fixed SQL fragments from this test only; the values are not user input.
    jdbc.update("INSERT INTO auth_session(id, user_id, token_hash, created_at, expires_at, revoked_at) "
        + "VALUES (gen_random_uuid(), ?, ?, now() - interval '40 days', " + expiresAt + ", " + revokedAt + ")",
        userId, hashChar.repeat(64));
  }

  @Test
  void registersAuthenticatesRefreshesAndLogsOut() throws Exception {
    var register = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"marija@example.test\",\"displayName\":\"Marija\","
                + "\"password\":\"sigurna-lozinka-123\"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.tokenType").value("Bearer"))
        .andExpect(jsonPath("$.user.email").value("marija@example.test"))
        .andReturn();
    JsonNode registered = objectMapper.readTree(register.getResponse().getContentAsString());
    String accessToken = registered.get("accessToken").asText();
    String firstRefresh = refreshToken(register.getResponse().getHeader("Set-Cookie"));

    mockMvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.displayName").value("Marija"));

    var refresh = mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("refresh_token", firstRefresh)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.accessToken").isNotEmpty())
        .andReturn();
    String rotatedRefresh = refreshToken(refresh.getResponse().getHeader("Set-Cookie"));
    assertThat(rotatedRefresh).isNotEqualTo(firstRefresh);

    mockMvc.perform(post("/api/v1/auth/logout").cookie(new Cookie("refresh_token", rotatedRefresh)))
        .andExpect(status().isNoContent());
    mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("refresh_token", rotatedRefresh)))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
  }

  @Test
  void rejectsDuplicateEmailAndInvalidLoginWithoutEnumeration() throws Exception {
    String body = "{\"email\":\"duplicate@example.test\",\"displayName\":\"Duplikat\","
        + "\"password\":\"sigurna-lozinka-123\"}";
    mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isCreated());
    mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_EXISTS"));
    mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"nema@example.test\",\"password\":\"pogresna-lozinka\"}"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
  }

  @Test
  void returnsProblemDetailsForMissingAuthenticationAndEnforcesCorsAllowlist() throws Exception {
    mockMvc.perform(get("/api/v1/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"))
        .andExpect(jsonPath("$.instance").value("/api/v1/me"))
        .andExpect(jsonPath("$.traceId").isNotEmpty());

    mockMvc.perform(options("/api/v1/recipes")
            .header(HttpHeaders.ORIGIN, "http://localhost:8443")
            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
        .andExpect(status().isOk())
        .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:8443"))
        .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));

    mockMvc.perform(options("/api/v1/recipes")
            .header(HttpHeaders.ORIGIN, "https://untrusted.example.test")
            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
        .andExpect(status().isForbidden());
  }

  @Test
  void rejectsMalformedAndExpiredTokensAndRevokesAccessForDisabledAccounts() throws Exception {
    String suffix = String.valueOf(System.nanoTime());
    String email = "disabled-" + suffix + "@example.test";
    String password = "sigurna-lozinka-123";
    var register = mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"" + email + "\",\"displayName\":\"Disabled\",\"password\":\"" + password + "\"}"))
        .andExpect(status().isCreated())
        .andReturn();
    JsonNode registered = objectMapper.readTree(register.getResponse().getContentAsString());
    long userId = registered.get("user").get("id").asLong();
    String accessToken = registered.get("accessToken").asText();
    String refreshToken = refreshToken(register.getResponse().getHeader("Set-Cookie"));

    mockMvc.perform(get("/api/v1/me").header("Authorization", "Bearer not-a-token"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));
    mockMvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + expiredToken(userId)))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));

    var user = users.findById(userId).orElseThrow();
    user.disable();
    users.saveAndFlush(user);

    mockMvc.perform(get("/api/v1/me").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));
    mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie("refresh_token", refreshToken)))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
  }
  @Test
  void rateLimitsAuthenticationAttemptsAndAcceptsFiveCharacterRegistrationPassword() throws Exception {
    String loginBody = "{\"email\":\"nema@example.test\",\"password\":\"pogresna\"}";
    RequestPostProcessor loginClient = remoteAddress("198.51.100.10");
    for (int attempt = 0; attempt < 5; attempt++) {
      mockMvc.perform(post("/api/v1/auth/login").with(loginClient).contentType(MediaType.APPLICATION_JSON)
              .content(loginBody))
          .andExpect(status().isUnauthorized())
          .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }
    mockMvc.perform(post("/api/v1/auth/login").with(loginClient).contentType(MediaType.APPLICATION_JSON)
            .content(loginBody))
        .andExpect(status().isTooManyRequests())
        .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
        .andExpect(jsonPath("$.code").value("RATE_LIMITED"));

    RequestPostProcessor refreshClient = remoteAddress("198.51.100.11");
    for (int attempt = 0; attempt < 10; attempt++) {
      mockMvc.perform(post("/api/v1/auth/refresh").with(refreshClient))
          .andExpect(status().isUnauthorized());
    }
    mockMvc.perform(post("/api/v1/auth/refresh").with(refreshClient))
        .andExpect(status().isTooManyRequests())
        .andExpect(header().exists(HttpHeaders.RETRY_AFTER))
        .andExpect(jsonPath("$.code").value("RATE_LIMITED"));

    String email = "kratka-lozinka-" + System.nanoTime() + "@example.test";
    mockMvc.perform(post("/api/v1/auth/register").with(remoteAddress("198.51.100.12"))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"" + email + "\",\"displayName\":\"Baka\",\"password\":\"abcde\"}"))
        .andExpect(status().isCreated());
    mockMvc.perform(post("/api/v1/auth/register").with(remoteAddress("198.51.100.13"))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"kratka-4@example.test\",\"displayName\":\"Baka\",\"password\":\"abcd\"}"))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  private String expiredToken(long userId) {
    return Jwts.builder()
        .subject(String.valueOf(userId))
        .issuedAt(Date.from(Instant.now().minusSeconds(120)))
        .expiration(Date.from(Instant.now().minusSeconds(60)))
        .signWith(Keys.hmacShaKeyFor(Base64.getDecoder().decode(authProperties.jwtSecret())))
        .compact();
  }
  private RequestPostProcessor remoteAddress(String address) {
    return request -> {
      request.setRemoteAddr(address);
      return request;
    };
  }

  private String refreshToken(String header) {
    Matcher matcher = REFRESH_COOKIE.matcher(header);
    assertThat(matcher.find()).isTrue();
    return matcher.group(1);
  }
}
