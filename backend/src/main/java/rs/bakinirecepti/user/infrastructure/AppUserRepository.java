package rs.bakinirecepti.user.infrastructure;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
  Optional<AppUser> findByNormalizedEmail(String normalizedEmail);
  Page<AppUser> findAllByOrderByCreatedAtDescIdAsc(Pageable pageable);
  Page<AppUser> findByStatusOrderByCreatedAtDescIdAsc(UserStatus status, Pageable pageable);
  long countByRoleAndStatus(Role role, UserStatus status);

  @Query(value = "select pg_advisory_xact_lock(44192001)", nativeQuery = true)
  Object lockAdminPromotion();

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select user from AppUser user where user.role = :role and user.status = :status")
  List<AppUser> findByRoleAndStatusForUpdate(Role role, UserStatus status);
}
