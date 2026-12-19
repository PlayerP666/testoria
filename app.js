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
  remoteBooks = new Map(),
  current,
  chosen,
  quiz = false,
  activePlayer,
  pw = "",
  attempt,
  timer;
const gradeCatalog = [{"grade": 1, "subjects": ["Математика", "Литературное чтение", "Экология", "Музыка", "Искусство, искусствоведение", "Русский язык", "Литература", "Информатика", "Английский язык", "Технология, труд, черчение", "Окружающий мир"]}, {"grade": 2, "subjects": ["Математика", "Литературное чтение", "Экология", "Музыка", "Искусство, искусствоведение", "Немецкий язык", "Русский язык", "Литература", "Информатика", "Английский язык", "Технология, труд, черчение", "Окружающий мир"]}, {"grade": 3, "subjects": ["Математика", "Литературное чтение", "Экология", "Музыка", "Искусство, искусствоведение", "Немецкий язык", "Русский язык", "Литература", "Информатика", "Английский язык", "Технология, труд, черчение", "Окружающий мир"]}, {"grade": 4, "subjects": ["Математика", "Литературное чтение", "Экология", "Музыка", "Искусство, искусствоведение", "Немецкий язык", "Русский язык", "Литература", "Информатика", "Английский язык", "Технология, труд, черчение", "Окружающий мир"]}, {"grade": 5, "subjects": ["Математика", "Экология", "Музыка", "Искусство, искусствоведение", "Немецкий язык", "Русский язык", "Литература", "География", "Всемирная история", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 6, "subjects": ["Математика", "Экология", "Музыка", "Искусство, искусствоведение", "Немецкий язык", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 7, "subjects": ["Математика", "Экология", "Музыка", "Немецкий язык", "Алгебра", "Геометрия", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 8, "subjects": ["Экология", "Музыка", "Немецкий язык", "Алгебра", "Геометрия", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 9, "subjects": ["Экология", "Немецкий язык", "Алгебра", "Геометрия", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 10, "subjects": ["Экология", "Немецкий язык", "Астрономия", "Алгебра", "Геометрия", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}, {"grade": 11, "subjects": ["Экология", "Немецкий язык", "Астрономия", "Алгебра", "Геометрия", "Русский язык", "Литература", "География", "Всемирная история", "История России", "Биология", "Физика", "Химия", "Информатика", "Обществознание", "Английский язык", "ОБЖ", "Технология, труд, черчение"]}];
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
  if (pages) return (await import("./pages.js?v=tests1")).pagesApi(path, data);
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
const lessons = [[1, "Математика", "Вычитание чисел", 8745],
  [1, "Математика", "Действия с однозначными числами", 23980],
  [1, "Математика", "Прибавление к числу единицы", 9319],
  [1, "Математика", "Прибавление чисел", 6958],
  [1, "Математика", "Сложение в столбик", 17252],
  [1, "Математика", "Число 0", 6962],
  [1, "Русский язык", "Буква Э", 23799],
  [1, "Русский язык", "Обозначение мягкости согласных гласными буквами", 23798],
  [1, "Русский язык", "Перенос слов", 23149],
  [1, "Русский язык", "Слово и предложение", 11290],
  [1, "Русский язык", "Слог", 23148],
  [1, "Русский язык", "Ударные и безударные гласные в словах", 26063],
  [5, "Математика", "Обозначение натуральных чисел. Разряды и классы", 17241],
  [5, "Математика", "Прямая, отрезок и луч. Длина отрезка", 25968],
  [5, "Математика", "Что такое математические модели", 28912],
  [5, "Математика", "Что такое язык математики", 28913],
  [5, "Немецкий язык", "Урок 3", 6733],
  [5, "Немецкий язык", "Урок 4", 6734],
  [5, "Немецкий язык", "Урок 5", 6740],
  [5, "Природоведение", "Как возникла Земля", 20989],
  [5, "Природоведение", "Как древние люди представляли себе вселенную", 6673],
  [5, "Природоведение", "Науки о природе", 14866],
  [5, "Русский язык", "Морфология и орфография", 17151],
  [5, "Русский язык", "Орфограмма", 20800],
  [5, "Русский язык", "Роль языка в жизни общества", 15542],
  [5, "Русский язык", "Русский язык — один из богатейших языков мира", 15549],
  [5, "Русский язык", "Самостоятельные части речи", 20807],
  [5, "Русский язык", "Части речи", 20801],
  [6, "Биология", "Вегетативное размножение цветковых растений", 20779],
  [6, "Биология", "Клеточное строение растительного организма", 10838],
  [6, "Биология", "Корень", 10839],
  [6, "Биология", "Мир растений", 7328],
  [6, "Биология", "Общее знакомство с цветковыми растениями", 10825],
  [6, "Биология", "Побег", 13002],
  [6, "Биология", "Разнообразие и особенности внешнего строения растений", 7337],
  [6, "Биология", "Растение - живой организм", 20911],
  [6, "Биология", "Семя", 20872],
  [6, "Биология", "Цветок и плод", 20836],
  [6, "География", "Вращение Земли вокруг Солнца и его географическое значение", 6837],
  [6, "География", "Вращение Земли вокруг своей оси", 6835],
  [6, "География", "Как накапливались сведения о Земле", 6809],
  [6, "География", "Ориентирование на местности", 6849],
  [6, "География", "Положение Земли в Солнечной системе", 6814],
  [6, "География", "Физическая география", 6777],
  [6, "География", "Форма и размеры Земли", 6834],
  [6, "Литература", "Дубровский (Пушкин)/Глава I", 29832],
  [6, "Литература", "Дубровский (Пушкин)/Глава II", 29840],
  [6, "Русский язык", "Имя существительное", 7621],
  [6, "Русский язык", "Местоимение", 9856],
  [7, "Алгебра", "Алгебраические и числовые выражения", 10468],
  [7, "Алгебра", "Понятие одночлена и его стандартный вид", 11219],
  [7, "Алгебра", "Сложение и вычитание одночленов", 29268],
  [7, "Алгебра", "Таблица основных степеней", 11254],
  [7, "Алгебра", "Умножение и деление степеней с одинаковыми показателями", 26132],
  [7, "Алгебра", "Что такое математические модели", 15389],
  [7, "Алгебра", "Что такое язык математики", 13641],
  [7, "Английский язык", "Задания для закрепления", 17263],
  [7, "Биология", "Черви", 11232],
  [7, "История", "Всемирная история", 6666],
  [7, "История", "История России", 6667],
  [7, "История", "История России/§1", 20895],
  [7, "Русский язык", "Причастие как особая форма глагола", 21618],
  [7, "Физика", "Взаимодействие тел", 9866],
  [7, "Физика", "Давление", 9922],
  [7, "Физика", "Начальные сведения о веществе", 9697],
  [7, "Физика", "Работа и мощность. Энергия", 9928],
  [8, "Алгебра", "Графики функций", 28885],
  [8, "Алгебра", "Действия с алгебраическими дробями", 29520],
  [8, "Алгебра", "Дроби и проценты", 29299],
  [8, "Алгебра", "Дробные рациональные уравнения", 29527],
  [8, "Алгебра", "Квадратные уравнения. Примеры решения квадратных уравнений", 28906],
  [8, "Алгебра", "Кольцо (алгебра)", 28898],
  [8, "Алгебра", "Линейная функция и её график", 28886],
  [8, "Алгебра", "Неравенства с одной переменной", 29570],
  [8, "Алгебра", "Описание и свойства", 29528],
  [8, "Алгебра", "Поле", 28900],
  [8, "Алгебра", "Понятие о квадратном корне и об арифметическом квадратном корне", 28909],
  [8, "Алгебра", "Простые числа", 28875],
  [8, "Алгебра", "Разложение выражения ax^2+bx+c на множители", 29456],
  [8, "Алгебра", "Решение задач", 28973],
  [8, "Алгебра", "Решение квадратных уравнений методом выделения полного квадрата", 28907],
  [8, "Алгебра", "Тождественные преобразования рациональных алгебраических выражений", 29521],
  [8, "Алгебра", "Умножение и деление алгебраических дробей", 28868],
  [8, "Алгебра", "Функции y = x^n и её графики", 29453],
  [8, "Алгебра", "Целые рациональные уравнения", 29525],
  [8, "Алгебра", "Числа и операции", 28876],
  [8, "Алгебра", "Числовые функции", 28874],
  [9, "Алгебра", "Квадратичная функция", 6482],
  [9, "Алгебра", "Квадратичная функция/Функция y=ax^2, её график и свойства", 17240],
  [9, "Алгебра", "Квадратичная функция/Функция. Область определения и область значений функции", 6560],
  [9, "Информатика", "Аппаратное и программное обеспечение сети", 20965],
  [9, "Информатика", "Компьютерные сети, Интернет", 20934],
  [10, "Физика", "Электростатика", 7250],
  [11, "Физика", "Атомная физика", 6390],
  [11, "Физика", "Колебания и волны", 9530],
  [11, "Физика", "Магнитное поле. Магнитная индукция", 10511],
  [11, "Физика", "Теория относительности", 10571]];
function editionCard(b, choose) {
  const cover = b.cover;
  return `<article class="edition lift">
    <a class="jacket" href="${esc(b.url)}" target="_blank" rel="noreferrer" title="${esc(b.title)}" aria-label="Открыть на 11klasov: ${esc(b.title)}">
      ${icon("book-open")}${cover ? `<img loading="lazy" referrerpolicy="no-referrer" alt="${esc(b.title)}" src="${esc(cover)}">` : ""}
    </a>
    <div class="edition-info">
      <strong>${esc(b.subject)}</strong>
      <span class="writers">${esc(b.author || "Автор не указан")}</span>
      <div class="edition-meta"><span>${b.grade} класс</span>${b.year ? " · "+esc(b.year) : ""}${b.ready ? " · Готов к работе" : ""}</div>
      ${choose}
    </div>
  </article>`;
}
document.addEventListener("error",e=>{
  if (e.target.matches?.(".jacket img, .book img.edition-thumb")) e.target.hidden=true;
},true);
function onlineList(grade, subject) {
  const matches = lessons.filter(([g,s]) => grade === g && subject === s);
  const cards = matches.map(([g,s,title,page]) => {
    const id = "lesson-" + page;
    const url = "https://ru.wikiversity.org/?curid=" + page;
    remoteBooks.set(id,{id, title, grade:g, subject:s, url, page, author:"Викиверситет"});
    return `<div class="entry gap"><b>${esc(title)}</b>
      <p><a class="teacher-link" target="_blank" rel="noreferrer" href="${url}">Викиверситет ↗</a> · CC BY-SA</p>
      ${btn("remote:"+id, "Выбрать", "check")}</div>`;
  });
  return cards.join("") + btn("pdfurl", "По ссылке на PDF", "file-text", "full gap") +
    btn("upload", "Добавить PDF", "plus", "full gap");
}
async function readLesson(b) {
  const {text}=await api("lesson?page="+b.page);
  if (!text || text.length < 180) throw Error("В разделе слишком мало текста для вопросов.");
  if (text.length > 180000) throw Error("Раздел слишком большой. Выберите другую тему.");
  return text;
}
function chooseURL() {
  const form = dialog.querySelector("form");
  if (!form.reportValidity()) return;
  const f = new FormData(form);
  let url;
  try { url = new URL(f.get("pdfurl").trim()); } catch {}
  if (url?.protocol !== "https:" || url.username || url.password || url.search ||
      url.port || !url.hostname.includes(".") || /(?:\.local|\.localhost|\.internal|\.\d+)$/i.test(url.hostname))
    throw Error("Укажите публичный адрес HTTPS без паролей и параметров доступа.");
  if (!/(?:\.|%2e)pdf$/i.test(url.pathname))
    throw Error("Нужна прямая ссылка на PDF. Страница описания книги не подходит.");
  url.hash = "";
  const b = {id:crypto.randomUUID(), url:url.href, direct:true,
    title:f.get("title").trim() || "Учебник", author:url.hostname,
    subject:f.get("subject"), grade:+f.get("grade")};
  remoteBooks.set(b.id,b);
  const same = $("#pick") && b.grade === +$("#grade").value && b.subject === $("#subject").value;
  const oldFormat = quiz, oldCount = $("#count")?.value;
  close();
  if (!same) {
    create(b);
    if (oldCount) {
      $("#count").value = oldCount;
      if (oldFormat) $("[data-a=quiz]").click();
    }
  }
  else {
    const topic = $("#topic").value;
    selectBook(b.id);
    $("#topic").value = topic;
  }
  $("#topic").focus();
}
async function questionByURL(url, settings) {
  const {text}=await api("direct",{...settings,url});
  let data;
  try { data=JSON.parse(text.replace(/^```(?:json)?|```$/gi,"")); } catch {}
  const qs=data?.questions;
  if (!Array.isArray(qs) || !qs.length) throw Error("Не удалось получить материал по теме. Проверьте PDF и название параграфа.");
  if (typeof data.title!=="string" || !data.title.trim() || data.title.length>100 ||
      qs.length!==settings.count || !qs.every(q=>q && typeof q.quote==="string" &&
      q.quote.trim().length>=12 && q.quote.length<=350 && Number.isInteger(q.page) &&
      q.page>=1 && q.page<=5000 && Array.isArray(q.wrong) && q.wrong.length===3))
    throw Error("ии не вернул все вопросы со страницами и цитатами. Попробуйте уточнить тему.");
  const questions=qs.map(q=>{
    const options=[...q.wrong],correct=crypto.getRandomValues(new Uint8Array(1))[0]%4;
    options.splice(correct,0,q.answer);
    return {text:q.text,options,correct,page:q.page};
  });
  const draft={id:crypto.randomUUID(), settings:{...settings,book:null, title:data.title,
    directURL:url, quotes:qs.map(q=>q.quote)}, questions};
  return api("save",draft);
}
async function loadPDF(address) {
  let url;
  try { url = new URL(address.trim()); } catch {}
  if (url?.protocol !== "https:" || url.username || url.password)
    throw Error("Укажите прямую ссылку https на общедоступный PDF.");
  let response;
  try {
    response = await fetch(url, {credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(90000)});
    if (!response.ok || !response.body) throw Error();
  } catch {
    throw Error("Сайт не разрешил загрузку или недоступен. Проверьте ссылку и доступ по CORS.");
  }
  const reader = response.body.getReader(), parts = [];
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 64 * 1024 * 1024) throw Error("PDF больше 64 МБ.");
      parts.push(value);
    }
  } finally { await reader.cancel().catch(()=>{}); }
  const file = new File(parts,"book.pdf",{type:"application/pdf"});
  if (!(await file.slice(0,5).text()).startsWith("%PDF-"))
    throw Error("По ссылке нет файла PDF. Нужна ссылка на сам документ.");
  return file;
}
function byGrade(g) {
  return [...new Set([...gradeCatalog[+g-1].subjects,
    ...home.books.filter(b=>b.grade==g).map(b=>b.subject),
    ...lessons.filter(([grade])=>grade==g).map(([,s])=>s)])];
}
function bindFilters(scope, update) {
  const g=scope.querySelector("#grade"), s=scope.querySelector("#subject");
  g.onchange=()=>{
    const valid=byGrade(g.value);
    s.innerHTML=options(valid,valid.includes(s.value)?s.value:valid[0]);
    update();
  };
  s.onchange=update;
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
  ? "Новые тесты и текст учебников доступны после входа с любого устройства. Оригиналы личных PDF остаются в браузере."
  : "При очистке cookie вы потеряете доступ к кабинету, тестам и своим учебникам.";
const note =
  '<small class="note">' + icon("shield-check") + warning + "</small>";
const card = (b, a) =>
  b.url
    ? `<button class="book lift" data-a="${a}">${b.cover ? `<img class="edition-thumb" referrerpolicy="no-referrer" src="${esc(b.cover)}" alt="">` : icon("book-marked")}<span><b>${esc(b.title)}</b><small>${esc(b.author)}</small><small>${b.grade} класс · ${b.direct ? "PDF по ссылке" : b.page ? "Онлайн" : "11klasov · " + esc(b.year)}</small></span>${icon("chevron-down")}</button>`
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
  main.innerHTML = `<div class="hero"><span class="badge">${icon("sparkles")} Генерация с ии</span><h1>Создание теста</h1><p>Настройте параметры и выберите материал из учебника</p></div>
<div class="grid"><section><h2>${icon("settings-2")}Параметры теста</h2>
<div class="label">Формат</div><div class="two">${btn("normal", 'Учебный тест<i class="dot"></i>', "graduation-cap", "type on lift").replace("Учебный тест<i class=&quot;dot&quot;></i>", "Учебный тест")}${btn("quiz", 'Викторина<i class="dot"></i>', "zap", "type lift")}</div>
${fields(b?.grade, b?.subject)}
<div class="row between" style="margin-top:28px"><div>Количество вопросов<br><small>От 1 до 30</small></div><div class="step">${btn("dec", "", "minus")}<input id="count" aria-label="Количество вопросов" type="number" min="1" max="30" value="10">${btn("inc", "", "plus")}</div></div></section>
<section><h2>${icon("book-open")}Материал</h2><div class="label">Учебник</div><div class="row" id="pick"></div>
<label for="topic">Параграф или тема</label><input id="topic" maxlength="120">
${btn("source", "Создать вопросы", "sparkles", "primary full")}<small class="notice">Сервер сам загрузит выбранную книгу. Используйте материалы, которые можно отправлять ии.</small>${pages ? btn("manual", "Составить вручную", "pencil", "full") : ""}</section></div>${note}`;
  bindFilters(main, () => selectBook());
  selectBook(b?.id);
}
async function loadBooks(panel, grade, subject, page = 1) {
  if (pages && page===1) {
    const more = document.createElement("details");
    more.className="gap online-more";
    more.innerHTML="<summary>Онлайн-разделы и свой PDF</summary>"+onlineList(grade,subject);
    panel.insertBefore(more,panel.querySelector(".shelf"));
  }
  const button = panel.querySelector("[data-more]");
  if (button) button.remove();
  const status = document.createElement("p");
  status.className = "gap";
  status.textContent = "Загружаем учебники с 11klasov…";
  if(page===1) panel.insertBefore(status,panel.querySelector(".shelf")); else panel.append(status);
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
    grid.classList.add("edition-shelf");
    for (const b of data.books) {
      b.catalogPage=page;
      remoteBooks.set(b.id, b);
      const available = home.books.find((local) => local.source === b.id);
      const choose = available
        ? btn("book:" + home.books.indexOf(available), "Выбрать PDF", "check")
        : b.format.includes("PDF")
          ? btn("remote:" + b.id, "Выбрать", "check","primary")
          : "";
      grid.insertAdjacentHTML(
        "beforeend",
        editionCard(b,choose),
      );
    }
    status.textContent = grid.children.length
      ? (page===1 ? "Доступно изданий: "+grid.children.length+(data.more ? "+" : "") : "")
      : "Источник не предоставил PDF для выбранного предмета. Выберите другую категорию.";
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
    const retry = document.createElement("button");
    retry.textContent="Повторить";
    retry.onclick=()=>{ status.remove(); if (page===1) panel.querySelector(".online-more")?.remove(); loadBooks(panel,grade,subject,page); };
    status.append(retry);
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
      '<div class="remote"><h3>' + "11klasov · " +
      esc(subject) +
      " · " +
      grade +
      " класс</h3><p>" +
      'Выберите книгу и укажите тему. Сервер сам скачает учебник и отправит нужные страницы ии.</p><div class="shelf ' +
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
function upload(entry, byLink = false) {
  modal(
    byLink ? "Учебник по ссылке" : "Свой учебник",
    `<form><p class="gap">Только в вашем кабинете. PDF с текстовым слоем до ${pages ? 64 : 20} МБ.</p>${byLink ? '<label for="pdfurl">Прямая ссылка на PDF</label><input type="url" required id="pdfurl" name="pdfurl" placeholder="https://…/book.pdf"><small>Укажите адрес самого PDF. Для сохранения книги в браузере нужен доступ по CORS.</small>' : '<label>Файл PDF</label><input type="file" required name="file" accept=".pdf">'}<label>Название</label><input required maxlength="120" name="title"><label>Автор</label><input required maxlength="100" name="author">${fields($("main #grade")?.value, $("main #subject")?.value)}${btn("add", "Добавить учебник", "plus", "primary full")}</form>`,
  );
  bindFilters($("form"), () => {});
  if (byLink) {
    const add = dialog.querySelector("[data-a=add]");
    add.insertAdjacentHTML("beforebegin",btn("direct","Передать ссылку ии","sparkles","primary full") +
      '<small class="notice">При создании вопросов ии получит публичную ссылку. Не указывайте секретные адреса. Сверьте цитаты с книгой перед публикацией.</small>');
    add.classList.remove("primary");
    const form = dialog.querySelector("form");
    let defaultTitle = () => form.elements.subject.value + " · " + form.elements.grade.value + " класс";
    form.elements.title.value = defaultTitle();
    if (!entry) bindFilters(form, () => {
      if (!form.elements.title.dataset.edited) form.elements.title.value = defaultTitle();
    });
    form.elements.title.oninput = () => form.elements.title.dataset.edited="true";
    $("form").elements.author.value = "Автор не указан";
  }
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
  if (!chosen) throw Error("Выберите учебник или онлайн-раздел");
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
  button.textContent = "ии создаёт вопросы…";
  main.inert = true;
  try {
    if (pages && chosen.direct) {
      button.textContent = "ии открывает PDF и ищет тему…";
      const generated = await questionByURL(chosen.url,settings);
      if (button.isConnected) await edit(generated);
      else toast("Черновик сохранён в разделе «Мои тесты».");
      return;
    }
    if (pages && chosen.page) {
      button.textContent = "Загружаем раздел…";
      settings.material = await readLesson(chosen);
      settings.sourceURL = chosen.url;
      button.textContent = "ии создаёт вопросы…";
    } else if (pages && chosen.url) {
      button.textContent = "Сервер читает учебник и создаёт вопросы…";
      const generated=await api("book",{...settings,page:chosen.catalogPage});
      settings.material=generated.pages;
      settings.generatedText=generated.text;
      settings.bookURL = chosen.url;
      button.textContent = "ии создаёт вопросы…";
    } else if (chosen.url) {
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
      button.textContent = "ии создаёт вопросы…";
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
let teacherTests=[], managedTest;
async function allTests() {
  if (!home.admin) return;
  const {tests}=await api("admin-tests");
  if (dialog.open) close();
  teacherTests=tests;
  header("list");
  main.innerHTML=`<h1>Все тесты</h1>
    <p>Тесты и викторины других учителей · ${tests.length}</p>
    ${tests.map((t,i)=>`<section class="gap">
      <span class="badge">${esc(t.nickname)}</span>
      <h2 class="gap" style="overflow-wrap:anywhere">${esc(t.damaged ? "Повреждённая запись" : t.title)}</h2>
      ${t.damaged ? "" : `<p>${esc(t.subject)} · ${t.grade} класс · ${t.quiz ? "Викторина" : "Учебный тест"} · Вопросов: ${t.count} · ${t.shared ? "Ссылка создана" : "Приватный"}</p>`}
      <div class="row wrap gap">${t.damaged ? "" : btn("teacherEdit:"+i,"Редактировать","pencil")}
      ${btn("teacherDelete:"+i,"Удалить","x")}</div></section>`).join("") || '<p class="gap">Другие учителя пока не создали тестов.</p>'}`;
  scrollTo(0,0);
}
function teacherPath(t) {
  return "admin-tests/"+t.owner+"/"+t.id;
}
async function edit(id, draft, managed=null) {
  managedTest=managed;
  current = draft || (await api("edit/" + id));
  header("list");
  main.innerHTML = `<article><div class="row between wrap">${managed ? btn("allTests","Все тесты","arrow-left","plain")+ '<span class="badge">'+esc(managed.nickname)+'</span>' : btn("list", "Мои тесты", "arrow-left", "plain")+btn("share", "Поделиться", "share-2", "primary")}</div><h1>${esc(current.settings.title || current.settings.topic)}</h1><p id="state"></p>${current.settings.directURL ? '<p class="gap">Страницы и цитаты указаны ии. Сайт не сверял их с PDF. Проверьте каждый вопрос по оригиналу.</p>' : ""}<p>Отметьте правильный вариант каждого вопроса. Изменения сохраняются по кнопке.</p>
${current.questions.map((q, i) => `<section class="gap"><h2>Вопрос ${i + 1}</h2>${current.settings.directURL ? `<p class="gap">«${esc(current.settings.quotes[i])}»</p><a class="teacher-link" href="${esc(current.settings.directURL)}#page=${q.page}" target="_blank" rel="noreferrer">Проверить по PDF · стр. ${q.page} ↗</a>` : ""}<textarea class="gap" maxlength="900" aria-label="Вопрос">${esc(q.text)}</textarea>${q.options.map((o, j) => `<div class="row gap"><input aria-label="Правильный вариант ${j + 1}" type="radio" name="q${i}" ${q.correct === j ? "checked" : ""} value="${j}"><input maxlength="400" aria-label="Вариант ${j + 1}" type="text" value="${esc(o)}"></div>`).join("")}${current.settings.sourceURL ? `<a class="teacher-link gap" href="${esc(current.settings.sourceURL)}" target="_blank" rel="noreferrer">Раздел Викиверситета ↗</a>` : "<label>Страница PDF</label>"}<input aria-label="Страница PDF" ${current.settings.sourceURL ? "hidden" : ""} type="number" value="${q.page}"></section>`).join("")}
<div class="row gap wrap">${btn("preview", "Предпросмотр", "file-text")}${btn("save", "Сохранить", "check", "primary")}</div></article>`;
  if (managed) {
    main.querySelector("h1").insertAdjacentHTML("afterend",`<label for="managedTitle">Название теста</label><input id="managedTitle" maxlength="200" value="${esc(managed.title)}">
      <p class="gap">Изменения сохранятся в кабинете автора. Выданные ранее ссылки останутся без изменений.</p>`);
    main.querySelectorAll("section input[type=number]").forEach(input=>input.readOnly=true);
  }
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
  if (managedTest) {
    const title=$("#managedTitle").value.trim();
    if (!title) throw Error("Укажите название теста.");
    const saved=await api(teacherPath(managedTest),{title,questions:current.questions,version:managedTest.version});
    managedTest.version=saved.version;
    current.link=saved.shared;
    current.settings.title=title;
    main.querySelector("h1").textContent=title;
  } else await api("save", current);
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
let users=[];
async function showAccounts() {
  if (!home.admin) return;
  const {users:rows}=await api("accounts");
  users=rows;
  modal("Все аккаунты",btn("newAccount","Создать аккаунт","plus","primary full gap")+
    rows.map(u=>`<article class="entry gap">
      <div class="row wrap between"><strong>${esc(u.nickname)}</strong>
      <span class="badge">${u.admin ? "Администратор" : "Учитель"}</span></div>
      <div class="row wrap gap">${u.admin ? btn("myPassword","Сменить свой пароль","lock-keyhole") :
        btn("resetPassword:"+u.id,"Сменить пароль","lock-keyhole")+
        btn("removeAccount:"+u.id,"Удалить","x")}</div></article>`).join(""));
}
function manageForm(title,body,save) {
  modal(title,body);
  const form=dialog.querySelector("form");
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=form.querySelector('button[type="submit"]');
    const error=form.querySelector("[role=alert]");
    error.textContent="";
    submit.disabled=true;
    try {
      const message=await save(Object.fromEntries(new FormData(form)));
      if (!form.isConnected || !dialog.open) return;
      form.reset();
      if (home.admin) await showAccounts();
      else acts.account();
      toast(message);
    } catch(err) {
      error.textContent=err.message;
    } finally { submit.disabled=false; }
  };
}
function passwordForm(user) {
  const name=user ? user.nickname : home.nickname;
  const back=user ? "accounts" : "account";
  manageForm(user ? "Сменить пароль учителя" : "Сменить свой пароль",
    `<form><p class="gap"><b>${esc(name)}</b> · ${user ? "Учителю потребуется войти заново." : "На других устройствах потребуется войти заново."}</p>
     ${user ? "" : '<label for="currentPassword">Текущий пароль</label><input id="currentPassword" name="current" type="password" maxlength="256" autocomplete="current-password" required>'}
     <label for="nextPassword">Новый пароль</label>
     <input id="nextPassword" name="password" type="password" minlength="8" maxlength="256" autocomplete="new-password" placeholder="Не менее 8 символов" required>
     <label for="repeatPassword">Повторите новый пароль</label>
     <input id="repeatPassword" name="repeat" type="password" maxlength="256" autocomplete="new-password" required>
     <p role="alert"></p><div class="row wrap gap">${btn(back,"Отмена")}
     <button type="submit" class="primary">Сохранить пароль</button></div></form>`,
    async ({password,repeat,current})=>{
      if (password!==repeat) throw Error("Пароли не совпадают.");
      await api(user ? "accounts/"+user.id+"/password" : "password",{password,current});
      return "Пароль изменён · "+name;
    });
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
  direct: chooseURL,
  pdfurl: () => upload(null, true),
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
    if (b.page) $("#topic").value = b.title.slice(0,120);
    if (pages && b.catalogPage && !b.ready) {
      toast("Сервер готовит учебник. Можно указать тему.");
      api("book",{prepare:true,book:b.id,page:b.catalogPage,grade:b.grade,subject:b.subject})
        .then(() => {
          b.ready = true;
          if (chosen === b) toast("Учебник готов к работе.");
        })
        .catch(e => { if (chosen === b) toast(e.message); });
    }
  },
  logout: async () => {
    try { await api("logout", {}); } finally { location.replace(root); }
  },
  source,
  list,
  edit,
  unlock: () => {
    pw = $("#pass").value;
    return run();
  },
  account: () => modal("Мой кабинет",
    `<span class="badge">${esc(home.nickname)} · ${home.admin ? "Администратор" : "Учитель"}</span>
    <p class="gap">${warning}</p>` +
    (home.admin ? btn("accounts","Все аккаунты","user-round","primary full gap") +
      btn("allTests","Все тесты","clipboard-list","full gap") +
      btn("newAccount","Создать аккаунт","plus","full gap") : "") +
    btn("myPassword","Сменить свой пароль","lock-keyhole","full gap") +
    btn("list","Мои тесты","folder","full gap") +
    btn("logout","Выйти из кабинета","lock-keyhole","full gap")),
  allTests,
  teacherEdit: async i=>{
    const t=await api(teacherPath(teacherTests[i]));
    const {questions,shared,protected:locked,...settings}=t;
    await edit(null,{settings,questions,link:shared,protected:locked},t);
  },
  teacherDelete: i=>{
    const t=teacherTests[i];
    modal("Удалить тест?",`<p class="gap">Автор · <b>${esc(t.nickname)}</b></p>
      <h2 style="overflow-wrap:anywhere">${esc(t.title || "Повреждённая запись")}</h2>
      <p class="gap">Тест исчезнет из кабинета автора без возможности восстановления. Уже выданные ссылки продолжат работать.</p>
      <div class="row wrap gap">${btn("close","Отмена")}${btn("confirmTeacherDelete:"+i,"Удалить тест","x","primary")}</div>`);
  },
  confirmTeacherDelete: async i=>{
    const t=teacherTests[i];
    await api(teacherPath(t)+"/delete",{version:t.version});
    await allTests();
    toast("Тест удалён");
  },
  accounts: showAccounts,
  myPassword: () => passwordForm(),
  resetPassword: id => {
    const user=users.find(u=>String(u.id)===id && !u.admin);
    if (home.admin && user) passwordForm(user);
  },
  removeAccount: id => {
    const user=users.find(u=>String(u.id)===id && !u.admin);
    if (!home.admin || !user) return;
    manageForm("Удалить аккаунт?",
      `<form><p class="gap">Все сеансы завершатся. Тесты и материалы учителя на сервере будут удалены без возможности восстановления. Уже выданные ссылки и локальные файлы останутся.</p>
      <label for="confirmNick">Для подтверждения введите ник <b>${esc(user.nickname)}</b></label>
      <input id="confirmNick" name="nickname" autocomplete="off" required maxlength="32" spellcheck="false">
      <p role="alert"></p><div class="row wrap gap">${btn("accounts","Отмена")}
      <button type="submit" class="primary">Удалить аккаунт</button></div></form>`,
      async ({nickname})=>{
        if (nickname!==user.nickname) throw Error("Ник не совпадает.");
        await api("accounts/"+id+"/delete",{nickname});
        return "Аккаунт удалён · "+nickname;
      });
  },
  newAccount: () => {
    if (!home.admin) return;
    manageForm("Новый аккаунт учителя", credentials(true), async data=>{
      const created=await api("accounts",data);
      return "Аккаунт создан · "+created.nickname;
    });
  },
  add: async () => {
    if (!$("form").reportValidity()) return;
    const uploadButton = $("form [data-a=add]");
    uploadButton.textContent = "Читаем PDF…";
    let b;
    try {
      const form = new FormData($("form"));
      if (form.has("pdfurl")) {
        uploadButton.textContent = "Загружаем PDF…";
        form.set("file", await loadPDF(form.get("pdfurl")));
        form.delete("pdfurl");
        uploadButton.textContent = "Читаем PDF…";
      }
      b = await api("upload", form);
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
    const published = await api("share", {
      version:current.version,
      id: current.id,
      enable: true,
      password,
    });
    current.link=pages ? published.link : published;
    if (pages) current.version=published.version;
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
  create();
}
function credentials(createUser) {
  return `<form>
    <label for="nickname">Ник</label>
    <input id="nickname" name="nickname" maxlength="32" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Ваш логин">
    ${createUser ? "<small>От 3 до 32 символов. Можно использовать буквы, цифры, точку, дефис и подчёркивание.</small>" : ""}
    <label for="password">Пароль</label>
    <input id="password" name="password" type="password" maxlength="256" required ${createUser ? 'minlength="8" autocomplete="new-password" placeholder="Не менее 8 символов"' : 'autocomplete="current-password" placeholder="Введите пароль"'}>
    <button type="submit" class="primary full gap">${createUser ? "Создать аккаунт" : "Войти"} ${icon("arrow-right")}</button>
    <p role="alert"></p></form>`;
}
function login() {
  $("header").innerHTML=logo+'<a class="teacher-link" href="'+root+'">На главную</a>';
  main.innerHTML=`<section class="login"><span class="badge">${icon("lock-keyhole")} Для учителя</span><h1>Вход в кабинет</h1>
    ${credentials(false)}<small>Аккаунты учителей создаёт администратор.</small></section>`;
  const form=main.querySelector("form");
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=form.querySelector("button");
    submit.disabled=true;
    form.querySelector("[role=alert]").textContent="";
    try {
      await api("session",Object.fromEntries(new FormData(form)));
      form.reset();
      await cabinet();
    } catch(err) {
      form.querySelector("[role=alert]").textContent=err.message;
      submit.disabled=false;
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
