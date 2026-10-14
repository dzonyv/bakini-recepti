package rs.bakinirecepti.image.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class ImageValidatorTest {
  private final ImageValidator validator = new ImageValidator();

  @Test
  void rejectsNonImageAndOversizedInput() {
    assertThatThrownBy(() -> validator.sanitize("not a picture".getBytes())).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> validator.sanitize(new byte[5_000_001])).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void acceptsDecodedPngAndReturnsFreshBytes() throws Exception {
    var image = new BufferedImage(2, 3, BufferedImage.TYPE_INT_ARGB);
    var output = new ByteArrayOutputStream();
    ImageIO.write(image, "png", output);
    ImageContent clean = validator.sanitize(output.toByteArray());
    assertThat(clean.contentType()).isEqualTo("image/png");
    assertThat(clean.width()).isEqualTo(2);
    assertThat(clean.height()).isEqualTo(3);
    assertThat(ImageIO.read(new java.io.ByteArrayInputStream(clean.bytes()))).isNotNull();
  }
}
