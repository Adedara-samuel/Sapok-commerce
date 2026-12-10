-- AlterTable: demo passes granted by an admin against an uploaded receipt
ALTER TABLE "DemoPass" ADD COLUMN     "method" TEXT NOT NULL DEFAULT 'PAYSTACK',
ADD COLUMN     "receiptUrl" TEXT,
ADD COLUMN     "grantedBy" TEXT,
ADD COLUMN     "note" TEXT;
