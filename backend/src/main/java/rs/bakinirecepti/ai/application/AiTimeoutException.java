package rs.bakinirecepti.ai.application;

public class AiTimeoutException extends RuntimeException {
  public AiTimeoutException() { super("AI servis nije odgovorio na vreme. Transkript je sačuvan u formi; nastavite ručno ili pokušajte ponovo."); }
}
