package rs.bakinirecepti.auth.security;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

  private final ObjectProvider<JwtService> jwtService;
  private final ObjectProvider<AppUserRepository> users;

  public JwtAuthenticationFilter(ObjectProvider<JwtService> jwtService, ObjectProvider<AppUserRepository> users) {
    this.jwtService = jwtService;
    this.users = users;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    String header = request.getHeader("Authorization");
    if (jwtService.getIfAvailable() != null && users.getIfAvailable() != null && header != null
        && header.startsWith("Bearer ") && SecurityContextHolder.getContext().getAuthentication() == null) {
      try {
        Long userId = jwtService.getObject().parseUserId(header.substring(7));
        if (users.getObject().findById(userId).filter(user -> user.getStatus() == UserStatus.ACTIVE).isPresent()) {
          var authentication = new UsernamePasswordAuthenticationToken(userId, null,
              List.of(new SimpleGrantedAuthority("ROLE_USER")));
          SecurityContextHolder.getContext().setAuthentication(authentication);
        }
      } catch (JwtException | IllegalArgumentException ignored) {
        SecurityContextHolder.clearContext();
      }
    }
    filterChain.doFilter(request, response);
  }
}
