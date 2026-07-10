-- CreateTable
CREATE TABLE "SocialConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "personaId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "fakeHandle" TEXT NOT NULL,
    "connectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SocialConnection_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "Persona" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SocialConnection_personaId_idx" ON "SocialConnection"("personaId");

-- CreateIndex
CREATE UNIQUE INDEX "SocialConnection_personaId_platform_key" ON "SocialConnection"("personaId", "platform");
