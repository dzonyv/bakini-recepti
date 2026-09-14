package rs.bakinirecepti.ai.application;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;

public interface OpenRouterRecipeClient {

  JsonNode createRecipeDraft(String transcript, List<String> categorySlugs, List<String> ingredientNames);
}