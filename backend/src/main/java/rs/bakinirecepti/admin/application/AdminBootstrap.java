package rs.bakinirecepti.admin.application;

import java.util.Locale;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.admin.config.AdminProperties;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Component
@Profile("!test")
class AdminBootstrap {
  private final AdminProperties properties;
  private final AppUserRepository users;

  AdminBootstrap(AdminProperties properties, AppUserRepository users) {
    this.properties = properties;
    this.users = users;
  }

  @EventListener(ApplicationReadyEvent.class)
  @Transactional
  void promoteConfiguredUser() {
    String email = properties.bootstrapEmail();
    if (email == null || email.isBlank()) return;
    users.findByNormalizedEmail(email.trim().toLowerCase(Locale.ROOT)).ifPresent(user -> {
      if (user.getStatus() == UserStatus.ACTIVE && (user.getRole() == Role.ADMIN
          || users.findByRoleAndStatusForUpdate(Role.ADMIN, UserStatus.ACTIVE).size() < 2)) {
        user.changeRole(Role.ADMIN);
      }
    });
  }
}