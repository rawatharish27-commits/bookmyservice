-- AlterTable
ALTER TABLE "User" ADD COLUMN     "starter" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Settlement" ADD COLUMN     "verifiedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Sale" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "paise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "city" TEXT,
    "url" TEXT,
    "starts" TIMESTAMP(3),
    "ends" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sale_reference_key" ON "Sale"("reference");

-- CreateIndex
CREATE INDEX "Sale_ownerId_status_ends_idx" ON "Sale"("ownerId", "status", "ends");

-- CreateIndex
CREATE INDEX "Sale_kind_status_ends_idx" ON "Sale"("kind", "status", "ends");

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Sale" ADD CONSTRAINT "sale_positive" CHECK ("paise" > 0);
CREATE UNIQUE INDEX "sale_pending" ON "Sale" ("ownerId", (CASE WHEN "kind" IN ('FEATURED','DAY','WEEK','FESTIVAL') THEN 'boost' ELSE 'plan' END)) WHERE "status"='SUBMITTED';
UPDATE "LegalPage" SET "content"='Existing providers keep their ₹149 monthly limit. New Starter accounts get their first five distinct customers free once, then ₹10 per unique completed customer per IST month, capped at ₹199. Growth ₹149 and Business ₹399 cover 30 days after verification. No automatic renewal. Prior balances remain due. Pay usage fees by the seventh of the following month.' WHERE "pageType"='PROVIDER' AND "content" LIKE '₹10 per distinct customer with a confirmed completion%';
