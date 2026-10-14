CREATE TABLE pantry_item (
    user_id BIGINT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
    ingredient_id BIGINT NOT NULL REFERENCES ingredient(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_pantry_item PRIMARY KEY (user_id, ingredient_id)
);

CREATE INDEX idx_pantry_item_ingredient ON pantry_item (ingredient_id);
