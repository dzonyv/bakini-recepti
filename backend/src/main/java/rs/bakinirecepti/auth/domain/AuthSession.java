package rs.bakinirecepti.auth.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import rs.bakinirecepti.user.domain.AppUser;

@Entity
@Table(name = "auth_session")
public class AuthSession {

  @Id
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  private AppUser user;

  @Column(name = "token_hash", nullable = false, unique = true, length = 64)
  private String tokenHash;

  @Column(name = "expires_at", nullable = false)
  private OffsetDateTime expiresAt;

  @Column(name = "revoked_at")
  private OffsetDateTime revokedAt;

  @Column(name = "created_at", nullable = false, updatable = false)
  private OffsetDateTime createdAt;

  protected AuthSession() {
  }

  public AuthSession(UUID id, AppUser user, String tokenHash, OffsetDateTime expiresAt) {
    this.id = id;
    this.user = user;
    this.tokenHash = tokenHash;
    this.expiresAt = expiresAt;
    this.createdAt = OffsetDateTime.now();
  }

  public UUID getId() { return id; }
  public AppUser getUser() { return user; }
  public String getTokenHash() { return tokenHash; }
  public OffsetDateTime getExpiresAt() { return expiresAt; }
  public OffsetDateTime getRevokedAt() { return revokedAt; }

  public boolean isUsable(OffsetDateTime now) {
    return revokedAt == null && expiresAt.isAfter(now);
  }

  public void revoke(OffsetDateTime now) {
    if (revokedAt == null) {
      revokedAt = now;
    }
  }
}