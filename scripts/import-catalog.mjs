import { randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import pg from "pg";
import { parseProduct } from "../src/lib/product-validation.ts";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PRODUCTS = 1_000;
const allowedFields = new Set([
  "title", "slug", "sku", "category", "description", "packaging",
  "image", "galleryImages", "priceKopecks", "stockQuantity", "viscosity",
  "volumeLiters", "acea", "api", "approvals", "ilsac",
]);

async function readImportFile(path) {
  const file = await open(path, "r");
  try {
    const stats = await file.stat();
    const { size } = stats;
    if (!stats.isFile() || size > MAX_BYTES) throw new Error("Нужен обычный JSON-файл размером до 5 МБ.");
    const buffer = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, null);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset > size) throw new Error("Файл изменился во время чтения. Повторите проверку.");
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, offset)));
    } catch {
      throw new Error("Не удалось прочитать JSON. Проверьте формат и кодировку UTF-8.");
    }
  } finally {
    await file.close();
  }
}

function validateImport(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_PRODUCTS) {
    throw new Error("Нужен JSON-массив из 1–1000 карточек.");
  }
  const skus = new Set();
  const slugs = new Set();
  return raw.map((entry, i) => {
    const row = i + 1;
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        Object.keys(entry).some(field => !allowedFields.has(field))) {
      throw new Error("Карточка " + row + ": неверный формат или неизвестное поле.");
    }
    const result = parseProduct({
      image: null, galleryImages: [], priceKopecks: null, stockQuantity: 0,
      volumeLiters: null, acea: [], api: [], approvals: [], ilsac: [],
      ...entry,
      published: false,
    });
    if (!result.data) throw new Error("Карточка " + row + ": " + result.error);
    const item = result.data;
    if (skus.has(item.sku) || slugs.has(item.slug)) {
      throw new Error("Карточка " + row + ": повторяется артикул или slug в файле.");
    }
    skus.add(item.sku);
    slugs.add(item.slug);
    return item;
  });
}

async function insertDrafts(items) {
  if (!process.env.DATABASE_URL) throw new Error("Для записи настройте DATABASE_URL.");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
  });
  let began = false;
  try {
    await client.connect();
    await client.query("BEGIN");
    began = true;
    for (const [i, item] of items.entries()) {
      try {
        await client.query(
          `INSERT INTO "product"
            ("id", "slug", "sku", "title", "category", "description", "packaging",
             "image", "galleryImages", "priceKopecks", "stockQuantity", "published",
             "viscosity", "volumeLiters", "acea", "api", "approvals", "ilsac")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE,$12,$13,$14,$15,$16,$17)`,
          [randomUUID(), item.slug, item.sku, item.title, item.category, item.description,
            item.packaging, item.image, item.galleryImages, item.priceKopecks, item.stockQuantity,
            item.viscosity, item.volumeLiters, item.acea, item.api, item.approvals, item.ilsac],
        );
      } catch (error) {
        if (error?.code === "23505") {
          throw new ImportConflict("Карточка " + (i + 1) + ": артикул или slug уже есть в базе. Пакет не записан.");
        }
        throw error;
      }
    }
    await client.query("COMMIT");
    began = false;
  } catch (error) {
    if (began) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof ImportConflict) throw error;
    throw new Error("Не удалось подтвердить импорт в PostgreSQL. Проверьте подключение и миграции, затем статус черновиков в админке.");
  } finally {
    await client.end().catch(() => {});
  }
}

class ImportConflict extends Error {}

try {
  const [file, option, ...extra] = process.argv.slice(2);
  if (!file || file.startsWith("--") || extra.length || (option && option !== "--apply")) {
    throw new Error("Использование: node scripts/import-catalog.mjs <файл.json> [--apply]");
  }
  const items = validateImport(await readImportFile(file));
  if (option === "--apply") {
    await insertDrafts(items);
    console.log("Создано черновиков:", items.length, "Опубликовано: 0.");
  } else {
    console.log("Файл проверен. Карточек:", items.length, "Изменений в базе нет.");
    const incomplete = items.filter(item => !item.image || !item.priceKopecks).length;
    if (incomplete) console.log("Карточек без основной фотографии или положительной цены:", incomplete);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Ошибка импорта.");
  process.exitCode = 1;
}
