import { BROWSER_COMPAT_HOST_ID, BROWSER_COMPAT_SCRIPT } from "@/lib/browser-compat";

export function BrowserCompatNotice() {
  return (
    <>
      <div
        id={BROWSER_COMPAT_HOST_ID}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: "" }}
      />
      <script
        id="lexi-browser-compat-probe"
        dangerouslySetInnerHTML={{ __html: BROWSER_COMPAT_SCRIPT }}
      />
    </>
  );
}
