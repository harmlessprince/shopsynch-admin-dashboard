import { defineStore } from "pinia";
import { ref } from "vue";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import {
  UpdateDemoStorePayloadSchema,
  UpdatePoweredByBadgePayloadSchema,
} from "~/schemas/growth.schema";

export const useGrowthStore = defineStore("growthStore", () => {
  const { get, patch } = useApiService();

  const pricingFeedbackSummary = ref(null);
  const pricingFeedbackItems = ref([]);
  const pricingFeedbackPagination = ref({
    page: 0,
    size: 20,
    total: 0,
    totalPages: 0,
  });

  const demoStores = ref([]);
  const storefrontAttributionSummary = ref(null);

  const summaryLoading = ref(false);
  const feedbackLoading = ref(false);
  const demoStoresLoading = ref(false);
  const updatingDemoStore = ref(false);
  const updatingPoweredByBadge = ref(false);
  const attributionLoading = ref(false);

  const fetchPricingFeedbackSummary = async ({ startDate = "", endDate = "" } = {}) => {
    summaryLoading.value = true;
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await get(endpoints.admin.growth.pricingFeedbackSummary, params, {
        forceMode: "live",
      });

      if (response?.status && response.data) {
        pricingFeedbackSummary.value = response.data;
      }
      return response?.data ?? null;
    } finally {
      summaryLoading.value = false;
    }
  };

  const fetchPricingFeedbackList = async ({
    reasonCode = "",
    hasContact = null,
    startDate = "",
    endDate = "",
    page = 0,
    size = 20,
  } = {}) => {
    feedbackLoading.value = true;
    try {
      const params = { page, size };
      if (reasonCode) params.reasonCode = reasonCode;
      if (hasContact !== null && hasContact !== undefined && hasContact !== "") {
        params.hasContact = hasContact;
      }
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await get(endpoints.admin.growth.pricingFeedbackList, params, {
        forceMode: "live",
      });

      const data = response?.data;
      if (response?.status && data) {
        const items = Array.isArray(data.items)
          ? data.items
          : Array.isArray(data.content)
            ? data.content
            : [];
        pricingFeedbackItems.value = items;

        // OffsetPaginatedResponse returns 1-based currentPage; convert to 0-based for requests.
        const zeroBasedPage =
          typeof data.currentPage === "number"
            ? Math.max(0, data.currentPage - 1)
            : typeof data.page === "number"
              ? data.page
              : page;

        pricingFeedbackPagination.value = {
          page: zeroBasedPage,
          size: data.size ?? size,
          total: data.total ?? data.totalElements ?? items.length,
          totalPages: data.totalPages ?? 0,
        };
      }
      return response?.data ?? null;
    } finally {
      feedbackLoading.value = false;
    }
  };

  const fetchDemoStores = async () => {
    demoStoresLoading.value = true;
    try {
      const response = await get(endpoints.admin.growth.demoStores, {}, {
        forceMode: "live",
      });
      if (response?.status && Array.isArray(response.data)) {
        demoStores.value = response.data;
      } else if (response?.status && !response.data) {
        demoStores.value = [];
      }
      return demoStores.value;
    } finally {
      demoStoresLoading.value = false;
    }
  };

  const updateTenantDemoStore = async (tenantId, payload) => {
    const validatedPayload = UpdateDemoStorePayloadSchema.parse({
      isDemoStore: Boolean(payload?.isDemoStore),
      demoMode: payload?.isDemoStore ? (payload?.demoMode ?? null) : null,
    });

    updatingDemoStore.value = true;
    try {
      const url = endpoints.admin.growth.updateDemoStore.replace(
        ":tenantId",
        encodeURIComponent(String(tenantId).trim()),
      );
      const response = await patch(url, validatedPayload, {
        forceMode: "live",
      });
      const updated = response?.data ?? null;

      if (updated) {
        if (updated.isDemoStore) {
          const idx = demoStores.value.findIndex((item) => item.tenantId === updated.tenantId);
          if (idx >= 0) {
            demoStores.value.splice(idx, 1, updated);
          } else {
            demoStores.value = [updated, ...demoStores.value];
          }
        } else {
          demoStores.value = demoStores.value.filter((item) => item.tenantId !== updated.tenantId);
        }
      }
      return updated;
    } finally {
      updatingDemoStore.value = false;
    }
  };

  const updateTenantPoweredByBadge = async (tenantId, payload) => {
    const validatedPayload = UpdatePoweredByBadgePayloadSchema.parse({
      hidePoweredByBadge: Boolean(payload?.hidePoweredByBadge),
    });

    updatingPoweredByBadge.value = true;
    try {
      const url = endpoints.admin.growth.updatePoweredByBadge.replace(
        ":tenantId",
        encodeURIComponent(String(tenantId).trim()),
      );
      const response = await patch(url, validatedPayload, {
        forceMode: "live",
      });
      return response?.data ?? null;
    } finally {
      updatingPoweredByBadge.value = false;
    }
  };

  const fetchStorefrontAttributionSummary = async () => {
    attributionLoading.value = true;
    try {
      const response = await get(endpoints.admin.growth.storefrontAttributionSummary, {}, {
        forceMode: "live",
      });
      if (response?.status && response.data) {
        storefrontAttributionSummary.value = response.data;
      }
      return response?.data ?? null;
    } finally {
      attributionLoading.value = false;
    }
  };

  return {
    pricingFeedbackSummary,
    pricingFeedbackItems,
    pricingFeedbackPagination,
    demoStores,
    storefrontAttributionSummary,
    summaryLoading,
    feedbackLoading,
    demoStoresLoading,
    updatingDemoStore,
    updatingPoweredByBadge,
    attributionLoading,
    fetchPricingFeedbackSummary,
    fetchPricingFeedbackList,
    fetchDemoStores,
    updateTenantDemoStore,
    updateTenantPoweredByBadge,
    fetchStorefrontAttributionSummary,
  };
});
