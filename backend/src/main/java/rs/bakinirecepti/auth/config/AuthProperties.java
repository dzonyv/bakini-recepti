package rs.bakinirecepti.auth.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "auth")
public record AuthProperties(
    @NotBlank @Pattern(regexp = "^[A-Za-z0-9+/]+={0,2}$") String jwtSecret,
    @Min(60) long accessTokenSeconds,
    @Min(3600) long refreshTokenSeconds,
    boolean refreshCookieSecure
) {
}