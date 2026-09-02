package rs.bakinirecepti.auth.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Component;
import rs.bakinirecepti.auth.config.AuthProperties;
import rs.bakinirecepti.user.domain.AppUser;

@Component
public class JwtService {

  private final AuthProperties properties;
  private final SecretKey signingKey;

  public JwtService(AuthProperties properties) {
    this.properties = properties;
    this.signingKey = Keys.hmacShaKeyFor(Base64.getDecoder().decode(properties.jwtSecret()));
  }

  public String createAccessToken(AppUser user) {
    Instant now = Instant.now();
    return Jwts.builder()
        .subject(user.getId().toString())
        .claim("role", user.getRole().name())
        .issuedAt(java.util.Date.from(now))
        .expiration(java.util.Date.from(now.plusSeconds(properties.accessTokenSeconds())))
        .signWith(signingKey)
        .compact();
  }

  public Long parseUserId(String token) {
    Claims claims = Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
    return Long.valueOf(claims.getSubject());
  }
}