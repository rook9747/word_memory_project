"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/common/page-state";
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { ADMIN_TABS, BREADCRUMB_LABELS } from "@/lib/constants";
import { AdminGrants } from "./admin-grants";
import { AdminReports } from "./admin-reports";
import { AdminUsers } from "./admin-users";

type Tab = (typeof ADMIN_TABS)[number]["value"];

/** 관리자 화면: 사용자 · 지급 기록 · 오류 제보 탭. 관리자가 아니면 메인으로 보낸다 (읽기 · 지급은 DB 함수가 다시 막음) */
export function AdminView() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("users");

  useEffect(() => {
    if (isAdmin === false) router.replace("/");
  }, [isAdmin, router]);

  if (!isAdmin) return <LoadingState />;

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb items={[{ label: BREADCRUMB_LABELS.admin }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">관리자</h1>
        <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
          <TabsList className="h-10!">
            {ADMIN_TABS.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className="px-3">
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {/* 탭마다 새로 불러오게 보이는 탭만 그린다 (지급 뒤 기록 탭이 바로 맞게) */}
      {tab === "users" && <AdminUsers />}
      {tab === "grants" && <AdminGrants />}
      {tab === "reports" && <AdminReports />}
    </div>
  );
}
