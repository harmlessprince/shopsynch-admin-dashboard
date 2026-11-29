<script setup>
import { logger } from "~/utils/helpers.js";
import { validateCustomerTelegramWebhookUrl, CUSTOMER_TELEGRAM_WEBHOOK_PATH } from "~/utils/telegram.js";
import { buildPlatformSettingPayload } from "~/schemas/platformSetting.schema";
import { buildCustomerTelegramWebhookSetting } from "~/schemas/customerTelegram.schema";

const settingKey = "customerTelegramWebhookUrl";

const props = defineProps({
  // Mode the dashboard is showing ("test" | "live"). The customer bot itself is live only.
  dashboardMode: { type: String, default: "live" },
});

const store = useAdminCustomerTelegramStore();
const adminSettingsStore = useAdminSettingsStore();

const draft = ref("");
const validationError = ref("");
const saving = ref(false);
const confirming = ref(""); // "" | "register" | "remove"

const status = computed(() => store.status);
const busy = computed(() => store.loading || store.acting || saving.value);

const savedUrl = computed(() => {
  const setting = adminSettingsStore.settings.find((item) => item.key === settingKey);
  return (setting?.value ?? "").trim();
});

const hasUnsavedEdits = computed(() => draft.value.trim() !== savedUrl.value);

// Registering is unavailable unless the live backend has the channel on.
const unavailableReason = computed(() => {
  if (!status.value) return "";
  if (!status.value.liveMode) {
    return "The customer shopping bot only runs on the live environment. This environment is not live, so registering is unavailable here.";
  }
  if (!status.value.channelEnabled) {
    return "The customer shopping bot is switched off, so registering is unavailable. Turn the channel on first.";
  }
  return "";
});

const canAct = computed(() => !!status.value && !unavailableReason.value && !busy.value);

const botLabel = computed(() => (status.value?.botUsername ? `@${status.value.botUsername}` : "the customer bot"));

const urlToRegister = computed(() => status.value?.configuredUrl || savedUrl.value);

function formatTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

watch(savedUrl, (value) => {
  draft.value = value;
}, { immediate: true });

async function saveUrl() {
  validationError.value = "";
  const url = draft.value.trim();
  const invalid = validateCustomerTelegramWebhookUrl(url);
  if (invalid) {
    validationError.value = invalid;
    return;
  }
  const checked = buildPlatformSettingPayload(settingKey, url);
  if (!checked.ok) {
    validationError.value = checked.message;
    return;
  }
  saving.value = true;
  try {
    await adminSettingsStore.updateSettingValue(settingKey, checked.payload.value);
  } catch (err) {
    logger.error("Failed to update customer telegram webhook URL", err);
    if (err?.statusCode === 404 || err?.response?.status === 404) {
      try {
        await adminSettingsStore.upsertSetting(buildCustomerTelegramWebhookSetting(url));
      } catch (upsertErr) {
        logger.error("Failed to create customer telegram webhook URL setting", upsertErr);
        validationError.value = upsertErr?.data?.message || upsertErr?.message || "Unable to save setting";
        return;
      }
    } else {
      validationError.value = err?.data?.message || err?.message || "Unable to update setting value";
      return;
    }
  } finally {
    saving.value = false;
  }
  await store.fetchStatus();
}

async function confirmAction() {
  const action = confirming.value;
  confirming.value = "";
  if (action === "register") await store.register();
  if (action === "remove") await store.remove();
  await store.fetchStatus();
}

onMounted(() => {
  store.fetchStatus();
});
</script>

