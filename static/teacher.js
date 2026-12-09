const list = document.getElementById("list");
const message = document.getElementById("message");
const filter = document.getElementById("filter");
const newTask = document.getElementById("newTask");
const tableGroup = document.getElementById("tableGroup");
let last = "";
let tab = "works";
let tableData = null;

// textContent вместо innerHTML: текст ученика не выполнится как код
function add(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
}

async function post(url, data) {
  const response = await fetch(url, { method: "POST", body: data });
  if (!response.ok) message.textContent = "Ошибка сохранения: " + response.status;
  last = "";
  await load();
}

function card(work) {
  const box = add(list, "article", undefined, "card");
  add(box, "h3", (work.group_name ? work.group_name + " · " : "") + work.student);
  add(box, "p", work.created + " · " + work.status, "muted");
  add(box, "p", work.task);
  for (let n = 0; n < work.photo_count; n++) {
    const img = add(box, "img");
    img.src = "/photo/" + work.id + "/" + n;
    img.alt = "Страница " + (n + 1);
    img.loading = "lazy";
  }
  add(box, "b", "Что ИИ прочитала");
  add(box, "pre", work.recognized || "—");
  add(box, "b", "Замечания");
  add(box, "pre", work.mistakes || "—");
  add(box, "p", "Балл ИИ: " + (work.ai_grade ?? "—") + " из " + (work.max_score ?? 100));

  const grades = add(box, "form", undefined, "grades");
  add(grades, "span", "Ваш балл (0–" + (work.max_score ?? 100) + "):");
  const input = add(grades, "input");
  input.type = "number";
  input.min = 0;
  input.max = work.max_score ?? 100;
  input.required = true;
  input.value = work.teacher_grade ?? "";
  input.placeholder = work.ai_grade ?? "";
  add(grades, "button", "Сохранить");
  grades.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData();
    data.append("grade", input.value);
    input.blur();
    post("/api/grade/" + work.id, data);
  };
  if (work.status === "ошибка") {
    const retry = add(grades, "button", "Проверить заново");
    retry.type = "button";
    retry.onclick = () => post("/api/retry/" + work.id);
  }
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(response.status);
  return response.json();
}

async function load() {
  try {
    const works = await getJson("/api/works?" + new URLSearchParams(new FormData(filter)));
    const text = JSON.stringify(works);
    if (text === last) return;
    // не перерисовываем список, пока учитель набирает балл
    if (document.activeElement.tagName === "INPUT" && list.contains(document.activeElement)) return;
    last = text;
    list.replaceChildren();
    works.forEach(card);
    message.textContent = works.length ? "" : "Работ не найдено";
  } catch (error) {
    message.textContent = "Нет связи с сервером";
    last = "";
  }
}

function options(select, first, items) {
  const old = select.value;
  select.replaceChildren(new Option(first, ""), ...items);
  select.value = old;
}

async function loadData() {
  const data = await getJson("/api/teacher-data");
  const groups = () => data.groups.map((g) => new Option(g));
  options(filter.group, "Все группы", groups());
  options(filter.assignment, "Все задания", data.assignments.map((a) => new Option(a.title, a.id)));
  options(newTask.group, "Все группы", groups());
  options(tableGroup, "Выберите группу", groups());

  const box = document.getElementById("taskList");
  box.replaceChildren();
  for (const a of data.assignments) {
    const item = add(box, "article", undefined, "card");
    add(item, "h3", a.title + (a.active ? "" : " (скрыто)"));
    add(item, "p", (a.group_name || "Все группы") + " · максимум: " + (a.max_score ?? 100) + " · лимит ошибок: " + (a.max_errors ?? "нет"), "muted");
    add(item, "pre", a.task);
    if (a.criteria) add(item, "pre", "Критерии: " + a.criteria);
    add(item, "button", a.active ? "Скрыть от учеников" : "Показать ученикам").onclick = async () => {
      await fetch("/api/assignments/" + a.id + "/toggle", { method: "POST" });
      await loadData();
    };
    add(item, "button", "Изменить").onclick = () => startEdit(a);
    add(item, "button", "Удалить").onclick = async () => {
      const warning = a.works_count
        ? "\nСданных работ: " + a.works_count + ". Они останутся, но колонка исчезнет из таблицы оценок."
        : "";
      if (!confirm("Удалить задание «" + a.title + "»?" + warning)) return;
      const response = await fetch("/api/assignments/" + a.id + "/delete", { method: "POST" });
      if (!response.ok) {
        message.textContent = "Не удалилось: " + response.status;
        return;
      }
      if (editing === a.id) stopEdit();
      message.textContent = "Задание удалено";
      await loadData();
    };
  }
}

