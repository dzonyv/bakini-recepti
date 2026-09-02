package rs.bakinirecepti.auth.api;
import jakarta.validation.Valid; import org.springframework.beans.factory.ObjectProvider; import org.springframework.http.ResponseCookie; import org.springframework.http.ResponseEntity; import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import rs.bakinirecepti.auth.application.AuthService; import rs.bakinirecepti.auth.config.AuthProperties;
@RestController @RequestMapping("/api/v1") public class AuthController { private final ObjectProvider<AuthService> service; private final AuthProperties properties; public AuthController(ObjectProvider<AuthService> s,AuthProperties p){service=s;properties=p;}
@PostMapping("/auth/register") public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request){return response(service().register(request),true,201);}
@PostMapping("/auth/login") public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request){return response(service().login(request),true,200);}
@PostMapping("/auth/refresh") public ResponseEntity<AuthResponse> refresh(@CookieValue(name="refresh_token") String token){return response(service().refresh(token),true,200);}
@PostMapping("/auth/logout") public ResponseEntity<Void> logout(@CookieValue(name="refresh_token",required=false) String token){service().logout(token);return ResponseEntity.noContent().header("Set-Cookie",cookie("",0).toString()).build();}
@GetMapping("/me") public UserResponse me(@AuthenticationPrincipal Long userId){return service().me(userId);}
private AuthService service(){return service.getObject();}
private ResponseEntity<AuthResponse> response(AuthService.AuthResult result,boolean cookie,int status){return ResponseEntity.status(status).header("Set-Cookie",this.cookie(result.refreshToken(),properties.refreshTokenSeconds()).toString()).body(result.response());}
private ResponseCookie cookie(String token,long maxAge){return ResponseCookie.from("refresh_token",token).httpOnly(true).secure(properties.refreshCookieSecure()).sameSite("Lax").path("/api/v1/auth").maxAge(maxAge).build();}
}