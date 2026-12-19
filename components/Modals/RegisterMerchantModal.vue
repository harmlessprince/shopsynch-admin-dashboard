<template>
  <vue-final-modal
    v-slot="{ close }"
    modal-id="registerMerchantModal"
    :lock-scroll="false"
    @click-outside="handleClose(close)"
  >
    <div
      class="w-[calc(100vw-3.2rem)] sm:w-[580px] max-h-[90vh] overflow-y-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[99999999]"
      data-testid="register-merchant-modal-backdrop"
    >
      <div class="bg-white rounded-[12px] shadow-2xl border border-[#E0E0E0] overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between px-[2.4rem] pt-[2.4rem] pb-[1.6rem] border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <div class="flex items-center gap-[1.2rem]">
            <div class="w-[4rem] h-[4rem] rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <span class="material-symbols-outlined text-[2.2rem]">store</span>
            </div>
            <div>
              <h2 class="font-[700] text-[1.8rem] text-[#1B1B19]">Register New Merchant</h2>
              <p class="text-[1.3rem] text-[#616161]">Staff-assisted merchant onboarding</p>
            </div>
          </div>
          <button
            class="p-[0.4rem] rounded-[6px] hover:bg-[#EBEBEB] transition-colors cursor-pointer text-[#616161]"
            @click="handleClose(close)"
          >
            <span class="material-symbols-outlined text-[2.4rem]">close</span>
          </button>
        </div>

        <!-- Body -->
        <div class="p-[2.4rem] flex flex-col gap-y-[2rem]">
          <!-- Advisory Note -->
          <div class="p-3 rounded-[8px] bg-blue-50 border border-blue-200 text-blue-900 text-[1.3rem] flex items-start gap-2.5">
            <span class="material-symbols-outlined text-blue-600 text-[1.8rem] shrink-0 mt-0.5">info</span>
            <div>
              <p class="font-[500] leading-[1.7rem]">
                Minimal registration creates the merchant and store immediately. Set an initial password or generate one below — the merchant will be required to reset it on first login.
              </p>
            </div>
          </div>

          <!-- Outcome Warning / Error Callouts -->
          <div
            v-if="outcome === 'EMAIL_ALREADY_REGISTERED_UNVERIFIED'"
            class="p-4 rounded-[8px] bg-amber-50 border border-amber-300 text-amber-950 text-[1.3rem] flex items-start gap-3"
            data-testid="outcome-unverified-alert"
          >
            <span class="material-symbols-outlined text-amber-600 text-[2rem] shrink-0 mt-0.5">warning</span>
            <div>
              <h4 class="font-[700] text-amber-950 text-[1.4rem]">Email Already Registered (Unverified)</h4>
              <p class="mt-1 text-amber-800 leading-[1.8rem]">
                {{ outcomeMessage || "This merchant already started registration but has not verified their email. Advise the merchant to check their inbox for their original setup email." }}
              </p>
            </div>
          </div>

          <div
            v-if="outcome === 'EMAIL_ALREADY_REGISTERED'"
            class="p-4 rounded-[8px] bg-rose-50 border border-rose-300 text-rose-950 text-[1.3rem] flex items-start gap-3"
            data-testid="outcome-verified-alert"
          >
            <span class="material-symbols-outlined text-rose-600 text-[2rem] shrink-0 mt-0.5">error</span>
            <div>
              <h4 class="font-[700] text-rose-950 text-[1.4rem]">Email Already Registered</h4>
              <p class="mt-1 text-rose-800 leading-[1.8rem]">
                {{ outcomeMessage || "An account with this email address already exists and is verified. Duplicate registration is not permitted." }}
              </p>
            </div>
          </div>

          <div
            v-if="outcome === 'ERROR'"
            class="p-4 rounded-[8px] bg-rose-50 border border-rose-300 text-rose-950 text-[1.3rem] flex items-start gap-3"
            data-testid="outcome-error-alert"
          >
            <span class="material-symbols-outlined text-rose-600 text-[2rem] shrink-0 mt-0.5">error</span>
            <div>
              <h4 class="font-[700] text-rose-950 text-[1.4rem]">Registration Failed</h4>
              <p class="mt-1 text-rose-800 leading-[1.8rem]">
                {{ outcomeMessage || "An error occurred during registration. Please try again." }}
              </p>
            </div>
          </div>

          <div
            v-if="outcome === 'CREATED'"
            class="p-4 rounded-[8px] bg-green-50 border border-green-300 text-green-950 text-[1.3rem] flex items-start gap-3"
            data-testid="outcome-created-alert"
          >
            <span class="material-symbols-outlined text-green-600 text-[2rem] shrink-0 mt-0.5">check_circle</span>
            <div class="flex-1">
              <h4 class="font-[700] text-green-950 text-[1.4rem]">Merchant Registered</h4>
              <p class="mt-1 text-green-800 leading-[1.8rem]">
                The merchant account was created successfully. Share the password below with the merchant so they can sign in.
              </p>
              <div v-if="createdPassword" class="mt-3 flex items-center gap-2">
                <code class="flex-1 rounded-[8px] bg-white border border-green-300 px-[1.2rem] py-[0.9rem] text-[1.4rem] font-[600] text-[#1B1B19] break-all">{{ createdPassword }}</code>
                <button
                  type="button"
                  class="px-[1.4rem] py-[0.9rem] rounded-[8px] bg-green-600 text-white text-[1.3rem] font-[600] hover:bg-green-700 transition-colors cursor-pointer shrink-0"
                  @click="copyPassword"
                >
                  {{ copied ? "Copied" : "Copy" }}
                </button>
              </div>
              <button
                type="button"
                class="mt-4 px-[2rem] py-[0.9rem] rounded-[8px] bg-primary text-white text-[1.4rem] font-[700] hover:bg-primary/90 transition-colors cursor-pointer"
                @click="handleClose(close)"
              >
                Done
              </button>
            </div>
          </div>

          <Form
            v-if="outcome !== 'CREATED'"
            v-slot="{ values, setFieldValue }"
            :validation-schema="registerMerchantSchema"
            :initial-values="initialFormValues"
            class="flex flex-col gap-y-[1.6rem]"
            @submit="(formValues, actions) => handleSubmit(formValues, actions)"
          >
            <!-- Owner Name -->
            <div>
              <label class="block font-[600] text-[1.4rem] text-[#1B1B19] mb-[0.6rem]">
                Owner Full Name <span class="text-rose-500">*</span>
              </label>
              <Field v-slot="{ field, errors }" name="ownerName">
                <input
                  v-bind="field"
                  type="text"
                  placeholder="e.g. John Doe"
                  class="w-full h-[44px] rounded-[8px] border px-[1.4rem] text-[1.4rem] text-[#1B1B19] outline-none transition-colors"
                  :class="errors.length ? 'border-rose-400 bg-rose-50' : 'border-[#E0E0E0] focus:border-primary'"
                >
                <span v-if="errors.length" class="text-[1.2rem] text-rose-500 mt-1 block">{{ errors[0] }}</span>
              </Field>
            </div>

            <!-- Owner Email -->
            <div>
              <label class="block font-[600] text-[1.4rem] text-[#1B1B19] mb-[0.6rem]">
                Owner Email Address <span class="text-rose-500">*</span>
              </label>
              <Field v-slot="{ field, errors }" name="ownerEmail">
                <input
                  v-bind="field"
                  type="email"
                  placeholder="e.g. merchant@example.com"
                  class="w-full h-[44px] rounded-[8px] border px-[1.4rem] text-[1.4rem] text-[#1B1B19] outline-none transition-colors"
                  :class="errors.length ? 'border-rose-400 bg-rose-50' : 'border-[#E0E0E0] focus:border-primary'"
                >
                <span v-if="errors.length" class="text-[1.2rem] text-rose-500 mt-1 block">{{ errors[0] }}</span>
              </Field>
            </div>

            <!-- Business Name -->
            <div>
              <label class="block font-[600] text-[1.4rem] text-[#1B1B19] mb-[0.6rem]">
                Business / Store Name <span class="text-rose-500">*</span>
              </label>
              <Field v-slot="{ field, errors }" name="businessName">
                <input
                  v-bind="field"
                  type="text"
                  placeholder="e.g. Acme Superstore"
                  class="w-full h-[44px] rounded-[8px] border px-[1.4rem] text-[1.4rem] text-[#1B1B19] outline-none transition-colors"
                  :class="errors.length ? 'border-rose-400 bg-rose-50' : 'border-[#E0E0E0] focus:border-primary'"
                >
                <span v-if="errors.length" class="text-[1.2rem] text-rose-500 mt-1 block">{{ errors[0] }}</span>
              </Field>
            </div>

            <!-- Password (optional) -->
            <div>
              <label class="block font-[600] text-[1.4rem] text-[#1B1B19] mb-[0.6rem]">
                Initial Password
                <span class="text-[1.2rem] text-[#616161] font-[400]">(optional — leave blank to auto-generate)</span>
              </label>
              <div class="flex items-stretch gap-[0.8rem]">
                <input
                  v-model="password"
                  type="text"
                  placeholder="Set a password or click Generate"
                  class="flex-1 h-[44px] rounded-[8px] border border-[#E0E0E0] px-[1.4rem] text-[1.4rem] text-[#1B1B19] outline-none transition-colors focus:border-primary"
                >
                <button
                  type="button"
                  class="px-[1.4rem] rounded-[8px] border border-primary text-primary text-[1.3rem] font-[600] hover:bg-primary/5 transition-colors cursor-pointer"
                  @click="generatePassword"
                >
                  Generate
                </button>
              </div>
            </div>

            <!-- Storefront Options -->
            <div class="rounded-[8px] border border-[#E0E0E0] bg-[#FAFAFA] p-[1.6rem] space-y-[1.4rem]">
              <div>
                <h3 class="font-[700] text-[1.4rem] text-[#1B1B19]">Storefront Options</h3>
                <p class="text-[1.2rem] text-[#616161] mt-[0.2rem]">
                  Optional showcase and white-label flags applied when creating the store.
                </p>
              </div>

              <!-- Official Demo Store -->
              <div class="space-y-[1rem]">
                <Field v-slot="{ field }" name="isDemoStore" type="checkbox" :value="true" :unchecked-value="false">
                  <label class="flex items-start gap-[1rem] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      :checked="Boolean(values.isDemoStore)"
                      class="mt-[0.2rem] h-[1.8rem] w-[1.8rem] rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                      @change="
                        (event) => {
                          const checked = Boolean(event.target.checked);
                          field.onChange(checked);
                          if (!checked) {
                            setFieldValue('demoMode', '');
                          }
                        }
                      "
                    >
                    <span>
                      <span class="block font-[600] text-[1.4rem] text-[#1B1B19]">Official Demo Store</span>
                      <span class="block text-[1.2rem] text-[#616161]">
                        Automatically classifies this store as an Internal merchant.
                      </span>
                    </span>
                  </label>
                </Field>

                <div v-if="values.isDemoStore" class="pl-[2.8rem]">
                  <Field v-slot="{ field, errors }" name="demoMode">
                    <BaseSelectInput
                      :model-value="field.value || ''"
                      :options="demoModeOptions"
                      label="Demo Mode *"
                      placeholder="Select a demo mode"
                      :error="errors[0]"
                      @update:model-value="field.onChange($event)"
                    />
                  </Field>
                </div>
              </div>

              <!-- Hide Powered by ShopSynch Badge -->
              <div class="border-t border-[#E0E0E0] pt-[1.2rem]">
                <Field v-slot="{ field }" name="hidePoweredByBadge" type="checkbox" :value="true" :unchecked-value="false">
                  <label class="flex items-start gap-[1rem] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      :checked="Boolean(values.hidePoweredByBadge)"
                      class="mt-[0.2rem] h-[1.8rem] w-[1.8rem] rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                      @change="(event) => field.onChange(Boolean(event.target.checked))"
                    >
                    <span class="font-[600] text-[1.4rem] text-[#1B1B19]">
                      Hide &ldquo;Powered by ShopSynch&rdquo; badge (Paid Add-On)
                    </span>
                  </label>
                </Field>
              </div>
            </div>

            <!-- Footer Buttons -->
            <div class="flex items-center justify-end gap-[1.2rem] pt-[1.6rem] border-t border-[#E0E0E0] mt-[0.8rem]">
              <button
                type="button"
                class="px-[1.8rem] py-[1rem] rounded-[8px] border border-[#E0E0E0] text-[1.4rem] font-[600] text-[#616161] hover:bg-[#F5F5F5] transition-colors cursor-pointer"
                @click="handleClose(close)"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="submit-register-merchant"
                :disabled="isSubmitting"
                class="px-[2.2rem] py-[1rem] rounded-[8px] bg-primary text-white text-[1.4rem] font-[700] hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2"
              >
                <span v-if="isSubmitting" class="animate-spin material-symbols-outlined text-[1.8rem]">progress_activity</span>
                <span>{{ isSubmitting ? "Registering..." : "Register Merchant" }}</span>
              </button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  </vue-final-modal>
