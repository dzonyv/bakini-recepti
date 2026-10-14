package rs.bakinirecepti.ai.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class AiQuotaTest {
  @Test
  void enforcesPerUserGlobalAndConcurrentLimitsWithoutExternalCalls() {
    AiQuota quota = new AiQuota(2, 3, 1);
    quota.acquire(1L);
    assertThatThrownBy(() -> quota.acquire(2L)).isInstanceOf(AiLimitException.class);
    quota.release();
    quota.acquire(1L);
    quota.release();
    assertThatThrownBy(() -> quota.acquire(1L)).isInstanceOf(AiLimitException.class);
    quota.acquire(2L);
    quota.release();
    assertThatThrownBy(() -> quota.acquire(3L)).isInstanceOf(AiLimitException.class);
  }
}
