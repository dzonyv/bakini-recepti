package rs.bakinirecepti.image.api;

import jakarta.validation.constraints.Min;
import java.io.IOException;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import rs.bakinirecepti.image.application.RecipeImageService;

@RestController
@Validated
@Profile("!test")
@RequestMapping("/api/v1/recipes/{recipeId}/image")
public class RecipeImageController {
  private final RecipeImageService service;
  public RecipeImageController(RecipeImageService service) { this.service = service; }

  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public java.util.Map<String, String> upload(@AuthenticationPrincipal Long userId,
      @PathVariable @Min(1) Long recipeId, @RequestParam("file") MultipartFile file) throws IOException {
    if (file.getSize() > 5_000_000) throw new IllegalArgumentException("Slika mora biti manja od 5 MB.");
    return java.util.Map.of("imageUrl", service.upload(recipeId, userId, file.getBytes()));
  }

  @GetMapping
  public ResponseEntity<byte[]> get(@PathVariable @Min(1) Long recipeId) {
    var image = service.get(recipeId);
    return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "private, no-store")
        .contentType(MediaType.parseMediaType(image.contentType())).body(image.bytes());
  }

  @DeleteMapping
  public ResponseEntity<Void> remove(@AuthenticationPrincipal Long userId, @PathVariable @Min(1) Long recipeId) {
    service.remove(recipeId, userId);
    return ResponseEntity.noContent().build();
  }
}
