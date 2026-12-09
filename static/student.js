const login = document.getElementById("login");
const form = document.getElementById("form");
const preview = document.getElementById("preview");
const message = document.getElementById("message");
const taskText = document.getElementById("taskText");
const button = form.querySelector("button");
let assignments = [];
let code = "";

function showTask() {
  const chosen = assignments.find((a) => a.id === form.assignment.value);
  taskText.hidden = !chosen;
  taskText.textContent = chosen ? chosen.task + "\n\nМаксимум баллов: " + (chosen.max_score ?? 100) : "";
}

async function enter(value) {
  const data = new FormData();
  data.append("code", value);
  const response = await fetch("/api/me", { method: "POST", body: data }).catch(() => null);
  if (!response || !response.ok) {
    message.textContent = response && response.status === 403 ? "Неверный личный код" : "Нет связи с сервером";
    return false;
  }
  const me = await response.json();
  code = value.trim();
  assignments = me.assignments;
  document.getElementById("who").textContent = me.group + " · " + me.student;
  form.assignment.replaceChildren(
    new Option(assignments.length ? "Выберите задание" : "Заданий пока нет", ""),
    ...assignments.map((a) => new Option(a.title, a.id)),
  );
  form.assignment.disabled = !assignments.length;
  login.hidden = true;
  form.hidden = false;
  message.textContent = "";
  showTask();
  try { localStorage.setItem("code", code); } catch (e) {}
  return true;
}

function sendData() {
  const data = new FormData(form);
  data.append("code", code);
  return data;
}

login.addEventListener("submit", (event) => {
  event.preventDefault();
  enter(login.code.value);
});
form.assignment.addEventListener("change", showTask);

let saved = "";
try { saved = localStorage.getItem("code") || ""; } catch (e) {}
if (saved) enter(saved).then((ok) => { if (!ok) message.textContent = ""; });

function showPreview() {
  preview.replaceChildren();
  for (const file of form.photos.files) {
    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.alt = file.name;
    preview.append(img);
  }
}

form.photos.addEventListener("change", showPreview);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (form.photos.files.length > 5) {
    message.textContent = "Можно не больше 5 фото";
    return;
  }
  button.disabled = true;
  message.textContent = "Отправляю…";
  try {
    const response = await fetch("/upload", { method: "POST", body: sendData() });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(typeof data.detail === "string" ? data.detail : "код " + response.status);
    }
    const { id } = await response.json();
    form.photos.value = "";
    watch(id);
    preview.replaceChildren();
  } catch (error) {
    message.textContent = "Не отправилось: " + error.message;
  } finally {
    button.disabled = false;
  }
});

// ждём ответ: ученик должен узнать, если фото не по заданию
async function watch(id) {
  message.textContent = "Работа отправлена, идёт проверка…";
  for (let i = 0; i < 60; i++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const response = await fetch("/api/status/" + id).catch(() => null);
    if (!response || !response.ok) continue;
    const { status } = await response.json();
    if (status === "проверено") {
      message.textContent = "Работа принята ✅";
      return;
    }
    if (status === "отклонено") {
      message.textContent = "❌ Фото не относится к заданию и удалено. Отправьте другое.";
      return;
    }
    if (status === "ошибка") break;
  }
  message.textContent = "Работа сохранена, преподаватель увидит её позже.";
}
