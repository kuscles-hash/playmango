import type { Metadata } from "next";
import AdminReview from "@/components/AdminReview";

export const metadata: Metadata = { title: "인증 검토 · playmango", robots: { index: false } };

export default function AdminPage() {
  return <AdminReview />;
}
