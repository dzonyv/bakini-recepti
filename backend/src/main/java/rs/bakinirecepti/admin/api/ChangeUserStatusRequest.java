package rs.bakinirecepti.admin.api;

import jakarta.validation.constraints.NotNull;
import rs.bakinirecepti.user.domain.UserStatus;

public record ChangeUserStatusRequest(@NotNull UserStatus status) {
}