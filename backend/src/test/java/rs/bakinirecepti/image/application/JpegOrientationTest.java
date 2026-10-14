package rs.bakinirecepti.image.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;

class JpegOrientationTest {
  private static final int MARK = 0xFFFF0000;

  @ParameterizedTest
  @CsvSource({
      // orientation, expected position of the stored top-left pixel in a 3x2 image
      "1, 0, 0", "2, 2, 0", "3, 2, 1", "4, 0, 1",
      "5, 0, 0", "6, 1, 0", "7, 1, 2", "8, 0, 2"})
  void movesStoredTopLeftPixelLikeExifViewers(int orientation, int x, int y) {
    var stored = new BufferedImage(3, 2, BufferedImage.TYPE_INT_RGB);
    stored.setRGB(0, 0, MARK);

    BufferedImage shown = JpegOrientation.apply(stored, orientation);

    assertThat(shown.getWidth()).isEqualTo(orientation >= 5 ? 2 : 3);
    assertThat(shown.getRGB(x, y)).isEqualTo(MARK);
  }

  @Test
  void readsOrientationFromExifAndSanitizedPhotoIsUpright() throws Exception {
    byte[] photo = withExifOrientation(jpeg(40, 20), 6);

    assertThat(JpegOrientation.read(photo)).isEqualTo(6);
    ImageContent clean = new ImageValidator().sanitize(photo);
    assertThat(clean.width()).isEqualTo(20);
    assertThat(clean.height()).isEqualTo(40);
  }

  @Test
  void missingOrMalformedExifMeansNoRotation() throws Exception {
    assertThat(JpegOrientation.read(jpeg(4, 2))).isEqualTo(1);
    assertThat(JpegOrientation.read(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE1, 0, 40}))
        .isEqualTo(1);
  }

  private static byte[] jpeg(int width, int height) throws Exception {
    var output = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), "jpeg", output);
    return output.toByteArray();
  }

  private static byte[] withExifOrientation(byte[] jpeg, int orientation) {
    byte[] tiff = {
        'M', 'M', 0, 42, 0, 0, 0, 8, // big-endian header, IFD0 at offset 8
        0, 1, // one entry
        0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, (byte) orientation, 0, 0, // Orientation, SHORT, count 1
        0, 0, 0, 0}; // no next IFD
    byte[] exif = new byte[6 + tiff.length];
    System.arraycopy("Exif\0\0".getBytes(java.nio.charset.StandardCharsets.ISO_8859_1), 0, exif, 0, 6);
    System.arraycopy(tiff, 0, exif, 6, tiff.length);
    int length = exif.length + 2;
    var output = new ByteArrayOutputStream();
    output.write(jpeg, 0, 2); // SOI
    output.write(0xFF);
    output.write(0xE1);
    output.write(length >> 8);
    output.write(length & 0xFF);
    output.write(exif, 0, exif.length);
    output.write(jpeg, 2, jpeg.length - 2);
    return output.toByteArray();
  }
}
