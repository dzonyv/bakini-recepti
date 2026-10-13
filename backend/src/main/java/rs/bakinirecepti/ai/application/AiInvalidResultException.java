package rs.bakinirecepti.ai.application;

public class AiInvalidResultException extends RuntimeException {
  public AiInvalidResultException() { super("AI nacrt nije dovoljno pouzdan. Nastavite ručni unos."); }
}
