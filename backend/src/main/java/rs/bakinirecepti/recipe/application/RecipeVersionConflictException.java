package rs.bakinirecepti.recipe.application;

public class RecipeVersionConflictException extends RuntimeException {

  public RecipeVersionConflictException() {
    super("Recipe changed. Reload its current version before updating.");
  }
}
