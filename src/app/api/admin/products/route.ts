import { randomUUID } from "node:crypto";
import { adminError, adminIdentity } from "@/lib/admin-auth";
import { isTrustedWrite, jsonError, readJsonLimited } from "@/lib/account-api";
import { getPrisma } from "@/lib/prisma";
import { parseProduct } from "@/lib/product-validation";
import { searchParamsForAdmin } from "@/lib/admin-management";

const noCache = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const admin = await adminIdentity(request.headers);
  if (!admin.userId) return adminError(admin.status);
  const { page: requestedPage, q, params } = searchParamsForAdmin(request);
  const status = params.get("status");
  const where = {
    archivedAt: null,
    ...(status === "published" ? { published: true } : status === "draft" ? { published: false } : {}),
    ...(q ? { OR: ["title", "sku", "slug"].map(key => ({ [key]: { contains: q, mode: "insensitive" as const } })) } : {}),
  };
  const result = await getPrisma().$transaction(async tx => {
    const [total, all, published, out] = await Promise.all([
      tx.product.count({ where }),
      tx.product.count({ where: { archivedAt: null } }),
      tx.product.count({ where: { archivedAt: null, published: true } }),
      tx.product.count({ where: { archivedAt: null, stockQuantity: 0 } }),
    ]);
    const pages = Math.max(1, Math.ceil(total / 30));
    const page = Math.min(requestedPage, pages);
    const products = await tx.product.findMany({
      where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * 30, take: 30,
    });
    return { products, page, pages, total, stats: { all, published, draft: all - published, out } };
  }, {
    isolationLevel: "RepeatableRead",
  });
  return Response.json(result, { headers: noCache });
}

export async function POST(request: Request) {
  const admin = await adminIdentity(request.headers);
  if (!admin.userId) return adminError(admin.status);
  if (!isTrustedWrite(request)) return jsonError("Недопустимый источник запроса.", 403);

  let body: unknown;
  try { body = await readJsonLimited(request); } catch { return jsonError("Некорректные данные.", 400); }
  const parsed = parseProduct(body);
  if (!parsed.data) return jsonError(parsed.error || "Ошибка проверки карточки.", 400);

  const db = getPrisma();
  const duplicates = await db.product.findFirst({
    where: { OR: [{ sku: parsed.data.sku }, { slug: parsed.data.slug }] },
    select: { id: true },
  });
  if (duplicates) return jsonError("Такой артикул или адрес товара уже существует.", 409);

  try {
    const product = await db.product.create({
      data: { id: randomUUID(), ...parsed.data },
    });
    return Response.json({ product }, { status: 201, headers: noCache });
  } catch {
    return jsonError("Не удалось создать товар. Проверьте уникальность артикула и slug.", 409);
  }
}
