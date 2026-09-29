package rs.bakinirecepti.admin.api;

import jakarta.validation.constraints.NotNull;
import rs.bakinirecepti.user.domain.Role;

public record ChangeUserRoleRequest(@NotNull Role role) {
}