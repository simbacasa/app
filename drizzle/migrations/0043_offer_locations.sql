CREATE TABLE listing_cities (
  id serial PRIMARY KEY,
  provider_id text NOT NULL UNIQUE,
  name text NOT NULL,
  country text NOT NULL,
  lat real NOT NULL,
  lng real NOT NULL
);
CREATE TABLE listing_neighbourhoods (
  id serial PRIMARY KEY,
  city_id integer NOT NULL REFERENCES listing_cities(id),
  name text NOT NULL,
  UNIQUE (city_id, name),
  UNIQUE (city_id, id)
);
ALTER TABLE listings
  ADD COLUMN city_id integer REFERENCES listing_cities(id),
  ADD COLUMN neighbourhood_id integer,
  ADD COLUMN neighbourhood text,
  ADD COLUMN private_address text,
  ADD COLUMN location_is_coarse boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT ck_listings_neighbourhood_city CHECK (neighbourhood_id IS NULL OR city_id IS NOT NULL),
  ADD CONSTRAINT fk_listings_neighbourhood_city FOREIGN KEY (city_id, neighbourhood_id)
    REFERENCES listing_neighbourhoods(city_id, id);