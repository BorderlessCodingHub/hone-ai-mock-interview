import { randomUUID } from "node:crypto";

import prisma from "@/infrastructure/database";
import type {
  CachedContentTranslation,
  ContentTranslationEntry,
  ContentTranslationKey,
  IContentTranslationCache,
} from "@/modules/content-translation/protocols/content-translation-cache";
import type { ContentEntityType } from "@/modules/content-translation/types/translatable-content";
import type { InterviewLocale } from "@/shared";
import { Prisma } from "../../../../prisma/generated/client";

function groupIdsByType(
  keys: ContentTranslationKey[],
): Map<ContentEntityType, string[]> {
  const grouped = new Map<ContentEntityType, string[]>();
  for (const key of keys) {
    const ids = grouped.get(key.entityType) ?? [];
    ids.push(key.entityId);
    grouped.set(key.entityType, ids);
  }
  return grouped;
}

export class ContentTranslationRepository implements IContentTranslationCache {
  async findMany(
    locale: InterviewLocale,
    keys: ContentTranslationKey[],
  ): Promise<CachedContentTranslation[]> {
    if (keys.length === 0) {
      return [];
    }

    const rows = await prisma.contentTranslation.findMany({
      where: {
        locale,
        OR: [...groupIdsByType(keys)].map(([entityType, ids]) => ({
          entityType,
          entityId: { in: ids },
        })),
      },
      select: {
        entityType: true,
        entityId: true,
        sourceHash: true,
        payload: true,
      },
    });

    return rows.map((row) => ({
      entityType: row.entityType as ContentEntityType,
      entityId: row.entityId,
      sourceHash: row.sourceHash,
      payload: row.payload,
    }));
  }

  /**
   * One INSERT … ON CONFLICT DO UPDATE: two requests translating the same
   * record at once both succeed (the later write wins), and a translation of
   * an edited source replaces the stale one.
   */
  async saveMany(
    locale: InterviewLocale,
    entries: ContentTranslationEntry[],
  ): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    const values = entries.map(
      (entry) =>
        Prisma.sql`(${randomUUID()}, ${entry.entityType}, ${entry.entityId}, ${locale}::"InterviewLocale", ${entry.sourceHash}, ${JSON.stringify(entry.payload)}::jsonb, NOW(), NOW())`,
    );

    await prisma.$executeRaw`
      INSERT INTO "content_translations"
        ("id", "entity_type", "entity_id", "locale", "source_hash", "payload", "created_at", "updated_at")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("entity_type", "entity_id", "locale") DO UPDATE SET
        "source_hash" = EXCLUDED."source_hash",
        "payload" = EXCLUDED."payload",
        "updated_at" = NOW()
    `;
  }
}
