package rs.bakinirecepti.recipe.application;

public record UpdateRecipeCommand(Long recipeId, Long version, CreateRecipeCommand content) {
}
