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
  @Test
  void mapsDatabaseOptimisticConflictTo409WithoutLeakingDetails() throws Exception {
    var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(new ConflictController())
        .setControllerAdvice(handler).build();
    mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/conflict"))
        .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isConflict())
        .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.code").value("RECIPE_VERSION_CONFLICT"))
        .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.detail")
            .value("Recipe changed. Reload its current version before updating."));
  }

  @org.springframework.web.bind.annotation.RestController
  static class ConflictController {
    @org.springframework.web.bind.annotation.PutMapping("/conflict")
    public void conflict() {
      throw new org.springframework.dao.OptimisticLockingFailureException("internal SQL details");
    }
  }
}
