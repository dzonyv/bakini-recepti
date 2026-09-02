package rs.bakinirecepti.common.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.mockito.Mockito;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;

class ApiExceptionHandlerTest {

  private final ApiExceptionHandler handler = new ApiExceptionHandler();

  @Test
  void returnsNotFoundProblemWithRequestInstance() {
    HttpServletRequest request = Mockito.mock(HttpServletRequest.class);
    when(request.getRequestURI()).thenReturn("/api/v1/recipes/42");

    var response = handler.handleNotFound(new ResourceNotFoundException("recipe 42 was not found"), request);

    assertThat(response.getStatusCode().value()).isEqualTo(404);
    assertThat(response.getBody().getProperties()).containsEntry("code", "RESOURCE_NOT_FOUND");
    assertThat(response.getBody().getInstance().toString()).isEqualTo("/api/v1/recipes/42");
  }

  @Test
  void returnsNotFoundProblemForMissingStaticResource() {
    HttpServletRequest request = Mockito.mock(HttpServletRequest.class);
    when(request.getRequestURI()).thenReturn("/api-docs");

    var response = handler.handleMissingStaticResource(
        new NoResourceFoundException(HttpMethod.GET, "/api-docs"), request);

    assertThat(response.getStatusCode().value()).isEqualTo(404);
    assertThat(response.getBody().getProperties()).containsEntry("code", "RESOURCE_NOT_FOUND");
  }

  @Test
  void hidesUnexpectedExceptionDetails() {
    HttpServletRequest request = Mockito.mock(HttpServletRequest.class);
    when(request.getRequestURI()).thenReturn("/api/v1/ingredients");

    var response = handler.handleUnexpected(new IllegalStateException("database password"), request);

    assertThat(response.getStatusCode().value()).isEqualTo(500);
    assertThat(response.getBody().getDetail()).isEqualTo("An unexpected error occurred.");
    assertThat(response.getBody().getDetail()).doesNotContain("password");
  }
}