import { api } from "./api.ts";
import { pagesWorker } from "./pages-worker.ts";

export default pagesWorker(api);
