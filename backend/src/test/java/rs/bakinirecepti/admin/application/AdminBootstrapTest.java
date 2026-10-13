package rs.bakinirecepti.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import rs.bakinirecepti.admin.config.AdminProperties;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@ExtendWith(MockitoExtension.class)
class AdminBootstrapTest {
  private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder(4);

  @Mock private AppUserRepository users;

  @Test void promotesAccountWhenBootstrapPasswordMatches() {
    AppUser owner = user("owner-secret");
    when(users.findByNormalizedEmail("owner@example.test")).thenReturn(Optional.of(owner));
    when(users.countByRoleAndStatus(Role.ADMIN, UserStatus.ACTIVE)).thenReturn(0L);

    bootstrap(" Owner@Example.test ", "owner-secret").promoteConfiguredUser();

    assertThat(owner.getRole()).isEqualTo(Role.ADMIN);
  }

  @Test void refusesAccountRegisteredBySomeoneElse() {
    AppUser squatter = user("attacker-password");
    when(users.findByNormalizedEmail("owner@example.test")).thenReturn(Optional.of(squatter));

    bootstrap("owner@example.test", "owner-secret").promoteConfiguredUser();

    assertThat(squatter.getRole()).isEqualTo(Role.USER);
    verify(users, never()).lockAdminPromotion();
  }

  @Test void skipsWhenPasswordIsNotConfigured() {
    bootstrap("owner@example.test", " ").promoteConfiguredUser();

    verify(users, never()).findByNormalizedEmail(any());
  }

  @Test void keepsTwoAdministratorCap() {
    AppUser owner = user("owner-secret");
    when(users.findByNormalizedEmail("owner@example.test")).thenReturn(Optional.of(owner));
    when(users.countByRoleAndStatus(Role.ADMIN, UserStatus.ACTIVE)).thenReturn(2L);

    bootstrap("owner@example.test", "owner-secret").promoteConfiguredUser();

    assertThat(owner.getRole()).isEqualTo(Role.USER);
  }

  private AdminBootstrap bootstrap(String email, String password) {
    return new AdminBootstrap(new AdminProperties(email, password), users, ENCODER);
  }

  private AppUser user(String rawPassword) {
    return new AppUser("owner@example.test", "owner@example.test", "Owner", ENCODER.encode(rawPassword), Role.USER,
        UserStatus.ACTIVE);
  }
}
