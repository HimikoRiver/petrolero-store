-- Repair existing duplicates (and missing defaults) before enforcing uniqueness.
WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "userId" ORDER BY "isDefault" DESC, "createdAt" ASC, "id" ASC
  ) AS position
  FROM "delivery_address"
)
UPDATE "delivery_address" AS address
SET "isDefault" = (ranked.position = 1)
FROM ranked WHERE address."id" = ranked."id";

CREATE UNIQUE INDEX "delivery_address_one_default_per_user"
ON "delivery_address" ("userId") WHERE "isDefault" = TRUE;
