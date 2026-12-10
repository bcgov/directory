-- Baseline: the schema the directory's tables will live in.
--
-- The data model is being designed separately. Its tables arrive as new
-- versioned migrations (V1.1.0__..., and so on). Never edit a migration that
-- has run in TEST or PROD: add a new one.
CREATE SCHEMA IF NOT EXISTS directory;
