<script setup>
import { reactive, computed, watch } from "vue";
import { useAdminEntitlementsFollowingStore } from "~/stores/adminEntitlementsFollowing.store.js";
import { followingStatusMeta } from "~/utils/planVersions.js";

const props = defineProps({
  open: { type: Boolean, required: true },
  planId: { type: String, default: "" },
  planName: { type: String, default: "" },
});

const emit = defineEmits(["update:open", "done"]);
const store = useAdminEntitlementsFollowingStore();

const form = reactive({ following: "true", who: "locked", tenants: "", reason: "" });

const directionOptions = [
  { label: "Follow the newest version", value: "true" },
  { label: "Freeze at their pinned version", value: "false" },
];
const whoOptions = [
  { label: "Only merchants on a price or offer lock (Founding and promos)", value: "locked" },
  { label: "Every merchant on the plan", value: "all" },
];

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    store.resetPreview();
    Object.assign(form, { following: "true", who: "locked", tenants: "", reason: "" });
  },
);
// Any change to the choice invalidates the dry run.
watch(() => [form.following, form.who, form.tenants], () => store.preview && store.resetPreview());

const request = () => {
  const tenantIds = form.tenants.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
  return {
    planId: props.planId,
    onlyPriceLocked: form.who === "locked",
    following: form.following === "true",
    tenantIds: tenantIds.length ? tenantIds : undefined,
  };
};

const preview = computed(() => store.preview);
const runPreview = () => store.previewChange(request());

async function confirm() {
  const saved = await store.confirmChange({ ...request(), reason: form.reason });
  if (saved) {
    emit("done", saved);
    emit("update:open", false);
  }
}
</script>

<template>
  <Drawer :open="open" content-class="p-0" @update:open="emit('update:open', $event)">
    <div class="flex items-center justify-between border-b border-slate-100 px-[2.4rem] py-[1.8rem]">
      <h2 class="text-[1.8rem] font-[700] text-slate-900">Limits and features: {{ planName }}</h2>
      <BaseButton size="sm" radius="8px" variant="ghost" aria-label="Close" @click="emit('update:open', false)">
        <span class="material-symbols-outlined">close</span>
      </BaseButton>
    </div>

    <div class="flex-1 space-y-[2rem] overflow-y-auto px-[2.4rem] py-[2rem] text-[1.4rem] text-dashboard_text_color">
      <p class="rounded-[8px] bg-slate-50 p-[1.2rem] text-[1.3rem] text-slate-600">
        A merchant on a price or offer lock cannot be moved to a newer version, so they stay on the limits and features
        they started with. Make them follow the newest version to give them what later versions add. This never changes
        what they pay and never takes a limit or feature away. Run the dry run first: nothing is changed until you confirm.
      </p>

      <section class="space-y-[1.2rem]">
        <BaseSelectInput v-model="form.following" :options="directionOptions" label="Set merchants to" />
        <BaseSelectInput v-model="form.who" :options="whoOptions" label="Which merchants" />
        <BaseTextArea
          v-model="form.tenants"
          label="Only these merchants (optional)"
          :rows="3"
          placeholder="Merchant ids separated by commas or new lines. Leave empty for everyone the choice above covers."
          :error="store.fieldError('tenantIds')"
        />
        <p v-if="store.fieldError('planId')" class="text-[1.3rem] font-[600] text-[#B42318]">{{ store.fieldError("planId") }}</p>
        <p v-if="store.actionError && !preview" class="rounded-[8px] bg-[#FFBFBF] p-[1.2rem] font-[600] text-[#B42318]">{{ store.actionError }}</p>
        <div class="flex justify-end">
          <BaseButton radius="8px" variant="outline" :loading="store.saving && !preview" @click="runPreview">Run dry run</BaseButton>
        </div>
      </section>

      <template v-if="preview">
        <section class="grid grid-cols-3 gap-[1.2rem] rounded-[8px] border border-slate-200 p-[1.4rem]">
          <div><p class="text-[1.2rem] text-slate-500">Will change</p><p class="text-[1.8rem] font-[700] text-slate-900">{{ preview.willChangeCount }}</p></div>
          <div><p class="text-[1.2rem] text-slate-500">Already set</p><p class="text-[1.8rem] font-[700] text-slate-900">{{ preview.unchangedCount }}</p></div>
          <div><p class="text-[1.2rem] text-slate-500">Skipped</p><p class="text-[1.8rem] font-[700] text-slate-900">{{ preview.skippedCount }}</p></div>
        </section>

        <section>
          <h3 class="mb-[1rem] font-[700] text-slate-900">Affected merchants</h3>
          <p v-if="!preview.items.length" class="py-[2rem] text-center italic text-slate-400">No merchants match this choice.</p>
          <ul v-else class="space-y-[1rem]">
            <li v-for="item in preview.items" :key="item.subscriptionId" class="rounded-[8px] border border-slate-200 p-[1.2rem]" :class="item.status === 'SKIPPED' ? 'bg-slate-50' : ''">
              <div class="flex flex-wrap items-center justify-between gap-[0.8rem]">
                <span class="text-[1.2rem] text-slate-500">Merchant <TenantHoverCard :tenant-id="item.tenantId" /></span>
                <div class="flex items-center gap-[0.6rem]">
                  <StatusBadge v-if="item.priceLocked" tone="neutral" label="Price locked" />
                  <StatusBadge v-bind="followingStatusMeta[item.status] || { label: item.status }" />
                </div>
              </div>
              <p class="mt-[0.4rem] text-[1.2rem] text-slate-500">Pinned to version {{ item.pinnedVersion ?? "none" }}, newest is version {{ item.latestVersion ?? "none" }}</p>
              <p v-if="item.status === 'SKIPPED'" class="mt-[0.6rem] text-[1.3rem] font-[600] text-[#9A4A00]">Skipped: {{ item.skipReason || "no reason given" }}</p>
              <ul v-else-if="item.changes?.length" class="mt-[0.6rem] list-disc pl-[1.8rem] text-slate-700">
                <li v-for="change in item.changes" :key="change">{{ change }}</li>
              </ul>
              <p v-else-if="item.status === 'WILL_CHANGE'" class="mt-[0.6rem] text-slate-500">No limit or feature differs between these versions yet. The setting will apply to future versions.</p>
            </li>
          </ul>
        </section>

        <section class="space-y-[1.2rem] border-t border-slate-100 pt-[1.6rem]">
          <BaseTextArea v-model="form.reason" label="Reason" :rows="3" :maxlength="500" placeholder="Why you are changing these merchants" :error="store.fieldError('reason')" />
          <p v-if="store.actionError" class="rounded-[8px] bg-[#FFBFBF] p-[1.2rem] font-[600] text-[#B42318]">{{ store.actionError }}</p>
          <div class="flex justify-end gap-[1rem]">
            <BaseButton radius="8px" variant="outline" :disabled="store.saving" @click="emit('update:open', false)">Cancel</BaseButton>
            <BaseButton radius="8px" bold :loading="store.saving" :disabled="!preview.willChangeCount" @click="confirm">Confirm change</BaseButton>
          </div>
        </section>
      </template>
    </div>
  </Drawer>
</template>
