package rs.bakinirecepti.admin.application;

import java.util.Locale;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.admin.api.AdminUserResponse;
import rs.bakinirecepti.common.api.PageResponse;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Service
@Profile("!test")
public class AdminUserService {
  private static final int MAXIMUM_ACTIVE_ADMINS = 2;
  private final AppUserRepository users;

  public AdminUserService(AppUserRepository users) { this.users = users; }

  @Transactional(readOnly = true)
  public PageResponse<AdminUserResponse> list(Long administratorId, Pageable pageable) {
    requireAdministrator(administratorId);
    Page<AppUser> page = users.findAllByOrderByCreatedAtDescIdAsc(pageable);
    return new PageResponse<>(page.map(AdminUserResponse::from).getContent(), page.getNumber(), page.getSize(),
        page.getTotalElements(), page.getTotalPages(), page.isFirst(), page.isLast(), pageable.getSort().stream()
            .map(order -> order.getProperty() + "," + order.getDirection().name().toLowerCase(Locale.ROOT))
            .reduce((first, second) -> first + ";" + second).orElse(""));
  }

  @Transactional
  public AdminUserResponse changeRole(Long administratorId, Long userId, Role role) {
    AppUser administrator = requireAdministrator(administratorId);
    AppUser user = findUser(userId);
    rejectSelf(administrator, user);
    if (user.getRole() == Role.ADMIN) {
      throw new IllegalArgumentException("Administrator accounts cannot be changed by another administrator.");
    }
    if (role == Role.ADMIN && user.getStatus() == UserStatus.ACTIVE
        && activeAdministrators().size() >= MAXIMUM_ACTIVE_ADMINS) {
      throw new IllegalArgumentException("At most two active administrator accounts are allowed.");
    }
    user.changeRole(role);
    return AdminUserResponse.from(user);
  }

  @Transactional
  public AdminUserResponse changeStatus(Long administratorId, Long userId, UserStatus status) {
    AppUser administrator = requireAdministrator(administratorId);
    AppUser user = findUser(userId);
    rejectSelf(administrator, user);
    if (user.getRole() == Role.ADMIN) {
      throw new IllegalArgumentException("Administrator accounts cannot be banned or reactivated here.");
    }
    if (status == UserStatus.DISABLED) user.disable(); else user.activate();
    return AdminUserResponse.from(user);
  }

  private AppUser findUser(Long userId) {
    return users.findById(userId).orElseThrow(() -> new ResourceNotFoundException("The requested user was not found."));
  }

  private void rejectSelf(AppUser administrator, AppUser user) {
    if (administrator.getId().equals(user.getId())) throw new IllegalArgumentException("Administrators cannot change their own account.");
  }

  private java.util.List<AppUser> activeAdministrators() {
    return users.findByRoleAndStatusForUpdate(Role.ADMIN, UserStatus.ACTIVE);
  }

  private AppUser requireAdministrator(Long userId) {
    AppUser user = users.findById(userId).orElseThrow(() -> new AccessDeniedException("Administrator role is required."));
    if (user.getRole() != Role.ADMIN || user.getStatus() != UserStatus.ACTIVE) throw new AccessDeniedException("Administrator role is required.");
    return user;
  }
}