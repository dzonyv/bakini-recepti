package rs.bakinirecepti.image.application;

import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;

/**
 * Reads the EXIF orientation of a JPEG and applies it to decoded pixels. ImageIO ignores the
 * tag, and re-encoding drops all metadata, so phone photos would otherwise appear rotated.
 */
final class JpegOrientation {
  private static final int ORIENTATION_TAG = 0x0112;

  private JpegOrientation() {
  }

  /** Returns the EXIF orientation (1-8), or 1 when absent or unreadable. */
  static int read(byte[] jpeg) {
    try {
      if (u16(jpeg, 0, false) != 0xFFD8) return 1;
      int offset = 2;
      while (offset + 4 <= jpeg.length && (jpeg[offset] & 0xFF) == 0xFF) {
        int marker = jpeg[offset + 1] & 0xFF;
        int length = u16(jpeg, offset + 2, false);
        if (marker == 0xDA || length < 2) return 1; // Start of scan: no EXIF before image data.
        int segment = offset + 4;
        if (marker == 0xE1 && length >= 16 && "Exif\0\0".equals(new String(jpeg, segment, 6,
            java.nio.charset.StandardCharsets.ISO_8859_1))) {
          return orientationFromTiff(jpeg, segment + 6, segment + length - 2);
        }
        offset += 2 + length;
      }
    } catch (IndexOutOfBoundsException malformed) {
      return 1;
    }
    return 1;
  }

  private static int orientationFromTiff(byte[] data, int tiff, int end) {
    boolean little = data[tiff] == 'I' && data[tiff + 1] == 'I';
    if (!little && !(data[tiff] == 'M' && data[tiff + 1] == 'M')) return 1;
    int ifd = tiff + u32(data, tiff + 4, little);
    if (ifd < tiff || ifd + 2 > end) return 1;
    int entries = u16(data, ifd, little);
    for (int index = 0; index < entries; index++) {
      int entry = ifd + 2 + index * 12;
      if (entry + 12 > end) return 1;
      if (u16(data, entry, little) == ORIENTATION_TAG) {
        int value = u16(data, entry + 8, little);
        return value >= 1 && value <= 8 ? value : 1;
      }
    }
    return 1;
  }

  /** Returns a new image with the orientation applied; width and height swap for 5-8. */
  static BufferedImage apply(BufferedImage source, int orientation) {
    if (orientation <= 1 || orientation > 8) return source;
    int width = source.getWidth();
    int height = source.getHeight();
    boolean swap = orientation >= 5;
    AffineTransform transform = new AffineTransform();
    switch (orientation) {
      case 2 -> { transform.translate(width, 0); transform.scale(-1, 1); }
      case 3 -> { transform.translate(width, height); transform.rotate(Math.PI); }
      case 4 -> { transform.translate(0, height); transform.scale(1, -1); }
      case 5 -> { transform.rotate(Math.PI / 2); transform.scale(1, -1); }
      case 6 -> { transform.translate(height, 0); transform.rotate(Math.PI / 2); }
      case 7 -> { transform.scale(-1, 1); transform.translate(-height, 0); transform.translate(0, width);
        transform.rotate(3 * Math.PI / 2); }
      case 8 -> { transform.translate(0, width); transform.rotate(3 * Math.PI / 2); }
      default -> { }
    }
    BufferedImage result = new BufferedImage(swap ? height : width, swap ? width : height, source.getType());
    var graphics = result.createGraphics();
    try {
      graphics.drawImage(source, transform, null);
    } finally {
      graphics.dispose();
    }
    return result;
  }

  private static int u16(byte[] data, int offset, boolean little) {
    int first = data[offset] & 0xFF;
    int second = data[offset + 1] & 0xFF;
    return little ? first | (second << 8) : (first << 8) | second;
  }

  private static int u32(byte[] data, int offset, boolean little) {
    return little
        ? u16(data, offset, true) | (u16(data, offset + 2, true) << 16)
        : (u16(data, offset, false) << 16) | u16(data, offset + 2, false);
  }
}
