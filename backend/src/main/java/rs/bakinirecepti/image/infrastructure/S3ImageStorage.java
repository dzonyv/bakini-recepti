package rs.bakinirecepti.image.infrastructure;

import io.minio.GetObjectArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import java.io.ByteArrayInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import rs.bakinirecepti.image.application.ImageStorage;
import rs.bakinirecepti.image.application.ImageStorageException;

@Component
@Profile("!test")
public class S3ImageStorage implements ImageStorage {
  private final MinioClient client;
  private final String bucket;
  private final boolean configured;

  public S3ImageStorage(@Value("${image.s3.endpoint:}") String endpoint,
      @Value("${image.s3.access-key:}") String accessKey,
      @Value("${image.s3.secret-key:}") String secretKey,
      @Value("${image.s3.bucket:}") String bucket) {
    this.configured = !endpoint.isBlank() && !accessKey.isBlank() && !secretKey.isBlank() && !bucket.isBlank();
    this.client = configured ? MinioClient.builder().endpoint(endpoint).credentials(accessKey, secretKey).build() : null;
    this.bucket = bucket;
  }

  private MinioClient client() {
    if (!configured) throw new ImageStorageException("Skladište slika nije podešeno.");
    return client;
  }

  @Override
  public void put(String key, byte[] bytes, String contentType) {
    try {
      client().putObject(PutObjectArgs.builder().bucket(bucket).object(key)
          .stream(new ByteArrayInputStream(bytes), (long) bytes.length, -1L).contentType(contentType).build());
    } catch (Exception exception) { throw new ImageStorageException("Čuvanje slike nije uspelo.", exception); }
  }

  @Override
  public byte[] get(String key) {
    try (var stream = client().getObject(GetObjectArgs.builder().bucket(bucket).object(key).build())) {
      return stream.readNBytes(10_000_001);
    } catch (Exception exception) { throw new ImageStorageException("Slika nije dostupna.", exception); }
  }

  @Override
  public void delete(String key) {
    try { client().removeObject(RemoveObjectArgs.builder().bucket(bucket).object(key).build()); }
    catch (Exception exception) { throw new ImageStorageException("Uklanjanje slike nije uspelo.", exception); }
  }
}
