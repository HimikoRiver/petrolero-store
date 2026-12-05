import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth, isAuthConfigured } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { getCatalogProducts } from "@/lib/product-repository";
import { findDemoOrderPage, findDemoOrders, findDemoOrder } from "@/lib/demo-orders";
import { accountSectionPath, type AccountSection } from "../data/accountNavigation";
import AccountWorkspace from "./AccountWorkspace";
import "../styles/workspaceStates.css";

async function AuthorizedWorkspace({ section, orderId, page = 1 }: { section: AccountSection; orderId?: string; page?: number }) {
  const requestHeaders = await headers();
  const session = isAuthConfigured()
    ? await getAuth().api.getSession({ headers: requestHeaders })
    : null;
  if (!session?.user) {
    const requested = section === "order-detail" && orderId
      ? "/account/orders/" + encodeURIComponent(orderId)
      : accountSectionPath(section, false) + (section === "orders" && Number.isSafeInteger(page) && page > 1 ? "?page=" + page : "");
    redirect("/account/login?next=" + encodeURIComponent(requested));
  }

  // Resolve permissions from the persisted user record on every request.
  // The session may predate an offline grant-admin role change.
  const accountUser = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { role: true, emailVerified: true, twoFactorEnabled: true },
  });
  const isAdmin = accountUser?.emailVerified === true && accountUser.role === "ADMIN";
  const catalogProducts = section === "favorites" ? await getCatalogProducts() : [];
  const profile = section === "profile"
    ? await getPrisma().user.findUnique({ where: { id: session.user.id }, select: { phone: true } })
    : null;
  const addresses = section === "addresses"
    ? await getPrisma().deliveryAddress.findMany({
        where: { userId: session.user.id },
        select: { id: true, label: true, recipient: true, phone: true, city: true, street: true, apartment: true, postalCode: true, isDefault: true },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      })
    : [];

  const orderPage = section === "orders" ? await findDemoOrderPage(session.user.id, page) : undefined;
  const orders = orderPage?.orders ?? (section === "overview" ? await findDemoOrders(session.user.id, 3) : []);
  const order = section === "order-detail" && orderId
    ? await findDemoOrder(session.user.id, orderId)
    : null;

  return (
    <AccountWorkspace
      section={section}
      name={session.user.name}
      email={session.user.email}
      emailVerified={accountUser?.emailVerified ?? session.user.emailVerified}
      twoFactorEnabled={accountUser?.twoFactorEnabled ?? false}
      isAdmin={isAdmin}
      phone={profile?.phone ?? null}
      addresses={addresses}
      catalogProducts={catalogProducts}
      orders={orders}
      orderPage={orderPage}
      order={order}
    />
  );
}

export default function ProtectedAccountWorkspace({ section, orderId, page = 1 }: { section: AccountSection; orderId?: string; page?: number }) {
  return (
    <Suspense fallback={<main className="pa-loading" role="status">Проверка сеанса…</main>}>
      <AuthorizedWorkspace section={section} orderId={orderId} page={page} />
    </Suspense>
  );
}
