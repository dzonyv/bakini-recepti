package rs.bakinirecepti.image.application;

import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;

@Service
@Profile("!test")
public class RecipeImageService {
  private static final Logger log = LoggerFactory.getLogger(RecipeImageService.class);

  private final JdbcTemplate jdbc;
  private final TransactionTemplate transactions;
  private final ImageStorage storage;
  private final ImageValidator validator;

  public RecipeImageService(JdbcTemplate jdbc, TransactionTemplate transactions,
      ImageStorage storage, ImageValidator validator) {
    this.jdbc = jdbc;
    this.transactions = transactions;
    this.storage = storage;
    this.validator = validator;
  }

  public String upload(Long recipeId, Long userId, byte[] input) {
    requireOwner(recipeId, userId); // Cheap check first, so foreign recipe ids cannot trigger image decoding.
    ImageContent image = validator.sanitize(input);
    String key = "recipes/" + UUID.randomUUID();
    transactions.executeWithoutResult(status -> {
      requireOwner(recipeId, userId);
      jdbc.update("""
          INSERT INTO recipe_image_object(storage_key, recipe_id, state, content_type, byte_size, width, height)
          VALUES (?, ?, 'PENDING', ?, ?, ?, ?)
          """, key, recipeId, image.contentType(), image.bytes().length, image.width(), image.height());
    });
    try {
      storage.put(key, image.bytes(), image.contentType());
      transactions.executeWithoutResult(status -> {
        requireOwnerForUpdate(recipeId, userId);
        jdbc.update("UPDATE recipe_image_object SET state = 'DELETE_PENDING' WHERE recipe_id = ? AND state = 'ACTIVE'", recipeId);
        jdbc.update("UPDATE recipe_image_object SET state = 'ACTIVE' WHERE storage_key = ? AND state = 'PENDING'", key);
        jdbc.update("UPDATE recipe SET image_url = ?, version = version + 1 WHERE id = ?",
            "/api/v1/recipes/" + recipeId + "/image", recipeId);
      });
      return "/api/v1/recipes/" + recipeId + "/image";
    } catch (RuntimeException exception) {
      jdbc.update("UPDATE recipe_image_object SET state = 'DELETE_PENDING' WHERE storage_key = ? AND state = 'PENDING'", key);
      throw exception;
    }
  }

  public void remove(Long recipeId, Long userId) {
    transactions.executeWithoutResult(status -> {
      requireOwnerForUpdate(recipeId, userId);
      jdbc.update("UPDATE recipe_image_object SET state = 'DELETE_PENDING' WHERE recipe_id = ? AND state = 'ACTIVE'", recipeId);
      jdbc.update("UPDATE recipe SET image_url = NULL, version = version + 1 WHERE id = ?", recipeId);
    });
  }

  public ImageContent get(Long recipeId) {
    List<StoredImage> image = jdbc.query("""
        SELECT storage_key, content_type, width, height FROM recipe_image_object
        WHERE recipe_id = ? AND state = 'ACTIVE'
        """, (rs, row) -> new StoredImage(rs.getString("storage_key"),
        rs.getString("content_type"), rs.getInt("width"), rs.getInt("height")), recipeId);
    if (image.isEmpty()) throw new ResourceNotFoundException("Image not found.");
    // Download after the query returns, so a slow storage call does not hold a pooled DB connection.
    StoredImage stored = image.getFirst();
    return new ImageContent(storage.get(stored.key()), stored.contentType(), stored.width(), stored.height());
  }

  @Scheduled(fixedDelayString = "${image.cleanup-delay-ms:60000}")
  public void cleanup() {
    List<String> keys = jdbc.query("""
        SELECT storage_key FROM recipe_image_object
        WHERE state = 'DELETE_PENDING' OR (state = 'PENDING' AND created_at < CURRENT_TIMESTAMP - INTERVAL '10 minutes')
        ORDER BY created_at LIMIT 100
        """, (rs, row) -> rs.getString(1));
    int failed = 0;
    for (String key : keys) {
      try {
        storage.delete(key);
        jdbc.update("DELETE FROM recipe_image_object WHERE storage_key = ? AND state <> 'ACTIVE'", key);
      } catch (RuntimeException exception) {
        // Durable metadata retains the task for the next pass; do not log storage keys. Moving it
        // to the back of the queue keeps permanently failing keys from starving the others.
        jdbc.update("UPDATE recipe_image_object SET created_at = CURRENT_TIMESTAMP WHERE storage_key = ? AND state <> 'ACTIVE'",
            key);
        failed++;
      }
    }
    if (failed > 0) log.warn("Image cleanup could not delete {} of {} stored objects; retrying on the next pass.",
        failed, keys.size());
  }

  private void requireOwner(Long recipeId, Long userId) {
    List<Long> owners = jdbc.query("SELECT owner_id FROM recipe WHERE id = ?", (rs, row) -> rs.getLong(1), recipeId);
    if (owners.isEmpty() || !owners.getFirst().equals(userId)) throw new ResourceNotFoundException("Recipe not found.");
  }

  private void requireOwnerForUpdate(Long recipeId, Long userId) {
    List<Long> owners = jdbc.query("SELECT owner_id FROM recipe WHERE id = ? FOR UPDATE",
        (rs, row) -> rs.getLong(1), recipeId);
    if (owners.isEmpty() || !owners.getFirst().equals(userId)) throw new ResourceNotFoundException("Recipe not found.");
  }

  private record StoredImage(String key, String contentType, int width, int height) {
  }
}
