UPDATE "wash_jobs" AS w
SET
  "owner_expected_cut" = w."charged_amount" - COALESCE(s.total, 0),
  "updated_at" = NOW()
FROM (
  SELECT
    j.id,
    COALESCE(SUM(ww.share_amount), 0) AS total
  FROM "wash_jobs" AS j
  LEFT JOIN "wash_workers" AS ww ON ww.wash_job_id = j.id
  GROUP BY j.id
) AS s
WHERE s.id = w.id
  AND w."owner_expected_cut" IS DISTINCT FROM (w."charged_amount" - COALESCE(s.total, 0));
