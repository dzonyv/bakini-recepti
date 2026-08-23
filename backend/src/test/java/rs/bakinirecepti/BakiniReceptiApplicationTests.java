package rs.bakinirecepti;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import rs.bakinirecepti.common.config.CorsProperties;

@SpringBootTest
@ActiveProfiles("test")
class BakiniReceptiApplicationTests {

  @Autowired
  private CorsProperties corsProperties;

  @Test
  void contextLoadsWithTestProfileWithoutDataSource() {
    assertThat(corsProperties.allowedOrigins()).containsExactly("http://localhost:8443");
  }
}