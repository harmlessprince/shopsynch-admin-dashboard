<script setup>
import { VueFinalModal, useVfm } from "vue-final-modal";
import { useForm } from "vee-validate";
import { lifecycleTipFormSchema, LIFECYCLE_TIP_STAGES } from "~/schemas/lifecycleSchema";
import { useAdminLifecycleStore } from "~/stores/adminLifecycle.store.js";
import { useErrorStore } from "~/stores/error.store.js";
import { logger } from "~/utils/helpers.js";
import { lifecycleStageLabels } from "~/utils/outreachFlags.js";

// A tip row from the tips list, or null to write a new one.
const props = defineProps({
  tip: { type: Object, default: null },
});
const emit = defineEmits(["saved", "closed"]);

const lifecycleStore = useAdminLifecycleStore();
const errorStore = useErrorStore();
const vfm = useVfm();

const isEditing = computed(() => Boolean(props.tip));

function valuesFor(tip) {
  return {
    key: tip?.key ?? "",
    stage: tip?.stage ?? "SETUP_INCOMPLETE",
    triggerKey: tip?.triggerKey ?? "",
    priority: tip?.priority ?? 100,
    subject: tip?.subject ?? "",
    title: tip?.title ?? "",
    body: tip?.body ?? "",
    ctaLabel: tip?.ctaLabel ?? "",
    ctaPath: tip?.ctaPath ?? "",
    active: tip?.active ?? true,
  };
}

const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema: lifecycleTipFormSchema,
  initialValues: valuesFor(null),
});
const [key] = defineField("key");
const [stage] = defineField("stage");
const [triggerKey] = defineField("triggerKey");
const [priority] = defineField("priority");
const [subject] = defineField("subject");
const [title] = defineField("title");
const [body] = defineField("body");
const [ctaLabel] = defineField("ctaLabel");
const [ctaPath] = defineField("ctaPath");
const [active] = defineField("active");

const stageOptions = LIFECYCLE_TIP_STAGES.map((stageCode) => ({
  label: lifecycleStageLabels[stageCode] || stageCode,
  value: stageCode,
}));

// A tip can only hang off a trigger that belongs to its stage, so the list follows the stage.
const triggerOptions = computed(() =>
  lifecycleStore.triggers
    .filter((trigger) => trigger.stage === stage.value)
    .map((trigger) => ({ label: trigger.key, value: trigger.key })),
);
const selectedTrigger = computed(() => lifecycleStore.triggers.find((trigger) => trigger.key === triggerKey.value));

// Changing the stage leaves the old trigger pointing at the wrong stage, so clear it.
watch(stage, () => {
  if (triggerKey.value && selectedTrigger.value?.stage !== stage.value) triggerKey.value = "";
});

watch(
  () => props.tip,
  async (tip) => {
    resetForm({ values: valuesFor(tip) });
    errorStore.setValidationErrors({});
    try {
      await lifecycleStore.fetchTriggers();
    } catch (err) {
      logger.error("Failed to load the lifecycle triggers", err);
    }
  },
  { immediate: true },
);

function handleClose(close) {
  if (typeof close === "function") {
    close();
  } else {
    vfm.close("lifecycleTipModal");
  }
  emit("closed");
}

const submit = handleSubmit(async (values) => {
  try {
    if (isEditing.value) {
      const { key: _unusedKey, ...updateValues } = values;
      await lifecycleStore.updateTip(props.tip.id, updateValues);
    } else {
      await lifecycleStore.createTip(values);
    }
    emit("saved");
    handleClose();
  } catch (err) {
    // A 422 is already on the error store and shows beside its field. A bad key shows on the key field.
    logger.error("Failed to save the lifecycle tip", err);
  }
});

function fieldError(name) {
  return errors.value[name] || errorStore.validationErrors?.[name];
}
</script>

