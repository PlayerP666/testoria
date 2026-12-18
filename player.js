let audio,
  muted = false;
try {
  muted = localStorage.getItem("testoria-muted") === "yes";
} catch {}
function ready() {
  try {
    if (muted || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  } catch {}
}
function tone(notes) {
  if (!audio || muted) return;
  notes.forEach((hz, i) => {
    const start = audio.currentTime + i * 0.088;
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.034, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.29);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.31);
  });
}
function soundControl() {
  const text = muted ? "Включить звук" : "Выключить звук";
  return `<button class="sound" data-a="play:sound" aria-label="${text}" title="${text}"><svg viewBox="0 0 24 24"><path d="M11 4 5 9H2v6h3l6 5Z"/><path d="${muted ? "M16 9l6 6m0-6-6 6" : "M15 8q4 4 0 8m3-11q7 7 0 14"}"/></svg></button>`;
}
export function player({ mount, data, esc, icon, btn, check, grade }) {
  const { questions, topic, quiz, subject } = data;
  const n = questions.length;
  const answers = Array(n).fill(null);
  const key = [];
  let index = 0,
    result,
    busy = false;
  const find = (s) => mount.querySelector(s);
  const action = (a, t, i, c = "") => btn("play:" + a, t, i, c);
  const word = (n) =>
    n === 1 || n === 21
      ? "вопрос"
      : n < 5 || (n > 21 && n < 25)
        ? "вопроса"
        : "вопросов";
  const kind = quiz ? "Викторина" : "Учебный тест";
  const details =
    '<span class="badge">' +
    icon(quiz ? "zap" : "graduation-cap") +
    esc(subject) +
    " · " +
    data.grade +
    " класс</span>";
  const hint =
    '<small class="hotkeys"><kbd>1</kbd> – <kbd>4</kbd> выбрать ответ　 <kbd>Enter</kbd> далее</small>';
  function render(html) {
    mount.innerHTML =
      '<article class="player"><section class="arena">' +
      html +
      "</section></article>";
    mount.closest("dialog")?.scrollTo(0, 0);
    if (!mount.closest("dialog")) window.scrollTo(0, 0);
    find('[tabindex="-1"]')?.focus({ preventScroll: true });
  }
  function intro() {
    render(`<div class="launch">${soundControl()}${details}<h1>${esc(data.title || topic)}</h1>
   <div class="facts"><span>${icon("clipboard-list")}${n} ${word(n)}</span><span>${icon("book-open")}${kind}</span></div>
   <button class="start primary" data-a="play:start" aria-label="Начать тест"><svg viewBox="0 0 32 32"><path fill="currentColor" stroke="none" d="M7 5 Q7 1 11 3L29 14Q32 16 29 18L11 29Q7 31 7 27Z"/></svg></button>
   <h2>Начать ${quiz ? "викторину" : "тест"}</h2><small class="hotkeys">или нажмите <kbd>Enter</kbd></small><small>Первый ответ засчитывается сразу. Изменить его нельзя.</small></div>`);
  }
  function step() {
    const q = questions[index],
      last = index === n - 1;

    const dots = answers
      .map(
        (a, i) =>
          '<i class="' +
          (a === null ? "" : a === key[i] ? "good" : "bad") +
          (i === index ? " here" : "") +
          '"></i>',
      )
      .join("");
    const options = q.options
      .map((o, j) => {
        return `<label class="choice"><input type="radio" name="a${index}" value="${j}"><b>${"АБВГ"[j]}</b><span>${esc(o)}</span></label>`;
      })
      .join("");
    render(`<div class="row between"><div class="qtitle"><small>${esc(data.title || topic)}</small><h2>${result ? "Разбор" : "Вопрос"} ${index + 1} из ${n}</h2></div><div class="row status"><span class="badge" id="progress" aria-live="polite"></span>${soundControl()}</div></div>
   <div class="segments">${dots}</div>
   <div class="paper"><h2 tabindex="-1" id="question">${esc(q.text)}</h2><div class="answers" role="radiogroup" aria-labelledby="question">${options}</div>
   <div role="status" class="message"></div></div>
   <div class="controls">${index ? action("back", "Назад", "arrow-left", "back") : ""}${result ? "" : hint}
   ${action("next", last ? (result ? "К результату" : "Сдать ответы") : "Далее", last && !result ? "check" : "arrow-right", "primary forward")}</div>`);
    const update = () => {
      find("#progress").textContent = result
        ? result.score + " из " + n + " верно"
        : answers.filter((a) => a !== null).length + " из " + n + " отвечено";
      find(".forward").disabled = answers[index] === null;
    };
    const group = find(".answers");
    const message = find(".message");
    function reveal(animate = false) {
      const correct = key[index],
        chosen = answers[index],
        right = correct === chosen;
      group.querySelectorAll("input").forEach((input, j) => {
        input.disabled = true;
        input.checked = j === chosen;
        const label = input.parentElement;
        if (j === correct || j === chosen) {
          label.classList.add(j === correct ? "good" : "bad");
          label.insertAdjacentHTML(
            "beforeend",
            icon(j === correct ? "check" : "x"),
          );
        } else label.classList.add("dim");
      });
      find(".here").classList.add(right ? "good" : "bad");
      message.innerHTML = `<div class="feedback ${right ? "good" : "bad"}">${icon(right ? "circle-check" : "x")}<div><strong>${right ? "Верно!" : "Неверно"}</strong>${right ? "" : "<div>Правильный ответ — " + esc(q.options[correct]) + "</div>"}</div></div>`;
      if (animate) {
        find(".paper").classList.add("reveal");
        tone(right ? [523.25, 659.25, 784] : [349.23, 261.63]);
        const controls = find(".controls");
        const bottom =
          mount.closest("dialog")?.getBoundingClientRect().bottom ??
          innerHeight;
        if (controls.getBoundingClientRect().bottom > bottom - 12)
          controls.scrollIntoView({
            block: "end",
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
      }
      update();
    }
    group.onchange = async (e) => {
      if (busy || answers[index] !== null) return;
      ready();
      busy = true;
      group.inert = true;
      const input = e.target;
      const wait = setTimeout(
        () => (message.textContent = "Проверяем ответ…"),
        350,
      );
      try {
        const answer = await check(index, +input.value);
        answers[index] = answer.choice;
        key[index] = answer.correct;
        reveal(true);
      } catch (err) {
        input.checked = false;
        message.textContent = err.message;
      } finally {
        clearTimeout(wait);
        busy = false;
        group.inert = false;
      }
    };
    if (answers[index] !== null) reveal();
    else update();
  }
  function summary() {
    render(`<div class="launch score"><span class="badge">${esc(data.title || topic)}</span><h1 tabindex="-1">Результат</h1>
   <div class="ring" data-grade="${result.grade || ""}" style="--p:${result.percent}%">
     <span class="percentage">${result.percent}%</span>
     ${result.grade ? `<span class="grade-pin" title="Примерная оценка"><span class="mark" aria-label="Примерная оценка ${result.grade}">${result.grade}</span></span>` : ""}
   </div>
   <h2>${result.score} из ${n} правильных</h2>
   <div class="row wrap gap">${action("review", "Разбор ответов", "clipboard-list", "primary")}</div></div>`);
  }
  async function act(a) {
    if (a === "sound") {
      muted = !muted;
      try {
        localStorage.setItem("testoria-muted", muted ? "yes" : "no");
      } catch {}
      find(".sound").outerHTML = soundControl();
      ready();
      tone([523, 659]);
      return;
    }
    if (busy) return;
    ready();
    if (a === "start") tone([392, 523]);
    if (a === "start" || a === "review") {
      index = 0;
      step();
    }
    if (a === "back" && index) {
      index--;
      step();
    }
    if (a !== "next" || answers[index] === null) return;
    if (index < n - 1) {
      index++;
      step();
      return;
    }
    if (!result) {
      busy = true;
      find(".arena").inert = true;
      try {
        result = await grade(answers.slice());
        tone([392, 523, 659, 784]);
      } finally {
        busy = false;
        find(".arena").inert = false;
      }
    }
    summary();
  }
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || busy) return;
    if (e.key === "Enter" && !e.target.closest("button")) {
      const button = find(".start,.forward,.score .primary");
      if (button) {
        e.preventDefault();
        button.click();
      }
    }
    if (!result && /^[1-4]$/.test(e.key)) {
      const option = find('input[value="' + (+e.key - 1) + '"]');
      if (option) {
        e.preventDefault();
        option.click();
        option.focus({ preventScroll: true });
      }
    }
  }
  intro();
  return { act, keys };
}
