import ProductImage from "@/components/ui/ProductImage";
import { formatMoney } from "@/lib/format-money";
import { CATEGORIES, type Product } from "../data/productEditor";
function readableDate(value: string) { return new Date(value).toLocaleDateString("ru-RU", { day: "2-digit", month: "short", year: "numeric" }); }
type Props = { products: Product[]; pending: boolean; startEdit: (product: Product) => void; archive: (product: Product) => Promise<void> };
export default function ProductTable({ products: filtered, pending, startEdit, archive }: Props) {
  return (
          <div className="pt-admin__table" aria-label="Список товаров">
            <div className="pt-admin__table-head">
              <span>ПРОДУКЦИЯ</span><span>КАТЕГОРИЯ</span><span>ЦЕНА</span><span>ОСТАТОК</span><span>СТАТУС</span><span>ДЕЙСТВИЯ</span>
            </div>
            {filtered.map(product => (
              <article className="pt-admin__product" key={product.id}>
                <div className="pt-admin__product-main">
                  <div className="pt-admin__thumb">
                    {product.image ? <ProductImage src={product.image} alt={product.title} unoptimized fill sizes="70px" /> : <span>Нет фото</span>}
                  </div>
                  <div><strong>{product.title}</strong><small>{product.sku}</small><small>Изменён: {readableDate(product.updatedAt)}</small></div>
                </div>
                <span className="pt-admin__category">{CATEGORIES.find(x => x.value === product.category)?.title ?? product.category}</span>
                <span className="pt-admin__price">{product.priceKopecks === null ? "Цена не указана" : formatMoney(product.priceKopecks)}</span>
                <span className="pt-admin__stock">{product.stockQuantity} шт.</span>
                <span className={"pt-admin__status"+(product.published ? " is-live" : "")}>{product.published ? "На сайте" : "Черновик"}</span>
                <div className="pt-admin__actions">
                  <button type="button" onClick={() => startEdit(product)}>Изменить</button>
                  <button type="button" className="pt-admin__archive" onClick={() => void archive(product)} disabled={pending}>Архив</button>
                </div>
              </article>
            ))}
          </div>

  );
}
