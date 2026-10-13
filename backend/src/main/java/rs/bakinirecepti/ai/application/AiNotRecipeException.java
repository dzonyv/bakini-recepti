package rs.bakinirecepti.ai.application;

/** The transcript does not describe a recipe; the assistant only extracts recipes. */
public class AiNotRecipeException extends RuntimeException {
  public AiNotRecipeException() { super("Tekst ne opisuje recept. AI pomoćnik služi samo za unos recepata."); }
}
