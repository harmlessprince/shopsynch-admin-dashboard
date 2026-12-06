import { defineStore } from "pinia";
import { ref } from "vue";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";

export const useAdminVisualSearchStore = defineStore("adminVisualSearchStore", () => {
  const { get, post } = useApiService();

  const health = ref(null);
  const usage = ref(null);
  const coverage = ref(null);
  const tenants = ref([]);
  const indexedProducts = ref([]);
  const productPagination = ref({ page: 0, limit: 20, total: 0, totalPages: 0 });
  const selectedProductDetail = ref(null);

  const loadingHealth = ref(false);
  const loadingUsage = ref(false);
  const loadingCoverage = ref(false);
  const loadingTenants = ref(false);
  const loadingProducts = ref(false);
  const loadingDetail = ref(false);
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

  const fetchCoverage = async (tenantId = "") => {
    loadingCoverage.value = true;
    try {
      const params = {};
      if (tenantId && tenantId.trim()) {
        params.tenantId = tenantId.trim();
      }
      const response = await get(endpoints.admin.visualSearch.coverage, params);
      if (response?.status && response.data) {
        coverage.value = response.data;
      }
      return response;
    } finally {
      loadingCoverage.value = false;
    }
  };

  const fetchIndexedProducts = async ({ tenantId = "", status = "", search = "", page = 0, limit = 20 } = {}) => {
    loadingProducts.value = true;
    try {
      const params = { page, limit };
      if (tenantId && tenantId.trim()) params.tenantId = tenantId.trim();
      if (status && status.trim()) params.status = status.trim();
      if (search && search.trim()) params.search = search.trim();
      const response = await get(endpoints.admin.visualSearch.products, params);
      if (response?.status && response.data) {
        indexedProducts.value = response.data.items || [];
        productPagination.value = {
          page: response.data.page ?? page,
          limit: response.data.limit ?? limit,
          total: response.data.total ?? 0,
          totalPages: response.data.totalPages ?? 0,
        };
      }
      return response;
    } finally {
      loadingProducts.value = false;
    }
  };

  const fetchProductDetail = async (tenantId, productId) => {
    loadingDetail.value = true;
    try {
      const url = endpoints.admin.visualSearch.productDetail
        .replace(":tenantId", encodeURIComponent(tenantId))
        .replace(":productId", encodeURIComponent(productId));
      const response = await get(url, {});
      if (response?.status && response.data) {
        selectedProductDetail.value = response.data;
      }
      return response;
    } finally {
      loadingDetail.value = false;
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

  const enqueueSingleProduct = async (tenantId, productId) => {
    runningBackfill.value = true;
    try {
      const url = endpoints.admin.visualSearch.backfillProduct
        .replace(":tenantId", encodeURIComponent(tenantId))
        .replace(":productId", encodeURIComponent(productId));
      const response = await post(url, {});
      if (response?.status && response.data) {
        lastBackfillResult.value = {
          scope: "product",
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

  const processPendingBatchNow = async (days = 30, tenantId = "") => {
    processingBatch.value = true;
    try {
      const response = await post(endpoints.admin.visualSearch.processBackfill, {});
      if (response?.status && response.data) {
        lastBackfillResult.value = {
          scope: "process",
          ...response.data,
          triggeredAt: new Date().toISOString(),
        };
        await Promise.all([fetchHealth(), fetchUsage(days), fetchCoverage(tenantId)]);
      }
      return response;
    } finally {
      processingBatch.value = false;
    }
  };

  return {
    health,
    usage,
    coverage,
    tenants,
    indexedProducts,
    productPagination,
    selectedProductDetail,
    loadingHealth,
    loadingUsage,
    loadingCoverage,
    loadingTenants,
    loadingProducts,
    loadingDetail,
    runningBackfill,
    processingBatch,
    lastBackfillResult,
    fetchHealth,
    fetchUsage,
    fetchCoverage,
    fetchIndexedProducts,
    fetchProductDetail,
    fetchTenants,
    enqueueTenantBackfill,
    enqueueSingleProduct,
    enqueueAllTenantsBackfill,
    processPendingBatchNow,
  };
});
