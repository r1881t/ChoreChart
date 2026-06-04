const STORAGE_KEY = "household-chore-dashboard-v2";

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const demoState = {
  completedCount: 9,
  dailyPlans: {},
  capacityByDay: [4, 3, 4, 3, 5, 3, 8],
  chores: [
    {
      type: "routine",
      id: "make-bed",
      title: "Make the bed",
      frequencyDays: 1,
      weight: 1,
      lastDone: "2026-06-02",
      completions: [],
    },
    {
      type: "routine",
      id: "kitchen-reset",
      title: "Kitchen reset",
      frequencyDays: 1,
      weight: 2,
      lastDone: "2026-06-02",
      completions: [],
    },
    {
      type: "maintenance",
      id: "vacuum-main",
      title: "Vacuum main rooms",
      frequencyDays: 4,
      weight: 3,
      lastDone: "2026-05-30",
      completions: [],
    },
    {
      type: "maintenance",
      id: "bathroom-sink",
      title: "Bathroom sink and mirror",
      frequencyDays: 5,
      weight: 2,
      lastDone: "2026-05-29",
      completions: [],
    },
    {
      type: "maintenance",
      id: "trash",
      title: "Empty trash cans",
      frequencyDays: 3,
      weight: 1,
      lastDone: "2026-06-01",
      completions: [],
    },
    {
      type: "maintenance",
      id: "laundry",
      title: "Fold laundry basket",
      frequencyDays: 6,
      weight: 3,
      lastDone: "2026-05-28",
      completions: [],
    },
    {
      type: "maintenance",
      id: "floors",
      title: "Mop kitchen floor",
      frequencyDays: 10,
      weight: 4,
      lastDone: "2026-05-25",
      completions: [],
    },
  ],
};

let state = loadState();

