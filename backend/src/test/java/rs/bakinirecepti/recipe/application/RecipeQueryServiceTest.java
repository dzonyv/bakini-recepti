package rs.bakinirecepti.recipe.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import rs.bakinirecepti.recipe.api.RecipeMapper;
import rs.bakinirecepti.recipe.api.RecipeSummaryResponse;
import rs.bakinirecepti.recipe.domain.Recipe;
import rs.bakinirecepti.recipe.infrastructure.FavoriteRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeRepository;
import rs.bakinirecepti.recipe.infrastructure.RecipeSearchFilter;

@ExtendWith(MockitoExtension.class)
class RecipeQueryServiceTest {

  @Mock private RecipeRepository recipes;
  @Mock private FavoriteRepository favorites;
  @Mock private RecipeMapper mapper;
  @InjectMocks private RecipeQueryService service;

  private final RecipeSearchFilter noFilters = new RecipeSearchFilter(null, null, null, null, null, null, null);

  @Test
  void batchesUserFavoritesAndMapsPublicSortToPersistenceSort() {
    Recipe first = mock(Recipe.class);
    Recipe second = mock(Recipe.class);
    when(first.getId()).thenReturn(10L);
    when(second.getId()).thenReturn(20L);
    when(recipes.findAll(org.mockito.ArgumentMatchers.<Specification<Recipe>>any(), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(first, second)));
    when(favorites.findFavoriteRecipeIds(7L, List.of(10L, 20L))).thenReturn(Set.of(20L));
    RecipeSummaryResponse firstResponse = mock(RecipeSummaryResponse.class);
    RecipeSummaryResponse secondResponse = mock(RecipeSummaryResponse.class);
    when(mapper.toSummaryResponse(first, false)).thenReturn(firstResponse);
    when(mapper.toSummaryResponse(second, true)).thenReturn(secondResponse);

    var result = service.search(7L, noFilters, 0, 20, "prepTime,desc");

    assertThat(result.content()).containsExactly(firstResponse, secondResponse);
    assertThat(result.sort()).isEqualTo("prepTime,desc;id,asc");
    var pageable = ArgumentCaptor.forClass(Pageable.class);
    verify(recipes).findAll(org.mockito.ArgumentMatchers.<Specification<Recipe>>any(), pageable.capture());
    assertThat(pageable.getValue().getSort().toString()).isEqualTo("prepTimeMinutes: DESC,id: ASC");
    verify(favorites).findFavoriteRecipeIds(7L, List.of(10L, 20L));
  }

  @Test
  void emptyPageDoesNotQueryFavorites() {
    when(recipes.findAll(org.mockito.ArgumentMatchers.<Specification<Recipe>>any(), any(Pageable.class))).thenReturn(Page.empty());

    var result = service.search(7L, noFilters, 0, 20, null);

    assertThat(result.content()).isEmpty();
    assertThat(result.sort()).isEqualTo("createdAt,desc;id,asc");
    verifyNoInteractions(favorites, mapper);
  }

  @ParameterizedTest
  @ValueSource(strings = {"id,asc", "owner.id,asc", "title", "title,sideways", "title,asc,id,asc", "title,asc,", ""})
  void rejectsUnsupportedSortBeforeQueryingPersistence(String sort) {
    assertThatThrownBy(() -> service.search(7L, noFilters, 0, 20, sort))
        .isInstanceOf(InvalidRecipeQueryException.class);
    verifyNoInteractions(recipes, favorites, mapper);
  }

  @Test
  void rejectsInvertedTimeRangeBeforeQueryingPersistence() {
    var filter = new RecipeSearchFilter(null, null, null, 60, 30, null, null);
    assertThatThrownBy(() -> service.search(7L, filter, 0, 20, null))
        .isInstanceOf(InvalidRecipeQueryException.class);
    verifyNoInteractions(recipes, favorites, mapper);
  }

  @Test
  void rejectsOffsetOverflowBeforeQueryingPersistence() {
    assertThatThrownBy(() -> service.search(7L, noFilters, Integer.MAX_VALUE, 100, null))
        .isInstanceOf(InvalidRecipeQueryException.class);
    verifyNoInteractions(recipes, favorites, mapper);
  }
}
