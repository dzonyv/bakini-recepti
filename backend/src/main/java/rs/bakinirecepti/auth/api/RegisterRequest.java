package rs.bakinirecepti.auth.api;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
    @Email @NotBlank @Size(max = 320) String email,
    @NotBlank @Size(max = 120) String displayName,
    @NotBlank @Size(min = 5, max = 128) String password
) {
}