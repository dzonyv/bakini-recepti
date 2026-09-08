package rs.bakinirecepti.auth.config;

import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "auth.rate-limit")
public record AuthRateLimitProperties(
    boolean enabled,
    @Min(1) int registerLoginMaxRequests,
    @Min(1) int refreshMaxRequests,
    @Min(1) long windowSeconds
) {
}