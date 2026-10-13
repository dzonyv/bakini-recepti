package rs.bakinirecepti.image.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

class RecipeImageServiceTest {
  @Test
  @SuppressWarnings("unchecked")
  void storageFailureKeepsDurableCleanupRecord() {
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    TransactionTemplate transactions = mock(TransactionTemplate.class);
    ImageStorage storage = mock(ImageStorage.class);
    ImageValidator validator = mock(ImageValidator.class);
    when(validator.sanitize(any())).thenReturn(new ImageContent(new byte[] {1}, "image/png", 1, 1));
    when(jdbc.query(eq("SELECT owner_id FROM recipe WHERE id = ?"), any(org.springframework.jdbc.core.RowMapper.class), eq(2L)))
        .thenReturn(List.of(1L));
    doAnswer(call -> { ((Consumer<TransactionStatus>) call.getArgument(0)).accept(null); return null; })
        .when(transactions).executeWithoutResult(any());
    org.mockito.Mockito.doThrow(new IllegalStateException("storage down")).when(storage).put(any(), any(), any());

    RecipeImageService service = new RecipeImageService(jdbc, transactions, storage, validator);
    assertThatThrownBy(() -> service.upload(2L, 1L, new byte[] {1}))
        .isInstanceOf(IllegalStateException.class);
    verify(jdbc).update(eq("UPDATE recipe_image_object SET state = 'DELETE_PENDING' WHERE storage_key = ? AND state = 'PENDING'"), any(String.class));
  }

  @Test
  @SuppressWarnings("unchecked")
  void foreignRecipeIsRejectedBeforeImageDecoding() {
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    ImageValidator validator = mock(ImageValidator.class);
    when(jdbc.query(eq("SELECT owner_id FROM recipe WHERE id = ?"), any(org.springframework.jdbc.core.RowMapper.class), eq(2L)))
        .thenReturn(List.of(9L));

    RecipeImageService service = new RecipeImageService(jdbc, mock(TransactionTemplate.class), mock(ImageStorage.class),
        validator);
    assertThatThrownBy(() -> service.upload(2L, 1L, new byte[] {1}))
        .isInstanceOf(rs.bakinirecepti.recipe.application.ResourceNotFoundException.class);
    org.mockito.Mockito.verifyNoInteractions(validator);
  }

  @Test
  @SuppressWarnings("unchecked")
  void failedCleanupMovesKeyToBackOfQueueAndContinues() {
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    ImageStorage storage = mock(ImageStorage.class);
    when(jdbc.query(org.mockito.ArgumentMatchers.contains("DELETE_PENDING"),
        any(org.springframework.jdbc.core.RowMapper.class))).thenReturn(List.of("broken", "fine"));
    org.mockito.Mockito.doThrow(new IllegalStateException("storage down")).when(storage).delete("broken");

    new RecipeImageService(jdbc, mock(TransactionTemplate.class), storage, mock(ImageValidator.class)).cleanup();

    verify(jdbc).update(org.mockito.ArgumentMatchers.startsWith("UPDATE recipe_image_object SET created_at"), eq("broken"));
    verify(jdbc).update(org.mockito.ArgumentMatchers.startsWith("DELETE FROM recipe_image_object"), eq("fine"));
  }
}
