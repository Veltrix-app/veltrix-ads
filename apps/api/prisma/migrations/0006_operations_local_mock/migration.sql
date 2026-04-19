-- CreateEnum
CREATE TYPE "FinanceProvider" AS ENUM ('LOCAL_MOCK', 'MANUAL');

-- CreateEnum
CREATE TYPE "FinanceEventType" AS ENUM ('ESCROW_FUNDED', 'HOLD_APPLIED', 'DISPUTE_OPENED', 'PAYOUT_RELEASED', 'ESCROW_REFUNDED', 'DISPUTE_UPDATED', 'DISPUTE_RESOLVED');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'INVESTIGATING', 'RESOLVED_RELEASED', 'RESOLVED_REFUNDED');

-- CreateEnum
CREATE TYPE "DisputePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- AlterTable
ALTER TABLE "EscrowHold"
ADD COLUMN "provider" "FinanceProvider" NOT NULL DEFAULT 'LOCAL_MOCK';

-- AlterTable
ALTER TABLE "Payout"
ADD COLUMN "provider" "FinanceProvider" NOT NULL DEFAULT 'LOCAL_MOCK';

-- CreateTable
CREATE TABLE "DisputeCase" (
    "id" TEXT NOT NULL,
    "campaignTargetId" TEXT NOT NULL,
    "openedByUserId" TEXT NOT NULL,
    "resolvedByUserId" TEXT,
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "DisputePriority" NOT NULL DEFAULT 'MEDIUM',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "resolutionNote" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DisputeCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceEvent" (
    "id" TEXT NOT NULL,
    "campaignTargetId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "disputeCaseId" TEXT,
    "provider" "FinanceProvider" NOT NULL DEFAULT 'LOCAL_MOCK',
    "type" "FinanceEventType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "note" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "FinanceEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DisputeCase_campaignTargetId_status_openedAt_idx" ON "DisputeCase"("campaignTargetId", "status", "openedAt");

-- CreateIndex
CREATE INDEX "DisputeCase_openedByUserId_openedAt_idx" ON "DisputeCase"("openedByUserId", "openedAt");

-- CreateIndex
CREATE INDEX "DisputeCase_resolvedByUserId_resolvedAt_idx" ON "DisputeCase"("resolvedByUserId", "resolvedAt");

-- CreateIndex
CREATE INDEX "FinanceEvent_campaignTargetId_occurredAt_idx" ON "FinanceEvent"("campaignTargetId", "occurredAt");

-- CreateIndex
CREATE INDEX "FinanceEvent_actorUserId_occurredAt_idx" ON "FinanceEvent"("actorUserId", "occurredAt");

-- CreateIndex
CREATE INDEX "FinanceEvent_disputeCaseId_occurredAt_idx" ON "FinanceEvent"("disputeCaseId", "occurredAt");

-- AddForeignKey
ALTER TABLE "DisputeCase" ADD CONSTRAINT "DisputeCase_campaignTargetId_fkey" FOREIGN KEY ("campaignTargetId") REFERENCES "CampaignTarget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisputeCase" ADD CONSTRAINT "DisputeCase_openedByUserId_fkey" FOREIGN KEY ("openedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisputeCase" ADD CONSTRAINT "DisputeCase_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceEvent" ADD CONSTRAINT "FinanceEvent_campaignTargetId_fkey" FOREIGN KEY ("campaignTargetId") REFERENCES "CampaignTarget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceEvent" ADD CONSTRAINT "FinanceEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceEvent" ADD CONSTRAINT "FinanceEvent_disputeCaseId_fkey" FOREIGN KEY ("disputeCaseId") REFERENCES "DisputeCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
