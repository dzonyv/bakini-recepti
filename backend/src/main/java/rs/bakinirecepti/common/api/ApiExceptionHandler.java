package rs.bakinirecepti.common.api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.persistence.OptimisticLockException;
import org.springframework.dao.OptimisticLockingFailureException;
import rs.bakinirecepti.recipe.application.RecipeVersionConflictException;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import java.net.URI;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestCookieException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.security.access.AccessDeniedException;
import rs.bakinirecepti.ai.application.AiUnavailableException;
import rs.bakinirecepti.auth.application.DuplicateEmailException;
import rs.bakinirecepti.auth.application.InvalidCredentialsException;
import rs.bakinirecepti.recipe.application.InactiveCategoryException;
import rs.bakinirecepti.recipe.application.InvalidRecipeCommandException;
import rs.bakinirecepti.recipe.application.InvalidRecipeQueryException;
import rs.bakinirecepti.recipe.application.ResourceNotFoundException;

@RestControllerAdvice
public class ApiExceptionHandler {

  @ExceptionHandler(ConstraintViolationException.class)
  public ResponseEntity<ProblemDetail> handleConstraintViolation(ConstraintViolationException exception,
      HttpServletRequest request) {
    List<FieldErrorResponse> fieldErrors = exception.getConstraintViolations().stream()
        .map(violation -> new FieldErrorResponse(fieldName(violation), violation.getMessage()))
        .toList();
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "Validation failed", "VALIDATION_FAILED",
        "Request contains invalid fields.", request, fieldErrors);
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ProblemDetail> handleMethodArgumentNotValid(MethodArgumentNotValidException exception,
      HttpServletRequest request) {
    List<FieldErrorResponse> fieldErrors = exception.getBindingResult().getFieldErrors().stream()
        .map(this::fieldError)
        .toList();
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "Validation failed", "VALIDATION_FAILED",
        "Request contains invalid fields.", request, fieldErrors);
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  public ResponseEntity<ProblemDetail> handleTypeMismatch(MethodArgumentTypeMismatchException exception,
      HttpServletRequest request) {
    return response(HttpStatus.BAD_REQUEST, "Malformed request", "MALFORMED_REQUEST",
        "Parameter '%s' has an invalid value.".formatted(exception.getName()), request, List.of());
  }

  @ExceptionHandler(InvalidRecipeQueryException.class)
  public ResponseEntity<ProblemDetail> handleInvalidRecipeQuery(InvalidRecipeQueryException exception,
      HttpServletRequest request) {
    return response(HttpStatus.BAD_REQUEST, "Malformed request", "MALFORMED_REQUEST",
        exception.getMessage(), request, List.of());
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  public ResponseEntity<ProblemDetail> handleUnreadableMessage(HttpMessageNotReadableException exception,
      HttpServletRequest request) {
    return response(HttpStatus.BAD_REQUEST, "Malformed request", "MALFORMED_REQUEST",
        "Request body is malformed.", request, List.of());
  }

  @ExceptionHandler(NoResourceFoundException.class)
  public ResponseEntity<ProblemDetail> handleMissingStaticResource(NoResourceFoundException exception,
      HttpServletRequest request) {
    return response(HttpStatus.NOT_FOUND, "Resource not found", "RESOURCE_NOT_FOUND",
        "The requested resource was not found.", request, List.of());
  }

  @ExceptionHandler(ResourceNotFoundException.class)
  public ResponseEntity<ProblemDetail> handleNotFound(ResourceNotFoundException exception, HttpServletRequest request) {
    return response(HttpStatus.NOT_FOUND, "Resource not found", "RESOURCE_NOT_FOUND", exception.getMessage(), request,
        List.of());
  }

  @ExceptionHandler({RecipeVersionConflictException.class, OptimisticLockingFailureException.class, OptimisticLockException.class})
  public ResponseEntity<ProblemDetail> handleVersionConflict(RuntimeException exception, HttpServletRequest request) {
    return response(HttpStatus.CONFLICT, "Conflict", "RECIPE_VERSION_CONFLICT",
        "Recipe changed. Reload its current version before updating.", request, List.of());
  }

  @ExceptionHandler(DuplicateEmailException.class)
  public ResponseEntity<ProblemDetail> handleDuplicateEmail(DuplicateEmailException exception, HttpServletRequest request) {
    return response(HttpStatus.CONFLICT, "Conflict", "EMAIL_ALREADY_EXISTS", exception.getMessage(), request, List.of());
  }

  @ExceptionHandler(MissingRequestCookieException.class)
  public ResponseEntity<ProblemDetail> handleMissingRefreshCookie(MissingRequestCookieException exception, HttpServletRequest request) {
    return response(HttpStatus.UNAUTHORIZED, "Authentication failed", "INVALID_CREDENTIALS", "Authentication credential is missing.", request, List.of());
  }

  @ExceptionHandler(InvalidCredentialsException.class)
  public ResponseEntity<ProblemDetail> handleInvalidCredentials(InvalidCredentialsException exception, HttpServletRequest request) {
    return response(HttpStatus.UNAUTHORIZED, "Authentication failed", "INVALID_CREDENTIALS", "Invalid email or password.", request, List.of());
  }

  @ExceptionHandler(AccessDeniedException.class)
  public ResponseEntity<ProblemDetail> handleAccessDenied(AccessDeniedException exception, HttpServletRequest request) {
    return response(HttpStatus.FORBIDDEN, "Access denied", "ACCESS_DENIED",
        "You do not have permission to access this resource.", request, List.of());
  }

  @ExceptionHandler({InactiveCategoryException.class, InvalidRecipeCommandException.class, IllegalArgumentException.class})
  public ResponseEntity<ProblemDetail> handleSemanticValidation(RuntimeException exception, HttpServletRequest request) {
    return response(HttpStatus.UNPROCESSABLE_ENTITY, "Validation failed", "VALIDATION_FAILED", exception.getMessage(),
        request, List.of());
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ProblemDetail> handleUnexpected(Exception exception, HttpServletRequest request) {
    return response(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error", "INTERNAL_ERROR",
        "An unexpected error occurred.", request, List.of());
  }

  private ResponseEntity<ProblemDetail> response(HttpStatus status, String title, String code, String detail,
      HttpServletRequest request, List<FieldErrorResponse> fieldErrors) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setTitle(title);
    problem.setType(URI.create("https://api.example.test/problems/" + code.toLowerCase().replace('_', '-')));
    problem.setInstance(URI.create(request.getRequestURI()));
    problem.setProperty("code", code);
    problem.setProperty("traceId", UUID.randomUUID().toString());
    problem.setProperty("timestamp", OffsetDateTime.now(ZoneOffset.UTC));
    if (!fieldErrors.isEmpty()) {
      problem.setProperty("fieldErrors", fieldErrors);
    }
    return ResponseEntity.status(status).body(problem);
  }

  private FieldErrorResponse fieldError(FieldError error) {
    return new FieldErrorResponse(error.getField(), error.getDefaultMessage());
  }

  private String fieldName(ConstraintViolation<?> violation) {
    String path = violation.getPropertyPath().toString();
    int separator = path.lastIndexOf('.');
    return separator >= 0 ? path.substring(separator + 1) : path;
  }
}