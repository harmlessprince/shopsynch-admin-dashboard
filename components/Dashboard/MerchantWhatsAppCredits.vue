<script setup>
import { MAX_WHATSAPP_CREDIT_GRANT } from "~/schemas/whatsAppCreditGrant.schema";

const props = defineProps({
  tenantId: { type: String, required: true },
});

const store = useAdminWhatsAppCreditsStore();

const showModal = ref(false);
const quantity = ref(50);
const reason = ref("");
// One key per open form: a double click or a retry sends the same key, so the backend grants once.
const grantKey = ref("");

watch(quantity, () => store.clearFieldError("quantity"));
watch(reason, () => store.clearFieldError("reason"));

function openModal() {
  store.clearFormErrors();
  quantity.value = 50;
  reason.value = "";
  grantKey.value = crypto.randomUUID();
  showModal.value = true;
}

async function submit() {
  const ok = await store.grant(props.tenantId, {
    quantity: quantity.value,
    reason: reason.value,
    grantKey: grantKey.value,
  });
  if (ok) showModal.value = false;
}

function close() {
  if (!store.saving) showModal.value = false;
}
</script>

<template>
  <div class="mt-[2.4rem] overflow-hidden rounded-[10px] border border-slate-200 bg-white shadow-sm">
    <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
      <span class="material-symbols-outlined text-primary">chat</span>
      <h2 class="text-[1.6rem] font-[700] text-[#000]">WhatsApp message credits</h2>
      <BaseButton class="ml-auto" size="sm" radius="8px" @click="openModal">Grant credits</BaseButton>
    </div>

    <p class="p-[2rem] text-[1.4rem] leading-relaxed text-slate-600">
      Give this store free WhatsApp message credits. Credits are counted in messages, not naira, and they expire like other free credits.
      If the store has not started WhatsApp yet, the credits are held and start counting when it does. Every grant is recorded in
      the audit log with your reason; the store never sees the reason.
    </p>

    <div v-if="showModal" class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-[1.6rem]" role="dialog" aria-modal="true">
      <form class="w-full max-w-[48rem] rounded-[12px] border border-slate-200 bg-white p-[2.4rem] shadow-xl" @submit.prevent="submit">
        <h3 class="text-[1.8rem] font-[700] text-slate-900">Grant WhatsApp message credits</h3>
        <p class="mt-[0.8rem] text-[1.4rem] leading-relaxed text-slate-600">
          Free credits for this store. One grant can give up to {{ MAX_WHATSAPP_CREDIT_GRANT.toLocaleString() }} messages.
        </p>

        <div class="mt-[1.6rem]">
          <AppInput v-model="quantity" type="number" label="Messages to give" :error="store.fieldErrors.quantity" />
        </div>

        <div class="mt-[1.6rem]">
          <BaseTextArea
            v-model="reason"
            label="Reason (required)"
            placeholder="Why is this being given? This is saved in the audit log."
            :rows="3"
            :maxlength="500"
            :error="store.fieldErrors.reason"
          />
        </div>

        <p v-if="store.formError" class="mt-[1.2rem] rounded-[8px] bg-[#FFBFBF] p-[1.2rem] text-[1.3rem] font-[600] text-[#B42318]" role="alert">
          {{ store.formError }}
        </p>

        <div class="mt-[2.4rem] flex justify-end gap-[1.2rem]">
          <BaseButton radius="8px" variant="outline" :disabled="store.saving" @click="close">Cancel</BaseButton>
          <BaseButton radius="8px" bold type="submit" :loading="store.saving">Grant credits</BaseButton>
        </div>
      </form>
    </div>
  </div>
</template>
