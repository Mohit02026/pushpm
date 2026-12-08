-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN     "altText" TEXT,
ADD COLUMN     "brief" JSONB,
ADD COLUMN     "family" TEXT,
ADD COLUMN     "keywords" JSONB,
ADD COLUMN     "title" TEXT;

-- CreateTable
CREATE TABLE "PostingSettings" (
    "id" TEXT NOT NULL,
    "personaId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/New_York',
    "slots" JSONB NOT NULL,
    "brandRules" TEXT NOT NULL DEFAULT '',
    "imageStyle" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PostingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PostingSettings_personaId_key" ON "PostingSettings"("personaId");

-- AddForeignKey
ALTER TABLE "PostingSettings" ADD CONSTRAINT "PostingSettings_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona"("id") ON DELETE CASCADE ON UPDATE CASCADE;
