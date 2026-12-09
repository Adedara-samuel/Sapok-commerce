-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whatsappPhone" TEXT;

-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "whatsappUpdates" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "WhatsappOptOut" (
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsappOptOut_pkey" PRIMARY KEY ("phone")
);

-- CreateIndex
CREATE INDEX "Notification_providerRef_idx" ON "Notification"("providerRef");

