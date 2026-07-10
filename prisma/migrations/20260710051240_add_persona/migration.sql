-- CreateTable
CREATE TABLE "Persona" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "contextSummary" TEXT NOT NULL,
    "userProfile" TEXT NOT NULL,
    "keyTraits" JSONB NOT NULL,
    "primaryInterests" JSONB NOT NULL,
    "professionalSkills" JSONB NOT NULL,
    "personalInterests" JSONB NOT NULL,
    "learningAreas" JSONB NOT NULL,
    "contentTopics" JSONB NOT NULL,
    "contentFormats" JSONB NOT NULL,
    "generationGuidelines" JSONB NOT NULL,
    "preferredTone" TEXT NOT NULL,
    "detailLevel" TEXT NOT NULL,
    "formalityLevel" TEXT NOT NULL,
    "contentComplexity" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Persona_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Persona_userId_idx" ON "Persona"("userId");
