package rs.bakinirecepti.admin.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {
  @Mock private AppUserRepository users;
  @InjectMocks private AdminUserService service;

  @Test void rejectsNonAdministrator() {
    when(users.findById(1L)).thenReturn(Optional.of(user(1L, Role.USER, UserStatus.ACTIVE)));
    assertThatThrownBy(() -> service.changeRole(1L, 2L, Role.USER)).isInstanceOf(AccessDeniedException.class);
  }

  @Test void rejectsThirdActiveAdministrator() {
    AppUser administrator = user(1L, Role.ADMIN, UserStatus.ACTIVE);
    when(users.findById(1L)).thenReturn(Optional.of(administrator));
    when(users.findById(3L)).thenReturn(Optional.of(user(3L, Role.USER, UserStatus.ACTIVE)));
    when(users.findByRoleAndStatusForUpdate(Role.ADMIN, UserStatus.ACTIVE)).thenReturn(List.of(administrator, user(2L, Role.ADMIN, UserStatus.ACTIVE)));
    assertThatThrownBy(() -> service.changeRole(1L, 3L, Role.ADMIN)).isInstanceOf(IllegalArgumentException.class);
  }

  @Test void refusesChangesForOtherAdministrator() {
    AppUser administrator = user(1L, Role.ADMIN, UserStatus.ACTIVE);
    when(users.findById(1L)).thenReturn(Optional.of(administrator));
    when(users.findById(2L)).thenReturn(Optional.of(user(2L, Role.ADMIN, UserStatus.ACTIVE)));
    assertThatThrownBy(() -> service.changeRole(1L, 2L, Role.USER)).isInstanceOf(IllegalArgumentException.class);
  }

  private AppUser user(long id, Role role, UserStatus status) {
    return new AppUser("user" + id + "@example.test", "user" + id + "@example.test", "User", "hash", role, status) {
      @Override public Long getId() { return id; }
    };
  }
}