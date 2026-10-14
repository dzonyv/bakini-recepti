package rs.bakinirecepti.image.application;

public class ImageStorageException extends RuntimeException {
  public ImageStorageException(String message) { super(message); }
  public ImageStorageException(String message, Throwable cause) { super(message, cause); }
}
