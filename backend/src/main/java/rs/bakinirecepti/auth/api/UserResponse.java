package rs.bakinirecepti.auth.api;
import java.time.OffsetDateTime; import rs.bakinirecepti.user.domain.AppUser;
public record UserResponse(Long id,String email,String displayName,String role,OffsetDateTime createdAt) { public static UserResponse from(AppUser u){return new UserResponse(u.getId(),u.getEmail(),u.getDisplayName(),u.getRole().name(),u.getCreatedAt());} }