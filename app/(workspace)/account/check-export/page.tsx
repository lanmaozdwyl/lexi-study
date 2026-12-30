import { ExportChecker } from "@/components/export-check/export-checker";
import { GuestAccount } from "@/components/guest-account";
import { guestPreview } from "@/lib/guest-preview";

export default function CheckExportPage() {
  return guestPreview ? <GuestAccount /> : <ExportChecker />;
}
