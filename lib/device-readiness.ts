export type BrowserCondition = "supported" | "insecure" | "unsupported" | "unknown";
export type OfflinePage = "checking" | "ready" | "missing" | "unknown";
export type AccountCheck = "guest" | "expired" | "confirmed" | "unknown";

export function browserCondition(): BrowserCondition {
  try {
    if (window.isSecureContext === false) return "insecure";
    if (!navigator.serviceWorker || typeof MessageChannel !== "function") return "unsupported";
    return window.isSecureContext ? "supported" : "unknown";
  } catch { return "unknown"; }
}

export function connectionHint(): boolean | null {
  try {
    const online = navigator.onLine;
    return typeof online === "boolean" ? online : null;
  } catch { return null; }
}

// Ask only the controlling worker. Its CHECK_OFFLINE_STUDY handler uses
// caches.match on the three public study resources, even during an upgrade.
export async function checkOfflinePage(): Promise<OfflinePage> {
  if (browserCondition() !== "supported") return "unknown";
  if (process.env.NODE_ENV !== "production") return "missing";
  try {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return "missing";
    const channel = new MessageChannel();
    return await new Promise<OfflinePage>((resolve) => {
      function finish(result: OfflinePage) {
        window.clearTimeout(timeout);
        channel.port1.close();
        resolve(result);
      }
      const timeout = window.setTimeout(() => finish("unknown"), 2500);
      channel.port1.onmessageerror = () => finish("unknown");
      channel.port1.onmessage = ({ data }) => {
        try {
          if (navigator.serviceWorker.controller !== worker || typeof data !== "boolean") return finish("unknown");
          finish(data ? "ready" : "missing");
        } catch { finish("unknown"); }
      };
      try { worker.postMessage({ type: "CHECK_OFFLINE_STUDY" }, [channel.port2]); }
      catch { finish("unknown"); }
    });
  } catch { return "unknown"; }
}

// Only aggregates from the existing preparation panel cross this boundary.
export type Readiness = {
  browser: BrowserCondition;
  page: OfflinePage;
  account: AccountCheck;
  books: number | null;
  unavailable: number;
  pending: number | null;
  online: boolean | null;
};

export function deviceReadiness(input: Readiness) {
  const { browser, account, online } = input;
  const page = browser === "supported" ? input.page : "unknown";
  const confirmed = account === "confirmed";
  const books = confirmed ? input.books : null;
  const unavailable = confirmed ? input.unavailable : 0;
  const pending = confirmed ? input.pending : null;

  const rows = [
    { label: "浏览器条件", value: {
      supported: "支持离线功能", insecure: "需要安全连接", unsupported: "不支持离线功能", unknown: "未知",
    }[browser] },
    { label: "离线页面", value: {
      checking: "检查中…", ready: "已就绪", missing: "尚未就绪", unknown: "未知",
    }[page] },
    { label: "当前账号", value: {
      confirmed: "本机已确认", expired: "登录已过期", guest: "游客", unknown: "未知",
    }[account] },
    { label: "已准备词书", value: books === null ? "未知" : `${books} 本` + (unavailable ? `（另有 ${unavailable} 本不可用）` : "") },
    { label: "本机待同步", value: pending === null ? "未知" : `${pending} 条` },
    { label: "当前连接", value: online === null ? "未知" : online ? "浏览器显示在线" : "浏览器显示离线" },
  ];

  function nextStep() {
    if (account === "expired") return "请保留本页，联网后重新登录原账号，再确认同步情况。";
    if (account === "unknown" || (confirmed && (pending === null || books === null))) {
      return "请保留本页，检查登录和浏览器存储设置，勿清除站点数据。";
    }
    if (pending) return "请保留本页，连接稳定后到“账号与同步”确认记录已收到。";
    if (browser === "insecure") return "请通过 HTTPS 或本机回环地址打开词舟的生产版。";
    if (browser !== "supported") return "请使用支持离线功能的浏览器，通过 HTTPS 打开词舟。";
    if (page === "checking") return "正在核对本机的离线页面和脚本。";
    if (page !== "ready") return "请联网打开词舟的生产版，稍后重新检查。";
    if (account === "guest") return "请先联网登录，再在这台私人设备上准备词书。";
    if (online === null) return "请检查网络连接，再到“账号与同步”确认同步情况。";
    if (!books) return unavailable
      ? "已存副本暂不可练，请查看上方副本提示或选择其他词书。"
      : "请联网完成同步，选好词书后点“准备离线学习”。";
    if (!online) return "可尝试打开已准备的离线练习。联网后请确认账号和同步情况。";
    return "确认同步并保存草稿后，可在同一浏览器另开标签，断网重开 /app 试练。";
  }

  return { rows, advice: nextStep() };
}
