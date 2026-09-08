package rs.bakinirecepti.ingredient.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.common.api.SecurityProblemWriter;
import rs.bakinirecepti.ingredient.application.IngredientQueryService;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(excludeFilters = @org.springframework.context.annotation.ComponentScan.Filter(type = org.springframework.context.annotation.FilterType.ASSIGNABLE_TYPE, classes = rs.bakinirecepti.auth.application.AuthService.class), value = IngredientController.class)
class IngredientControllerTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private IngredientQueryService ingredientQueryService;
  @MockitoBean private SecurityProblemWriter securityProblemWriter;

  @Test
  void forwardsQueryAndReturnsPageResponse() throws Exception {
    when(ingredientQueryService.search(any(), any())).thenReturn(new PageResponse<>(
        List.of(new IngredientSummaryResponse(12L, "Beli pasulj")), 0, 20, 1, 1, true, true, "name,asc"));

    mockMvc.perform(get("/api/v1/ingredients").param("q", "pasulj"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content[0].id").value(12))
        .andExpect(jsonPath("$.content[0].name").value("Beli pasulj"))
        .andExpect(jsonPath("$.size").value(20));

    ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
    verify(ingredientQueryService).search(org.mockito.ArgumentMatchers.eq("pasulj"), pageable.capture());
    org.assertj.core.api.Assertions.assertThat(pageable.getValue().getSort().getOrderFor("name").isAscending()).isTrue();
  }

  @Test
  void returnsValidationProblemForOutOfRangePage() throws Exception {
    mockMvc.perform(get("/api/v1/ingredients").param("page", "-1"))
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.fieldErrors[0].field").value("page"))
        .andExpect(jsonPath("$.traceId").isNotEmpty())
        .andExpect(jsonPath("$.timestamp").isNotEmpty());
  }

  @Test
  void returnsMalformedRequestProblemForNonNumericPage() throws Exception {
    mockMvc.perform(get("/api/v1/ingredients").param("page", "first"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"))
        .andExpect(jsonPath("$.detail").value("Parameter 'page' has an invalid value."));
  }
}