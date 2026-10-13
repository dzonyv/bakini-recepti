-- Category delete and the RESTRICT foreign key check look up recipes by category alone;
-- the existing composite index starts with owner_id and cannot serve that lookup.
CREATE INDEX idx_recipe_category ON recipe (category_id);

-- The recipe delete trigger updates images by recipe_id in every state; the partial
-- unique index only covers ACTIVE rows.
CREATE INDEX idx_recipe_image_recipe ON recipe_image_object (recipe_id);
