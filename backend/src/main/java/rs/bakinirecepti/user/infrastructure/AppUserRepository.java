package rs.bakinirecepti.user.infrastructure;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.user.domain.AppUser;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

  Optional<AppUser> findByNormalizedEmail(String normalizedEmail);
}