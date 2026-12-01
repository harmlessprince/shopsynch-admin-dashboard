<script setup>
const route = useRoute();

const tabs = [
  { name: "Overview", link: "/dashboard/lifecycle" },
  { name: "Outreach Queue", link: "/dashboard/lifecycle/outreach" },
  { name: "Tips", link: "/dashboard/lifecycle/tips" },
  { name: "Test stores", link: "/dashboard/lifecycle/test-stores" },
];

// Overview lives at the section root, so it must match exactly or it would stay lit on every tab.
function isActive(link) {
  return link === "/dashboard/lifecycle" ? route.path === link : route.path.startsWith(link);
}
</script>

<template>
  <div class="w-full bg-white rounded-[10px] border border-slate-200/80 shadow-sm overflow-hidden">
    <div class="flex items-center gap-x-[1.2rem] px-[2.4rem] pt-[1.8rem] pb-[1rem] border-b border-slate-100">
      <span class="material-symbols-outlined text-primary text-[2.4rem]">mark_email_read</span>
      <div>
        <h1 class="text-[1.8rem] font-[700] text-slate-900">Lifecycle Messaging</h1>
        <p class="text-[1.25rem] text-slate-500">Weekly merchant emails, the tips behind them, and who needs a call</p>
      </div>
    </div>
    <div class="flex items-end gap-x-[1rem] sm:gap-x-[2.4rem] px-[1.6rem] sm:px-[2.4rem] overflow-x-auto no-scrollbar">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.link"
        :to="tab.link"
        class="group relative py-[1.4rem] text-[1.4rem] font-[600] transition-colors whitespace-nowrap"
        :class="isActive(tab.link) ? 'text-primary' : 'text-slate-500 hover:text-slate-900'"
      >
        <span>{{ tab.name }}</span>
        <div v-if="isActive(tab.link)" class="absolute bottom-0 left-0 h-[3px] w-full rounded-t-sm bg-primary" />
      </NuxtLink>
    </div>
  </div>
</template>
