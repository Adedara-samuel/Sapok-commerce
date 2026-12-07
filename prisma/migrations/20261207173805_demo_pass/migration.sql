-- CreateTable
CREATE TABLE "DemoPass" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "tokenHash" TEXT NOT NULL,
    "accessDays" INTEGER NOT NULL,
    "paidAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemoPass_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DemoPass_reference_key" ON "DemoPass"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "DemoPass_tokenHash_key" ON "DemoPass"("tokenHash");

-- CreateIndex
CREATE INDEX "DemoPass_email_idx" ON "DemoPass"("email");

-- CreateIndex
CREATE INDEX "DemoPass_status_createdAt_idx" ON "DemoPass"("status", "createdAt");
