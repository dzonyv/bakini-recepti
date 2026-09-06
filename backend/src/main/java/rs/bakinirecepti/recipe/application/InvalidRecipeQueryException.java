package rs.bakinirecepti.recipe.application;

public class InvalidRecipeQueryException extends RuntimeException {

  public InvalidRecipeQueryException(String message) {
    super(message);
  }
}
