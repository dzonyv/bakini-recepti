-- Demo content is owned by a disabled account: it is visible to signed-in users
-- but cannot be edited or deleted through an interactive account.
INSERT INTO app_user (email, normalized_email, display_name, password_hash, role, status)
VALUES ('demo-recipes@bakini-recepti.invalid', 'demo-recipes@bakini-recepti.invalid',
        'Bakina kuhinja', '!no-login', 'USER', 'DISABLED')
ON CONFLICT (normalized_email) DO NOTHING;

INSERT INTO recipe (owner_id, category_id, title, description, prep_time_minutes,
                    servings, difficulty, image_url)
SELECT author.id, category.id, sample.title, sample.description, sample.minutes,
       sample.servings, sample.difficulty, sample.image_url
FROM (VALUES
    ('Prebranac iz rerne', 'glavno-jelo',
     'Zapečeni pasulj sa obiljem crnog luka i alevom paprikom.', 150, 6, 'EASY',
     '/api/v1/demo-images/prebranac'),
    ('Pita sa jabukama i cimetom', 'deserti',
     'Hrskave kore sa sočnim jabukama, cimetom i malo šećera.', 65, 8, 'EASY',
     '/api/v1/demo-images/pita-sa-jabukama'),
    ('Punjene paprike u paradajz sosu', 'glavno-jelo',
     'Paprika punjena mesom i pirinčem, kuvana u domaćem paradajz sosu.', 100, 6, 'MEDIUM',
     '/api/v1/demo-images/punjene-paprike')
) AS sample(title, category_slug, description, minutes, servings, difficulty, image_url)
JOIN app_user author ON author.normalized_email = 'demo-recipes@bakini-recepti.invalid'
JOIN category ON category.slug = sample.category_slug
WHERE NOT EXISTS (SELECT 1 FROM recipe existing
                  WHERE existing.owner_id = author.id AND existing.title = sample.title);

INSERT INTO recipe_step (recipe_id, position, instruction)
SELECT recipe.id, step.position, step.instruction
FROM (VALUES
    ('Prebranac iz rerne', 1, 'Pasulj potopite preko noći, prospite vodu i skuvajte ga u svežoj vodi dok ne omekša. Sačuvajte malo vode od kuvanja.'),
    ('Prebranac iz rerne', 2, 'Crni luk isecite na rebarca i polako pržite na ulju dok ne postane mekan i zlatan. Dodajte alevu papriku, so i biber.'),
    ('Prebranac iz rerne', 3, 'U vatrostalnu posudu ređajte pasulj i luk. Dodajte lovor i toliko vode od kuvanja da pasulj bude vlažan.'),
    ('Prebranac iz rerne', 4, 'Pecite oko 45 minuta na 200 °C, dok površina ne porumeni. Poslužite toplo.'),
    ('Pita sa jabukama i cimetom', 1, 'Jabuke oljuštite, krupno izrendajte i pomešajte sa šećerom i cimetom.'),
    ('Pita sa jabukama i cimetom', 2, 'Svaku koru blago premažite uljem, rasporedite fil od jabuka i uvijte u rolat.'),
    ('Pita sa jabukama i cimetom', 3, 'Rolajte poređajte u podmazan pleh i premažite preostalim uljem.'),
    ('Pita sa jabukama i cimetom', 4, 'Pecite 35–40 minuta na 190 °C, dok pita ne porumeni. Ohladite pre sečenja.'),
    ('Punjene paprike u paradajz sosu', 1, 'Paprikama odsecite vrhove i uklonite semenke. Pirinač operite, a crni luk sitno iseckajte.'),
    ('Punjene paprike u paradajz sosu', 2, 'Na malo ulja omekšajte luk, pa pomešajte sa mlevenim mesom, pirinčem, solju i biberom.'),
    ('Punjene paprike u paradajz sosu', 3, 'Napunite paprike do tri četvrtine i složite ih uspravno u šerpu. Dodajte usitnjen paradajz i vodu.'),
    ('Punjene paprike u paradajz sosu', 4, 'Kuvajte poklopljeno na tihoj vatri oko 70 minuta, dok pirinač i meso ne budu sasvim kuvani.')
) AS step(title, position, instruction)
JOIN app_user author ON author.normalized_email = 'demo-recipes@bakini-recepti.invalid'
JOIN recipe ON recipe.owner_id = author.id AND recipe.title = step.title
ON CONFLICT (recipe_id, position) DO NOTHING;

INSERT INTO recipe_ingredient (recipe_id, ingredient_id, position, quantity, unit)
SELECT recipe.id, ingredient.id, line.position, line.quantity, line.unit
FROM (VALUES
    ('Prebranac iz rerne', 1, 'pasulj', 500.000, 'g'),
    ('Prebranac iz rerne', 2, 'crni-luk', 600.000, 'g'),
    ('Prebranac iz rerne', 3, 'ulje', 80.000, 'ml'),
    ('Prebranac iz rerne', 4, 'aleva-paprika', 2.000, 'kašičice'),
    ('Prebranac iz rerne', 5, 'lovorov-list', 2.000, 'lista'),
    ('Prebranac iz rerne', 6, 'so', 1.000, 'kašičica'),
    ('Prebranac iz rerne', 7, 'biber', 0.500, 'kašičice'),
    ('Prebranac iz rerne', 8, 'voda', 1.000, 'l'),
    ('Pita sa jabukama i cimetom', 1, 'kore-za-pitu', 500.000, 'g'),
    ('Pita sa jabukama i cimetom', 2, 'jabuke', 1000.000, 'g'),
    ('Pita sa jabukama i cimetom', 3, 'secer', 120.000, 'g'),
    ('Pita sa jabukama i cimetom', 4, 'cimet', 2.000, 'kašičice'),
    ('Pita sa jabukama i cimetom', 5, 'ulje', 80.000, 'ml'),
    ('Punjene paprike u paradajz sosu', 1, 'paprika', 8.000, 'komada'),
    ('Punjene paprike u paradajz sosu', 2, 'mleveno-meso', 500.000, 'g'),
    ('Punjene paprike u paradajz sosu', 3, 'pirinac', 150.000, 'g'),
    ('Punjene paprike u paradajz sosu', 4, 'crni-luk', 1.000, 'glavica'),
    ('Punjene paprike u paradajz sosu', 5, 'paradajz', 500.000, 'g'),
    ('Punjene paprike u paradajz sosu', 6, 'ulje', 40.000, 'ml'),
    ('Punjene paprike u paradajz sosu', 7, 'so', 1.000, 'kašičica'),
    ('Punjene paprike u paradajz sosu', 8, 'biber', 0.500, 'kašičice'),
    ('Punjene paprike u paradajz sosu', 9, 'voda', 500.000, 'ml')
) AS line(title, position, ingredient_key, quantity, unit)
JOIN app_user author ON author.normalized_email = 'demo-recipes@bakini-recepti.invalid'
JOIN recipe ON recipe.owner_id = author.id AND recipe.title = line.title
JOIN ingredient ON ingredient.normalized_name = line.ingredient_key
ON CONFLICT (recipe_id, position) DO NOTHING;
