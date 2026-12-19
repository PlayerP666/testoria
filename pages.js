const enc = new TextEncoder(),
  dec = new TextDecoder(),
  sub = crypto.subtle;
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const id = () => crypto.randomUUID();
const fail = (msg, status = 400) => {
  throw Object.assign(Error(msg), { status });
};
let key, db, legacyKey, attempt, proof, account;
const remoteNames = new Set();
async function server(path,body) {
  let r;
  try {
    r=await fetch("https://testoria.45.81.154.117.sslip.io/"+path,{
      method:body ? "POST":"GET", credentials:"omit",referrerPolicy:"no-referrer",
      headers:{...(proof ? {Authorization:"Bearer "+proof} : {}),"Content-Type":"application/json"},
      body:body ? JSON.stringify(body):undefined,signal:AbortSignal.timeout(260000)
    });
  } catch { fail("Сервер Тестории недоступен. Повторите позже."); }
  const result=await r.json().catch(()=>null);
  if (r.status===401 && path!=="session" && path!=="logout") location.reload();
  if (!r.ok || !result) fail(typeof result?.detail==="string" ? result.detail : "Ошибка сервера. Попробуйте ещё раз.", r.status);
  return result;
}
async function derive(password, salt) {
  const base = await sub.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = new Uint8Array(
    await sub.deriveBits(
      { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 },
      base,
      256,
    ),
  );
  return sub.importKey("raw", bits.slice(0, 32), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
function request(r) {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
const importKey = (value) => sub.importKey("raw",
  Uint8Array.from(value.match(/../g), h => parseInt(h,16)), "AES-GCM", false, ["encrypt","decrypt"]);
async function login(data) {
  const result = await server("session",data);
  proof = result.token;
  account = {nickname:result.nickname, admin:result.admin};
  key = await importKey(result.cabinet);
  legacyKey = result.legacy ? await importKey(result.legacy) : null;
  db?.close();
  remoteNames.clear();
  const suffix = legacyKey ? window.PAGES.salt : result.cabinet.slice(0,16);
  const open = indexedDB.open("testoria-" + new URL(".", import.meta.url).pathname + suffix);
  open.onupgradeneeded = () => open.result.createObjectStore("cabinet");
  db = await request(open);
}
async function put(name, data, version) {
  const iv = rand(12), local = name.startsWith("pdf:");
  const bytes = local ? data : await zip(enc.encode(JSON.stringify(data)));
  const cipher = await sub.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(name)},key,bytes);
  if (local) {
    const tx = db.transaction("cabinet","readwrite");
    tx.objectStore("cabinet").put({iv,cipher},name);
    return new Promise((ok,no) => {
      tx.oncomplete=ok;
      tx.onabort=()=>no(Error("Не удалось сохранить PDF в браузере."));
    });
  }
  const packed=new Uint8Array(await new Blob([iv,cipher]).arrayBuffer());
  const stored=await server("records",{name,data:b64(packed),version});
  remoteNames.add(name);
  return stored.version;
}
async function get(name) {
  const additionalData=enc.encode(name);
  if (!remoteNames.has(name) && legacyKey) {
    const v=await request(db.transaction("cabinet").objectStore("cabinet").get(name));
    if (v) return JSON.parse(dec.decode(await sub.decrypt(
      {name:"AES-GCM",iv:v.iv,additionalData},legacyKey,v.cipher)));
  }
  const {data,version}=await server("records/"+encodeURIComponent(name));
  const bytes=Uint8Array.from(atob(data.replaceAll("-","+").replaceAll("_","/")), c=>c.charCodeAt(0));
  const raw=await sub.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData},key,bytes.slice(12));
  const value=JSON.parse(dec.decode(await zip(raw,true,20000000)));
  if (name.startsWith("test:")) value.version=version;
  return value;
}
async function home() {
  const {names}=await server("records");
  remoteNames.clear();
  names.forEach(n=>remoteNames.add(n));
  const all = new Set(names);
  if (legacyKey) {
    const old=await request(db.transaction("cabinet").objectStore("cabinet").getAllKeys());
    old.forEach(n=>all.add(n));
  }
  const books=[], tests=[];
  for (const name of all) {
    if (name.startsWith("book:")) books.push(await get(name));
    if (name.startsWith("test:")) {
      const t=await get(name);
      tests.push({...t.settings,id:t.id,shared:!!t.link,updated:t.updated});
    }
  }
  return {...account,books,tests:tests.sort((a,b)=>b.updated-a.updated)};
}
let reader;
async function loadReader() {
  async function moduleURL(name, integrity) {
    const url = "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/" + name;
    const response = await fetch(url, { integrity, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error("PDF.js");
    return URL.createObjectURL(new Blob([await response.arrayBuffer()], {type: "text/javascript"}));
  }
  try {
    const [main, worker] = await Promise.all([
      moduleURL("pdf.min.mjs", "sha384-Sz0zpmM3DTX5AJnG6Qc9VZnPBjXzX4OjO9UOm6PItPVtUz/LCH89wd0yo16dMABB"),
      moduleURL("pdf.worker.min.mjs", "sha384-ZXs7afSvSrUNNZdgm8MicOVBn10qNAtAIL1289vJDfpdnuyL1xI+/hnNI9D3ukCU")
    ]);
    const library = await import(main);
    library.GlobalWorkerOptions.workerSrc = worker;
    return library;
  } catch {
    throw new Error("Не удалось загрузить PDF.js. Проверьте доступ к cdn.jsdelivr.net.");
  }
}
async function upload(form) {
  const file = form.get("file");
  if (!file?.size || file.size > 64 * 1024 * 1024)
    fail("Выберите PDF до 64 МБ.");
  const pdfjs = reader ??= await loadReader();
  const pdf = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  pdf.onPassword = () => pdf.destroy();
  const pages = {},
    info = {
      id: id(),
      title: form.get("title"),
      author: form.get("author"),
      grade: +form.get("grade"),
      subject: form.get("subject"),
    };
  try {
    const doc = await pdf.promise;
    if (doc.numPages > 600) fail("Не более 600 страниц.");
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      if (i === 1) {
        const c = document.createElement("canvas"),
          v = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: 450 / Math.max(v.height, v.width),
        });
        c.width = viewport.width;
        c.height = viewport.height;
        await page.render({ canvasContext: c.getContext("2d"), viewport })
          .promise;
        info.cover = c.toDataURL("image/jpeg", 0.84);
      }
      const text = (await page.getTextContent()).items
        .map((x) => x.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) pages[i] = text;
      size += text.length;
      if (size > 4000000) fail("Загрузите отдельную главу.");
      page.cleanup();
    }
    if (size < 60) fail("В PDF нет читаемого текста. Для скана нужен OCR.");
  } catch (e) {
    if (e.status) throw e;
    fail(
      "Не удалось прочитать PDF. Проверьте текстовый слой и защиту паролем.",
    );
  } finally {
    await pdf.destroy();
  }
  await put("pdf:" + info.id, new Uint8Array(await file.arrayBuffer()));
  await put("pages:" + info.id, pages);
  await put("book:" + info.id, info);
  return info;
}
function validate(qs, count) {
  if (
    !Array.isArray(qs) ||
    qs.length !== count ||
    count < 1 ||
    count > 30 ||
    !qs.every(
      (q) =>
        typeof q.text === "string" &&
        q.text.trim() &&
        q.text.length <= 900 &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every(
          (o) => typeof o === "string" && o.trim() && o.length <= 400,
        ) &&
        new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4 &&
        Number.isInteger(q.correct) &&
        q.correct >= 0 &&
        q.correct <= 3,
    )
  )
    fail("Проверьте вопросы и четыре разных варианта ответа.");
}
async function generate({material, generatedText, ...s}) {
  const pages = material ? (typeof material==="string" ? {1:material}:material) : await get("pages:" + s.book);
  if (material) s.book=id();
  const raw=generatedText || (await server("generate",{...s,pages})).text;
  let obj;
  try {
    obj = JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?|\x60{3}$/gi, ""));
  } catch {
    fail("ии вернул некорректный ответ. Попробуйте ещё раз.");
  }
  if (!obj?.questions?.length)
    fail("ии не нашёл достаточно материала. Уточните тему.");
  if (
    typeof obj.title !== "string" ||
    !obj.title.trim() ||
    obj.title.length > 100
  )
    fail("Не удалось определить название.");
  const norm = (t) =>
    t
      .toLowerCase()
      .replace(/[\s()]+/g, " ")
      .trim();
  const source = Object.entries(pages).map(([i, t]) => [+i, norm(t)]);
  const questions = obj.questions.map((q) => {
    const quote = norm(String(q.quote || ""));
    const hits = source
      .filter(([, text]) => text.includes(quote))
      .map(([i]) => i);
    const page = hits.includes(+q.page)
      ? +q.page
      : hits.length === 1
        ? hits[0]
        : 0;
    if (!page || quote.length < 12)
      fail("Цитату не удалось подтвердить по источнику. Уточните тему.");
    if (!Array.isArray(q.wrong) || q.wrong.length !== 3)
      fail("ии вернул неверное число вариантов.");
    const correct = rand(1)[0] % 4,
      options = [...q.wrong];
    options.splice(correct, 0, q.answer);
    return { text: q.text, options, correct, page };
  });
  if (material) await put("pages:" + s.book, pages);
  return save({ id: id(), settings: { ...s, title: obj.title }, questions });
}
async function save(t) {
  validate(t.questions, t.settings.count);
  const pages = t.settings.book ? await get("pages:" + t.settings.book) : null;
  if (
    pages &&
    t.questions.some((q) => !Number.isInteger(q.page) || !pages[q.page])
  )
    fail("Проверьте номера страниц источника.");
  const name = "test:" + t.id;
  if (t.link) {
    const prev = await get(name);
    if (JSON.stringify(t.questions) !== JSON.stringify(prev.questions))
      t.link = null;
  }
  const {version,...test}=t;
  t.version=await put(name, { ...test, updated: Date.now() },version);
  return t.id;
}
function b64(a) {
  let s = "";
  for (const b of a) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
async function zip(data, unpack = false, limit = 210000) {
  const stream = new Blob([data])
    .stream()
    .pipeThrough(
      unpack ? new DecompressionStream("gzip") : new CompressionStream("gzip"),
    );
  const chunks = [];
  let total = 0;
  for await (const part of stream) {
    total += part.byteLength;
    if (total > limit) fail("Слишком большой тест.");
    chunks.push(part);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}
async function share({ id, password, version }) {
  const t = await get("test:" + id);
  if (t.version!==version) fail("Тест уже изменён. Откройте его заново.");
  const { title, topic, grade, quiz, subject } = t.settings;
  let data = await zip(
    enc.encode(
      JSON.stringify({
        title,
        topic,
        grade,
        quiz,
        subject,
        questions: t.questions,
      }),
    ),
  );
  if (password) {
    const salt = rand(16),
      iv = rand(12);
    const encrypted = await sub.encrypt(
      { name: "AES-GCM", iv },
      await derive(password, salt),
      data,
    );
    data = new Uint8Array(await new Blob([salt, iv, encrypted]).arrayBuffer());
  }
  t.link = (password ? "p" : "u") + b64(data);
  t.protected = !!password;
  delete t.version;
  const saved=await put("test:" + id, t,version);
  return {link:t.link,version:saved};
}
async function open({ password }) {
  const code = location.hash.slice(1);
  if (!/^[pu][\w-]{8,280000}$/.test(code))
    fail("Нужна полная ссылка от учителя.");
  let data = Uint8Array.from(
    atob(code.slice(1).replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  if (code[0] === "p") {
    if (!password) fail("Введите пароль к тесту", 403);
    try {
      data = await sub.decrypt(
        { name: "AES-GCM", iv: data.slice(16, 28) },
        await derive(password, data.slice(0, 16)),
        data.slice(28),
      );
    } catch {
      fail("Неверный пароль", 403);
    }
  }
  const test = JSON.parse(dec.decode(await zip(data, true)));
  validate(test.questions, test.questions.length);
  if (!Number.isInteger(test.grade) || test.grade < 1 || test.grade > 11)
    fail("Некорректный класс.");
  attempt = {
    correct: test.questions.map((q) => q.correct),
    answers: [],
    quiz: test.quiz,
  };
  return test;
}
export async function pagesApi(path, data) {
  if (path === "open") return open(data);
  if (path === "answer") {
    const { index, choice } = data;
    attempt.answers[index] ??= choice;
    return { choice: attempt.answers[index], correct: attempt.correct[index] };
  }
  if (path === "submit") {
    const { answers, correct, quiz } = attempt;
    const score = correct.filter((v, i) => answers[i] === v).length;
    const percent = Math.round((score * 100) / correct.length);
    return {
      score,
      correct,
      percent,
      grade: quiz ? null : 2 + [50, 70, 90].filter((n) => percent >= n).length,
    };
  }
  if (path === "session") return login(data);
  if (!key) fail("Войдите в кабинет", 401);
  if (/^admin-tests(?:\/\d+\/[a-zA-Z0-9_-]+(?:\/delete)?)?$/.test(path)) return server(path,data);
  if (path === "accounts" || path === "password" || /^accounts\/\d+\/(password|delete)$/.test(path)) return server(path,data);
  if (path === "logout") {
    try { await server("logout",{}); }
    finally {
      key = legacyKey = proof = account = null;
      remoteNames.clear();
      db.close();
    }
    return;
  }
  if (path.startsWith("catalog?") || path.startsWith("lesson?")) return server(path);
  if (path==="book" || path==="direct") return server(path==="direct"?"generate":"book", data);
  if (path === "home") return home();
  if (path === "upload") return upload(data);
  if (path === "generate") return generate(data);
  if (path === "save") return save(data);
  if (path === "share") return share(data);
  if (path.startsWith("edit/")) return get("test:" + path.slice(5));
  fail("Действие недоступно в браузере.");
}
