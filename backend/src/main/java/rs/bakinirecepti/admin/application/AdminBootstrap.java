package rs.bakinirecepti.admin.application;

import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.admin.config.AdminProperties;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

/**
 * Promotes the configured account only when the operator proves ownership with
 * {@code ADMIN_BOOTSTRAP_PASSWORD}. Registration does not verify e-mail ownership, so an
 * e-mail match alone would let anyone who registered that address first become ADMIN.
 */
@Component
@Profile("!test")
class AdminBootstrap {
  private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

  private final AdminProperties properties;
  private final AppUserRepository users;
  private final PasswordEncoder encoder;

  AdminBootstrap(AdminProperties properties, AppUserRepository users, PasswordEncoder encoder) {
    this.properties = properties;
    this.users = users;
    this.encoder = encoder;
  }

  @EventListener(ApplicationReadyEvent.class)
  @Transactional
  public void promoteConfiguredUser() {
    String email = properties.bootstrapEmail();
    if (email == null || email.isBlank()) return;
    String password = properties.bootstrapPassword();
    if (password == null || password.isBlank()) {
      log.warn("ADMIN_BOOTSTRAP_EMAIL is set without ADMIN_BOOTSTRAP_PASSWORD; administrator bootstrap skipped.");
      return;
    }
    users.findByNormalizedEmail(email.trim().toLowerCase(Locale.ROOT)).ifPresentOrElse(user -> {
      if (!encoder.matches(password, user.getPasswordHash())) {
        log.warn("Administrator bootstrap skipped: the configured password does not match the account.");
        return;
      }
      promote(user);
    }, () -> log.warn("Administrator bootstrap skipped: register the configured account first."));
  }

  private void promote(AppUser user) {
    users.lockAdminPromotion();
    if (user.getStatus() != UserStatus.ACTIVE) {
      log.warn("Administrator bootstrap skipped: the configured account is not active.");
    } else if (user.getRole() == Role.ADMIN || users.countByRoleAndStatus(Role.ADMIN, UserStatus.ACTIVE) < 2) {
      user.changeRole(Role.ADMIN);
    } else {
      log.warn("Administrator bootstrap skipped: two active administrators already exist.");
    }
  }
}
