package rs.bakinirecepti.admin.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import rs.bakinirecepti.user.domain.AppUser;
import rs.bakinirecepti.user.domain.Role;
import rs.bakinirecepti.user.domain.UserStatus;
import rs.bakinirecepti.user.infrastructure.AppUserRepository;

@Testcontainers
@SpringBootTest
class AdminPromotionConcurrencyIntegrationTest {
  @Container
  private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
      .withDatabaseName("recepti_admin_concurrency_test")
      .withUsername("recepti_admin_concurrency_test")
      .withPassword("recepti_admin_concurrency_test");

  @DynamicPropertySource
  static void configure(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
  }

  @Autowired AppUserRepository users;
  @Autowired AdminUserService service;

  @Test void simultaneousPromotionsKeepAtMostTwoActiveAdministrators() throws Exception {
    long administratorId = create("existing-admin", Role.ADMIN);
    long firstId = create("first-candidate", Role.USER);
    long secondId = create("second-candidate", Role.USER);
    CountDownLatch gate = new CountDownLatch(1);
    try (var executor = Executors.newFixedThreadPool(2)) {
      var first = executor.submit(() -> promoteAfterGate(gate, administratorId, firstId));
      var second = executor.submit(() -> promoteAfterGate(gate, administratorId, secondId));
      gate.countDown();
      assertThat(first.get(15, TimeUnit.SECONDS) + second.get(15, TimeUnit.SECONDS)).isEqualTo(1);
    }
    assertThat(users.countByRoleAndStatus(Role.ADMIN, UserStatus.ACTIVE)).isEqualTo(2);
  }

  private int promoteAfterGate(CountDownLatch gate, long administratorId, long candidateId) throws InterruptedException {
    gate.await();
    try {
      service.changeRole(administratorId, candidateId, Role.ADMIN);
      return 1;
    } catch (IllegalArgumentException rejected) {
      return 0;
    }
  }

  private long create(String prefix, Role role) {
    String email = prefix + "-" + System.nanoTime() + "@example.test";
    AppUser user = users.saveAndFlush(new AppUser(email, email, prefix, "unused-hash", role, UserStatus.ACTIVE));
    return user.getId();
  }
}
