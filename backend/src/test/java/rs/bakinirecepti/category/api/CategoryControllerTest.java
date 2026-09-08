package rs.bakinirecepti.category.api;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import rs.bakinirecepti.category.application.CategoryQueryService;
import rs.bakinirecepti.common.api.SecurityProblemWriter;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(excludeFilters = @org.springframework.context.annotation.ComponentScan.Filter(type = org.springframework.context.annotation.FilterType.ASSIGNABLE_TYPE, classes = rs.bakinirecepti.auth.application.AuthService.class), value = CategoryController.class)
class CategoryControllerTest {

  @Autowired private MockMvc mockMvc;
  @MockitoBean private CategoryQueryService categoryQueryService;
  @MockitoBean private SecurityProblemWriter securityProblemWriter;

  @Test
  void returnsActiveCategories() throws Exception {
    when(categoryQueryService.findActive()).thenReturn(List.of(new CategoryResponse(1L, "Glavno jelo", "glavno-jelo")));

    mockMvc.perform(get("/api/v1/categories"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[0].id").value(1))
        .andExpect(jsonPath("$[0].slug").value("glavno-jelo"));
  }
}