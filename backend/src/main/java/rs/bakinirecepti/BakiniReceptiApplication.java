package rs.bakinirecepti;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;
import rs.bakinirecepti.admin.config.AdminProperties;
import rs.bakinirecepti.ai.config.OpenRouterProperties;
import rs.bakinirecepti.auth.config.AuthProperties;
import rs.bakinirecepti.auth.config.AuthRateLimitProperties;
import rs.bakinirecepti.common.config.CorsProperties;

@SpringBootApplication
@EnableScheduling
@EnableConfigurationProperties({CorsProperties.class, AuthProperties.class, AuthRateLimitProperties.class, OpenRouterProperties.class, AdminProperties.class})
public class BakiniReceptiApplication {

  public static void main(String[] args) {
    SpringApplication.run(BakiniReceptiApplication.class, args);
  }
}