async function loadTable() {
  const table = document.getElementById("table");
  table.replaceChildren();
  tableData = null;
  if (!tableGroup.value) return;
  tableData = await getJson("/api/table?group=" + encodeURIComponent(tableGroup.value));
  const head = add(table, "tr");
  add(head, "th", "Ученик");
  tableData.assignments.forEach((a) => add(head, "th", a.title + " (из " + (a.max_score ?? 100) + ")"));
  for (const row of tableData.rows) {
    const tr = add(table, "tr");
    add(tr, "td", row.student);
    row.grades.forEach((g) => add(tr, "td", g ? g.grade + (g.ai ? "*" : "") : "—"));
  }
}

document.getElementById("csv").onclick = () => {
  if (!tableData) return;
  const lines = [["Ученик", ...tableData.assignments.map((a) => a.title + " (из " + (a.max_score ?? 100) + ")")]];
  tableData.rows.forEach((r) => lines.push([r.student, ...r.grades.map((g) => (g ? g.grade + (g.ai ? "*" : "") : ""))]));
  // значения, начинающиеся с = + - @, Excel принял бы за формулы
  const cell = (v) => '"' + String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""') + '"';
  const csv = "\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = tableGroup.value + ".csv";
  link.click();
};

document.getElementById("codes").onclick = async () => {
  if (!tableGroup.value) {
    message.textContent = "Сначала выберите группу";
    return;
  }
  message.textContent = "Готовлю коды…";
  const group = tableGroup.value;
  const rows = await getJson("/api/codes?group=" + encodeURIComponent(group));
  const csv = "\ufeff" + ["Ученик;Личный код", ...rows.map((r) => r.student + ";" + r.code)].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = group + "-codes.csv";
  link.click();
  message.textContent = "";
};

document.querySelectorAll(".tabs button").forEach((button) => {
  button.onclick = async () => {
    tab = button.dataset.tab;
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b === button));
    document.querySelectorAll("section").forEach((s) => (s.hidden = s.id !== tab));
    message.textContent = "";
    last = "";
    if (tab === "works") await load();
    if (tab === "grades") await loadTable();
  };
});

filter.addEventListener("input", load);
filter.addEventListener("submit", (event) => event.preventDefault());
tableGroup.addEventListener("change", loadTable);
let editing = null; // id задания, которое сейчас меняют
const saveTask = document.getElementById("saveTask");
const cancelEdit = document.getElementById("cancelEdit");

function startEdit(a) {
  editing = a.id;
  newTask.elements.title.value = a.title;
  newTask.elements.task.value = a.task;
  newTask.elements.criteria.value = a.criteria || "";
  newTask.elements.max_errors.value = a.max_errors ?? "";
  newTask.elements.max_score.value = a.max_score ?? 100;
  newTask.elements.group.value = a.group_name || "";
  saveTask.textContent = "Сохранить изменения";
  cancelEdit.hidden = false;
  message.textContent = "";
  newTask.scrollIntoView({ behavior: "smooth" });
}

function stopEdit() {
  editing = null;
  newTask.reset();
  saveTask.textContent = "Добавить задание";
  cancelEdit.hidden = true;
}

cancelEdit.onclick = stopEdit;

newTask.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = editing ? "/api/assignments/" + editing + "/update" : "/api/assignments";
  const response = await fetch(url, { method: "POST", body: new FormData(newTask) });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    message.textContent = "Не сохранилось: " + (typeof data.detail === "string" ? data.detail : response.status);
    message.scrollIntoView({ behavior: "smooth" });
    return;
  }
  message.textContent = editing ? "Изменения сохранены ✅" : "Задание добавлено ✅";
  stopEdit();
  await loadData();
});

loadData().then(load);
// не будим базу, пока вкладка скрыта
setInterval(() => { if (!document.hidden && tab === "works") load(); }, 10000);
