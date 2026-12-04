CREATE TABLE editorial_article_paths (
  locale text NOT NULL CHECK (locale IN ('es', 'en')),
  slug text NOT NULL,
  edition_id text NOT NULL,
  PRIMARY KEY (locale, slug)
);
