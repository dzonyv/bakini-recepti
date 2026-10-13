package rs.bakinirecepti.pantry.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.pantry.application.PantryService;

@RestController
@Validated
@Profile("!test")
@RequestMapping("/api/v1/pantry")
public class PantryController {
  private final PantryService service;
  public PantryController(PantryService service) { this.service = service; }

  @GetMapping
  public List<PantryItemResponse> list(@AuthenticationPrincipal Long userId) { return service.list(userId); }

  @PutMapping("/{ingredientId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void add(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long ingredientId) {
    service.add(userId, ingredientId);
  }

  @DeleteMapping("/{ingredientId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void remove(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long ingredientId) {
    service.remove(userId, ingredientId);
  }

  @GetMapping("/suggestions")
  public PageResponse<PantrySuggestionResponse> suggestions(@AuthenticationPrincipal Long userId,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
    return service.suggest(userId, page, size);
  }
}
