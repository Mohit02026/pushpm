-- CreateTable
CREATE TABLE "ImageFingerprint" (
    "id" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "family" TEXT,
    "concept" TEXT,
    "keywords" JSONB,
    "caption" TEXT,
    "platform" TEXT,
    "label" TEXT,
    "usedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImageFingerprint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImageFingerprint_personaId_usedAt_idx" ON "ImageFingerprint"("personaId", "usedAt");

-- AddForeignKey
ALTER TABLE "ImageFingerprint" ADD CONSTRAINT "ImageFingerprint_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona"("id") ON DELETE CASCADE ON UPDATE CASCADE;
