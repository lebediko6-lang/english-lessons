(() => {
  const STUDENT_STORAGE_KEY = "english-lessons-student";
  const LAST_LESSON_STORAGE_PREFIX = "english-lessons-last-lesson:";
  const THEME_STORAGE_KEY = "english-lessons-theme";
  const landing = document.querySelector("#landing");
  const dashboard = document.querySelector("#dashboard");
  const viewer = document.querySelector("#viewer");
  const studentInput = document.querySelector("#student-input");
  const landingMessage = document.querySelector("#landing-message");
  const themeToggle = document.querySelector("#theme-toggle");
  const continueLastButton = document.querySelector("#continue-last-lesson");
  const progressKey = (slug, lessonId) => `${slug}:${lessonId}`;
  const lastLessonKey = (slug) => `${LAST_LESSON_STORAGE_PREFIX}${slug}`;

  function normalizeLookup(value) {
    return value.trim().toLowerCase().replace(/[\s-]+/g, "");
  }

  function resolveStudentSlug(value) {
    const lookup = normalizeLookup(value);
    if (!lookup) return null;
    const alias = STUDENT_ALIASES[lookup];
    if (alias && STUDENTS[alias]) return alias;
    const matches = Object.keys(STUDENTS).filter((slug) => normalizeLookup(slug) === lookup);
    return matches.length === 1 ? matches[0] : null;
  }

  function readProgress(slug, lessonId) {
    const saved = localStorage.getItem(progressKey(slug, lessonId));
    if (!saved) return { done: false, date: null };
    try {
      const progress = JSON.parse(saved);
      return { done: progress.done === true, date: progress.date ?? null };
    } catch (error) {
      console.error("Could not read lesson progress.", error);
      return { done: false, date: null };
    }
  }

  function saveProgress(slug, lessonId, done) {
    localStorage.setItem(progressKey(slug, lessonId), JSON.stringify({
      done,
      date: done ? new Date().toISOString() : null,
    }));
  }

  function setView(activeView) {
    landing.hidden = activeView !== landing;
    dashboard.hidden = activeView !== dashboard;
    viewer.hidden = activeView !== viewer;
  }

  function applyTheme(theme) {
    const dark = theme === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    themeToggle.textContent = dark ? "Light mode" : "Dark mode";
    themeToggle.setAttribute("aria-pressed", String(dark));
  }

  function showLanding(message = "") {
    setView(landing);
    landingMessage.textContent = message;
  }

  function readRoute() {
    const params = new URLSearchParams(location.hash.slice(1));
    return {
      slug: params.get("u"),
      lessonId: params.get("lesson"),
    };
  }

  function formatDate(date) {
    const value = new Date(`${date}T00:00:00.000Z`);
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(value);
  }

  function renderDashboard(slug) {
    const student = STUDENTS[slug];
    const lessons = student.lessons;
    const doneCount = lessons.filter(({ id }) => readProgress(slug, id).done).length;
    const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0;

    document.querySelector("#student-name").textContent = `Welcome, ${student.name}`;
    document.querySelector("#progress-count").textContent = `${doneCount} of ${lessons.length} done`;
    document.querySelector("#progress-percent").textContent = `${percent}%`;
    document.querySelector(".progress-track").setAttribute("aria-valuenow", String(percent));
    document.querySelector("#progress-fill").style.width = `${percent}%`;

    const lastLessonId = localStorage.getItem(lastLessonKey(slug));
    const lastLesson = lessons.find(({ id }) => id === lastLessonId);
    continueLastButton.hidden = !lastLesson;
    if (lastLesson) {
      continueLastButton.textContent = `Continue last lesson: ${lastLesson.title}`;
      continueLastButton.onclick = () => {
        location.hash = `u=${encodeURIComponent(slug)}&lesson=${encodeURIComponent(lastLesson.id)}`;
      };
    } else {
      if (lastLessonId) localStorage.removeItem(lastLessonKey(slug));
      continueLastButton.onclick = null;
    }

    const lessonList = document.querySelector("#lesson-list");
    lessonList.replaceChildren();
    lessons.forEach((lesson, index) => {
      const done = readProgress(slug, lesson.id).done;
      const card = document.createElement("button");
      card.className = "lesson-card";
      card.type = "button";
      card.innerHTML = "<span class=\"lesson-number\"></span><h2></h2><time></time><span class=\"lesson-status\"></span>";
      card.querySelector(".lesson-number").textContent = `Lesson ${index + 1}`;
      card.querySelector("h2").textContent = lesson.title;
      card.querySelector("time").dateTime = lesson.date;
      card.querySelector("time").textContent = formatDate(lesson.date);
      card.querySelector(".lesson-status").textContent = done ? "Completed ✓" : "Open lesson →";
      card.addEventListener("click", () => {
        location.hash = `u=${encodeURIComponent(slug)}&lesson=${encodeURIComponent(lesson.id)}`;
      });
      lessonList.append(card);
    });
    setView(dashboard);
  }

  function renderLesson(slug, lessonId) {
    const student = STUDENTS[slug];
    const lesson = student.lessons.find((item) => item.id === lessonId);
    if (!lesson) {
      showLanding("That lesson isn't available for this student.");
      return;
    }

    localStorage.setItem(lastLessonKey(slug), lessonId);
    document.querySelector("#viewer-title").textContent = lesson.title;
    const frame = document.querySelector("#lesson-frame");
    frame.title = lesson.title;
    frame.src = lesson.path;
    const doneButton = document.querySelector("#mark-done");

    function updateDoneButton() {
      const done = readProgress(slug, lessonId).done;
      doneButton.textContent = done ? "✓ Completed" : "Mark as done";
      doneButton.setAttribute("aria-pressed", String(done));
    }

    doneButton.onclick = () => {
      saveProgress(slug, lessonId, !readProgress(slug, lessonId).done);
      updateDoneButton();
    };
    updateDoneButton();
    setView(viewer);
  }

  function renderRoute() {
    const { slug: requestedSlug, lessonId } = readRoute();
    if (!requestedSlug && !lessonId) {
      const savedSlug = resolveStudentSlug(localStorage.getItem(STUDENT_STORAGE_KEY) || "");
      if (savedSlug) {
        location.hash = `u=${encodeURIComponent(savedSlug)}`;
        return;
      }
      if (localStorage.getItem(STUDENT_STORAGE_KEY)) localStorage.removeItem(STUDENT_STORAGE_KEY);
      showLanding();
      return;
    }
    if (!requestedSlug) {
      showLanding("Choose a student before opening a lesson.");
      return;
    }

    const slug = resolveStudentSlug(requestedSlug);
    if (!slug) {
      showLanding("We couldn't find that student. Check the name and try again.");
      return;
    }

    localStorage.setItem(STUDENT_STORAGE_KEY, slug);
    if (lessonId) {
      renderLesson(slug, lessonId);
    } else {
      renderDashboard(slug);
    }
  }

  document.querySelector("#student-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const slug = resolveStudentSlug(studentInput.value);
    if (!slug) {
      landingMessage.textContent = "We couldn't find that student. Check the name and try again.";
      return;
    }
    location.hash = `u=${encodeURIComponent(slug)}`;
  });

  document.querySelector("#switch-student").addEventListener("click", () => {
    localStorage.removeItem(STUDENT_STORAGE_KEY);
    location.hash = "";
  });

  document.querySelector("#back-to-dashboard").addEventListener("click", () => {
    const { slug } = readRoute();
    const canonicalSlug = resolveStudentSlug(slug || "");
    if (canonicalSlug) location.hash = `u=${encodeURIComponent(canonicalSlug)}`;
  });

  themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
  });

  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) || "light");
  window.addEventListener("hashchange", renderRoute);
  renderRoute();
})();
