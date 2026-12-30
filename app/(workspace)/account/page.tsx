import { AccountPage } from "@/components/account-page";
import { GuestAccount } from "@/components/guest-account";
import { guestPreview } from "@/lib/guest-preview";

export default function Account() {
  return guestPreview ? <GuestAccount /> : <AccountPage />;
}
