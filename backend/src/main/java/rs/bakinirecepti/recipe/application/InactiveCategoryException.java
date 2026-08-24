package rs.bakinirecepti.recipe.application;

public class InactiveCategoryException extends RuntimeException {

  public InactiveCategoryException(Long categoryId) {
    super("category %d is inactive".formatted(categoryId));
  }
}