package rs.bakinirecepti.recipe.application;

public class InvalidRecipeCommandException extends RuntimeException {

  public InvalidRecipeCommandException(String message) {
    super(message);
  }
}