package rs.bakinirecepti.common.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;

@Component
public class SecurityProblemWriter {

  private final ObjectMapper objectMapper;

  public SecurityProblemWriter(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
  }

  public void writeAuthenticationRequired(HttpServletRequest request, HttpServletResponse response) throws IOException {
    write(request, response, HttpStatus.UNAUTHORIZED, "Authentication required", "AUTHENTICATION_REQUIRED",
        "Authentication is required to access this resource.");
  }

  public void writeAccessDenied(HttpServletRequest request, HttpServletResponse response) throws IOException {
    write(request, response, HttpStatus.FORBIDDEN, "Access denied", "ACCESS_DENIED",
        "You do not have permission to access this resource.");
  }

  public void writeRateLimited(HttpServletRequest request, HttpServletResponse response, long retryAfterSeconds)
      throws IOException {
    response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
    write(request, response, HttpStatus.TOO_MANY_REQUESTS, "Too many requests", "RATE_LIMITED",
        "Too many authentication attempts. Try again later.");
  }

  private void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status, String title,
      String code, String detail) throws IOException {
    if (response.isCommitted()) {
      return;
    }
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setTitle(title);
    problem.setType(URI.create("https://api.example.test/problems/" + code.toLowerCase().replace('_', '-')));
    problem.setInstance(URI.create(request.getRequestURI()));
    problem.setProperty("code", code);
    problem.setProperty("traceId", UUID.randomUUID().toString());
    problem.setProperty("timestamp", OffsetDateTime.now(ZoneOffset.UTC));

    response.setStatus(status.value());
    response.setCharacterEncoding("UTF-8");
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    objectMapper.writeValue(response.getOutputStream(), problem);
  }
}