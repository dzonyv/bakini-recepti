package rs.bakinirecepti.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import rs.bakinirecepti.auth.config.AuthRateLimitProperties;
import rs.bakinirecepti.common.api.SecurityProblemWriter;

@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

  private static final int MAX_TRACKED_CLIENTS = 10_000;

  private final AuthRateLimitProperties properties;
  private final SecurityProblemWriter problemWriter;
  private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

  public AuthRateLimitFilter(AuthRateLimitProperties properties, SecurityProblemWriter problemWriter) {
    this.properties = properties;
    this.problemWriter = problemWriter;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    Limit limit = limitFor(request);
    if (!properties.enabled() || limit == null) {
      filterChain.doFilter(request, response);
      return;
    }

    long now = System.currentTimeMillis();
    if (windows.size() > MAX_TRACKED_CLIENTS) {
      windows.entrySet().removeIf(entry -> entry.getValue().expiresAtMillis() <= now);
    }
    Decision decision = consume(limit.name() + ':' + request.getRemoteAddr(), limit.maxRequests(), now);
    if (!decision.allowed()) {
      problemWriter.writeRateLimited(request, response, decision.retryAfterSeconds());
      return;
    }
    filterChain.doFilter(request, response);
  }

  private Limit limitFor(HttpServletRequest request) {
    if (!"POST".equals(request.getMethod())) {
      return null;
    }
    return switch (request.getRequestURI()) {
      case "/api/v1/auth/register" -> new Limit("register", properties.registerLoginMaxRequests());
      case "/api/v1/auth/login" -> new Limit("login", properties.registerLoginMaxRequests());
      case "/api/v1/auth/refresh" -> new Limit("refresh", properties.refreshMaxRequests());
      default -> null;
    };
  }

  private Decision consume(String key, int maxRequests, long now) {
    AtomicReference<Decision> decision = new AtomicReference<>();
    windows.compute(key, (ignored, current) -> {
      long expiresAt = now + properties.windowSeconds() * 1000;
      if (current == null || current.expiresAtMillis() <= now) {
        decision.set(new Decision(true, 0));
        return new Window(1, expiresAt);
      }
      if (current.requests() >= maxRequests) {
        long retryAfter = Math.max(1, (current.expiresAtMillis() - now + 999) / 1000);
        decision.set(new Decision(false, retryAfter));
        return current;
      }
      decision.set(new Decision(true, 0));
      return new Window(current.requests() + 1, current.expiresAtMillis());
    });
    return decision.get();
  }

  private record Limit(String name, int maxRequests) {
  }

  private record Window(int requests, long expiresAtMillis) {
  }

  private record Decision(boolean allowed, long retryAfterSeconds) {
  }
}