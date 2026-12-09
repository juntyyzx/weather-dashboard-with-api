const form = document.getElementById("form");
const list = document.getElementById("list");
const name = document.getElementById("name");
const message = document.getElementById("message");

function add(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  list.replaceChildren();
  name.textContent = "";
  message.textContent = "Загрузка…";
  const response = await fetch("/api/my-grades", { method: "POST", body: new FormData(form) }).catch(() => null);
  if (!response || !response.ok) {
    message.textContent = response && response.status === 403 ? "Неверный личный код" : "Нет связи с сервером";
    return;
  }
  const data = await response.json();
  name.textContent = data.group + " · " + data.student;
  message.textContent = data.works.length ? "" : "Работ пока нет";
  for (const work of data.works) {
    const box = add(list, "article", undefined, "card");
    add(box, "p", work.task);
    add(box, "p", work.created, "muted");
    if (work.grade === null) {
      add(box, "b", "Ещё проверяется");
    } else {
      add(box, "b", "Баллы: " + work.grade + " из " + work.max_score + (work.confirmed ? "" : " (предварительная, от ИИ)"));
    }
    if (work.notes) add(box, "pre", work.notes);
  }
});
