const STORAGE_KEY = "promptLibrary.prompts";

const form = document.getElementById("prompt-form");
const titleInput = document.getElementById("prompt-title");
const contentInput = document.getElementById("prompt-content");
const cardsContainer = document.getElementById("prompt-cards");
const emptyState = document.getElementById("empty-state");

function getSavedPrompts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("Failed to parse saved prompts", err);
    return [];
  }
}

function savePrompts(prompts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prompts));
}

function makePreview(content, maxWords = 18) {
  const words = content.trim().split(/\s+/);
  if (words.length <= maxWords) return content.trim();
  const small = words.slice(0, maxWords).join(" ");
  return `${small}…`;
}

function setPromptRating(promptId, rating) {
  const prompts = getSavedPrompts().map((item) => {
    if (item.id !== promptId) return item;
    return { ...item, rating };
  });
  savePrompts(prompts);
  renderPrompts();
}

function setPromptNote(promptId, note) {
  const prompts = getSavedPrompts().map((item) => {
    if (item.id !== promptId) return item;
    return { ...item, note };
  });
  savePrompts(prompts);
  renderPrompts();
}

function createRatingComponent(currentRating = 0, onSelect) {
  const ratingEl = document.createElement("div");
  ratingEl.className = "rating";

  for (let i = 1; i <= 5; i += 1) {
    const star = document.createElement("button");
    star.type = "button";
    star.className = "star" + (i <= currentRating ? " filled" : "");
    star.setAttribute("aria-label", `Rate ${i} ${i === 1 ? "star" : "stars"}`);
    star.textContent = "★";
    star.addEventListener("click", () => {
      onSelect(i);
    });
    ratingEl.appendChild(star);
  }

  return ratingEl;
}

function renderPrompts() {
  const prompts = getSavedPrompts();
  cardsContainer.innerHTML = "";

  if (prompts.length === 0) {
    emptyState.style.display = "block";
    return;
  }

  emptyState.style.display = "none";

  prompts.forEach((prompt) => {
    const card = document.createElement("article");
    card.className = "card";
    card.setAttribute("data-id", prompt.id);

    const header = document.createElement("div");
    header.className = "card-header";

    const titleGroup = document.createElement("div");
    titleGroup.className = "card-title-group";

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = prompt.title || "Untitled";

    const rating = createRatingComponent(prompt.rating || 0, (value) => {
      setPromptRating(prompt.id, value);
    });

    titleGroup.appendChild(title);
    titleGroup.appendChild(rating);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      deletePrompt(prompt.id);
    });

    header.appendChild(titleGroup);
    header.appendChild(deleteBtn);

    const preview = document.createElement("p");
    preview.className = "card-preview";
    preview.textContent = makePreview(prompt.content || "");

    const noteSection = document.createElement("div");
    noteSection.className = "note-section";

    const noteLabel = document.createElement("label");
    noteLabel.className = "note-label";
    noteLabel.textContent = "Notes";

    const noteInput = document.createElement("textarea");
    noteInput.className = "note-input";
    noteInput.rows = 3;
    noteInput.value = prompt.note || "";
    noteInput.placeholder = "Add notes about this prompt...";

    const noteActions = document.createElement("div");
    noteActions.className = "note-actions";

    const saveNoteBtn = document.createElement("button");
    saveNoteBtn.type = "button";
    saveNoteBtn.className = "btn btn-primary";
    saveNoteBtn.textContent = "Save Note";
    saveNoteBtn.addEventListener("click", () => {
      setPromptNote(prompt.id, noteInput.value.trim());
    });

    const deleteNoteBtn = document.createElement("button");
    deleteNoteBtn.type = "button";
    deleteNoteBtn.className = "btn btn-danger";
    deleteNoteBtn.textContent = "Delete Note";
    deleteNoteBtn.addEventListener("click", () => {
      noteInput.value = "";
      setPromptNote(prompt.id, "");
    });

    noteActions.appendChild(saveNoteBtn);
    noteActions.appendChild(deleteNoteBtn);

    noteSection.appendChild(noteLabel);
    noteSection.appendChild(noteInput);
    noteSection.appendChild(noteActions);

    const meta = document.createElement("div");
    meta.className = "card-meta";
    meta.textContent = `Saved ${new Date(prompt.createdAt).toLocaleString()}`;

    card.appendChild(header);
    card.appendChild(preview);
    card.appendChild(noteSection);
    card.appendChild(meta);

    cardsContainer.appendChild(card);
  });
}

function clearForm() {
  titleInput.value = "";
  contentInput.value = "";
  titleInput.focus();
}

function deletePrompt(id) {
  const prompts = getSavedPrompts().filter((item) => item.id !== id);
  savePrompts(prompts);
  renderPrompts();
}

function handleSavePrompt(event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const content = contentInput.value.trim();
  if (!title || !content) return;

  const prompts = getSavedPrompts();

  const newPrompt = {
    id: `p_${Date.now()}`,
    title,
    content,
    createdAt: Date.now(),
    rating: 0,
    note: "",
  };

  prompts.unshift(newPrompt);
  savePrompts(prompts);
  renderPrompts();
  clearForm();
}

form.addEventListener("submit", handleSavePrompt);

window.addEventListener("load", () => {
  renderPrompts();
});
