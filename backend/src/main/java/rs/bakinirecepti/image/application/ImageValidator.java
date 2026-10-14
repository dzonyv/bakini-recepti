package rs.bakinirecepti.image.application;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.stereotype.Component;

@Component
public class ImageValidator {
  public ImageContent sanitize(byte[] input) {
    if (input == null || input.length == 0 || input.length > 5_000_000)
      throw new IllegalArgumentException("Slika mora biti manja od 5 MB.");
    try (ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(input))) {
      var readers = ImageIO.getImageReaders(stream);
      if (!readers.hasNext()) throw new IllegalArgumentException("Nepodržana slika.");
      ImageReader reader = readers.next();
      try {
        reader.setInput(stream);
        String format = reader.getFormatName().toLowerCase(java.util.Locale.ROOT);
        if (!format.equals("jpeg") && !format.equals("jpg") && !format.equals("png"))
          throw new IllegalArgumentException("Dozvoljeni su JPEG i PNG.");
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        if (width < 1 || height < 1 || width > 6000 || height > 6000 || (long) width * height > 20_000_000)
          throw new IllegalArgumentException("Dimenzije slike nisu dozvoljene.");
        BufferedImage source = reader.read(0);
        boolean jpeg = format.equals("jpeg") || format.equals("jpg");
        BufferedImage clean = new BufferedImage(width, height,
            jpeg ? BufferedImage.TYPE_INT_RGB : BufferedImage.TYPE_INT_ARGB);
        var graphics = clean.createGraphics();
        try { graphics.drawImage(source, 0, 0, null); } finally { graphics.dispose(); }
        if (jpeg) {
          clean = JpegOrientation.apply(clean, JpegOrientation.read(input));
          width = clean.getWidth();
          height = clean.getHeight();
        }
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (!ImageIO.write(clean, jpeg ? "jpeg" : "png", output)) throw new IllegalArgumentException("Nepodržana slika.");
        byte[] bytes = output.toByteArray();
        if (bytes.length > 5_000_000) throw new IllegalArgumentException("Obrađena slika je prevelika.");
        return new ImageContent(bytes, jpeg ? "image/jpeg" : "image/png", width, height);
      } finally { reader.dispose(); }
    } catch (java.io.IOException exception) { throw new IllegalArgumentException("Neispravna slika.", exception); }
  }
}
