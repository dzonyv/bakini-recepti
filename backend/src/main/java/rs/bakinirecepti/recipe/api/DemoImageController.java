package rs.bakinirecepti.recipe.api;

import java.io.IOException;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;

@RestController
@Profile("!test")
@RequestMapping("/api/v1/demo-images")
public class DemoImageController {
  private static final Map<String, String> IMAGES = Map.of(
      "prebranac", "demo-images/prebranac.png",
      "pita-sa-jabukama", "demo-images/pita-sa-jabukama.png",
      "punjene-paprike", "demo-images/punjene-paprike.png");

  @GetMapping(value = "/{name}", produces = MediaType.IMAGE_PNG_VALUE)
  public ResponseEntity<byte[]> get(@PathVariable String name) throws IOException {
    String path = IMAGES.get(name);
    if (path == null) throw new ResourceNotFoundException("Demo image not found.");
    byte[] bytes;
    try (var stream = new ClassPathResource(path).getInputStream()) {
      bytes = stream.readAllBytes();
    }
    return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
        // Bundled demo images never change; let the browser reuse them across list renders.
        .cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(7)).cachePrivate()).body(bytes);
  }
}