</template>

<script setup>
import { VueFinalModal, useVfm } from "vue-final-modal";
import { Form, Field } from "vee-validate";
import { registerMerchantSchema } from "~/schemas/merchantSchema";
import { DEMO_MODES } from "~/schemas/growth.schema";
import { useAdminMerchantsStore } from "~/stores/adminMerchants.store.js";
import { useToastStore } from "~/stores/toast.store.js";

const emit = defineEmits(["registered", "closed"]);

const adminMerchantsStore = useAdminMerchantsStore();
const toastStore = useToastStore();
const vfm = useVfm();

const initialFormValues = {
  ownerName: "",
  ownerEmail: "",
  businessName: "",
  isDemoStore: false,
  demoMode: "",
  hidePoweredByBadge: false,
};

const demoModeLabels = {
  RETAIL: "Retail",
  BOOKING: "Booking",
  PREORDER: "Preorder",
  MADE_TO_ORDER: "Made to Order",
  SCHEDULED_WINDOW: "Scheduled Window",
};

const demoModeOptions = DEMO_MODES.map((mode) => ({
  label: demoModeLabels[mode] || mode,
  value: mode,
}));

const isSubmitting = ref(false);
const outcome = ref(null);
const outcomeMessage = ref("");
const password = ref("");
const createdPassword = ref("");
const copied = ref(false);

