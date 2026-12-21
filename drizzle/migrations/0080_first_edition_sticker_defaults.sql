CREATE SEQUENCE profile_sticker_colour_sequence AS integer MINVALUE 1 MAXVALUE 6 CYCLE;

-- Keep the assignment at the account boundary, regardless of sign-in method.
-- Existing rows and explicit preferences are left untouched.
ALTER TABLE users ALTER COLUMN profile_sticker SET DEFAULT
  jsonb_build_object(
    'colour', (ARRAY['ivory', 'sage', 'blue', 'lavender', 'peach', 'buttermilk'])[nextval('profile_sticker_colour_sequence')::integer],
    'pattern', 'plain'
  );
