import { player } from "./player.js";
const pages = !!window.PAGES;
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  root = new URL(".", import.meta.url),
  link = new URL(location.href).searchParams.get("id"),
  student = location.pathname.includes("/test/");
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const icon = (n) =>
  '<svg aria-hidden="true"><use href="' + root + "i.svg#" + n + '"/></svg>';
const btn = (act, text, ic = "", cls = "") =>
  `<button type="button" data-a="${act}" class="${cls}" aria-label="${esc(text.replace(/<i.*$/, "") || { plus: "Увеличить", minus: "Уменьшить", x: "Закрыть" }[ic])}">${ic ? icon(ic) : ""}${text}</button>`;
let home,
  catalog = [],
  remoteBooks = new Map(),
  current,
  chosen,
  quiz = false,
  activePlayer,
  pw = "",
  attempt,
  timer;
const subjects = [
  "Алгебра",
  "Геометрия",
  "Биология",
  "Математика",
  "Русский язык",
  "Литература",
  "История",
  "Обществознание",
  "Физика",
  "Химия",
  "География",
  "Информатика",
  "Английский язык",
  "Окружающий мир",
  "Астрономия",
  "Музыка",
  "ИЗО",
  "Технология",
  "Физкультура",
];
function toast(t) {
  let el = $("#toast");
  (dialog.open ? dialog : document.body).append(el);
  el.textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = ""), 5300);
}
function close() {
  $("#toast").textContent = "";
  document.body.append($("#toast"));
  dialog.close();
}
function modal(title, body) {
  close();
  dialog.innerHTML =
    '<div class="row between"><h2>' +
    title +
    "</h2>" +
    btn("close", "", "x", "square") +
    "</div>" +
    body;
  dialog.showModal();
}
dialog.oncancel = close;
async function api(path, data) {
  if (pages) return (await import("./pages.js")).pagesApi(path, data);
  let res = await fetch(window.API + "/" + path, {
    credentials: "include",
    ...(data
      ? {
          method: "POST",
          ...(data instanceof FormData
            ? { body: data }
            : {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              }),
        }
      : {}),
  });
  let v = await res.json();
  if (!res.ok)
    throw Object.assign(
      new Error(
        typeof v.detail === "string" ? v.detail : "Проверьте заполнение полей",
      ),
      { status: res.status },
    );
  return v;
}
const options = (list, val) =>
  list
    .map((x) => `<option ${x == val ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
function byGrade(g) {
  const available = [
    ...new Set(
      [...catalog, ...home.books]
        .filter((b) => b.grade == g)
        .map((b) => b.subject),
    ),
  ];
  return [...available, ...subjects.filter((x) => !available.includes(x))];
}
function bindFilters(scope, update) {
  const g = scope.querySelector("#grade"),
    s = scope.querySelector("#subject");
  g.onchange = () => {
    const valid = catalog
      .filter((b) => b.grade == g.value)
      .map((b) => b.subject);
    s.innerHTML = options(
      byGrade(g.value),
      valid.includes(s.value) ? s.value : valid[0],
    );
    update();
  };
  s.onchange = update;
}
const fields = (g = 7, s = "Алгебра") =>
  `<div class="two"><div><label for="grade">Класс</label><select id="grade" name="grade">${options(
    Array.from({ length: 11 }, (_, i) => i + 1),
    g,
  )}</select></div><div><label for="subject">Предмет</label><select name="subject" id="subject">${options(byGrade(g), s)}</select></div></div>`;
const logo = '<div class="brand">' + icon("layers") + "Тестория</div>";
function header(tab) {
  $("header").innerHTML =
    logo +
    (student
      ? ""
      : `<nav>${[
          ["new", "Создать тест", "plus"],
          ["list", "Мои тесты", "folder"],
          ["library", "Учебники", "book-open"],
        ]
          .map(([a, t, i]) => btn(a, t, i, tab === a ? "on" : ""))
          .join(
            "",
          )}</nav><button class="plain account" data-a="account"><span class="avatar">${icon("user-round")}</span><span>Мой кабинет</span></button>`);
}
const warning = pages
  ? "Книги и тесты хранятся в этом браузере. Очистка данных сайта удалит их."
  : "При очистке cookie вы потеряете доступ к кабинету, тестам и своим учебникам.";
const note =
  '<small class="note">' + icon("shield-check") + warning + "</small>";
const card = (b, a) =>
  b.url
    ? `<button class="book lift" data-a="${a}">${icon("book-marked")}<span><b>${esc(b.title)}</b><small>${esc(b.author)}</small><small>${b.grade} класс · 11klasov · ${esc(b.year)}</small></span>${icon("chevron-down")}</button>`
    : `<button class="book lift" data-a="${a}"><img alt="" src="${pages ? esc(b.cover) : window.API + "/cover/" + b.id}"><span><b>${esc(b.title)}</b><small>${esc(b.author)}</small><small>${b.grade} класс · Личный PDF</small></span>${icon("chevron-down")}</button>`;
function selectBook(id) {
  let g = +$("#grade").value,
    s = $("#subject").value;
  chosen =
    remoteBooks.get(id) ||
    home.books.find((b) => id === b.id) ||
    home.books.find((b) => b.grade === g && s === b.subject);
  $("#pick").innerHTML =
    (chosen
      ? card(chosen, "choose")
      : btn("choose", "Выбрать учебник", "library", "book")) +
    '<button class="add lift" data-a="upload" aria-label="Добавить PDF">' +
    icon("plus") +
    "</button>";
  $("#topic").value = "";
  $("#topic").placeholder = "Введите параграф или тему";
}
function create(b) {
  header("new");
  quiz = false;
  main.innerHTML = `<div class="hero"><span class="badge">${icon("sparkles")} Генерация с Kilo</span><h1>Создание теста</h1><p>Настройте параметры и выберите материал из учебника</p></div>
<div class="grid"><section><h2>${icon("settings-2")}Параметры теста</h2>
<div class="label">Формат</div><div class="two">${btn("normal", 'Учебный тест<i class="dot"></i>', "graduation-cap", "type on lift").replace("Учебный тест<i class=&quot;dot&quot;></i>", "Учебный тест")}${btn("quiz", 'Викторина<i class="dot"></i>', "zap", "type lift")}</div>
${fields(b?.grade, b?.subject)}
<div class="row between" style="margin-top:28px"><div>Количество вопросов<br><small>От 1 до 30</small></div><div class="step">${btn("dec", "", "minus")}<input id="count" aria-label="Количество вопросов" type="number" min="1" max="30" value="10">${btn("inc", "", "plus")}</div></div></section>
<section><h2>${icon("book-open")}Материал</h2><div class="label">Учебник</div><div class="row" id="pick"></div>
<label for="topic">Параграф или тема</label><input id="topic" maxlength="120">
${btn("source", "Создать вопросы", "sparkles", "primary full")}<small class="notice">Кнопка отправит весь текст PDF в Kilo для генерации.</small>${pages ? btn("manual", "Составить вручную", "pencil", "full") : ""}</section></div>${note}`;
  bindFilters(main, () => selectBook());
  selectBook(b?.id);
}
async function loadBooks(panel, grade, subject, page = 1) {
  if (pages) {
    const shelf = panel.querySelector(".shelf");
    shelf.innerHTML = `<a class="teacher-link gap" href="https://so.11klasov.net/${grade}-klass/" target="_blank" rel="noopener noreferrer">Открыть учебники за ${grade} класс ↗</a>${btn("upload", "Добавить PDF", "plus", "gap")}`;
    const matches = catalog.filter(
      (b) => b.grade === grade && b.subject === subject,
    );
    if (matches.length) {
      const list = document.createElement("details");
      list.className = "gap";
      list.innerHTML =
        "<summary>Справочник изданий · " +
        matches.length +
        "</summary>" +
        matches
          .map(
            (b) =>
              `<div class="entry gap"><b>${esc(b.title)}</b><p>${esc(b.author)} · ${esc(b.year)}</p>${btn("attach:" + catalog.indexOf(b), "Прикрепить PDF", "plus")}</div>`,
          )
          .join("");
      panel.append(list);
    }
    return;
  }
  const button = panel.querySelector("[data-more]");
  if (button) button.remove();
  const status = document.createElement("p");
  status.className = "gap";
  status.textContent = "Загружаем учебники с 11klasov…";
  panel.append(status);
  try {
    const data = await api(
      "catalog?" + new URLSearchParams({ grade, subject, page }),
    );
    if (!panel.isConnected) return;
    const select = $("main #subject");
    if (select && +$("#grade").value === grade) {
      for (const name of data.subjects)
        if (![...select.options].some((o) => o.value === name))
          select.add(new Option(name, name));
    }
    const grid = panel.querySelector(".shelf");
    for (const b of data.books) {
      remoteBooks.set(b.id, b);
      const available = home.books.find((local) => local.source === b.id);
      const choose = available
        ? btn("book:" + home.books.indexOf(available), "Выбрать PDF", "check")
        : b.format.includes("PDF")
          ? btn("remote:" + b.id, "Выбрать", "check")
          : "";
      grid.insertAdjacentHTML(
        "beforeend",
        `<div class="entry gap"><span class="badge">${esc(b.format || "Книга")} · ${esc(b.year)}</span><h3>${esc(b.title)}</h3><p>${esc(b.author)}</p><div class="row wrap">${choose}<a href="${esc(b.url)}" rel="noopener noreferrer" target="_blank">Карточка ↗</a></div></div>`,
      );
    }
    status.textContent = grid.children.length
      ? ""
      : "В этом разделе нет книг. Выберите другой предмет или добавьте свой PDF.";
    if (data.more) {
      const more = document.createElement("button");
      more.className = "full";
      more.dataset.more = "";
      more.textContent = "Загрузить ещё";
      more.onclick = () => loadBooks(panel, grade, subject, page + 1);
      panel.append(more);
    }
  } catch (e) {
    status.textContent = e.message;
  }
}
function library(pick) {
  function render() {
    const grade = +$("#grade").value,
      subject = $("#subject").value;
    const local = home.books.filter(
      (b) => b.grade === grade && b.subject === subject,
    );
    const grid = pick ? "" : "grid";
    $("#results").innerHTML =
      (local.length
        ? '<h3>В кабинете</h3><div class="' +
          grid +
          '">' +
          local
            .map(
              (b) =>
                '<div class="row gap">' +
                card(b, "book:" + home.books.indexOf(b)) +
                "</div>",
            )
            .join("") +
          "</div>"
        : "") +
      '<div class="remote"><h3>11klasov · ' +
      esc(subject) +
      " · " +
      grade +
      " класс</h3><p>" +
      (pages
        ? "Скачайте PDF нужного издания с сайта и добавьте его в кабинет."
        : "При создании вопросов сервер загрузит PDF.") +
      ' Используйте книги, которые можно передавать в Kilo.</p><div class="shelf ' +
      grid +
      '"></div></div>';
    loadBooks($("#results .remote"), grade, subject);
  }
  if (pick)
    modal(
      "Выбор учебника",
      '<div id="results"></div>' +
        (pages ? "" : btn("upload", "Добавить PDF", "plus", "full")),
    );
  else {
    header("library");
    main.innerHTML =
      '<div class="row between wrap"><h1>Учебники</h1>' +
      btn("upload", "Добавить PDF", "plus", "primary") +
      "</div>" +
      fields(chosen?.grade, chosen?.subject) +
      '<div id="results"></div>' +
      note;
    bindFilters(main, render);
  }
  render();
}
function upload(entry) {
  modal(
    "Свой учебник",
    `<form><p class="gap">Только в вашем кабинете. PDF с текстовым слоем до ${pages ? 64 : 20} МБ.</p><label>Файл PDF</label><input type="file" required name="file" accept=".pdf"><label>Название</label><input required maxlength="120" name="title"><label>Автор</label><input required maxlength="100" name="author">${fields($("main #grade")?.value, $("main #subject")?.value)}${btn("add", "Добавить учебник", "plus", "primary full")}</form>`,
  );
  bindFilters($("form"), () => {});
  if (entry) {
    const f = $("form").elements;
    f.title.value = (entry.title + " " + entry.year).trim().slice(0, 120);
    f.author.value = (entry.author || "Автор не указан").slice(0, 100);
    return;
  }
  $("form").onchange = (e) => {
    if (e.target.files?.length)
      $("form").elements.title.value = e.target.files[0].name.slice(0, -4);
  };
}
async function source() {
  if (!chosen) throw Error("Добавьте PDF для выбранного класса и предмета");
  let t = $("#topic").value.trim(),
    count = +$("#count").value;
  if (!t || !Number.isInteger(count) || count < 1 || count > 30)
    throw Error("Укажите тему и количество вопросов от 1 до 30");
  const settings = {
    book: chosen.id,
    grade: chosen.grade,
    subject: chosen.subject,
    topic: t,
    count,
    quiz,
  };
  const button = $("[data-a=source]");
  const initial = button.innerHTML;
  button.textContent = "Kilo создаёт вопросы…";
  main.inert = true;
  try {
    if (chosen.url) {
      button.textContent = "Загружаем PDF с 11klasov…";
      try {
        const book = await api("import", { id: chosen.id });
        if (!home.books.some((b) => b.id === book.id)) home.books.push(book);
        selectBook(book.id);
        $("#topic").value = t;
        settings.book = book.id;
      } catch (e) {
        modal(
          "Нужен PDF учебника",
          '<p class="gap">' +
            esc(e.message) +
            "</p><p>" +
            esc(chosen.title) +
            '</p><a class="teacher-link gap" href="' +
            esc(chosen.url) +
            '" target="_blank" rel="noopener noreferrer">Открыть источник ↗</a>' +
            btn("own", "Прикрепить свой PDF", "plus", "primary full"),
        );
        return;
      }
      button.textContent = "Kilo создаёт вопросы…";
    }
    const id = await api("generate", settings);
    if (button.isConnected) await edit(id);
    else toast("Готово! Черновик сохранён в разделе «Мои тесты».");
  } finally {
    button.innerHTML = initial;
    main.inert = false;
  }
}
async function list() {
  home = await api("home");
  header("list");
  main.innerHTML =
    "<h1>Мои тесты</h1>" +
    (home.tests
      .map(
        (t) =>
          `<section class="row between wrap gap"><div><h2>${esc(t.title || t.topic)}</h2><p>${esc(t.subject)} · ${t.grade} класс · ${t.quiz ? "Викторина" : "Учебный тест"} · ${t.shared ? "Ссылка включена" : "Приватный"}</p></div>${btn("edit:" + t.id, "Редактировать", "pencil")}</section>`,
      )
      .join("") ||
      "<p>Здесь появятся ваши тесты и викторины.</p>" +
        btn("new", "Создать тест", "plus", "primary gap")) +
    note;
}
async function edit(id, draft) {
  current = draft || (await api("edit/" + id));
  header("list");
  main.innerHTML = `<article><div class="row between wrap">${btn("list", "Мои тесты", "arrow-left", "plain")}${btn("share", "Поделиться", "share-2", "primary")}</div><h1>${esc(current.settings.title || current.settings.topic)}</h1><p id="state"></p><p>Отметьте правильный вариант каждого вопроса. Изменения сохраняются по кнопке.</p>
${current.questions.map((q, i) => `<section class="gap"><h2>Вопрос ${i + 1}</h2><textarea class="gap" maxlength="900" aria-label="Вопрос">${esc(q.text)}</textarea>${q.options.map((o, j) => `<div class="row gap"><input aria-label="Правильный вариант ${j + 1}" type="radio" name="q${i}" ${q.correct === j ? "checked" : ""} value="${j}"><input maxlength="400" aria-label="Вариант ${j + 1}" type="text" value="${esc(o)}"></div>`).join("")}<label>Страница PDF</label><input aria-label="Страница PDF" type="number" value="${q.page}"></section>`).join("")}
<div class="row gap wrap">${btn("preview", "Предпросмотр", "file-text")}${btn("save", "Сохранить", "check", "primary")}</div></article>`;
  if (!current.settings.book)
    main.querySelectorAll("section input[type=number]").forEach((x) => {
      x.hidden = true;
      x.previousElementSibling.hidden = true;
    });
  statusText();
  scrollTo(0, 0);
}
function statusText() {
  $("#state").textContent = current.link
    ? (pages ? "Ссылка создана" : "Ссылка активна") +
      (current.protected ? " · С паролем" : "")
    : "Приватный черновик";
}
function read() {
  return [...main.querySelectorAll("section")].map((el) => ({
    text: el.querySelector("textarea").value,
    options: [...el.querySelectorAll("[type=text]")].map((x) => x.value),
    correct: +el.querySelector(":checked").value,
    page: +el.querySelector("[type=number]").value,
  }));
}
async function save() {
  current.questions = read();
  await api("save", current);
  statusText();
}
function sharing() {
  let url = root + (pages ? "test/#" : "test/?id=") + current.link;
  if (pages) {
    modal(
      "Поделиться тестом",
      (current.link
        ? `<p class="gap">${current.protected ? "С паролем" : "Без пароля"}</p><input id="url" readonly value="${esc(url)}">${btn("url", "Скопировать ссылку", "share-2", "full")}`
        : "") +
        `<label for="pw">Пароль для шифрования (необязательно)</label><input id="pw" type="password" maxlength="128" autocomplete="new-password"><p class="gap">Ссылка содержит копию теста с ответами. После открытия их можно извлечь. Выданные ссылки нельзя изменить или отозвать. Копируйте ссылку полностью.</p>${btn("publish", current.link ? "Создать новую ссылку" : "Создать ссылку", "share-2", "primary full")}`,
    );
    return;
  }
  modal(
    "Доступ к тесту",
    (current.link
      ? `<p class="gap">${current.protected ? "С паролем" : "Всем, у кого есть ссылка"}</p><input id="url" readonly value="${url}">${btn("url", "Скопировать ссылку", "share-2", "full")}${btn("off", "Отключить ссылку", "lock-keyhole", "full")}`
      : "") +
      `<label for="pw">Пароль на тест (необязательно)</label><input type="password" id="pw" maxlength="128" autocomplete="new-password"><p>Пустое поле — доступ без пароля. Новая ссылка заменяет предыдущую.</p>${btn("publish", current.link ? "Заменить ссылку" : "Создать ссылку", "share-2", "primary full")}`,
  );
}
function launch(data, preview = false) {
  const mount = preview ? $("#demo") : main;
  activePlayer = player({
    mount,
    data,
    esc,
    icon,
    btn,
    check: async (index, choice) =>
      preview
        ? { choice, correct: data.questions[index].correct }
        : api("answer", { ticket: data.ticket, index, choice }),
    grade: async (answers) => {
      if (!preview) return api("submit", { ticket: data.ticket });
      const correct = data.questions.map((q) => q.correct);
      const score = correct.filter((v, i) => v === answers[i]).length;
      const percent = Math.round((score * 100) / answers.length);
      return {
        correct,
        score,
        percent,
        grade: data.quiz
          ? null
          : 2 + [50, 70, 90].filter((n) => percent >= n).length,
      };
    },
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "pass") {
    e.preventDefault();
    $("[data-a=unlock]").click();
    return;
  }
  if (student || (dialog.open && dialog.querySelector("#demo")))
    activePlayer?.keys(e);
});
async function run() {
  header();
  try {
    attempt = await api("open", { link, password: pw });
  } catch (e) {
    main.innerHTML =
      "<article><section><h2>" +
      esc(e.message) +
      "</h2>" +
      (e.status === 403
        ? '<input type="password" class="gap" id="pass" autocomplete="off">' +
          btn("unlock", "Открыть тест", "", "primary full")
        : "") +
      "</section></article>";
    return;
  }
  launch(attempt);
}
const acts = {
  close,
  new: () => create(),
  library: () => library(false),
  choose: () => library(true),
  book: (i) => {
    close();
    if ($("#pick")) {
      const topic = $("#topic").value;
      selectBook(home.books[i].id);
      $("#topic").value = topic;
    } else create(home.books[i]);
  },
  upload: () => upload(),
  own: () => upload(chosen),
  attach: (i) => upload(catalog[i]),
  manual: async () => {
    const title = $("#topic").value.trim(),
      count = +$("#count").value;
    if (!title || !Number.isInteger(count) || count < 1 || count > 30)
      throw Error("Укажите тему и число вопросов от 1 до 30.");
    const tmp = {
      id: crypto.randomUUID(),
      settings: {
        title,
        topic: title,
        grade: +$("#grade").value,
        subject: $("#subject").value,
        count,
        quiz,
      },
      questions: Array.from({ length: count }, () => ({
        text: "",
        options: ["", "", "", ""],
        correct: 0,
        page: 1,
      })),
    };
    await edit(null, tmp);
  },
  remote: (id) => {
    const b = remoteBooks.get(id);
    close();
    if ($("#pick")) {
      const t = $("#topic").value;
      selectBook(b.id);
      $("#topic").value = t;
    } else create(b);
  },
  logout: async () => {
    await api("logout", {});
    location.replace(root);
  },
  source,
  list,
  edit,
  unlock: () => {
    pw = $("#pass").value;
    return run();
  },
  account: () =>
    modal(
      "Мой кабинет",
      '<p class="gap">Кабинет создан без регистрации и доступен в этом браузере. ' +
        warning +
        "</p>" +
        btn("list", "Мои тесты", "folder", "full") +
        btn("logout", "Выйти из кабинета", "lock-keyhole", "full"),
    ),
  add: async () => {
    if (!$("form").reportValidity()) return;
    const uploadButton = $("form [data-a=add]");
    uploadButton.textContent = "Читаем PDF…";
    let b;
    try {
      b = await api("upload", new FormData($("form")));
    } finally {
      uploadButton.textContent = "Добавить учебник";
    }
    home.books.push(b);
    close();
    if (
      $("#pick") &&
      +$("#grade").value === b.grade &&
      $("#subject").value === b.subject
    ) {
      const topic = $("#topic").value;
      selectBook(b.id);
      $("#topic").value = topic;
    } else create(b);
  },
  dec: () => $("#count").stepDown(),
  inc: () => $("#count").stepUp(),
  save: async () => {
    await save();
    toast("Сохранено");
  },
  play: (a) => activePlayer.act(a),
  preview: () => {
    modal("Предпросмотр", '<div id="demo"></div>');
    launch({ ...current.settings, questions: read() }, true);
  },
  share: async () => {
    await save();
    sharing();
  },
  url: async () => {
    await navigator.clipboard.writeText($("#url").value);
    toast("Ссылка скопирована");
  },
  publish: async () => {
    let password = $("#pw").value;
    current.link = await api("share", {
      id: current.id,
      enable: true,
      password,
    });
    current.protected = !!password;
    statusText();
    sharing();
  },
  off: async () => {
    await api("share", { id: current.id, enable: false });
    current.link = null;
    statusText();
    close();
    toast("Ссылка отключена");
  },
};
document.onclick = async (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const [a, id] = b.dataset.a.split(":");
  if (a === "normal" || a === "quiz") {
    quiz = a === "quiz";
    document
      .querySelectorAll(".type")
      .forEach((x) => x.classList.toggle("on", x === b));
    return;
  }
  b.disabled = true;
  try {
    if (!dialog.contains(b) && dialog.open) close();
    if (a === "list" && dialog.open) close();
    await acts[a](id);
  } catch (e) {
    toast(e.message);
  } finally {
    b.disabled = false;
  }
};
async function cabinet() {
  home = await api("home");
  catalog = await (await fetch(root + "catalog.json")).json();
  create();
}
function login() {
  $("header").innerHTML =
    logo + '<a class="teacher-link" href="' + root + '">На главную</a>';
  main.innerHTML = `<section class="login"><span class="badge">${icon("lock-keyhole")} Для учителя</span><h1>Вход в кабинет</h1><form><label for="code">Код доступа</label><input id="code" type="password" maxlength="256" required autocomplete="off"><button type="submit" class="primary full">Войти ${icon("arrow-right")}</button><p role="alert"></p></form><small>${warning}</small></section>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const submit = $("form button");
    submit.disabled = true;
    try {
      await api("session", { code: $("#code").value });
      $("#code").value = "";
      await cabinet();
    } catch (err) {
      $("form [role=alert]").textContent = err.message;
      submit.disabled = false;
    }
  };
}
try {
  if (student) await run();
  else await cabinet();
} catch (e) {
  if (e.status === 401 && !student) login();
  else main.textContent = "Не удалось подключиться к серверу. " + e.message;
}
