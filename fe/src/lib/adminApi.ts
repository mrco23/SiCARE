import { adminApi as featureAdminApi } from "../features/admin/api/adminApi";
import { apiRequest } from "../services/api/apiClient";
import type { HomepageLogoDto, UpdateHomepageLogoApi } from "../types/api";

export * from "../features/admin/api/adminApi";

export const adminApi = {
  ...featureAdminApi,
  getHomepageLogo(): Promise<HomepageLogoDto | null> {
    return apiRequest<HomepageLogoDto | null>("/admin/homepage-logo", { auth: true });
  },

  /** Mengganti logo Lasallian DNA. Tidak ada operasi hapus. */
  updateHomepageLogo(input: UpdateHomepageLogoApi): Promise<HomepageLogoDto> {
    return apiRequest<HomepageLogoDto>("/admin/homepage-logo", { method: "PUT", auth: true, body: input });
  },
};
