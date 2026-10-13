package rs.bakinirecepti.auth.application;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rs.bakinirecepti.auth.api.AuthResponse;
import rs.bakinirecepti.auth.api.LoginRequest;
import rs.bakinirecepti.auth.api.RegisterRequest;
import rs.bakinirecepti.auth.api.UserResponse;
import rs.bakinirecepti.auth.config.AuthProperties;
import rs.bakinirecepti.auth.domain.AuthSession;
import rs.bakinirecepti.auth.infrastructure.AuthSessionRepository;
import rs.bakinirecepti.auth.security.JwtService;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Service
@Profile("!test")
public class AuthService {

  private final AppUserRepository users;
  private final AuthSessionRepository sessions;
  private final PasswordEncoder encoder;
  private final JwtService jwt;
  private final AuthProperties properties;
  private final SecureRandom random = new SecureRandom();

  public AuthService(AppUserRepository users, AuthSessionRepository sessions, PasswordEncoder encoder, JwtService jwt,
      AuthProperties properties) {
    this.users = users;
    this.sessions = sessions;
    this.encoder = encoder;
    this.jwt = jwt;
    this.properties = properties;
  }

  @Transactional
  public AuthResult register(RegisterRequest request) {
    String email = request.email().trim();
    String normalizedEmail = email.toLowerCase(java.util.Locale.ROOT);
    if (users.findByNormalizedEmail(normalizedEmail).isPresent()) {
      throw new DuplicateEmailException();
    }
    AppUser user = users.save(new AppUser(email, normalizedEmail, request.displayName().trim(),
        encoder.encode(request.password()), Role.USER, UserStatus.ACTIVE));
    return issue(user);
  }

  @Transactional
  public AuthResult login(LoginRequest request) {
    AppUser user = users.findByNormalizedEmail(request.email().trim().toLowerCase(java.util.Locale.ROOT))
        .orElseThrow(InvalidCredentialsException::new);
    if (user.getStatus() != UserStatus.ACTIVE || !encoder.matches(request.password(), user.getPasswordHash())) {
      throw new InvalidCredentialsException();
    }
    return issue(user);
  }

  @Transactional
  public AuthResult refresh(String rawToken) {
    AuthSession oldSession = sessions.findByTokenHash(hash(rawToken)).filter(session -> session.isUsable(OffsetDateTime.now()))
        .orElseThrow(InvalidCredentialsException::new);
    if (oldSession.getUser().getStatus() != UserStatus.ACTIVE) {
      throw new InvalidCredentialsException();
    }
    oldSession.revoke(OffsetDateTime.now());
    return issue(oldSession.getUser());
  }

  /** Every refresh rotates the session, so revoked and expired rows would otherwise grow forever. */
  @Scheduled(cron = "${auth.session-cleanup-cron:0 30 3 * * *}")
  @Transactional
  public int purgeUnusableSessions() {
    OffsetDateTime now = OffsetDateTime.now();
    return sessions.deleteUnusable(now, now.minusDays(1));
  }

  @Transactional
  public void logout(String rawToken) {
    if (rawToken != null) {
      sessions.findByTokenHash(hash(rawToken)).ifPresent(session -> session.revoke(OffsetDateTime.now()));
    }
  }

  @Transactional(readOnly = true)
  public UserResponse me(Long userId) {
    return UserResponse.from(users.findById(userId).filter(user -> user.getStatus() == UserStatus.ACTIVE)
        .orElseThrow(InvalidCredentialsException::new));
  }

  private AuthResult issue(AppUser user) {
    if (user.getStatus() != UserStatus.ACTIVE) {
      throw new InvalidCredentialsException();
    }
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    sessions.save(new AuthSession(UUID.randomUUID(), user, hash(rawToken),
        OffsetDateTime.now().plusSeconds(properties.refreshTokenSeconds())));
    return new AuthResult(new AuthResponse(jwt.createAccessToken(user), "Bearer", properties.accessTokenSeconds(),
        UserResponse.from(user)), rawToken);
  }

  private String hash(String rawToken) {
    try {
      return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
          .digest(rawToken.getBytes(StandardCharsets.UTF_8)));
    } catch (Exception exception) {
      throw new IllegalStateException(exception);
    }
  }

  public record AuthResult(AuthResponse response, String refreshToken) {
  }
}
