import { defineStore } from "pinia";
import { ref } from "vue";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { logger } from "~/utils/helpers.js";

export const useAdminChannelDiagnosticsStore = defineStore("adminChannelDiagnostics", () => {
  const { get } = useApiService();
  const snapshot = ref(null);
  const loading = ref(false);
  const loadError = ref("");

  async function fetchStatus() {
    loading.value = true;
    loadError.value = "";
    try {
      const response = await get(endpoints.admin.channels.status, {}, { forceMode: "live" });
      snapshot.value = response?.data || null;
      return snapshot.value;
    } catch (error) {
      logger.error("Failed to fetch channel diagnostics:", error);
      loadError.value =
        error?.response?.data?.message ||
        error?.data?.message ||
        "Could not load channel diagnostics. Ensure you are signed in as a super admin.";
      return null;
    } finally {
      loading.value = false;
    }
  }

  return {
    snapshot,
    loading,
    loadError,
    fetchStatus,
  };
});