<template>
  <vue-final-modal
    v-slot="{ close }"
    modal-id="lifecycleTipModal"
    :lock-scroll="false"
    @click-outside="handleClose(close)"
  >
    <div class="w-[calc(100vw-3.2rem)] sm:w-[720px] max-h-[90vh] overflow-y-auto absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[99999999]">
      <div class="bg-white rounded-[12px] shadow-xl overflow-hidden border border-[#E0E0E0]">
        <div class="flex items-start justify-between gap-[1.2rem] px-[2.4rem] pt-[2.4rem] pb-[1.6rem] border-b border-[#E0E0E0] bg-[#FAFAFA]">
          <div>
            <h2 class="font-[700] text-[1.8rem] text-[#1B1B19]">{{ isEditing ? "Edit tip" : "New tip" }}</h2>
            <p class="mt-[0.4rem] text-[1.3rem] text-slate-600">
              Each week a store gets the highest priority active tip whose trigger matches it, unless it had that tip recently.
            </p>
            <p v-if="isEditing" class="mt-[0.4rem] text-[1.25rem] text-slate-500">
              Saving changes the copy for every store that gets this tip from now on. Version {{ tip.version }} becomes {{ tip.version + 1 }}.
            </p>
          </div>
          <button
            type="button"
            class="p-[0.4rem] rounded-[6px] hover:bg-[#EBEBEB] transition-colors cursor-pointer text-[#616161]"
            @click="handleClose(close)"
          >
            <span class="material-symbols-outlined text-[2.4rem]">close</span>
          </button>
        </div>

        <form class="p-[2.4rem] flex flex-col gap-y-[1.8rem]" @submit.prevent="submit">
          <AppInput
            v-model="key"
            name="key"
            label="Tip key"
            placeholder="setup_verify_email"
            :readonly="isEditing"
            :hint="isEditing ? '' : 'Lowercase letters, numbers and underscores. It cannot change after you save.'"
            :error="fieldError('key')"
          />

          <div class="grid grid-cols-1 gap-[1.6rem] sm:grid-cols-2">
            <BaseSelectInput v-model="stage" name="stage" label="Stage" :options="stageOptions" :error="fieldError('stage')" />
            <BaseSelectInput
              v-model="triggerKey"
              name="triggerKey"
              label="Applies when"
              placeholder="Choose a trigger"
              :options="triggerOptions"
              :error="fieldError('triggerKey')"
            />
          </div>
          <p v-if="selectedTrigger" class="rounded-[8px] bg-slate-50 p-[1rem] text-[1.25rem] text-slate-600">
            {{ selectedTrigger.description }}
          </p>

          <AppInput
            v-model.number="priority"
            name="priority"
            type="number"
            label="Priority"
            hint="Higher goes first when more than one tip matches. The seeded tips use 100."
            :error="fieldError('priority')"
          />

          <AppInput v-model="subject" name="subject" label="Email subject" :error="fieldError('subject')" />
          <AppInput v-model="title" name="title" label="Heading inside the email" :error="fieldError('title')" />
          <BaseTextArea v-model="body" name="body" label="Body" :rows="5" :error="fieldError('body')" />

          <div class="grid grid-cols-1 gap-[1.6rem] sm:grid-cols-2">
            <AppInput v-model="ctaLabel" name="ctaLabel" label="Button label" placeholder="Add a product" :error="fieldError('ctaLabel')" />
            <AppInput
              v-model="ctaPath"
              name="ctaPath"
              label="Button link"
              placeholder="/product"
              hint="A path such as /product opens in the merchant dashboard. A full https:// address is used as it is."
              :error="fieldError('ctaPath')"
            />
          </div>

          <label class="flex cursor-pointer items-start gap-[1rem] rounded-[10px] border border-[#E2E8F0] p-[1.4rem]">
            <input v-model="active" type="checkbox" class="mt-[0.3rem]">
            <span>
              <span class="block text-[1.4rem] font-[700] text-[#0F172A]">Active</span>
              <span class="block text-[1.25rem] text-slate-600">Inactive tips are never sent. Turn a tip off here instead of deleting it.</span>
            </span>
          </label>

          <div class="flex items-center justify-end gap-[1rem] border-t border-[#E0E0E0] pt-[1.6rem]">
            <BaseButton variant="outline" @click="handleClose(close)">Cancel</BaseButton>
            <BaseButton type="submit" :loading="lifecycleStore.tipSaving">{{ isEditing ? "Save changes" : "Create tip" }}</BaseButton>
          </div>
        </form>
      </div>
    </div>
  </vue-final-modal>
</template>
