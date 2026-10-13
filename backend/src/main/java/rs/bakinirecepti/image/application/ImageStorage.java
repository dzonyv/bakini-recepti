package rs.bakinirecepti.image.application;

public interface ImageStorage {
  void put(String key, byte[] bytes, String contentType);
  byte[] get(String key);
  void delete(String key);
}
