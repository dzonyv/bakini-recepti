package rs.bakinirecepti.auth.infrastructure;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import rs.bakinirecepti.auth.domain.AuthSession;

public interface AuthSessionRepository extends JpaRepository<AuthSession, UUID> {

  Optional<AuthSession> findByTokenHash(String tokenHash);

  @Modifying
  @Query("delete from AuthSession session where session.expiresAt < :now or session.revokedAt < :revokedBefore")
  int deleteUnusable(OffsetDateTime now, OffsetDateTime revokedBefore);
}