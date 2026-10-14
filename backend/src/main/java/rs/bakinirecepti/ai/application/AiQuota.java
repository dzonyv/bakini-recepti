package rs.bakinirecepti.ai.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!test")
public class AiQuota {
  private final Clock clock = Clock.systemUTC();
  private final int perUserPerHour;
  private final int globalPerDay;
  private final int concurrent;
  private final Map<Long, Window> users = new HashMap<>();
  private Window global;
  private int inFlight;

  public AiQuota(@Value("${ai.limits.per-user-per-hour:5}") int perUserPerHour,
      @Value("${ai.limits.global-per-day:100}") int globalPerDay,
      @Value("${ai.limits.concurrent:2}") int concurrent) {
    if (perUserPerHour < 1 || globalPerDay < 1 || concurrent < 1) throw new IllegalArgumentException("Invalid AI limits.");
    this.perUserPerHour = perUserPerHour;
    this.globalPerDay = globalPerDay;
    this.concurrent = concurrent;
  }

  public synchronized void acquire(Long userId) {
    Instant now = clock.instant();
    users.entrySet().removeIf(entry -> Duration.between(entry.getValue().since, now).toHours() >= 1);
    Window user = users.computeIfAbsent(userId, id -> new Window(now));
    if (global == null || Duration.between(global.since, now).toHours() >= 24) global = new Window(now);
    if (user.count >= perUserPerHour || global.count >= globalPerDay)
      throw new AiLimitException("AI limit je dostignut. Pokušajte kasnije ili nastavite ručni unos.");
    if (inFlight >= concurrent)
      throw new AiLimitException("AI je trenutno zauzet. Pokušajte kasnije ili nastavite ručni unos.");
    user.count++;
    global.count++;
    inFlight++;
  }

  public synchronized void release() { inFlight--; }

  private static class Window {
    final Instant since;
    int count;
    Window(Instant since) { this.since = since; }
  }
}