function loadState() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return structuredClone(demoState);

  try {
    return normalizeState(JSON.parse(stored));
  } catch {
    return structuredClone(demoState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalizeState(nextState) {
  return {
    completedCount: nextState.completedCount ?? 0,
    dailyPlans: nextState.dailyPlans ?? {},
    capacityByDay: nextState.capacityByDay ?? structuredClone(demoState.capacityByDay),
    chores: (nextState.chores ?? []).map((chore) => ({
      id: chore.id,
      title: chore.title,
      type: chore.type === "routine" ? "routine" : "maintenance",
      frequencyDays: Number(chore.frequencyDays) || 1,
      weight: Number(chore.weight) || 1,
      lastDone: chore.lastDone || "",
      completions: chore.completions ?? [],
    })),
  };
}

function toDateOnly(date) {
  if (typeof date === "string") {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  const clone = new Date(date);
  clone.setHours(0, 0, 0, 0);
  return clone;
}

function formatDate(date) {
  const localDate = toDateOnly(date);
  const year = localDate.getFullYear();
  const month = String(localDate.getMonth() + 1).padStart(2, "0");
  const day = String(localDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const next = toDateOnly(date);
  next.setDate(next.getDate() + days);
  return next;
}

function daysBetween(start, end) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((toDateOnly(end) - toDateOnly(start)) / msPerDay);
}

function getDaysSince(chore, date) {
  if (!chore.lastDone) return Number.POSITIVE_INFINITY;
  return Math.max(0, daysBetween(chore.lastDone, date));
}

function getChoreScore(chore, date) {
  const daysSince = getDaysSince(chore, date);
  if (!Number.isFinite(daysSince)) return chore.type === "routine" ? 1 : 999;
  if (chore.type === "routine") return daysSince >= chore.frequencyDays ? 1 : daysSince / chore.frequencyDays;

  return daysSince / chore.frequencyDays;
}

function isDoneOn(chore, date) {
  const dateKey = formatDate(date);
  return chore.completions?.some((completion) => completion.date === dateKey);
}

function getTodayPlan() {
  const today = new Date();
  const dateKey = formatDate(today);
  const dayIndex = today.getDay();

  if (!state.dailyPlans[dateKey]) {
    const plan = planDay(state.chores, today, state.capacityByDay[dayIndex]);
    state.dailyPlans[dateKey] = plan.chores.map((chore) => chore.id);
  }

  const plannedIds = new Set(state.dailyPlans[dateKey]);
  const chores = state.chores
    .filter((chore) => plannedIds.has(chore.id))
    .map((chore) => ({
      ...chore,
      daysSince: getDaysSince(chore, today),
      score: getChoreScore(chore, today),
      doneToday: isDoneOn(chore, today),
    }))
    .sort((a, b) => Number(a.doneToday) - Number(b.doneToday) || b.score - a.score);

  const load = chores.reduce((total, chore) => total + chore.weight, 0);
  const completed = chores.filter((chore) => chore.doneToday).length;

  return { chores, load, completed, capacity: state.capacityByDay[dayIndex] };
}

function refreshTodayPlan() {
  const today = new Date();
  const dateKey = formatDate(today);
  const dayIndex = today.getDay();
  const completedTodayIds = state.chores.filter((chore) => isDoneOn(chore, today)).map((chore) => chore.id);
  const plan = planDay(state.chores, today, state.capacityByDay[dayIndex]);

  state.dailyPlans[dateKey] = [...new Set([...completedTodayIds, ...plan.chores.map((chore) => chore.id)])];
}

function planDay(chores, date, capacity) {
  const dueChores = chores
    .filter((chore) => !isDoneOn(chore, date))
    .map((chore) => ({
      ...chore,
      daysSince: getDaysSince(chore, date),
      score: getChoreScore(chore, date),
    }))
    .filter((chore) => chore.score >= 1)
    .sort((a, b) => b.score - a.score || b.weight - a.weight || a.title.localeCompare(b.title));

  const dueRoutines = dueChores.filter((chore) => chore.type === "routine");
  const dueMaintenance = dueChores.filter((chore) => chore.type !== "routine");
  const selectedRoutines = chooseChoresForCapacity(dueRoutines, capacity);
  const routineLoad = selectedRoutines.reduce((total, chore) => total + chore.weight, 0);
  const selectedMaintenance = chooseChoresForCapacity(dueMaintenance, Math.max(0, capacity - routineLoad));
  const selected = [...selectedRoutines, ...selectedMaintenance].sort(
    (a, b) =>
      Number(b.type === "routine") - Number(a.type === "routine") ||
      b.score - a.score ||
      b.weight - a.weight ||
      a.title.localeCompare(b.title),
  );
  const load = selected.reduce((total, chore) => total + chore.weight, 0);

  return { chores: selected, load, capacity };
}

function chooseChoresForCapacity(chores, capacity) {
  if (chores.length === 0) return [];

  const normalizedCapacity = Math.max(0, Math.floor(Number(capacity) || 0));
  const choresThatFit = chores.filter((chore) => chore.weight <= normalizedCapacity);

  if (choresThatFit.length === 0) {
    return [chores[0]];
  }

  const emptyPlan = { chores: [], load: 0, value: 0 };
  const bestByLoad = Array.from({ length: normalizedCapacity + 1 }, () => emptyPlan);

  for (const chore of choresThatFit) {
    const choreValue = getSchedulingValue(chore);

    for (let load = normalizedCapacity; load >= chore.weight; load -= 1) {
      const previous = bestByLoad[load - chore.weight];
      const candidate = {
        chores: [...previous.chores, chore],
        load: previous.load + chore.weight,
        value: previous.value + choreValue,
      };

      if (isBetterPlan(candidate, bestByLoad[load])) {
        bestByLoad[load] = candidate;
      }
    }
  }

  const bestPlan = bestByLoad.reduce((best, plan) => (isBetterPlan(plan, best) ? plan : best), emptyPlan);

  return bestPlan.chores.sort(
    (a, b) => b.score - a.score || b.weight - a.weight || a.title.localeCompare(b.title),
  );
}

function getSchedulingValue(chore) {
  if (chore.type === "routine") return chore.score * chore.weight;

  const overdueDays = Number.isFinite(chore.daysSince)
    ? Math.max(0, chore.daysSince - chore.frequencyDays)
    : chore.frequencyDays;

  return chore.score * chore.weight + overdueDays / chore.frequencyDays;
}

function isBetterPlan(candidate, current) {
  return (
    candidate.value > current.value ||
    (candidate.value === current.value && candidate.load > current.load) ||
    (candidate.value === current.value &&
      candidate.load === current.load &&
      candidate.chores.length < current.chores.length)
  );
}

function planWeek() {
  const simulatedChores = structuredClone(state.chores);
  const today = toDateOnly(new Date());

  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index);
    const dayIndex = date.getDay();
    const plan = planDay(simulatedChores, date, state.capacityByDay[dayIndex]);

    for (const chore of plan.chores) {
      const match = simulatedChores.find((item) => item.id === chore.id);
      if (match) match.lastDone = formatDate(date);
    }

    return { date, dayIndex, ...plan };
  });
}

