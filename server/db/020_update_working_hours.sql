BEGIN;

UPDATE hospital_settings
SET value = 'Mon–Sun 8:00–17:00 · Emergency 24/7', updated_at = now()
WHERE key = 'working_hours';

COMMIT;
