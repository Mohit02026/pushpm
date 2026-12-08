-- AlterTable
ALTER TABLE "PostingSettings" ADD COLUMN     "allowCallToAction" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allowServiceMentions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "alwaysHashtags" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "bannedWords" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "brandContext" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "imageAvoid" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "palette" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "sceneLibrary" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "spelling" TEXT NOT NULL DEFAULT 'en-US',
ADD COLUMN     "visualAnchors" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "voiceExamples" TEXT NOT NULL DEFAULT '';
