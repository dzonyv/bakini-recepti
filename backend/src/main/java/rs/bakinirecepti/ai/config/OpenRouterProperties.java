package rs.bakinirecepti.ai.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ai.openrouter")
public record OpenRouterProperties(
    String apiKey,
    String model,
    String baseUrl,
    int maxOutputTokens,
    int connectTimeoutSeconds,
    int readTimeoutSeconds,
    int maxResponseBytes
) {
}
