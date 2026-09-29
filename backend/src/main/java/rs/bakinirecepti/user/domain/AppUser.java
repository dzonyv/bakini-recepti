package rs.bakinirecepti.user.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import rs.bakinirecepti.common.domain.VersionedEntity;

@Entity
@Table(name = "app_user")
public class AppUser extends VersionedEntity {

  @Email
  @NotBlank
  @Size(max = 320)
  @Column(nullable = false, length = 320)
  private String email;

  @NotBlank
  @Size(max = 320)
  @Column(name = "normalized_email", nullable = false, unique = true, length = 320)
  private String normalizedEmail;

  @NotBlank
  @Size(max = 120)
  @Column(name = "display_name", nullable = false, length = 120)
  private String displayName;

  @NotBlank
  @Size(max = 255)
  @Column(name = "password_hash", nullable = false, length = 255)
  private String passwordHash;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private Role role;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private UserStatus status;

  protected AppUser() {
  }
  public AppUser(String email, String normalizedEmail, String displayName, String passwordHash, Role role, UserStatus status) {
    this.email = email;
    this.normalizedEmail = normalizedEmail;
    this.displayName = displayName;
    this.passwordHash = passwordHash;
    this.role = role;
    this.status = status;
  }

  public String getEmail() {
    return email;
  }

  public String getNormalizedEmail() {
    return normalizedEmail;
  }

  public String getDisplayName() {
    return displayName;
  }

  public String getPasswordHash() {
    return passwordHash;
  }

  public Role getRole() {
    return role;
  }

  public UserStatus getStatus() {
    return status;
  }

  public void disable() {
    this.status = UserStatus.DISABLED;
  }

  public void activate() {
    this.status = UserStatus.ACTIVE;
  }

  public void changeRole(Role role) {
    this.role = role;
  }
}