<template>
  <section id="setting-customerTelegramWebhookUrl" class="rounded-[8px] border border-slate-200 bg-white p-[2rem] shadow-sm">
    <div class="flex flex-col gap-[1.6rem]">
      <div class="flex flex-col gap-[0.4rem] sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 class="text-[1.6rem] font-[700] text-[#000]">Customer shopping bot</h3>
          <p class="mt-[0.4rem] text-[1.2rem] text-slate-600">
            The bot customers use to browse, order and book from your stores on Telegram. Each environment uses its own bot.
          </p>
        </div>
        <span
          class="self-start whitespace-nowrap rounded-[8px] bg-slate-100 px-[1rem] py-[0.4rem] text-[1.2rem] font-[700] text-slate-700"
          data-testid="customer-telegram-environment"
        >
          Dashboard mode: {{ props.dashboardMode }} &middot; Bot: live only
        </span>
      </div>

      <!-- Why registering is unavailable, or a problem the server reported -->
      <div
        v-if="unavailableReason"
        class="flex items-start gap-[0.6rem] rounded-[6px] border border-slate-200 bg-slate-50 p-[1rem] text-[1.2rem] text-slate-700"
        data-testid="customer-telegram-unavailable"
      >
        <span class="material-symbols-outlined text-[1.6rem] text-slate-500">info</span>
        <span>{{ unavailableReason }}</span>
      </div>
      <div
        v-if="status?.problem"
        class="flex items-start gap-[0.6rem] rounded-[6px] border border-amber-200 bg-amber-50 p-[1rem] text-[1.2rem] font-[500] text-amber-800"
        data-testid="customer-telegram-problem"
      >
        <span class="material-symbols-outlined text-[1.6rem] text-amber-600">warning</span>
        <span>{{ status.problem }}</span>
      </div>
      <p
        v-if="store.error"
        class="text-[1.2rem] font-[600] text-rose-600"
        role="alert"
        data-testid="customer-telegram-error"
      >
        {{ store.error }}
      </p>

      <!-- Status: what Telegram has right now -->
      <div class="rounded-[8px] border border-slate-100 bg-slate-50 p-[1.4rem]" data-testid="customer-telegram-status">
        <div class="flex flex-wrap items-center justify-between gap-[1rem]">
          <div class="flex flex-wrap items-center gap-[0.8rem]">
            <span class="text-[1.4rem] font-[700] text-[#000]">
              {{ status?.botUsername ? `@${status.botUsername}` : "No bot connected" }}
            </span>
            <span
              v-if="status"
              class="rounded-[8px] px-[1rem] py-[0.4rem] text-[1.2rem] font-[700]"
              :class="status.registered ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-700'"
            >
              {{ status.registered ? "Registered" : "Not registered" }}
            </span>
            <span
              v-if="status?.registered"
              class="rounded-[8px] px-[1rem] py-[0.4rem] text-[1.2rem] font-[700]"
              :class="status.matchesConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'"
            >
              {{ status.matchesConfigured ? "Matches the saved URL" : "Differs from the saved URL" }}
            </span>
          </div>
          <p v-if="store.loading" class="text-[1.2rem] text-slate-500">Loading status...</p>
        </div>

        <dl v-if="status" class="mt-[1.2rem] grid grid-cols-1 gap-[1rem] text-[1.2rem] sm:grid-cols-2">
          <div class="sm:col-span-2">
            <dt class="font-[700] text-slate-700">Registered URL</dt>
            <dd class="mt-[0.2rem] break-all font-mono text-slate-900">{{ status.registeredUrl || "None" }}</dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="font-[700] text-slate-700">
              URL the server will register ({{ status.configuredUrlSource === "SETTING" ? "from the saved setting" : "server default" }})
            </dt>
            <dd class="mt-[0.2rem] break-all font-mono text-slate-900">{{ status.configuredUrl }}</dd>
          </div>
          <div>
            <dt class="font-[700] text-slate-700">Pending updates</dt>
            <dd class="mt-[0.2rem] text-slate-900">{{ status.pendingUpdateCount }}</dd>
          </div>
          <div v-if="status.allowedUpdates?.length">
            <dt class="font-[700] text-slate-700">Allowed updates</dt>
            <dd class="mt-[0.2rem] text-slate-900">{{ status.allowedUpdates.join(", ") }}</dd>
          </div>
          <div v-if="status.lastErrorMessage" class="sm:col-span-2" data-testid="customer-telegram-last-error">
            <dt class="font-[700] text-rose-700">Last error</dt>
            <dd class="mt-[0.2rem] text-rose-700">
              {{ status.lastErrorMessage }}
              <span v-if="status.lastErrorAt" class="text-slate-500">({{ formatTime(status.lastErrorAt) }})</span>
            </dd>
          </div>
        </dl>
        <p v-else-if="!store.loading" class="mt-[0.8rem] text-[1.2rem] text-slate-500">
          Status is not available yet. Use Refresh status to try again.
        </p>
      </div>

      <!-- Actions -->
      <div class="flex flex-col gap-[0.8rem] sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          class="rounded-[8px] bg-primary px-[1.6rem] py-[0.9rem] font-[700] text-white disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canAct || hasUnsavedEdits"
          data-testid="register-customer-telegram-btn"
          @click="confirming = 'register'"
        >
          {{ store.acting ? "Working..." : "Register webhook" }}
        </button>
        <button
          type="button"
          class="rounded-[8px] border border-rose-300 px-[1.6rem] py-[0.9rem] font-[700] text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canAct || !status?.registered"
          data-testid="remove-customer-telegram-btn"
          @click="confirming = 'remove'"
        >
          Remove webhook
        </button>
        <button
          type="button"
          class="rounded-[8px] border border-slate-300 px-[1.6rem] py-[0.9rem] font-[600] text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="store.loading || store.acting"
          data-testid="refresh-customer-telegram-btn"
          @click="store.fetchStatus()"
        >
          Refresh status
        </button>
      </div>

      <!-- URL setting -->
      <div class="flex flex-col gap-[0.8rem]">
        <label class="text-[1.2rem] font-[700] text-[#000]" for="customerTelegramWebhookUrlInput">Webhook URL</label>
        <div class="flex flex-col gap-[1rem] sm:flex-row">
          <input
            id="customerTelegramWebhookUrlInput"
            v-model="draft"
            type="text"
            placeholder="https://<gateway-host>/v1/webhooks/telegram/customer/shared"
            class="w-full rounded-[8px] border border-slate-200 px-[1.2rem] py-[0.9rem]"
            data-testid="customer-telegram-webhook-input"
          >
          <button
            type="button"
            class="whitespace-nowrap rounded-[8px] bg-primary px-[1.6rem] py-[0.9rem] font-[700] text-white disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="saving || !hasUnsavedEdits"
            data-testid="save-customer-telegram-webhook-btn"
            @click="saveUrl"
          >
            {{ saving ? "Saving..." : "Save URL" }}
          </button>
        </div>
        <p class="text-[1.2rem] text-slate-600">
          Example: <code class="select-all break-all font-mono text-slate-900">https://&lt;api-host&gt;{{ CUSTOMER_TELEGRAM_WEBHOOK_PATH }}</code>.
          Leave it blank to use the server's own address.
        </p>
        <p v-if="validationError" class="text-[1.2rem] font-[600] text-rose-600" data-testid="customer-telegram-validation-error">
          {{ validationError }}
        </p>
        <p class="flex items-center gap-[0.4rem] text-[1.2rem] font-[500] text-amber-700">
          <span class="material-symbols-outlined text-[1.6rem]">info</span>
          Saving the URL does not register it with Telegram. Press Register webhook after every change.
        </p>
        <p v-if="hasUnsavedEdits" class="text-[1.2rem] font-[500] text-amber-600">
          You have unsaved edits. Save the URL before registering.
        </p>
      </div>
    </div>

    <!-- Confirm modal -->
    <div
      v-if="confirming"
      class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-[1.6rem]"
      role="dialog"
      aria-modal="true"
      data-testid="customer-telegram-confirm-modal"
    >
      <div class="w-full max-w-[48rem] rounded-[12px] border border-slate-200 bg-white p-[2.4rem] shadow-xl">
        <h4 class="flex items-center gap-[0.8rem] text-[1.8rem] font-[700] text-slate-900">
          <span class="material-symbols-outlined" :class="confirming === 'remove' ? 'text-rose-600' : 'text-primary'">
            {{ confirming === "remove" ? "link_off" : "send" }}
          </span>
          {{ confirming === "remove" ? "Remove customer bot webhook?" : "Register customer bot webhook?" }}
        </h4>
        <p v-if="confirming === 'register'" class="mt-[1.2rem] text-[1.4rem] leading-relaxed text-slate-600">
          This will make Telegram send all updates for {{ botLabel }} to the URL below.
        </p>
        <p v-else class="mt-[1.2rem] text-[1.4rem] leading-relaxed text-slate-600">
          Telegram will stop sending updates for {{ botLabel }}. Customers will get no replies from the bot until a webhook is registered again.
        </p>
        <div class="mt-[1.2rem] rounded-[8px] border border-slate-200 bg-slate-50 p-[1.2rem]">
          <p class="mb-[0.4rem] text-[1.2rem] font-[700] text-slate-700">
            {{ confirming === "remove" ? "Currently registered URL:" : "URL to be registered:" }}
          </p>
          <code class="select-all break-all font-mono text-[1.3rem] text-slate-900">
            {{ confirming === "remove" ? status?.registeredUrl || "None" : urlToRegister }}
          </code>
        </div>
        <div class="mt-[2.4rem] flex justify-end gap-[1.2rem]">
          <button
            type="button"
            class="rounded-[8px] border border-slate-300 px-[1.6rem] py-[0.8rem] font-[600] text-slate-700 transition hover:bg-slate-50"
            @click="confirming = ''"
          >
            Cancel
          </button>
          <button
            type="button"
            class="rounded-[8px] px-[1.8rem] py-[0.8rem] font-[700] text-white transition"
            :class="confirming === 'remove' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary hover:bg-primary/90'"
            data-testid="confirm-customer-telegram-btn"
            @click="confirmAction"
          >
            {{ confirming === "remove" ? "Remove webhook" : "Confirm & Register" }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
