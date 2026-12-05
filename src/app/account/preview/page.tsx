import { Suspense } from "react";
import { redirect } from "next/navigation";
import { accountSectionPath, isAccountSection } from "@/features/account/data/accountNavigation";

type Props = { searchParams: Promise<{ section?: string | string[] }> };

async function LegacyAccountLink({ searchParams }: Props) {
  const { section } = await searchParams;
  const destination = typeof section === "string" && isAccountSection(section) ? section : "overview";
  return redirect(accountSectionPath(destination, false));
}

export default function PreviewPage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <LegacyAccountLink searchParams={searchParams} />
    </Suspense>
  );
}
