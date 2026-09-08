package rs.bakinirecepti;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import rs.bakinirecepti.auth.config.AuthProperties;
import rs.bakinirecepti.auth.config.AuthRateLimitProperties;
import rs.bakinirecepti.common.config.CorsProperties;

@SpringBootApplication
@EnableConfigurationProperties({CorsProperties.class, AuthProperties.class, AuthRateLimitProperties.class})
public class BakiniReceptiApplication {

  public static void main(String[] args) {
    SpringApplication.run(BakiniReceptiApplication.class, args);
  }
}