function handleClose(close) {
  outcome.value = null;
  outcomeMessage.value = "";
  password.value = "";
  createdPassword.value = "";
  copied.value = false;
  if (typeof close === "function") {
    close();
  } else {
    vfm.close("registerMerchantModal");
  }
  emit("closed");
}

function generatePassword() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
  const values = new Uint32Array(16);
  crypto.getRandomValues(values);
  let generated = "";
  for (const value of values) {
    generated += characters[value % characters.length];
  }
  password.value = generated;
}

async function copyPassword() {
  try {
    await navigator.clipboard.writeText(createdPassword.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    // Clipboard access can be denied; the password stays visible to copy manually.
  }
}

async function handleSubmit(values, { resetForm } = {}) {
  if (isSubmitting.value) return;

  isSubmitting.value = true;
  outcome.value = null;
  outcomeMessage.value = "";

  try {
    const response = await adminMerchantsStore.registerMerchant({
      ownerName: values.ownerName.trim(),
      ownerEmail: values.ownerEmail.trim(),
      businessName: values.businessName.trim(),
      password: password.value.trim() || undefined,
      isDemoStore: Boolean(values.isDemoStore),
      demoMode: values.isDemoStore ? (values.demoMode || undefined) : undefined,
      hidePoweredByBadge: Boolean(values.hidePoweredByBadge),
    });

    const result = response?.data;
    if (result?.outcome === "CREATED") {
      toastStore.success(result.message || "Merchant registered successfully", "");
      outcome.value = "CREATED";
      createdPassword.value = result.password || password.value || "";
      emit("registered", result);
      if (typeof resetForm === "function") {
        resetForm();
      }
    } else if (result?.outcome === "EMAIL_ALREADY_REGISTERED_UNVERIFIED") {
      outcome.value = "EMAIL_ALREADY_REGISTERED_UNVERIFIED";
      outcomeMessage.value = result.message;
    } else if (result?.outcome === "EMAIL_ALREADY_REGISTERED") {
      outcome.value = "EMAIL_ALREADY_REGISTERED";
      outcomeMessage.value = result.message;
    } else {
      outcome.value = "ERROR";
      outcomeMessage.value =
        result?.message ||
        response?.message ||
        "Registration could not be confirmed. Please check the merchants list before retrying.";
    }
  } catch (err) {
    outcome.value = "ERROR";
    outcomeMessage.value =
      err?.data?.message || err?.message || "An error occurred during registration.";
  } finally {
    isSubmitting.value = false;
  }
}
</script>
