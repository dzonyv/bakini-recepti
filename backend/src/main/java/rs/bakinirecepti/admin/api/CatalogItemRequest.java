package rs.bakinirecepti.admin.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CatalogItemRequest(@NotBlank @Size(max = 100) String name, Integer displayOrder) {
}
