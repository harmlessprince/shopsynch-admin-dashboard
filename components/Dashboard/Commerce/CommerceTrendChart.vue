<script setup>
import { computed } from "vue";
import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarController,
  LineController,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
} from "chart.js";
import { Bar } from "vue-chartjs";
import {
  formatCommerceMoney,
  formatCompactMoney,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

ChartJS.register(
  Title,
  Tooltip,
  Legend,
  BarController,
  LineController,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
);

const props = defineProps({
  trend: {
    type: Array,
    default: () => [],
  },
  currency: {
    type: String,
    default: "NGN",
  },
  granularity: {
    type: String,
    default: "DAILY",
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

const granularityLabel = computed(() =>
  String(props.granularity || "DAILY").toUpperCase() === "WEEKLY" ? "Weekly" : "Daily",
);

const labels = computed(() => {
  return (props.trend || []).map((point) => {
    if (!point?.bucketStart) return "";
    const date = new Date(point.bucketStart);
    if (Number.isNaN(date.getTime())) return String(point.bucketStart);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  });
});

const chartData = computed(() => {
  const points = props.trend || [];
  return {
    labels: labels.value,
    datasets: [
      {
        type: "line",
        label: `Paid Revenue (${props.currency})`,
        data: points.map((p) => Number(p?.paidRevenue || 0)),
        borderColor: "#10B981",
        backgroundColor: "#10B981",
        borderWidth: 2.5,
        tension: 0.3,
        pointRadius: 3,
        pointHoverRadius: 5,
        yAxisID: "y",
        order: 1,
      },
      {
        type: "bar",
        label: "Total Orders",
        data: points.map((p) => Number(p?.totalOrders || 0)),
        backgroundColor: "rgba(99, 102, 241, 0.32)",
        borderColor: "#6366F1",
        borderWidth: 1,
        borderRadius: 6,
        barPercentage: 0.7,
        categoryPercentage: 0.72,
        yAxisID: "y1",
        order: 2,
      },
      {
        type: "bar",
        label: "Paid Orders",
        data: points.map((p) => Number(p?.paidOrders || 0)),
        backgroundColor: "#4F46E5",
        borderRadius: 6,
        barPercentage: 0.7,
        categoryPercentage: 0.72,
        yAxisID: "y1",
        order: 3,
      },
    ],
  };
});

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: "index",
    intersect: false,
  },
  plugins: {
    legend: {
      position: "top",
      align: "end",
      labels: {
        boxWidth: 14,
        usePointStyle: true,
        pointStyle: "circle",
        font: { size: 13, weight: "600" },
        padding: 16,
      },
    },
    tooltip: {
      backgroundColor: "#1E293B",
      titleFont: { size: 14, weight: "bold" },
      bodyFont: { size: 13 },
      padding: 12,
      cornerRadius: 8,
      callbacks: {
        label: (context) => {
          const val = context.parsed.y ?? 0;
          if (context.dataset.yAxisID === "y") {
            return ` ${context.dataset.label}: ${formatCommerceMoney(val, props.currency)}`;
          }
          return ` ${context.dataset.label}: ${Number(val).toLocaleString()}`;
        },
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { font: { size: 12 }, color: "#64748B" },
    },
    y: {
      type: "linear",
      position: "left",
      beginAtZero: true,
      suggestedMax: 100,
      grid: { color: "#F1F5F9" },
      ticks: {
        precision: 0,
        maxTicksLimit: 5,
        font: { size: 12 },
        color: "#64748B",
        callback: (v) => formatCompactMoney(v, props.currency),
      },
    },
    y1: {
      type: "linear",
      display: true,
      position: "right",
      beginAtZero: true,
      suggestedMax: 5,
      grid: { drawOnChartArea: false },
      ticks: {
        precision: 0,
        maxTicksLimit: 5,
        font: { size: 12 },
        color: "#64748B",
        callback: (v) => Number(v).toLocaleString(),
      },
    },
  },
}));
</script>

<template>
  <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm text-[1.4rem]">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-[1.2rem] mb-[2rem]">
      <div>
        <h2 class="text-[1.8rem] font-[700] text-slate-900">Revenue &amp; Orders Trend</h2>
        <p class="text-[1.3rem] text-slate-500 mt-[0.4rem]">
          {{ granularityLabel }} paid revenue ({{ currency }}) alongside total and paid order volume
        </p>
      </div>
      <span
        class="inline-flex items-center self-start sm:self-auto px-[1rem] py-[0.4rem] rounded-full text-[1.2rem] font-[600] bg-slate-100 text-slate-600 border border-slate-200"
      >
        {{ granularityLabel }} buckets
      </span>
    </div>

    <div class="h-[30rem] w-full relative">
      <div
        v-if="loading"
        class="absolute inset-0 bg-white/70 flex items-center justify-center z-10"
      >
        <div class="flex items-center gap-[0.8rem] text-slate-500 text-[1.4rem] font-[500]">
          <span class="material-symbols-outlined animate-spin text-primary text-[2.2rem]">
            progress_activity
          </span>
          <span>Loading trend data…</span>
        </div>
      </div>

      <div
        v-else-if="!trend || trend.length === 0"
        class="h-full flex flex-col items-center justify-center text-slate-400 text-[1.4rem]"
      >
        <span class="material-symbols-outlined text-[3.6rem] mb-[0.8rem]">show_chart</span>
        <p class="font-[500]">No revenue or order activity recorded for this period</p>
      </div>

      <Bar v-else :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
