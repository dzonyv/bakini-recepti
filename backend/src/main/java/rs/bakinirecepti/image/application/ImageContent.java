package rs.bakinirecepti.image.application;

public record ImageContent(byte[] bytes, String contentType, int width, int height) {
}
