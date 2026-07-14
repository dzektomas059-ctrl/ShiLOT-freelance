-- Fix: ensure text column has a default to prevent 23502 errors
ALTER TABLE messages ALTER COLUMN text SET DEFAULT '';
