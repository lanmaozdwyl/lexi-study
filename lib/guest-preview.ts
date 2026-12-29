// The Pages build sets this flag when it selects the guest Worker. Never infer
// guest mode from a failed login or a temporary database outage.
export const guestPreview = process.env.NEXT_PUBLIC_LEXI_GUEST_PREVIEW === "1";
