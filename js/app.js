/* TaskMaster Pro - app.js
   Vanilla JS + localStorage + Chart.js + SortableJS
   ✅ Multi-user support (per email)
*/
(() => {
  const STORAGE_KEY = "taskmaster_v1_tasks";
  let tasks = [];
  let editingId = null;
  let priorityChart = null;
  let statusChart = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const uid = () =>
    "t_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // -------------------------
  // Session helpers
  // -------------------------
  function getCurrentUser() {
    if (typeof getCurrentUserData === "function") {
      return getCurrentUserData(); // from auth.js
    }
    return { email: localStorage.getItem("taskmaster_session"), name: "" };
  }

  function ensureUserLoggedIn() {
    const user = getCurrentUser();
    if (!user || !user.email) {
      window.location.href = "login.html";
    }
    return user;
  }

  // -------------------------
  // Storage (per user)
  // -------------------------
  function loadTasks() {
    const user = ensureUserLoggedIn();
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}_${user.email}`);
      tasks = raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("Failed to load tasks for user", e);
      tasks = [];
    }
  }

  function saveTasks() {
    const user = getCurrentUser();
    if (!user || !user.email) return;
    localStorage.setItem(`${STORAGE_KEY}_${user.email}`, JSON.stringify(tasks));
  }

  // -------------------------
  // Utils
  // -------------------------
  function formatDate(d) {
    if (!d) return "";
    const dt = new Date(d + "T00:00:00");
    return dt.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // -------------------------
  // Stats
  // -------------------------
  function computeStats() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.progress >= 100).length;
    const overdue = tasks.filter(
      (t) =>
        t.dueDate &&
        new Date(t.dueDate) < startOfDay(new Date()) &&
        t.progress < 100
    ).length;
    const avgProgress = total
      ? Math.round(tasks.reduce((s, t) => s + (t.progress || 0), 0) / total)
      : 0;
    return { total, completed, overdue, avgProgress };
  }

  function renderStats() {
    const { total, completed, overdue, avgProgress } = computeStats();
    $("#statTotal").textContent = total;
    $("#statCompleted").textContent = completed;
    $("#statOverdue").textContent = overdue;
    const bar = $("#avgProgressBar");
    bar.style.width = `${avgProgress}%`;
    bar.textContent = `${avgProgress}%`;
    updateCharts();
  }

  // -------------------------
  // Task rendering
  // -------------------------
  function getPriorityBadge(priority) {
    if (priority === "low")
      return `<span class="badge badge-priority-low"><i class="bi bi-arrow-down-left me-1"></i> Low</span>`;
    if (priority === "medium")
      return `<span class="badge badge-priority-medium"><i class="bi bi-circle-half me-1"></i> Medium</span>`;
    return `<span class="badge badge-priority-high"><i class="bi bi-exclamation-circle me-1"></i> High</span>`;
  }

  function renderTasks() {
    const list = $("#task-list");
    list.innerHTML = "";

    // Filters
    const q = $("#searchInput").value.trim().toLowerCase();
    const statusFilter = $("#statusFilter").value;
    const priorityFilter = $("#priorityFilter").value;
    const sortMode = $("#sortSelect").value;

    let visible = tasks.slice();

    if (q) {
      visible = visible.filter(
        (t) =>
          (t.title && t.title.toLowerCase().includes(q)) ||
          (t.description && t.description.toLowerCase().includes(q)) ||
          (t.tags && t.tags.join(" ").toLowerCase().includes(q))
      );
    }

    if (statusFilter !== "all") {
      visible = visible.filter((t) => {
        if (statusFilter === "not-started") return (t.progress || 0) === 0;
        if (statusFilter === "in-progress")
          return (t.progress || 0) > 0 && (t.progress || 0) < 100;
        if (statusFilter === "done") return (t.progress || 0) >= 100;
        return true;
      });
    }

    if (priorityFilter !== "all") {
      visible = visible.filter((t) => t.priority === priorityFilter);
    }

    if (sortMode === "due-asc") {
      visible.sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
    } else if (sortMode === "due-desc") {
      visible.sort((a, b) => (b.dueDate || "").localeCompare(a.dueDate || ""));
    } else if (sortMode === "priority") {
      const map = { high: 0, medium: 1, low: 2 };
      visible.sort((a, b) => map[a.priority] - map[b.priority]);
    } else if (sortMode === "progress-desc") {
      visible.sort((a, b) => b.progress - a.progress);
    }

    if (!visible.length) {
      list.innerHTML =
        '<div class="text-center text-muted py-4">No tasks — add your first task.</div>';
      return;
    }

    visible.forEach((task) => {
      const overdueClass =
        task.dueDate &&
        new Date(task.dueDate) < startOfDay(new Date()) &&
        task.progress < 100
          ? "border-danger"
          : "";
      const dueText = task.dueDate ? formatDate(task.dueDate) : "No due date";
      const tagsHtml =
        task.tags && task.tags.length
          ? `<div class="mt-2"><small class="text-muted">Tags: ${task.tags
              .map(
                (t) =>
                  `<span class="badge bg-light text-dark me-1">${escapeHtml(
                    t
                  )}</span>`
              )
              .join("")}</small></div>`
          : "";
      const card = document.createElement("div");
      card.className = `card mb-3 ${overdueClass}`;
      card.dataset.id = task.id;
      card.innerHTML = `
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <h6 class="mb-1">${escapeHtml(task.title)}</h6>
              <div class="task-meta">${getPriorityBadge(
                task.priority
              )} · <small class="text-muted">Due: ${escapeHtml(dueText)}</small></div>
              ${
                task.description
                  ? `<p class="mt-2 mb-0 text-muted">${escapeHtml(
                      task.description
                    )}</p>`
                  : ""
              }
              ${tagsHtml}
            </div>
            <div class="text-end">
              <div class="mb-2">
                <strong class="fs-6">${task.progress || 0}%</strong>
              </div>
              <div class="d-flex gap-1">
                <button class="btn btn-sm btn-outline-primary edit-btn"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-outline-success complete-btn"><i class="bi bi-check2"></i></button>
                <button class="btn btn-sm btn-outline-danger delete-btn"><i class="bi bi-trash"></i></button>
              </div>
            </div>
          </div>
          <div class="mt-3">
            <div class="progress">
              <div class="progress-bar" style="width:${task.progress ||
                0}%">${task.progress || 0}%</div>
            </div>
            <div class="mt-2 d-flex gap-2">
              <input type="range" min="0" max="100" value="${
                task.progress || 0
              }" data-id="${task.id}" class="form-range task-range" />
              <small class="text-muted align-self-center">${
                task.dueDate ? formatDate(task.dueDate) : ""
              }</small>
            </div>
          </div>
        </div>
      `;
      list.appendChild(card);
    });

    attachTaskListeners();
  }

  function attachTaskListeners() {
    $$(".edit-btn").forEach(
      (btn) => (btn.onclick = (e) => openEditModal(findClosestId(e.target)))
    );
    $$(".delete-btn").forEach(
      (btn) =>
        (btn.onclick = (e) => {
          const id = findClosestId(e.target);
          if (confirm("Delete this task?")) {
            tasks = tasks.filter((t) => t.id !== id);
            saveTasks();
            renderTasks();
            renderStats();
          }
        })
    );
    $$(".complete-btn").forEach(
      (btn) =>
        (btn.onclick = (e) => {
          const id = findClosestId(e.target);
          const task = tasks.find((t) => t.id === id);
          if (task) {
            task.progress = 100;
            saveTasks();
            renderTasks();
            renderStats();
          }
        })
    );
    $$(".task-range").forEach(
      (range) =>
        (range.oninput = (ev) => {
          const id = ev.target.dataset.id;
          const val = parseInt(ev.target.value, 10) || 0;
          const task = tasks.find((t) => t.id === id);
          if (task) {
            task.progress = val;
            saveTasks();
            const card = document.querySelector(`[data-id="${id}"]`);
            if (card) {
              const bar = card.querySelector(".progress-bar");
              bar.style.width = `${val}%`;
              bar.textContent = `${val}%`;
              const strong = card.querySelector("strong.fs-6");
              if (strong) strong.textContent = `${val}%`;
            }
            renderStats();
          }
        })
    );
  }

  function findClosestId(el) {
    const card = el.closest(".card");
    return card ? card.dataset.id : null;
  }

  // -------------------------
  // Modal & Form
  // -------------------------
  function openEditModal(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    editingId = id;
    $("#taskModalLabel").textContent = "Edit Task";
    $("#taskId").value = task.id;
    $("#titleInput").value = task.title || "";
    $("#descInput").value = task.description || "";
    $("#dueInput").value = task.dueDate || "";
    $("#priorityInput").value = task.priority || "medium";
    $("#progressInput").value = task.progress || 0;
    $("#progressVal").textContent = `${task.progress || 0}%`;
    $("#tagsInput").value = (task.tags || []).join(",");
    bootstrap.Modal.getOrCreateInstance($("#taskModal")).show();
  }

  function resetModal() {
    editingId = null;
    $("#taskModalLabel").textContent = "Add Task";
    $("#taskForm").reset();
    $("#taskId").value = "";
    $("#progressInput").value = 0;
    $("#progressVal").textContent = "0%";
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const id = $("#taskId").value || uid();
    const title = $("#titleInput").value.trim();
    if (!title) {
      alert("Title is required");
      return;
    }
    const description = $("#descInput").value.trim();
    const dueDate = $("#dueInput").value || "";
    const priority = $("#priorityInput").value || "medium";
    const progress = parseInt($("#progressInput").value, 10) || 0;
    const tags = $("#tagsInput")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = { id, title, description, dueDate, priority, progress, tags };
    const existingIndex = tasks.findIndex((t) => t.id === id);
    if (existingIndex >= 0) {
      tasks[existingIndex] = { ...tasks[existingIndex], ...payload };
    } else {
      tasks.push(payload);
    }
    saveTasks();
    renderTasks();
    renderStats();
    $("#taskForm").reset();
    $("#progressVal").textContent = "0%";
    bootstrap.Modal.getInstance($("#taskModal")).hide();
    editingId = null;
  }

  // -------------------------
  // Charts
  // -------------------------
  function initCharts() {
    const pCtx = document.getElementById("priorityChart").getContext("2d");
    const sCtx = document.getElementById("statusChart").getContext("2d");
    if (priorityChart) priorityChart.destroy();
    if (statusChart) statusChart.destroy();
    priorityChart = new Chart(pCtx, {
      type: "doughnut",
      data: {
        labels: ["High", "Medium", "Low"],
        datasets: [
          {
            data: [0, 0, 0],
            backgroundColor: ["#c71585", "#ff69b4", "#ffc0cb"],
            borderWidth: 1,
            borderColor: "#fff",
            hoverOffset: 6,
          },
        ],
      },
      options: {
        plugins: {
          legend: { position: "bottom", labels: { color: "#213547" } },
        },
        maintainAspectRatio: false,
      },
    });
    statusChart = new Chart(sCtx, {
      type: "doughnut",
      data: {
        labels: ["Done", "In Progress", "Not started"],
        datasets: [
          {
            data: [0, 0, 0],
            backgroundColor: ["#0D47A1", "#548bd7ff", "#90bdf0ff"],
            borderWidth: 1,
            borderColor: "#fff",
            hoverOffset: 6,
          },
        ],
      },
      options: {
        plugins: { legend: { position: "bottom", labels: { color: "#213547" } } },
        maintainAspectRatio: false,
      },
    });
  }

  function updateCharts() {
    if (!priorityChart || !statusChart) initCharts();
    const high = tasks.filter((t) => t.priority === "high").length;
    const medium = tasks.filter((t) => t.priority === "medium").length;
    const low = tasks.filter((t) => t.priority === "low").length;
    priorityChart.data.datasets[0].data = [high, medium, low];
    priorityChart.update();
    const done = tasks.filter((t) => (t.progress || 0) >= 100).length;
    const inProg = tasks.filter(
      (t) => (t.progress || 0) > 0 && (t.progress || 0) < 100
    ).length;
    const notStarted = tasks.filter((t) => (t.progress || 0) === 0).length;
    statusChart.data.datasets[0].data = [done, inProg, notStarted];
    statusChart.update();
  }

  // -------------------------
  // User Info
  // -------------------------
  function showUserInfo() {
    const user = getCurrentUser();
    const welcomeEl = document.getElementById("userWelcome");
    if (user && user.email && welcomeEl) {
      welcomeEl.innerHTML = `Logged in as <strong>${user.name}</strong> (${user.email})`;
    }
  }

  // -------------------------
  // Init
  // -------------------------
  function init() {
    loadTasks();
    initCharts();
    renderTasks();
    renderStats();
    updateCharts();
    initSortable();
    showUserInfo();

    $("#addTaskBtn").onclick = () => {
      resetModal();
      bootstrap.Modal.getOrCreateInstance($("#taskModal")).show();
    };

    $("#taskForm").onsubmit = handleFormSubmit;

    $("#progressInput").oninput = (e) => {
      $("#progressVal").textContent = `${e.target.value}%`;
    };

    $("#searchInput").oninput =
      $("#statusFilter").onchange =
      $("#priorityFilter").onchange =
      $("#sortSelect").onchange =
        () => renderTasks();

    $("#exportBtn").onclick = exportTasks;

    const importBtn = $("#importBtn");
    const importInput = $("#importInput");
    if (importBtn && importInput) {
      importBtn.onclick = () => importInput.click();
      importInput.onchange = (e) => {
        if (e.target.files.length) {
          importTasks(e.target.files[0]);
          e.target.value = "";
        }
      };
    }

    $("#clearAllBtn").onclick = clearAllTasks;
    $("#clearCompletedBtn").onclick = clearCompleted;
    $("#markAllDoneBtn").onclick = markAllDone;

    const logoutBtn = $("#logoutBtn");
    if (logoutBtn) {
      logoutBtn.onclick = () => {
        localStorage.removeItem("taskmaster_session");
        window.location.href = "login.html";
      };
    }
  }

  document.addEventListener("DOMContentLoaded", init);

  // -------------------------
  // Drag & Drop
  // -------------------------
  function initSortable() {
    const el = document.getElementById("task-list");
    Sortable.create(el, {
      animation: 150,
      handle: ".card-body",
      onEnd: function () {
        const ids = Array.from(el.querySelectorAll(".card")).map(
          (c) => c.dataset.id
        );
        tasks.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        saveTasks();
      },
    });
 
  }

  // -------------------------
  // Export / Import / Bulk
  // -------------------------
  function exportTasks() {
    const blob = new Blob([JSON.stringify(tasks, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taskmaster_tasks_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function importTasks(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed)) throw new Error("Invalid format");
        parsed.forEach((p) => {
          if (!p.id) p.id = uid();
          if (typeof p.progress !== "number")
            p.progress = parseInt(p.progress || 0, 10) || 0;
          if (!Array.isArray(p.tags)) p.tags = (p.tags || []).filter(Boolean);
        });
        tasks = parsed;
        saveTasks();
        renderTasks();
        renderStats();
        alert("Import successful");
      } catch (err) {
        alert("Import failed: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  function clearAllTasks() {
    if (!confirm("Remove ALL tasks?")) return;
    tasks = [];
    saveTasks();
    renderTasks();
    renderStats();
  }

  function clearCompleted() {
    tasks = tasks.filter((t) => (t.progress || 0) < 100);
    saveTasks();
    renderTasks();
    renderStats();
  }

  function markAllDone() {
    if (!confirm("Mark ALL tasks as complete?")) return;
    tasks.forEach((t) => (t.progress = 100));
    saveTasks();
    renderTasks();
    renderStats();
  }
})();
