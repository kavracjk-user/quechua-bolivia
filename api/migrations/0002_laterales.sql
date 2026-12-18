-- Agrega las fotos laterales a una base ya creada. Ejecutar una sola vez: npm run api:db:migrate
ALTER TABLE product_colors ADD COLUMN side_left TEXT;
ALTER TABLE product_colors ADD COLUMN side_right TEXT;
