"use client";
import { useRef, type Dispatch, type SetStateAction, type FormEvent } from "react";
import ProductImage from "@/components/ui/ProductImage";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import useDialog from "@/hooks/useDialog";
import type { ProductInput } from "@/lib/product-validation";
import { CATEGORIES, PACKAGING, slugify, type ActiveEditor } from "../data/productEditor";

type Props = { editor: ActiveEditor; setEditor: Dispatch<SetStateAction<ActiveEditor | null>>; pending: boolean; error: string; save: (event: FormEvent<HTMLFormElement>) => Promise<void> };
export default function ProductEditor({ editor, setEditor, pending, error, save }: Props) {
  const dialogRef = useRef<HTMLElement>(null);
  useDialog(dialogRef, () => { if (!pending) setEditor(null); });
  const set = <K extends keyof ProductInput>(field: K, value: ProductInput[K]) =>
    setEditor(current => current && ({ ...current, draft: { ...current.draft, [field]: value } }));
  return (
        <div className="pt-admin__overlay" onPointerDown={e => {
          if (e.target === e.currentTarget && !pending) setEditor(null);
        }}>
          <aside ref={dialogRef} className="pt-admin__editor" role="dialog" aria-modal="true" aria-labelledby="pt-admin-editor-title">
            <header className="pt-admin__editor-head">
              <div>
                <span className="pt-admin__kicker">УПРАВЛЕНИЕ КАТАЛОГОМ</span>
                <h2 id="pt-admin-editor-title">{editor.id ? "Редактирование товара" : "Новый товар"}</h2>
              </div>
              <button type="button" aria-label="Закрыть" onClick={() => setEditor(null)} disabled={pending}>×</button>
            </header>
            <form className="pt-admin__form" onSubmit={e => void save(e)}>
              <fieldset disabled={pending}>
                <div className="pt-admin__form-section">
                  <h3>Основная информация</h3>
                  <div className="pt-admin__form-grid">
                    <label className="pt-admin__wide">
                      <span>Название товара *</span>
                      <input required minLength={3} maxLength={180} value={editor.draft.title}
                        placeholder="PETROLERO FUSION 5W-30" onChange={e => {
                          const title=e.target.value;
                          setEditor(current => current ? ({
                            ...current, draft: { ...current.draft, title,
                              slug: current.draft.slug === slugify(current.draft.title)
                                ? slugify(title) : current.draft.slug },
                          }) : current);
                        }}/>
                    </label>
                    <label><span>Артикул (SKU) *</span>
                      <input required maxLength={80} value={editor.draft.sku} placeholder="PT-530-4L"
                        onChange={e => set("sku", e.target.value.toUpperCase())}/>
                    </label>
                    <label><span>Ссылка / slug *</span>
                      <input required maxLength={120} value={editor.draft.slug} placeholder="petrolero-fusion-5w30"
                        onChange={e => set("slug", slugify(e.target.value))}/>
                    </label>
                    <label><span>Категория *</span>
                      <select value={editor.draft.category} onChange={e => set("category", e.target.value as ProductInput["category"])}>
                        {CATEGORIES.map(c=><option key={c.value} value={c.value}>{c.title}</option>)}
                      </select>
                    </label>
                    <label><span>Тип упаковки *</span>
                      <select value={editor.draft.packaging} onChange={e => set("packaging", e.target.value as ProductInput["packaging"])}>
                        {PACKAGING.map(c=><option key={c.value} value={c.value}>{c.title}</option>)}
                      </select>
                    </label>
                    <label className="pt-admin__wide"><span>Описание *</span>
                      <textarea required minLength={10} maxLength={3000} rows={4}
                        value={editor.draft.description} onChange={e => set("description", e.target.value)}
                        placeholder="Описание масла, его назначение и особенности…"/>
                    </label>
                  </div>
                </div>

                <div className="pt-admin__form-section">
                  <h3>Стоимость и наличие</h3>
                  <div className="pt-admin__form-grid">
                    <label><span>Цена, ₽</span>
                      <input type="number" min={0} max={10000000} step=".01" inputMode="decimal"
                        value={editor.draft.priceKopecks === null ? "" : editor.draft.priceKopecks/100}
                        placeholder="Не указана"
                        onChange={e => set("priceKopecks", e.target.value === "" ? null : Math.round(Number(e.target.value)*100))}/>
                    </label>
                    <label><span>Остаток, шт. *</span>
                      <input type="number" min={0} max={1000000} step={1} required
                        value={editor.draft.stockQuantity}
                        onChange={e => set("stockQuantity", Number(e.target.value))}/>
                    </label>
                  </div>
                </div>

                <div className="pt-admin__form-section">
                  <h3>Изображения</h3>
                  <p className="pt-admin__help">Укажите HTTPS-ссылку на изображение или путь к файлу из папки public (например, /catalog/products/oils/canister.webp). Загрузка файлов с компьютера потребует подключения облачного хранилища.</p>
                  <div className="pt-admin__image-row">
                    <div className="pt-admin__preview">
                      {editor.draft.image ? <ProductImage src={editor.draft.image} alt="Предпросмотр товара" fill unoptimized sizes="140px"/> : <span>ФОТО ТОВАРА</span>}
                    </div>
                    <label><span>Главное изображение *</span>
                      <input value={editor.draft.image ?? ""} placeholder="/catalog/products/..."
                        onChange={e => set("image", e.target.value || null)}/>
                    </label>
                  </div>
                  <label><span>Дополнительные изображения</span>
                    <textarea rows={3} value={editor.draft.galleryImages.join("\n")}
                      onChange={e => set("galleryImages",e.target.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean))}
                      placeholder="Одна ссылка в каждой строке, до 10 изображений"/>
                  </label>
                </div>

                <div className="pt-admin__form-section">
                  <h3>Характеристики</h3>
                  <div className="pt-admin__form-grid">
                    <label><span>Вязкость</span>
                      <input value={editor.draft.viscosity ?? ""} maxLength={50} placeholder="5W-30"
                        onChange={e => set("viscosity",e.target.value || null)}/>
                    </label>
                    <label><span>Объём, л</span>
                      <input type="number" min={0.01} max={100000} step="any" value={editor.draft.volumeLiters ?? ""}
                        placeholder="4" onChange={e => set("volumeLiters",e.target.value === "" ? null : Number(e.target.value))}/>
                    </label>
                    {(["acea","api","approvals","ilsac"] as const).map(key=>(
                      <label key={key}><span>{key === "approvals" ? "Допуски" : key.toUpperCase()} · через запятую</span>
                        <textarea rows={2} value={editor.draft[key].join(", ")}
                          onChange={e => set(key,e.target.value.split(",").map(x=>x.trim()).filter(Boolean))}/>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="pt-admin__publication">
                  <label>
                    <input type="checkbox" checked={editor.draft.published}
                      onChange={e => set("published", e.target.checked)}/>
                    <span><strong>Опубликовать в каталоге</strong>
                      <small>Черновик не виден покупателям. Для публикации требуются цена и главное изображение.</small>
                    </span>
                  </label>
                </div>
              </fieldset>
              {error && <p className="pt-admin__form-error" role="alert">{error}</p>}
              <footer className="pt-admin__editor-footer">
                <button type="button" disabled={pending} onClick={() => setEditor(null)}>Отмена</button>
                <GoldShimmerButton type="submit" disabled={pending}>
                  {pending ? "Сохранение…" : editor.id ? "Сохранить товар" : "Создать товар"}
                </GoldShimmerButton>
              </footer>
            </form>
          </aside>
        </div>

  );
}
