"use client";
import { useState, useCallback, useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import AdminNavigation from "./AdminNavigation";
import ProductEditor from "./components/ProductEditor";
import ProductTable from "./components/ProductTable";
import { adminApi as api } from "./lib/client";
import { empty, type Product, type ActiveEditor } from "./data/productEditor";

import { CATALOG_PRODUCTS } from "@/features/catalog/data/catalogData";
import "./management.css";
import "./admin.css";

const sampleProducts: Product[] = CATALOG_PRODUCTS.slice(0, 3).map(p => ({
  id: p.id, title: p.title, slug: p.slug, sku: p.sku,
  category: p.category, description: p.description, packaging: p.packaging,
  image: p.image, galleryImages: [], priceKopecks: p.priceKopecks,
  stockQuantity: p.stockQuantity, published: p.published,
  viscosity: p.viscosity ?? null, volumeLiters: p.volumeLiters ?? null,
  acea: p.acea, api: p.api, approvals: p.approvals, ilsac: p.ilsac,
  createdAt: p.createdAt, updatedAt: p.createdAt, archivedAt: null,
}));

export default function AdminProducts({ preview = false }: { preview?: boolean }) {
  const [products, setProducts] = useState<Product[]>(preview ? sampleProducts : []);
  const [loading, setLoading] = useState(!preview);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "published" | "draft">("all");
  const [editor, setEditor] = useState<ActiveEditor | null>(null);

  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [serverStats, setServerStats] = useState({all:0,published:0,draft:0,out:0});
  const requestState = useRef({id:0});
  const reload = useCallback(async () => {
    if (preview) { setLoading(false); return; }
    const currentRequest = ++requestState.current.id;
    setError(""); setLoading(true);
    try {
      const result = await api<{products: Product[]; pages:number; page:number; stats:typeof serverStats}>("/api/admin/products?" + new URLSearchParams({page:String(page),q:search,status}));
      if(currentRequest !== requestState.current.id) return;
      setProducts(result.products); setPages(result.pages); setPage(result.page); setServerStats(result.stats);
    } catch (err) {
      if(currentRequest === requestState.current.id) setError(err instanceof Error ? err.message : "Не удалось получить товары.");
    } finally {
      if(currentRequest === requestState.current.id) setLoading(false);
    }
  }, [preview, page, search, status]);

  useEffect(() => {
    const state = requestState.current;
    const timer = setTimeout(() => { void reload(); }, 180);
    return () => { clearTimeout(timer); state.id++; };
  }, [reload]);

  const stats = preview ? { all: products.length, published: products.filter(p=>p.published).length, draft: products.filter(p=>!p.published).length, out: products.filter(p=>!p.stockQuantity).length } : serverStats;
  const filtered = !preview ? products : products.filter(p => (status === "all" || p.published === (status === "published")) && [p.title,p.sku,p.slug].join(" ").toLowerCase().includes(search.toLowerCase()));
  const startNew = () => {
    setError(""); setNotice("");
    setEditor({ id: null, draft: { ...empty, galleryImages: [], acea: [], api: [], approvals: [], ilsac: [] } });
  };
  const startEdit = (product: Product) => {
    setError(""); setNotice("");
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, archivedAt: _archivedAt, ...draft } = product;
    void _id; void _createdAt; void _updatedAt; void _archivedAt;
    setEditor({ id: product.id, draft });
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor || pending) return;
    setPending(true); setError(""); setNotice("");
    try {
      if (preview) {
        const now = new Date().toISOString();
        const product: Product = {
          ...editor.draft, id: editor.id ?? "preview-" + crypto.randomUUID(),
          createdAt: products.find(p => p.id === editor.id)?.createdAt ?? now,
          updatedAt: now, archivedAt: null,
        };
        setProducts(current => editor.id
          ? current.map(p => p.id === editor.id ? product : p)
          : [product, ...current]);
        setNotice("");
        setEditor(null);
        return;
      }
      const path = editor.id
        ? "/api/admin/products/" + encodeURIComponent(editor.id)
        : "/api/admin/products";
      const result = await api<{product: Product}>(path, {
        method: editor.id ? "PUT" : "POST",
        body: JSON.stringify(editor.draft),
      });
      setNotice("Карточка «" + (result.product as Product).title + "» сохранена.");
      setEditor(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить товар.");
    } finally {
      setPending(false);
    }
  };

  const archive = async (product: Product) => {
    if (pending || !window.confirm("Убрать «" + product.title + "» из каталога и архива? История заказов останется доступной.")) return;
    setPending(true); setError(""); setNotice("");
    try {
      if (preview) {
        setProducts(current => current.filter(item => item.id !== product.id));
        setNotice("");
        setEditor(null);
        return;
      }
      await api("/api/admin/products/" + encodeURIComponent(product.id), { method: "DELETE" });
      setNotice("Товар перенесён в архив.");
      setEditor(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось архивировать товар.");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="pt-admin">
      <div className="pt-admin__layout">
        <nav className="pt-admin__breadcrumbs">
          <Link href="/">Petrolero</Link><span>/</span><span>Администрирование</span>
        </nav>
        <AdminNavigation active="products" preview={preview} />
        <header className="pt-admin__header">
          <div>
            <span className="pt-admin__kicker">PETROLERO / ПАНЕЛЬ УПРАВЛЕНИЯ</span>
            <h1>Управление товарами<span>.</span></h1>
            <p>Добавление и редактирование продукции, контроль остатков и публикация в каталоге.</p>
          </div>
          <GoldShimmerButton type="button" onClick={startNew}>+ Новый товар</GoldShimmerButton>
        </header>

        <div className="pt-admin__stats">
          <div><span>ВСЕ ТОВАРЫ</span><strong>{stats.all}</strong></div>
          <div><span>ОПУБЛИКОВАНО</span><strong>{stats.published}</strong></div>
          <div><span>ЧЕРНОВИКИ</span><strong>{stats.draft}</strong></div>
          <div><span>НЕТ В НАЛИЧИИ</span><strong>{stats.out}</strong></div>
        </div>

        <div className="pt-admin__toolbar">
          <label>
            <span className="pt-admin__sr-only">Поиск товара</span>
            <input type="search" value={search} onChange={event => {setSearch(event.target.value); setPage(1);}}
              placeholder="Поиск по названию, артикулу или адресу…" />
          </label>
          <div className="pt-admin__tabs" role="group" aria-label="Фильтр по статусу">
            {([["all","Все"],["published","Опубликованные"],["draft","Черновики"]] as const).map(([key,label]) => (
              <button type="button" key={key} aria-pressed={status === key}
                onClick={() => {setStatus(key);setPage(1);}}>{label}</button>
            ))}
          </div>
        </div>

        {notice && <div className="pt-admin__message" role="status">{notice}</div>}
        {error && <div className="pt-admin__message pt-admin__message--error" role="alert">{error}</div>}

        {loading ? (
          <p className="pt-admin__placeholder" role="status">Загрузка товаров…</p>
        ) : filtered.length ? (
          <ProductTable products={filtered} pending={pending} startEdit={startEdit} archive={archive} />
        ) : (
          <div className="pt-admin__empty">
            <h2>{products.length ? "По запросу ничего не найдено" : "Здесь появятся ваши товары"}</h2>
            <p>{products.length ? "Попробуйте изменить фильтры." : "Создайте первый товар. Пока вы не опубликуете его, он не появится в магазине."}</p>
            {!products.length && <button type="button" onClick={startNew}>Создать карточку товара</button>}
          </div>
        )}

      </div>

      {!preview && <nav className="pt-manage__pagination" aria-label="Страницы товаров">
        <button disabled={loading || page <= 1} onClick={()=>setPage(p=>p-1)}>Назад</button>
        <span>Страница {page} из {pages}</span>
        <button disabled={loading || page >= pages} onClick={()=>setPage(p=>p+1)}>Вперёд</button>
      </nav>}
      {editor && <ProductEditor editor={editor} setEditor={setEditor} pending={pending} error={error} save={save} />}
    </main>
  );
}
