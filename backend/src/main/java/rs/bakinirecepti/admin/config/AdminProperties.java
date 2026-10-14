package rs.bakinirecepti.admin.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "admin")
public record AdminProperties(String bootstrapEmail, String bootstrapPassword) {
}
