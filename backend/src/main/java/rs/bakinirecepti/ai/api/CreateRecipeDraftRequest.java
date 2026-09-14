package rs.bakinirecepti.ai.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateRecipeDraftRequest(
    @NotBlank @Size(max = 12000) String transcript
) {
}