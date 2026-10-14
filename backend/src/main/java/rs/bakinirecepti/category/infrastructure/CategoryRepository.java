package rs.bakinirecepti.category.infrastructure;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import rs.bakinirecepti.category.domain.Category;

public interface CategoryRepository extends JpaRepository<Category, Long> {

  List<Category> findByActiveTrueOrderByDisplayOrderAscNameAsc();

  Optional<Category> findBySlug(String slug);
  boolean existsBySlugAndIdNot(String slug, Long id);
}
