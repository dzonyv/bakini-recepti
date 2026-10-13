package rs.bakinirecepti.ai.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.ai.application.RecipeDraftService;
import rs.bakinirecepti.ai.application.AiQuota;

@RestController
@Profile("!test")
@RequestMapping("/api/v1/ai")
@Tag(name = "AI")
public class RecipeDraftController {

  private final RecipeDraftService recipeDraftService;
  private final AiQuota quota;

  public RecipeDraftController(RecipeDraftService recipeDraftService, AiQuota quota) {
    this.recipeDraftService = recipeDraftService;
    this.quota = quota;
  }

  @PostMapping("/recipe-drafts")
  @Operation(summary = "Create a reviewable recipe draft from a dictated transcript")
  @SecurityRequirement(name = "bearerAuth")
  @ApiResponses({
      @ApiResponse(responseCode = "200", description = "Draft only; the recipe is not saved"),
      @ApiResponse(responseCode = "401", description = "Authentication required"),
      @ApiResponse(responseCode = "422", description = "Invalid transcript",
          content = @io.swagger.v3.oas.annotations.media.Content(
              mediaType = "application/problem+json",
              schema = @io.swagger.v3.oas.annotations.media.Schema(implementation = ProblemDetail.class))),
      @ApiResponse(responseCode = "503", description = "AI provider unavailable")
  })
  public RecipeDraftResponse create(@AuthenticationPrincipal Long userId,
      @Valid @RequestBody CreateRecipeDraftRequest request) {
    quota.acquire(userId);
    try { return recipeDraftService.create(request.transcript()); }
    finally { quota.release(); }
  }
}
