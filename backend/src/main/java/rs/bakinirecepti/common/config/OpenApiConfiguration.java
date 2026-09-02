package rs.bakinirecepti.common.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfiguration {

  @Bean
  OpenAPI bakiniReceptiOpenApi() {
    return new OpenAPI()
        .info(new Info()
            .title("BakiniRecepti API")
            .version("0.1.0")
            .description("HTTP API for BakiniRecepti. Only implemented endpoints are included in generated documentation."))
        .addServersItem(new Server().url("http://localhost:8080").description("Local development"))
        .components(new Components().addSecuritySchemes("bearerAuth", new SecurityScheme()
            .type(SecurityScheme.Type.HTTP)
            .scheme("bearer")
            .bearerFormat("JWT")));
  }
}