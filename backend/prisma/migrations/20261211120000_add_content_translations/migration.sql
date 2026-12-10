-- Cache of AI-generated content translated into the UI locale (X-Hone-Locale).
-- Polymorphic (entity_type + entity_id), so no foreign key: rows of deleted
-- records are simply never read again. source_hash invalidates a translation
-- when the source text changes.

-- CreateTable
CREATE TABLE "content_translations" (
    "id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "locale" "InterviewLocale" NOT NULL,
    "source_hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_translations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "content_translations_entity_type_entity_id_locale_key" ON "content_translations"("entity_type", "entity_id", "locale");