function render() {
  renderHeader();
  renderToday();
  renderWeek();
  renderSettings();
  saveState();
}

function renderPlanner() {
  renderHeader();
  renderToday();
  renderWeek();
  saveState();
}

function renderHeader() {
  document.querySelector("#completed-count").textContent =
    `${state.completedCount} completed chore${state.completedCount === 1 ? "" : "s"}`;
}

function renderToday() {
  const today = new Date();
  const dayIndex = today.getDay();
  const plan = getTodayPlan();
  const container = document.querySelector("#today-chores");

  document.querySelector("#today-date").textContent =
    `${dayNames[dayIndex]}, ${today.toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;
  document.querySelector("#today-load").textContent = `${plan.load} / ${plan.capacity}`;
  document.querySelector("#today-progress").textContent = `${plan.completed} / ${plan.chores.length}`;

  if (plan.chores.length === 0) {
    container.innerHTML = `<div class="empty-state">All clear for today. Future-you gets a little breathing room.</div>`;
    return;
  }

  container.innerHTML = plan.chores.map(renderChoreCard).join("");
}

function renderChoreCard(chore) {
  const overdueDays = Number.isFinite(chore.daysSince)
    ? Math.max(0, chore.daysSince - chore.frequencyDays)
    : 0;
  const overdueTag =
    chore.type === "maintenance" && overdueDays > 0
      ? `<span class="tag overdue">${overdueDays}d overdue</span>`
      : "";
  const doneTag = chore.doneToday ? `<span class="tag done-tag">done today</span>` : "";
  const typeTag =
    chore.type === "routine"
      ? `<span class="tag routine">routine reset</span>`
      : `<span class="tag maintenance">maintenance</span>`;

  return `
    <article class="chore-card ${chore.doneToday ? "done" : ""}">
      <div class="checkmark" aria-hidden="true">&#10003;</div>
      <div>
        <p class="chore-title">${escapeHtml(chore.title)}</p>
        <p class="chore-meta">
          ${typeTag}
          <span class="tag">every ${chore.frequencyDays}d</span>
          <span class="tag">weight ${chore.weight}</span>
          ${overdueTag}
          ${doneTag}
        </p>
      </div>
      <button class="complete-button" type="button" data-complete="${chore.id}" ${chore.doneToday ? "disabled" : ""}>
        ${chore.doneToday ? "Completed" : "Complete"}
      </button>
    </article>
  `;
}

function renderWeek() {
  const days = planWeek();
  const container = document.querySelector("#week-grid");

  container.innerHTML = days
    .map((day, index) => {
      const chores = day.chores.length
        ? day.chores
            .map((chore) => `<li>${escapeHtml(chore.title)} <span class="meta">(${chore.weight})</span></li>`)
            .join("")
        : `<li class="meta">No chores planned</li>`;

      return `
        <article class="day-card ${index === 0 ? "today" : ""}">
          <p class="eyebrow">${dayLabels[day.dayIndex]}</p>
          <h3>${day.date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</h3>
          <p class="meta">Load ${day.load} / ${day.capacity}</p>
          <ul>${chores}</ul>
        </article>
      `;
    })
    .join("");
}

function renderSettings() {
  renderCapacityList();
  renderAllChores();
}

function renderCapacityList() {
  const container = document.querySelector("#capacity-list");
  container.innerHTML = dayNames
    .map(
      (day, index) => `
        <label class="capacity-item">
          ${day}
          <input data-capacity="${index}" type="number" min="0" max="20" value="${state.capacityByDay[index]}" />
        </label>
      `,
    )
    .join("");
}

function renderAllChores() {
  const container = document.querySelector("#all-chores");
  const today = new Date();
  container.innerHTML = state.chores
    .map(
      (chore) => {
        const doneToday = isDoneOn(chore, today);
        const typeLabel = chore.type === "routine" ? "routine reset" : "maintenance";
        return `
        <div class="all-chore-row">
          <div>
            <strong>${escapeHtml(chore.title)}</strong>
            <p class="chore-meta">
              <span class="tag ${chore.type}">${typeLabel}</span>
              <span class="tag">every ${chore.frequencyDays}d</span>
              <span class="tag">weight ${chore.weight}</span>
              <span class="tag">last done ${chore.lastDone || "never"}</span>
            </p>
          </div>
          <button class="secondary-button" type="button" data-complete="${chore.id}" ${doneToday ? "disabled" : ""}>
            ${doneToday ? "Done today" : "Complete today"}
          </button>
          <button class="delete-button" type="button" data-delete="${chore.id}">Delete</button>
        </div>
      `;
      },
    )
    .join("");
}

function completeChore(choreId) {
  const chore = state.chores.find((item) => item.id === choreId);
  if (!chore) return;

  const today = formatDate(new Date());
  if (isDoneOn(chore, new Date())) return;

  state.dailyPlans[today] = [...new Set([...(state.dailyPlans[today] || []), choreId])];
  chore.lastDone = today;
  chore.completions = [...(chore.completions || []), { date: today }];
  state.completedCount += 1;
  render();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.querySelector(".segmented-control").addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (!button) return;

  const view = button.dataset.view;
  document.querySelectorAll(".segment").forEach((segment) => {
    const isActive = segment.dataset.view === view;
    segment.classList.toggle("active", isActive);
    segment.setAttribute("aria-selected", String(isActive));
  });

  document.querySelectorAll(".dashboard-view").forEach((section) => {
    section.classList.toggle("hidden", section.id !== `${view}-view`);
  });
});

document.addEventListener("click", (event) => {
  const completeButton = event.target.closest("[data-complete]");
  if (completeButton) completeChore(completeButton.dataset.complete);

  const deleteButton = event.target.closest("[data-delete]");
  if (deleteButton) {
    state.chores = state.chores.filter((chore) => chore.id !== deleteButton.dataset.delete);
    render();
  }
});

document.querySelector("#capacity-list").addEventListener("input", (event) => {
  const input = event.target.closest("[data-capacity]");
  if (!input) return;

  state.capacityByDay[Number(input.dataset.capacity)] = Number(input.value);
  refreshTodayPlan();
  renderPlanner();
});

document.querySelector("#chore-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const title = data.get("title").trim();

  state.chores.push({
    id: `${Date.now()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    title,
    type: data.get("type"),
    frequencyDays: Number(data.get("frequencyDays")),
    weight: Number(data.get("weight")),
    lastDone: data.get("lastDone") || "",
    completions: [],
  });

  refreshTodayPlan();
  form.reset();
  form.elements.type.value = "maintenance";
  form.elements.frequencyDays.value = 7;
  form.elements.weight.value = 2;
  render();
});

document.querySelector("#reset-demo").addEventListener("click", () => {
  state = structuredClone(demoState);
  render();
});

refreshTodayPlan();
render();
