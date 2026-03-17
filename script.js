const STORAGE_KEY = "promptLibrary.prompts";

const form = document.getElementById("prompt-form");
const titleInput = document.getElementById("prompt-title");
const modelInput = document.getElementById("prompt-model");
const contentInput = document.getElementById("prompt-content");
const cardsContainer = document.getElementById("prompt-cards");
const emptyState = document.getElementById("empty-state");

function getSavedPrompts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((item) => {
      if (!item || typeof item !== "object") return item;

      // Upgrade old prompt objects to include metadata.
      const hasValidMetadata =
        item.metadata &&
        typeof item.metadata === "object" &&
        isValidIsoString(item.metadata.createdAt);

      if (hasValidMetadata) {
        return item;
      }

      const createdAtIso = (() => {
        if (
          item.createdAt &&
          typeof item.createdAt === "string" &&
          isValidIsoString(item.createdAt)
        ) {
          return item.createdAt;
        }
        if (typeof item.createdAt === "number") {
          const date = new Date(item.createdAt);
          if (!Number.isNaN(date.getTime())) return date.toISOString();
        }
        return new Date().toISOString();
      })();

      const modelName = (item.metadata && item.metadata.model) || "default";
      const content = typeof item.content === "string" ? item.content : "";

      const tokenEstimate = (() => {
        try {
          return estimateTokens(content, false);
        } catch (_err) {
          return { min: 0, max: 0, confidence: "low" };
        }
      })();

      return {
        ...item,
        metadata: {
          model: modelName,
          createdAt: createdAtIso,
          updatedAt: createdAtIso,
          tokenEstimate,
        },
      };
    });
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

function isValidIsoString(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

function estimateTokens(text, isCode) {
  if (typeof text !== "string") {
    throw new Error("estimateTokens: text must be a string.");
  }

  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const charCount = text.length;

  let min = 0.75 * wordCount;
  let max = 0.25 * charCount;

  if (isCode) {
    min *= 1.3;
    max *= 1.3;
  }

  const tokenEstimate = {
    min: Math.round(min),
    max: Math.round(max),
    confidence: "high",
  };

  const avg = (tokenEstimate.min + tokenEstimate.max) / 2;
  if (avg > 5000) {
    tokenEstimate.confidence = "low";
  } else if (avg > 1000) {
    tokenEstimate.confidence = "medium";
  }

  return tokenEstimate;
}

function trackModel(modelName, content) {
  if (typeof modelName !== "string" || !modelName.trim()) {
    throw new Error("trackModel: modelName must be a non-empty string.");
  }
  if (modelName.length > 100) {
    throw new Error("trackModel: modelName must be 100 characters or less.");
  }
  if (typeof content !== "string") {
    throw new Error("trackModel: content must be a string.");
  }

  const now = new Date().toISOString();
  const tokenEstimate = estimateTokens(content, false);

  return {
    model: modelName.trim(),
    createdAt: now,
    updatedAt: now,
    tokenEstimate,
  };
}

function updateTimestamps(metadata) {
  if (!metadata || typeof metadata !== "object") {
    throw new Error("updateTimestamps: metadata must be an object.");
  }

  if (!isValidIsoString(metadata.createdAt)) {
    throw new Error(
      "updateTimestamps: createdAt must be a valid ISO 8601 string.",
    );
  }

  const updatedAt = new Date().toISOString();

  if (new Date(updatedAt) < new Date(metadata.createdAt)) {
    throw new Error("updateTimestamps: updatedAt cannot be before createdAt.");
  }

  return { ...metadata, updatedAt };
}

function setPromptRating(promptId, rating) {
  const prompts = getSavedPrompts().map((item) => {
    if (item.id !== promptId) return item;
    const updated = { ...item, rating };
    if (item.metadata) {
      try {
        updated.metadata = updateTimestamps(item.metadata);
      } catch (err) {
        console.warn("Failed to update metadata timestamps", err);
      }
    }
    return updated;
  });
  savePrompts(prompts);
  renderPrompts();
}

function setPromptNote(promptId, note) {
  const prompts = getSavedPrompts().map((item) => {
    if (item.id !== promptId) return item;
    const updated = { ...item, note };
    if (item.metadata) {
      try {
        updated.metadata = updateTimestamps(item.metadata);
      } catch (err) {
        console.warn("Failed to update metadata timestamps", err);
      }
    }
    return updated;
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

  const sortedPrompts = [...prompts].sort((a, b) => {
    const aDate = new Date(a.metadata?.createdAt || a.createdAt || 0).getTime();
    const bDate = new Date(b.metadata?.createdAt || b.createdAt || 0).getTime();
    return bDate - aDate;
  });

  sortedPrompts.forEach((prompt) => {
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

    const metadata = prompt.metadata || {};
    const modelName = metadata.model || "(unknown model)";
    const createdAtLabel = isValidIsoString(metadata.createdAt)
      ? new Date(metadata.createdAt).toLocaleString()
      : "Unknown";
    const updatedAtLabel = isValidIsoString(metadata.updatedAt)
      ? new Date(metadata.updatedAt).toLocaleString()
      : createdAtLabel;

    const tokenEstimate = metadata.tokenEstimate || {
      min: 0,
      max: 0,
      confidence: "low",
    };

    const meta = document.createElement("div");
    meta.className = "card-meta";

    const modelRow = document.createElement("div");
    modelRow.className = "meta-row";
    modelRow.textContent = `Model: ${modelName}`;

    const timeRow = document.createElement("div");
    timeRow.className = "meta-row";
    timeRow.textContent = `Created: ${createdAtLabel} · Updated: ${updatedAtLabel}`;

    const tokenRow = document.createElement("div");
    tokenRow.className = "meta-row";
    tokenRow.innerHTML = `Tokens: ${tokenEstimate.min}–${tokenEstimate.max} `;

    const confidenceEl = document.createElement("span");
    confidenceEl.className = `token-confidence token-${tokenEstimate.confidence}`;
    confidenceEl.textContent = tokenEstimate.confidence;
    tokenRow.appendChild(confidenceEl);

    meta.appendChild(modelRow);
    meta.appendChild(timeRow);
    meta.appendChild(tokenRow);

    card.appendChild(header);
    card.appendChild(preview);
    card.appendChild(noteSection);
    card.appendChild(meta);

    cardsContainer.appendChild(card);
  });
}

function clearForm() {
  titleInput.value = "";
  modelInput.value = "";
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

  try {
    const title = titleInput.value.trim();
    const modelName = modelInput.value.trim();
    const content = contentInput.value.trim();
    if (!title || !modelName || !content) return;

    const metadata = trackModel(modelName, content);

    const prompts = getSavedPrompts();

    const newPrompt = {
      id: `p_${Date.now()}`,
      title,
      content,
      rating: 0,
      note: "",
      metadata,
    };

    prompts.unshift(newPrompt);
    savePrompts(prompts);
    renderPrompts();
    clearForm();
  } catch (err) {
    console.error("Failed to save prompt", err);
  }
}

form.addEventListener("submit", handleSavePrompt);

window.addEventListener("load", () => {
  renderPrompts();
});
