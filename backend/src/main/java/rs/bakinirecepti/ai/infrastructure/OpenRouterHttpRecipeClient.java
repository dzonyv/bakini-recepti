package rs.bakinirecepti.ai.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import rs.bakinirecepti.ai.application.AiUnavailableException;
import rs.bakinirecepti.ai.application.OpenRouterRecipeClient;
import rs.bakinirecepti.ai.config.OpenRouterProperties;

@Component
@Profile("!test")
public class OpenRouterHttpRecipeClient implements OpenRouterRecipeClient {

  private static final String SYSTEM_PROMPT = """
      You extract a Serbian family recipe from a dictated transcript.
      Return JSON only. Never invent ingredients, quantities, steps, duration, servings, category or difficulty.
      Use only category slugs and ingredient names supplied by the application.
      Use EASY, MEDIUM or HARD for difficulty. Use null when a textual optional field is unknown.
      """;

  private final ObjectMapper objectMapper;
  private final OpenRouterProperties properties;
  private final RestClient restClient;

  public OpenRouterHttpRecipeClient(ObjectMapper objectMapper, OpenRouterProperties properties) {
    this.objectMapper = objectMapper;
    this.properties = properties;
    this.restClient = RestClient.builder().baseUrl(properties.baseUrl()).build();
  }

  @Override
  public JsonNode createRecipeDraft(String transcript, List<String> categorySlugs, List<String> ingredientNames) {
    if (!StringUtils.hasText(properties.apiKey())) {
      throw new AiUnavailableException();
    }

    ObjectNode request = objectMapper.createObjectNode();
    request.put("model", properties.model());
    request.put("temperature", 0);
    request.set("response_format", responseFormat());
    ArrayNode messages = request.putArray("messages");
    messages.addObject().put("role", "system").put("content", SYSTEM_PROMPT);
    messages.addObject().put("role", "user").put("content", userPrompt(transcript, categorySlugs, ingredientNames));

    try {
      JsonNode response = restClient.post()
          .uri("/chat/completions")
          .contentType(MediaType.APPLICATION_JSON)
          .header("Authorization", "Bearer " + properties.apiKey())
          .body(request)
          .retrieve()
          .body(JsonNode.class);
      String content = response == null ? null : response.path("choices").path(0).path("message").path("content").asText(null);
      if (!StringUtils.hasText(content)) {
        throw new AiUnavailableException();
      }
      return objectMapper.readTree(content);
    } catch (RestClientException | com.fasterxml.jackson.core.JsonProcessingException exception) {
      throw new AiUnavailableException();
    }
  }

  private ObjectNode responseFormat() {
    ObjectNode responseFormat = objectMapper.createObjectNode();
    responseFormat.put("type", "json_object");
    return responseFormat;
  }

  private String userPrompt(String transcript, List<String> categorySlugs, List<String> ingredientNames) {
    return """
        Transcript:
        %s

        Allowed category slugs: %s
        Allowed ingredient names: %s

        JSON shape:
        {
          "title": "string",
          "description": "concise Serbian sentence",
          "categorySlug": "one allowed category slug",
          "difficulty": "EASY|MEDIUM|HARD",
          "prepTimeMinutes": "integer",
          "servings": "integer",
          "ingredients": [{"name":"one allowed ingredient name","quantity":"number or null","unit":"string or null","note":"string or null"}],
          "steps": ["string"]
        }
        """.formatted(transcript, String.join(", ", categorySlugs), String.join(", ", ingredientNames));
  }
}