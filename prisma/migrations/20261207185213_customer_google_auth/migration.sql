-- AlterEnum
ALTER TYPE "TokenPurpose" ADD VALUE 'GOOGLE_HANDOFF';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "googleSub" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_googleSub_key" ON "Customer"("googleSub");

