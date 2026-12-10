import type { AdminApi } from "../types";
import { createDemoApi } from "./demo";
import { createHttpApi } from "./http";

/** NEXT_PUBLIC_ADMIN_MODE=live conecta con la API real (Cloudflare). Sin definir, el panel funciona en modo demostración. */
export function createAdminApi(): AdminApi {
  return process.env.NEXT_PUBLIC_ADMIN_MODE === "live" ? createHttpApi() : createDemoApi();
}
