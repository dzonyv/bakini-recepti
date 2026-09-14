package rs.bakinirecepti.ai.application;

public class AiUnavailableException extends RuntimeException {

  public AiUnavailableException() {
    super("AI recipe analysis is temporarily unavailable.");
  }
}