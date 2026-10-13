CREATE TABLE recipe_image_object (
    storage_key VARCHAR(120) PRIMARY KEY,
    recipe_id BIGINT REFERENCES recipe(id) ON DELETE SET NULL,
    state VARCHAR(20) NOT NULL,
    content_type VARCHAR(40) NOT NULL,
    byte_size INTEGER NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_image_state CHECK (state IN ('PENDING', 'ACTIVE', 'DELETE_PENDING')),
    CONSTRAINT chk_image_dimensions CHECK (width > 0 AND height > 0 AND byte_size > 0)
);

CREATE UNIQUE INDEX uq_recipe_active_image ON recipe_image_object(recipe_id) WHERE state = 'ACTIVE';
CREATE INDEX idx_recipe_image_cleanup ON recipe_image_object(state, created_at);

CREATE FUNCTION mark_recipe_images_for_cleanup() RETURNS trigger AS $$
BEGIN
    UPDATE recipe_image_object SET state = 'DELETE_PENDING', recipe_id = NULL WHERE recipe_id = OLD.id;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_recipe_images_cleanup BEFORE DELETE ON recipe
FOR EACH ROW EXECUTE FUNCTION mark_recipe_images_for_cleanup();
