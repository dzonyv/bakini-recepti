package rs.bakinirecepti.admin.api;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import rs.bakinirecepti.admin.application.AdminUserService;
import rs.bakinirecepti.common.api.PageResponse;

@RestController
@Profile("!test")
@Validated
@Tag(name = "Administration", description = "Administrator-only user management")
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {
  private final AdminUserService service;
  public AdminUserController(AdminUserService service) { this.service = service; }

  @GetMapping
  public PageResponse<AdminUserResponse> list(@AuthenticationPrincipal Long administratorId,
      @RequestParam(defaultValue = "0") @Min(0) int page, @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
    return service.list(administratorId, PageRequest.of(page, size, Sort.by("createdAt").descending().and(Sort.by("id").ascending())));
  }

  @PutMapping("/{userId}/role")
  public AdminUserResponse changeRole(@AuthenticationPrincipal Long administratorId, @PathVariable @Min(1) Long userId,
      @Valid @RequestBody ChangeUserRoleRequest request) { return service.changeRole(administratorId, userId, request.role()); }

  @PutMapping("/{userId}/status")
  public AdminUserResponse changeStatus(@AuthenticationPrincipal Long administratorId, @PathVariable @Min(1) Long userId,
      @Valid @RequestBody ChangeUserStatusRequest request) { return service.changeStatus(administratorId, userId, request.status()); }
}