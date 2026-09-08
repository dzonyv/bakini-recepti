package rs.bakinirecepti.common.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class SecurityProblemWriterTest {

  private final ObjectMapper objectMapper = Jackson2ObjectMapperBuilder.json().build();
  private final SecurityProblemWriter writer = new SecurityProblemWriter(objectMapper);

  @Test
  void writesGenericForbiddenProblemWithoutSecurityExceptionDetails() throws Exception {
    MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/recipes/42");
    MockHttpServletResponse response = new MockHttpServletResponse();

    writer.writeAccessDenied(request, response);

    var problem = objectMapper.readTree(response.getContentAsString());
    assertThat(response.getStatus()).isEqualTo(403);
    assertThat(response.getContentType()).isEqualTo("application/problem+json;charset=UTF-8");
    assertThat(problem.get("code").asText()).isEqualTo("ACCESS_DENIED");
    assertThat(problem.get("detail").asText()).isEqualTo("You do not have permission to access this resource.");
    assertThat(problem.get("instance").asText()).isEqualTo("/api/v1/recipes/42");
    assertThat(problem.get("traceId").asText()).isNotBlank();
  }
}
