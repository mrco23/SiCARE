import { apiRequest } from "../services/api/apiClient";
import type { HomepageLogoDto } from "../types/api";

export * from "../features/public/api/publicApi";

export function getPublicHomepageLogo(signal?: AbortSignal): Promise<HomepageLogoDto | null> {
  return apiRequest<HomepageLogoDto | null>("/public/homepage-logo", { signal });
}
