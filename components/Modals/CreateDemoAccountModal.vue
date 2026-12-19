<template>
  <vue-final-modal
    v-slot="{ close }"
    modal-id="createDemoAccountModal"
    :lock-scroll="false"
    @opened="handleOpened"
    @click-outside="handleClose(close)"
  >
    <div
      class="w-[calc(100vw-3.2rem)] sm:w-[640px] max-h-[90vh] overflow-y-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[99999999]"
      data-testid="create-demo-account-modal"
    >
      <div class="bg-white rounded-[12px] shadow-2xl border border-[#E0E0E0] overflow-hidden">
        <div class="flex items-center justify-between px-[2.4rem] pt-[2.4rem] pb-[1.6rem] border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <div class="flex items-center gap-[1.2rem]">
            <div class="w-[4rem] h-[4rem] rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[2.2rem]">science</span>
            </div>
            <div>
              <h2 class="font-[700] text-[1.8rem] text-[#1B1B19]">Create Demo Account</h2>
              <p class="text-[1.3rem] text-[#616161]">Spin up a demo or review account in one go</p>
            </div>
          </div>
          <button
            class="p-[0.4rem] rounded-[6px] hover:bg-[#EBEBEB] transition-colors cursor-pointer text-[#616161]"
            @click="handleClose(close)"
          >
            <span class="material-symbols-outlined text-[2.4rem]">close</span>
          </button>
        </div>

        <div class="p-[2.4rem] flex flex-col gap-y-[2rem]">
          <div
            v-if="errorMessage"
            class="p-4 rounded-[8px] bg-rose-50 border border-rose-300 text-rose-950 text-[1.3rem]"
            data-testid="demo-account-error"
          >
            {{ errorMessage }}
          </div>

          <div
            v-if="created"
            class="p-4 rounded-[8px] bg-green-50 border border-green-300 text-green-950 text-[1.3rem] flex flex-col gap-[0.8rem]"
            data-testid="demo-account-created"
          >
            <h4 class="font-[700] text-[1.4rem]">Demo account ready</h4>
            <p><strong>Email:</strong> {{ created.ownerEmail }}</p>
            <p><strong>Subscription:</strong> {{ created.subscriptionSummary }}</p>
            <p><strong>Compliance:</strong> {{ complianceStageLabels[created.complianceStage] }}</p>
            <div class="flex items-center gap-2">
              <code class="flex-1 rounded-[8px] bg-white border border-green-300 px-[1.2rem] py-[0.9rem] text-[1.4rem] font-[600] break-all">{{ created.password }}</code>
              <button
                type="button"
                class="px-[1.4rem] py-[0.9rem] rounded-[8px] bg-green-600 text-white text-[1.3rem] font-[600] hover:bg-green-700 cursor-pointer shrink-0"
                @click="copyCredentials"
              >
                {{ copied ? "Copied" : "Copy login" }}
              </button>
            </div>
            <p class="text-green-800">This password is shown once. Copy it before closing.</p>
            <button
              type="button"
              class="mt-[0.8rem] w-fit px-[2rem] py-[0.9rem] rounded-[8px] bg-primary text-white text-[1.4rem] font-[700] hover:bg-primary/90 cursor-pointer"
              @click="handleClose(close)"
            >
              Done
            </button>
          </div>

          <form v-else class="flex flex-col gap-y-[1.8rem]" @submit.prevent="handleSubmit">
            <!-- Account type -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.4rem]">
              <BaseSelectInput
                :model-value="form.registrationType"
                :options="registrationTypeOptions"
                label="Registration Type *"
                placeholder="Select a type"
                @update:model-value="handleTypeChange('registrationType', $event)"
              />
              <BaseSelectInput
                :model-value="form.demoMode"
                :options="demoModeOptions"
                label="Demo Mode *"
                placeholder="Select a demo mode"
                @update:model-value="handleTypeChange('demoMode', $event)"
              />
            </div>

            <!-- Merchant details -->
            <div class="rounded-[8px] border border-[#E0E0E0] bg-[#FAFAFA] p-[1.6rem] space-y-[1.2rem]">
              <div class="flex items-center justify-between">
                <h3 class="font-[700] text-[1.4rem] text-[#1B1B19]">Merchant Details</h3>
                <button
                  type="button"
                  :disabled="loadingDefaults"
                  class="text-[1.3rem] font-[600] text-primary hover:underline cursor-pointer disabled:opacity-50"
                  data-testid="demo-account-autofill"
                  @click="autofill"
                >
                  {{ loadingDefaults ? "Filling..." : "Autofill again" }}
                </button>
              </div>
              <label class="block text-[1.3rem] font-[600] text-[#1B1B19]">
                Owner Full Name
                <input v-model="form.ownerName" type="text" class="mt-[0.4rem] w-full h-[42px] rounded-[8px] border border-[#E0E0E0] px-[1.2rem] text-[1.4rem] outline-none focus:border-primary">
              </label>
              <label class="block text-[1.3rem] font-[600] text-[#1B1B19]">
                Owner Email
                <input v-model="form.ownerEmail" type="email" class="mt-[0.4rem] w-full h-[42px] rounded-[8px] border border-[#E0E0E0] px-[1.2rem] text-[1.4rem] outline-none focus:border-primary">
              </label>
              <label class="block text-[1.3rem] font-[600] text-[#1B1B19]">
                Business / Store Name
                <input v-model="form.businessName" type="text" class="mt-[0.4rem] w-full h-[42px] rounded-[8px] border border-[#E0E0E0] px-[1.2rem] text-[1.4rem] outline-none focus:border-primary">
              </label>
              <label class="block text-[1.3rem] font-[600] text-[#1B1B19]">
                Password
                <input v-model="form.password" type="text" class="mt-[0.4rem] w-full h-[42px] rounded-[8px] border border-[#E0E0E0] px-[1.2rem] text-[1.4rem] outline-none focus:border-primary">
              </label>
            </div>

            <!-- Subscription -->
            <div class="rounded-[8px] border border-[#E0E0E0] bg-[#FAFAFA] p-[1.6rem] space-y-[1.2rem]">
              <h3 class="font-[700] text-[1.4rem] text-[#1B1B19]">Subscription</h3>
              <BaseSelectInput
                v-if="!isLifetime"
                :model-value="form.planCode"
                :options="planOptions"
                label="Plan *"
                placeholder="Select a plan"
                @update:model-value="form.planCode = $event"
              />
              <div>
                <span class="block text-[1.3rem] font-[600] text-[#1B1B19] mb-[0.6rem]">Duration</span>
                <div class="flex flex-wrap gap-[0.8rem]">
                  <button
                    v-for="option in durationOptions"
                    :key="option.value"
                    type="button"
                    :data-testid="`demo-duration-${option.value}`"
                    class="px-[1.4rem] py-[0.7rem] rounded-[8px] border text-[1.3rem] font-[600] cursor-pointer transition-colors"
                    :class="form.durationChoice === option.value
                      ? 'border-primary bg-primary text-white'
                      : 'border-[#E0E0E0] bg-white text-[#616161] hover:bg-[#F5F5F5]'"
                    @click="form.durationChoice = option.value"
                  >
                    {{ option.label }}
                  </button>
                </div>
                <label v-if="form.durationChoice === 'custom'" class="block mt-[1rem] text-[1.3rem] font-[600] text-[#1B1B19]">
                  Number of days
                  <input v-model.number="form.customDays" type="number" min="1" class="mt-[0.4rem] w-[14rem] h-[42px] rounded-[8px] border border-[#E0E0E0] px-[1.2rem] text-[1.4rem] outline-none focus:border-primary">
                </label>
                <p v-if="isLifetime" class="mt-[0.8rem] text-[1.2rem] text-[#616161]">
                  Lifetime is stored as an exempted subscription. Billing never touches it and no plan is needed.
                </p>
              </div>
            </div>

            <!-- Lifecycle flags -->
            <div class="rounded-[8px] border border-[#E0E0E0] bg-[#FAFAFA] p-[1.6rem] space-y-[1.2rem]">
              <h3 class="font-[700] text-[1.4rem] text-[#1B1B19]">Account State</h3>
              <label class="flex items-center gap-[1rem] text-[1.4rem] text-[#1B1B19] cursor-pointer">
                <input v-model="form.emailVerified" type="checkbox" class="h-[1.8rem] w-[1.8rem] rounded cursor-pointer">
                Email verified
              </label>
              <label class="flex items-center gap-[1rem] text-[1.4rem] text-[#1B1B19] cursor-pointer">
                <input v-model="form.requirePasswordReset" type="checkbox" class="h-[1.8rem] w-[1.8rem] rounded cursor-pointer">
                Require a password change on first login
              </label>
              <label class="flex items-center gap-[1rem] text-[1.4rem] text-[#1B1B19] cursor-pointer">
                <input v-model="form.addPlaceholderBankAccount" type="checkbox" class="h-[1.8rem] w-[1.8rem] rounded cursor-pointer">
                Add a placeholder bank account (no provider call, no real settlement)
              </label>
              <BaseSelectInput
                :model-value="form.complianceStage"
                :options="complianceStageOptions"
                label="Compliance stage"
                @update:model-value="form.complianceStage = $event"
              />
              <p v-if="form.complianceStage === 'APPROVED'" class="text-[1.2rem] text-[#616161]">
                Approved compliance also lets the store go live.
              </p>
            </div>

            <div class="flex items-center justify-end gap-[1.2rem] pt-[1.6rem] border-t border-[#E0E0E0]">
              <button
                type="button"
                class="px-[1.8rem] py-[1rem] rounded-[8px] border border-[#E0E0E0] text-[1.4rem] font-[600] text-[#616161] hover:bg-[#F5F5F5] cursor-pointer"
                @click="handleClose(close)"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="submit-create-demo-account"
                :disabled="isSubmitting"
                class="px-[2.2rem] py-[1rem] rounded-[8px] bg-primary text-white text-[1.4rem] font-[700] hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
              >
                <span v-if="isSubmitting" class="animate-spin material-symbols-outlined text-[1.8rem]">progress_activity</span>
                <span>{{ isSubmitting ? "Creating..." : "Create Demo Account" }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </vue-final-modal>
</template>

<script setup>
import { VueFinalModal, useVfm } from "vue-final-modal";
import { DEMO_MODES } from "~/schemas/growth.schema";
import { buildCreateDemoAccountPayload } from "~/schemas/createDemoAccount.schema.ts";
import { useAdminMerchantsStore } from "~/stores/adminMerchants.store.js";
import { useAdminBillingPlansStore } from "~/stores/adminBillingPlans.store.js";
import { useToastStore } from "~/stores/toast.store.js";

const emit = defineEmits(["created", "closed"]);

const adminMerchantsStore = useAdminMerchantsStore();
const adminBillingPlansStore = useAdminBillingPlansStore();
const toastStore = useToastStore();
const vfm = useVfm();

const registrationTypeOptions = [
  { label: "Starter (individual)", value: "STARTER" },
  { label: "Registered business (CAC)", value: "REGISTERED" },
];

const demoModeLabels = {
  RETAIL: "Retail",
  BOOKING: "Booking",
  PREORDER: "Preorder",
  MADE_TO_ORDER: "Made to Order",
  SCHEDULED_WINDOW: "Scheduled Window",
};
const demoModeOptions = DEMO_MODES.map((mode) => ({ label: demoModeLabels[mode] || mode, value: mode }));

const durationOptions = [
  { label: "7 days", value: "7" },
  { label: "30 days", value: "30" },
  { label: "90 days", value: "90" },
  { label: "1 year", value: "365" },
  { label: "Custom", value: "custom" },
  { label: "Lifetime", value: "lifetime" },
];

const complianceStageLabels = {
  NONE: "Not started",
  SUBMITTED: "Submitted (awaiting review)",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
const complianceStageOptions = Object.entries(complianceStageLabels).map(([value, label]) => ({ label, value }));

function buildInitialForm() {
  return {
    registrationType: "STARTER",
    demoMode: "RETAIL",
    ownerName: "",
    ownerEmail: "",
    businessName: "",
    password: "",
    planCode: "",
    durationChoice: "30",
    customDays: 14,
    emailVerified: true,
    requirePasswordReset: false,
    addPlaceholderBankAccount: false,
    complianceStage: "NONE",
  };
}

const form = reactive(buildInitialForm());
const isSubmitting = ref(false);
const loadingDefaults = ref(false);
const errorMessage = ref("");
const created = ref(null);
const copied = ref(false);

const isLifetime = computed(() => form.durationChoice === "lifetime");
const planOptions = computed(() =>
  adminBillingPlansStore.plans
    .filter((plan) => !plan.status || plan.status === "ACTIVE")
    .map((plan) => ({ label: plan.name || plan.code, value: plan.code })),
);

async function autofill() {
  loadingDefaults.value = true;
  try {
    const defaults = await adminMerchantsStore.fetchDemoAccountDefaults(form.registrationType, form.demoMode);
    if (defaults) {
      errorMessage.value = "";
      form.ownerName = defaults.ownerName;
      form.ownerEmail = defaults.ownerEmail;
      form.businessName = defaults.businessName;
      form.password = defaults.password;
    }
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || "Could not autofill the details.";
  } finally {
    loadingDefaults.value = false;
  }
}

async function handleTypeChange(field, value) {
  form[field] = value;
  await autofill();
}

async function handleOpened() {
  Object.assign(form, buildInitialForm());
  errorMessage.value = "";
  created.value = null;
  copied.value = false;
  await Promise.all([autofill(), adminBillingPlansStore.fetchPlans()]);
  if (!form.planCode && planOptions.value.length) {
    form.planCode = planOptions.value[0].value;
  }
}

function handleClose(close) {
  created.value = null;
  errorMessage.value = "";
  if (typeof close === "function") {
    close();
  } else {
    vfm.close("createDemoAccountModal");
  }
  emit("closed");
}

async function copyCredentials() {
  try {
    await navigator.clipboard.writeText(`${created.value.ownerEmail}\n${created.value.password}`);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    // Clipboard access can be denied; the login stays visible to copy manually.
  }
}

async function handleSubmit() {
  if (isSubmitting.value) return;
  errorMessage.value = "";

  const parsed = buildCreateDemoAccountPayload(form);
  if (!parsed.success) {
    errorMessage.value = parsed.error;
    return;
  }

  isSubmitting.value = true;
  try {
    const response = await adminMerchantsStore.createDemoAccount(parsed.payload);
    const result = response?.data;
    if (result?.outcome === "CREATED") {
      toastStore.success(result.message || "Demo account created", "");
      created.value = result;
      emit("created", result);
    } else {
      errorMessage.value = result?.message || response?.message || "The demo account could not be created.";
    }
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || "An error occurred while creating the demo account.";
  } finally {
    isSubmitting.value = false;
  }
}
</script>
