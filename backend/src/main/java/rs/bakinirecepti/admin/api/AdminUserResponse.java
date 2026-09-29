package rs.bakinirecepti.admin.api;

import java.time.OffsetDateTime;
import rs.bakinirecepti.user.domain.AppUser;

public record AdminUserResponse(Long id, String email, String displayName, String role, String status,
    OffsetDateTime createdAt) {
  public static AdminUserResponse from(AppUser user) {
    return new AdminUserResponse(user.getId(), user.getEmail(), user.getDisplayName(), user.getRole().name(),
        user.getStatus().name(), user.getCreatedAt());
  }
}