import { defineStore } from "pinia";
import { ref } from "vue";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";

export const useAdminVisualSearchStore = defineStore("adminVisualSearchStore", () => {
  const { get, post } = useApiService();

  const health = ref(null);
  const usage = ref(null);
  const tenants = ref([]);

  const loadingHealth = ref(false);
  const loadingUsage = ref(false);
  const loadingTenants = ref(false);
  const runningBackfill = ref(false);
  const processingBatch = ref(false);
  const lastBackfillResult = ref(null);

  const fetchHealth = async () => {
    loadingHealth.value = true;
    try {
      const response = await get(endpoints.admin.visualSearch.health, {});
      if (response?.status && response.data) {
        health.value = response.data;
      }
      return response;
    } finally {
      loadingHealth.value = false;
    }
  };

  const fetchUsage = async (days = 30) => {
    loadingUsage.value = true;
    try {
      const response = await get(endpoints.admin.visualSearch.usage, { days });
      if (response?.status && response.data) {
        usage.value = response.data;
      }
      return response;
    } finally {
      loadingUsage.value = false;
    }
  };

  const fetchTenants = async (search = "") => {
    loadingTenants.value = true;
    try {
      const params = { page: 0, limit: 50 };
      if (search && search.trim()) {
        params.search = search.trim();
      }
      const response = await get(endpoints.admin.merchants.list, params, { forceMode: "live" });
      const data = response?.data;
      const list = Array.isArray(data)
        ? data
        : data?.items || data?.merchants || data?.tenants || data?.content || [];
      tenants.value = list;
      return list;
    } finally {
      loadingTenants.value = false;
    }
  };

  const enqueueTenantBackfill = async (tenantId) => {
    runningBackfill.value = true;
    try {
      const url = endpoints.admin.visualSearch.backfillTenant.replace(":tenantId", encodeURIComponent(tenantId));
      const response = await post(url, {});
      if (response?.status && response.data) {
        lastBackfillResult.value = {
          scope: "tenant",
          ...response.data,
          triggeredAt: new Date().toISOString(),
        };
      }
      return response;
    } finally {
      runningBackfill.value = false;
    }
  };

  const enqueueAllTenantsBackfill = async () => {
    runningBackfill.value = true;
    try {
      const response = await post(endpoints.admin.visualSearch.backfillAll, {});
      if (response?.status && response.data) {
        lastBackfillResult.value = {
          scope: "all",
          ...response.data,
          triggeredAt: new Date().toISOString(),
        };
      }
      return response;
    } finally {
      runningBackfill.value = false;
    }
  };

  const processPendingBatchNow = async (days = 30) => {
    processingBatch.value = true;
    try {
      const response = await post(endpoints.admin.visualSearch.processBackfill, {});
      if (response?.status && response.data) {
        lastBackfillResult.value = {
          scope: "process",
          ...response.data,
          triggeredAt: new Date().toISOString(),
        };
        await Promise.all([fetchHealth(), fetchUsage(days)]);
      }
      return response;
    } finally {
      processingBatch.value = false;
    }
  };

  return {
    health,
    usage,
    tenants,
    loadingHealth,
    loadingUsage,
    loadingTenants,
    runningBackfill,
    processingBatch,
    lastBackfillResult,
    fetchHealth,
    fetchUsage,
    fetchTenants,
    enqueueTenantBackfill,
    enqueueAllTenantsBackfill,
    processPendingBatchNow,
  };
});
