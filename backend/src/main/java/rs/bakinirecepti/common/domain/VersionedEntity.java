package rs.bakinirecepti.common.domain;

import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;

@MappedSuperclass
public abstract class VersionedEntity extends BaseEntity {

  @Version
  private Long version;

  public Long getVersion() {
    return version;
  }
}