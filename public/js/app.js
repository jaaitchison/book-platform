"use strict";

/**
 * Book Platform
 * Main client-side interactivity
 *
 * Recommended location:
 * C:\coding\book-platform\public\js\script.js
 *
 * Add before </body>:
 * <script src="js/script.js" defer></script>
 *
 * Optional editor CDN:
 * <link href="https://cdn.quilljs.com/1.3.6/quill.snow.css" rel="stylesheet">
 * <script src="https://cdn.quilljs.com/1.3.6/quill.min.js"></script>
 *
 * Important:
 * Authentication, payments, protected downloads and permanent database writes
 * must be verified by a secure server. This file supplies the browser interface,
 * local demonstrations and API request handlers.
 */

(() => {
    const STORAGE_KEYS = Object.freeze({
        theme: "bookPlatform.theme",
        readerPreferences: "bookPlatform.readerPreferences",
        ideas: "bookPlatform.ideas",
        projects: "bookPlatform.projects",
        manuscript: "bookPlatform.manuscript",
        manuscriptVersions: "bookPlatform.manuscriptVersions",
        writingGoal: "bookPlatform.writingGoal",
        worldRecords: "bookPlatform.worldRecords",
        materials: "bookPlatform.materials",
        chapters: "bookPlatform.chapters",
        publishingDraft: "bookPlatform.publishingDraft",
        publishedBooks: "bookPlatform.publishedBooks",
        basket: "bookPlatform.basket",
        reviews: "bookPlatform.reviews",
        userSession: "bookPlatform.userSession",
        digitalLibrary: "bookPlatform.digitalLibrary"
    });

    const DEFAULT_READER_PREFERENCES = Object.freeze({
        fontSize: 18,
        lineHeight: 1.75,
        fontFamily: "serif",
        readingTheme: "light"
    });

    const IDEA_STAGES = Object.freeze([
        "conception",
        "outlining",
        "drafting",
        "archive"
    ]);

    const state = {
        ideas: [],
        projects: [],
        manuscript: {
            html: "",
            title: "Untitled manuscript",
            updatedAt: null
        },
        manuscriptVersions: [],
        writingGoal: 1000,
        worldRecords: {
            characters: [],
            locations: [],
            lore: [],
            maps: []
        },
        materials: [],
        chapters: [],
        publishingDraft: {},
        publishedBooks: [],
        basket: [],
        reviews: [],
        userSession: {
            authenticated: false,
            role: "guest",
            displayName: "Guest"
        },
        digitalLibrary: [],
        activeIdeaTags: new Set(),
        activeWorldTab: "characters",
        draggedIdeaId: null,
        draggedChapterId: null,
        editor: null,
        autosaveTimer: null,
        lastSavedManuscript: "",
        currentSampleBook: null,
        selectedReviewRating: 0
    };

    const dom = {};

    function safeJsonParse(value, fallback) {
        if (!value) {
            return fallback;
        }

        try {
            return JSON.parse(value);
        } catch (error) {
            console.warn("Unable to parse stored Book Platform data.", error);
            return fallback;
        }
    }

    function readStorage(key, fallback) {
        return safeJsonParse(localStorage.getItem(key), fallback);
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Unable to save ${key}.`, error);
            showToast("Your browser could not save this change.", "error");
            return false;
        }
    }

    function removeStorage(key) {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error(`Unable to remove ${key}.`, error);
        }
    }

    function generateId(prefix = "item") {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return `${prefix}-${window.crypto.randomUUID()}`;
        }

        return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    function escapeHtml(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function sanitiseRichText(html) {
        const template = document.createElement("template");
        template.innerHTML = String(html ?? "");

        template.content
            .querySelectorAll("script, iframe, object, embed, link, meta, style")
            .forEach((element) => element.remove());

        template.content.querySelectorAll("*").forEach((element) => {
            [...element.attributes].forEach((attribute) => {
                const name = attribute.name.toLowerCase();
                const value = attribute.value.trim().toLowerCase();

                if (
                    name.startsWith("on") ||
                    value.startsWith("javascript:") ||
                    value.startsWith("data:text/html")
                ) {
                    element.removeAttribute(attribute.name);
                }
            });
        });

        return template.innerHTML;
    }

    function normaliseTags(value) {
        const values = Array.isArray(value)
            ? value
            : String(value ?? "").split(",");

        return [...new Set(
            values
                .map((tag) => tag.trim())
                .filter(Boolean)
                .map((tag) => tag.replace(/^#/, ""))
        )];
    }

    function slugify(value) {
        return String(value ?? "")
            .toLowerCase()
            .trim()
            .replace(/['’]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function formatDate(value, options = {}) {
        if (!value) {
            return "";
        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return new Intl.DateTimeFormat("en-GB", {
            dateStyle: options.dateStyle || "medium",
            timeStyle: options.includeTime ? "short" : undefined
        }).format(date);
    }

    function formatCurrency(value) {
        const number = Number(value);

        return new Intl.NumberFormat("en-GB", {
            style: "currency",
            currency: "GBP"
        }).format(Number.isFinite(number) ? number : 0);
    }

    function debounce(callback, delay = 250) {
        let timer;

        return (...args) => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => callback(...args), delay);
        };
    }

    function getFocusableElements(container) {
        if (!container) {
            return [];
        }

        return [...container.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )].filter((element) => !element.hidden);
    }

    function trapFocus(event, container) {
        if (event.key !== "Tab") {
            return;
        }

        const focusableElements = getFocusableElements(container);

        if (focusableElements.length === 0) {
            event.preventDefault();
            return;
        }

        const first = focusableElements[0];
        const last = focusableElements[focusableElements.length - 1];

        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function loadState() {
        state.ideas = readStorage(STORAGE_KEYS.ideas, []);
        state.projects = readStorage(STORAGE_KEYS.projects, []);
        state.manuscript = readStorage(STORAGE_KEYS.manuscript, state.manuscript);
        state.manuscriptVersions = readStorage(STORAGE_KEYS.manuscriptVersions, []);
        state.writingGoal = Number(
            readStorage(STORAGE_KEYS.writingGoal, state.writingGoal)
        ) || 1000;
        state.worldRecords = readStorage(
            STORAGE_KEYS.worldRecords,
            state.worldRecords
        );
        state.materials = readStorage(STORAGE_KEYS.materials, []);
        state.chapters = readStorage(STORAGE_KEYS.chapters, []);
        state.publishingDraft = readStorage(STORAGE_KEYS.publishingDraft, {});
        state.publishedBooks = readStorage(STORAGE_KEYS.publishedBooks, []);
        state.basket = readStorage(STORAGE_KEYS.basket, []);
        state.reviews = readStorage(STORAGE_KEYS.reviews, []);
        state.userSession = readStorage(
            STORAGE_KEYS.userSession,
            state.userSession
        );
        state.digitalLibrary = readStorage(STORAGE_KEYS.digitalLibrary, []);
    }

    function cacheDom() {
        dom.mobileMenuButton = document.querySelector(
            "#mobile-menu-button, [data-mobile-menu-button]"
        );
        dom.mobileNavigation = document.querySelector(
            "#mobile-navigation, [data-mobile-navigation]"
        );
        dom.themeToggles = document.querySelectorAll(
            "[data-theme-toggle], #theme-toggle"
        );
        dom.toastRegion = ensureToastRegion();
    }

    function ensureToastRegion() {
        let region = document.querySelector("#toast-region");

        if (!region) {
            region = document.createElement("div");
            region.id = "toast-region";
            region.className = "toast-region";
            region.setAttribute("aria-live", "polite");
            region.setAttribute("aria-atomic", "true");
            document.body.append(region);
        }

        return region;
    }

    function showToast(message, type = "success", duration = 3500) {
        const toast = document.createElement("div");
        const iconByType = {
            success: "fa-circle-check",
            error: "fa-circle-exclamation",
            warning: "fa-triangle-exclamation",
            info: "fa-circle-info"
        };

        toast.className = `toast toast--${type}`;
        toast.setAttribute("role", type === "error" ? "alert" : "status");
        toast.innerHTML = `
            <i class="fa-solid ${iconByType[type] || iconByType.info}" aria-hidden="true"></i>
            <span>${escapeHtml(message)}</span>
            <button type="button" class="toast__close" aria-label="Dismiss notification">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
        `;

        const dismiss = () => {
            toast.classList.add("toast--leaving");
            window.setTimeout(() => toast.remove(), 200);
        };

        toast.querySelector(".toast__close")?.addEventListener("click", dismiss);
        dom.toastRegion.append(toast);
        window.requestAnimationFrame(() => toast.classList.add("toast--visible"));
        window.setTimeout(dismiss, duration);
    }

    function initialiseMobileNavigation() {
        if (!dom.mobileMenuButton || !dom.mobileNavigation) {
            return;
        }

        const setOpen = (open) => {
            dom.mobileMenuButton.setAttribute("aria-expanded", String(open));
            dom.mobileNavigation.hidden = !open;
            dom.mobileNavigation.classList.toggle("hidden", !open);
            document.body.classList.toggle("navigation-open", open);

            const icon = dom.mobileMenuButton.querySelector("i");

            if (icon) {
                icon.classList.toggle("fa-bars", !open);
                icon.classList.toggle("fa-xmark", open);
            }
        };

        dom.mobileMenuButton.addEventListener("click", () => {
            const currentlyOpen =
                dom.mobileMenuButton.getAttribute("aria-expanded") === "true";
            setOpen(!currentlyOpen);
        });

        dom.mobileNavigation.addEventListener("click", (event) => {
            if (event.target.closest("a")) {
                setOpen(false);
            }
        });

        document.addEventListener("click", (event) => {
            if (
                dom.mobileMenuButton.getAttribute("aria-expanded") === "true" &&
                !dom.mobileNavigation.contains(event.target) &&
                !dom.mobileMenuButton.contains(event.target)
            ) {
                setOpen(false);
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                setOpen(false);
            }
        });
    }

    function getPreferredTheme() {
        const storedTheme = localStorage.getItem(STORAGE_KEYS.theme);

        if (storedTheme === "light" || storedTheme === "dark") {
            return storedTheme;
        }

        return window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
    }

    function applyTheme(theme) {
        const safeTheme = theme === "dark" ? "dark" : "light";

        document.documentElement.dataset.theme = safeTheme;
        document.documentElement.classList.toggle(
            "dark-theme",
            safeTheme === "dark"
        );
        document.documentElement.style.colorScheme = safeTheme;
        localStorage.setItem(STORAGE_KEYS.theme, safeTheme);

        dom.themeToggles.forEach((button) => {
            const isDark = safeTheme === "dark";
            button.setAttribute("aria-pressed", String(isDark));
            button.setAttribute(
                "aria-label",
                isDark ? "Switch to light mode" : "Switch to dark mode"
            );

            const icon = button.querySelector("i");

            if (icon) {
                icon.classList.toggle("fa-moon", !isDark);
                icon.classList.toggle("fa-sun", isDark);
            }

            const label = button.querySelector("[data-theme-label]");

            if (label) {
                label.textContent = isDark ? "Light mode" : "Dark mode";
            }
        });
    }

    function initialiseTheme() {
        applyTheme(getPreferredTheme());

        dom.themeToggles.forEach((button) => {
            button.addEventListener("click", () => {
                const nextTheme =
                    document.documentElement.dataset.theme === "dark"
                        ? "light"
                        : "dark";

                applyTheme(nextTheme);
                showToast(
                    `${nextTheme === "dark" ? "Dark" : "Light"} mode enabled.`,
                    "info"
                );
            });
        });
    }

    function createOverlayShell({
        id,
        title,
        content,
        type = "modal",
        size = "medium"
    }) {
        document.getElementById(id)?.remove();

        const element = document.createElement("div");
        element.id = id;
        element.className =
            type === "drawer"
                ? "overlay-shell drawer-shell"
                : "overlay-shell modal-shell";
        element.dataset.overlay = "true";
        element.innerHTML = `
            <div class="overlay-shell__backdrop" data-overlay-close></div>
            <section
                class="overlay-shell__panel overlay-shell__panel--${escapeHtml(size)}"
                role="dialog"
                aria-modal="true"
                aria-labelledby="${escapeHtml(id)}-title"
            >
                <header class="overlay-shell__header">
                    <h2 id="${escapeHtml(id)}-title">${escapeHtml(title)}</h2>
                    <button type="button" class="overlay-shell__close" data-overlay-close aria-label="Close">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </header>
                <div class="overlay-shell__body">
                    ${content}
                </div>
            </section>
        `;

        const close = () => {
            element.classList.remove("overlay-shell--open");
            document.body.classList.remove("overlay-open");
            window.setTimeout(() => element.remove(), 200);
        };

        element.addEventListener("click", (event) => {
            if (event.target.closest("[data-overlay-close]")) {
                close();
            }
        });

        element.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                close();
            }

            trapFocus(event, element);
        });

        document.body.append(element);
        document.body.classList.add("overlay-open");
        window.requestAnimationFrame(() => {
            element.classList.add("overlay-shell--open");
            getFocusableElements(element)[0]?.focus();
        });

        element.closeOverlay = close;
        return element;
    }

    function openQuickIdeaDrawer() {
        const content = `
            <form id="quick-idea-form" class="stack-form">
                <div class="form-field">
                    <label for="quick-idea-title">Working title</label>
                    <input id="quick-idea-title" name="title" type="text" maxlength="160" placeholder="A title, phrase or rough thought">
                </div>

                <div class="form-field">
                    <label for="quick-idea-notes">Idea notes</label>
                    <textarea id="quick-idea-notes" name="notes" rows="9" required placeholder="Capture the idea before it disappears..."></textarea>
                </div>

                <div class="form-field">
                    <label for="quick-idea-tags">Tags</label>
                    <input id="quick-idea-tags" name="tags" type="text" placeholder="SciFi, CharacterConcept, PlotHole">
                    <small>Separate tags with commas.</small>
                </div>

                <div class="form-field">
                    <label for="quick-idea-voice">Voice note</label>
                    <div class="inline-actions">
                        <button type="button" class="secondary-button" id="voice-note-button">
                            <i class="fa-solid fa-microphone" aria-hidden="true"></i>
                            Start dictation
                        </button>
                        <span id="voice-note-status" role="status">Not recording</span>
                    </div>
                </div>

                <div class="form-actions">
                    <button type="button" class="secondary-button" data-overlay-close>Cancel</button>
                    <button type="submit" class="primary-button">
                        <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
                        Save idea
                    </button>
                </div>
            </form>
        `;

        const drawer = createOverlayShell({
            id: "quick-idea-drawer",
            title: "Capture a quick idea",
            content,
            type: "drawer",
            size: "medium"
        });

        const form = drawer.querySelector("#quick-idea-form");
        const notesInput = form.querySelector("#quick-idea-notes");
        const voiceButton = form.querySelector("#voice-note-button");
        const voiceStatus = form.querySelector("#voice-note-status");

        initialiseVoiceDictation(voiceButton, notesInput, voiceStatus);

        form.addEventListener("submit", (event) => {
            event.preventDefault();

            const data = new FormData(form);
            const idea = {
                id: generateId("idea"),
                title: String(data.get("title") || "").trim() || "Untitled idea",
                notes: String(data.get("notes") || "").trim(),
                tags: normaliseTags(data.get("tags")),
                stage: "conception",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            state.ideas.unshift(idea);
            writeStorage(STORAGE_KEYS.ideas, state.ideas);
            renderIdeaVault();
            drawer.closeOverlay();
            showToast("Idea saved to the vault.");
        });
    }

    function initialiseVoiceDictation(button, target, status) {
        if (!button || !target || !status) {
            return;
        }

        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            button.disabled = true;
            status.textContent = "Voice dictation is not supported by this browser.";
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-GB";

        let recording = false;
        let finalTranscript = "";

        recognition.addEventListener("start", () => {
            recording = true;
            button.innerHTML = `
                <i class="fa-solid fa-stop" aria-hidden="true"></i>
                Stop dictation
            `;
            status.textContent = "Listening…";
        });

        recognition.addEventListener("result", (event) => {
            let interimTranscript = "";

            for (let index = event.resultIndex; index < event.results.length; index += 1) {
                const transcript = event.results[index][0].transcript;

                if (event.results[index].isFinal) {
                    finalTranscript += `${transcript} `;
                } else {
                    interimTranscript += transcript;
                }
            }

            const existing = target.dataset.originalText || target.value;
            target.dataset.originalText = existing;
            target.value = `${existing}${existing ? " " : ""}${finalTranscript}${interimTranscript}`.trim();
            status.textContent = interimTranscript
                ? `Hearing: ${interimTranscript}`
                : "Listening…";
        });

        recognition.addEventListener("end", () => {
            recording = false;
            button.innerHTML = `
                <i class="fa-solid fa-microphone" aria-hidden="true"></i>
                Start dictation
            `;
            status.textContent = "Dictation stopped";
            target.dataset.originalText = target.value;
            finalTranscript = "";
        });

        recognition.addEventListener("error", (event) => {
            status.textContent = `Dictation error: ${event.error}`;
        });

        button.addEventListener("click", () => {
            if (recording) {
                recognition.stop();
            } else {
                target.dataset.originalText = target.value;
                recognition.start();
            }
        });
    }

    function initialiseIdeaCapture() {
        document
            .querySelectorAll("[data-open-idea-drawer], #quick-idea-button")
            .forEach((button) => {
                button.addEventListener("click", openQuickIdeaDrawer);
            });
    }

    function getFilteredIdeas() {
        if (state.activeIdeaTags.size === 0) {
            return state.ideas;
        }

        return state.ideas.filter((idea) =>
            [...state.activeIdeaTags].every((tag) => idea.tags.includes(tag))
        );
    }

    function renderIdeaTagFilters() {
        const container = document.querySelector(
            "[data-idea-tag-filters], #idea-tag-filters"
        );

        if (!container) {
            return;
        }

        const tags = [...new Set(state.ideas.flatMap((idea) => idea.tags))].sort();

        if (tags.length === 0) {
            container.innerHTML = "<p>No idea tags have been created yet.</p>";
            return;
        }

        container.innerHTML = tags
            .map((tag) => {
                const active = state.activeIdeaTags.has(tag);

                return `
                    <button
                        type="button"
                        class="tag-filter${active ? " tag-filter--active" : ""}"
                        data-idea-filter-tag="${escapeHtml(tag)}"
                        aria-pressed="${active}"
                    >
                        #${escapeHtml(tag)}
                    </button>
                `;
            })
            .join("");

        container
            .querySelectorAll("[data-idea-filter-tag]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const tag = button.dataset.ideaFilterTag;

                    if (state.activeIdeaTags.has(tag)) {
                        state.activeIdeaTags.delete(tag);
                    } else {
                        state.activeIdeaTags.add(tag);
                    }

                    renderIdeaVault();
                });
            });
    }

    function createIdeaCard(idea) {
        const article = document.createElement("article");
        article.className = "idea-card";
        article.draggable = true;
        article.dataset.ideaId = idea.id;
        article.innerHTML = `
            <div class="idea-card__heading">
                <h3>${escapeHtml(idea.title)}</h3>
                <button type="button" class="icon-button" data-idea-menu aria-label="Idea actions">
                    <i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>
                </button>
            </div>

            <p>${escapeHtml(idea.notes)}</p>

            <div class="idea-card__tags">
                ${idea.tags
                    .map((tag) => `<span class="idea-tag">#${escapeHtml(tag)}</span>`)
                    .join("")}
            </div>

            <footer class="idea-card__footer">
                <time datetime="${escapeHtml(idea.updatedAt)}">
                    ${escapeHtml(formatDate(idea.updatedAt))}
                </time>

                <div class="idea-card__actions">
                    <button type="button" data-convert-idea="${escapeHtml(idea.id)}">
                        Convert
                    </button>
                    <button type="button" data-delete-idea="${escapeHtml(idea.id)}">
                        Delete
                    </button>
                </div>
            </footer>
        `;

        article.addEventListener("dragstart", () => {
            state.draggedIdeaId = idea.id;
            article.classList.add("is-dragging");
        });

        article.addEventListener("dragend", () => {
            state.draggedIdeaId = null;
            article.classList.remove("is-dragging");
        });

        article
            .querySelector("[data-convert-idea]")
            ?.addEventListener("click", () => openIdeaConverter(idea.id));

        article
            .querySelector("[data-delete-idea]")
            ?.addEventListener("click", () => deleteIdea(idea.id));

        return article;
    }

    function renderIdeaVault() {
        renderIdeaTagFilters();

        const board = document.querySelector(
            "[data-idea-kanban], #idea-kanban-board"
        );

        if (!board) {
            return;
        }

        const filteredIdeas = getFilteredIdeas();

        IDEA_STAGES.forEach((stage) => {
            const column = board.querySelector(`[data-idea-stage="${stage}"]`);
            const list = column?.querySelector(
                "[data-idea-list], .kanban-column__list"
            );
            const count = column?.querySelector(
                "[data-idea-count], .kanban-column__count"
            );

            if (!list) {
                return;
            }

            list.innerHTML = "";

            const stageIdeas = filteredIdeas.filter(
                (idea) => idea.stage === stage
            );

            stageIdeas.forEach((idea) => list.append(createIdeaCard(idea)));

            if (count) {
                count.textContent = String(stageIdeas.length);
            }

            if (stageIdeas.length === 0) {
                list.innerHTML = `
                    <p class="kanban-column__empty">
                        Drag ideas here.
                    </p>
                `;
            }
        });
    }

    function initialiseIdeaKanban() {
        const board = document.querySelector(
            "[data-idea-kanban], #idea-kanban-board"
        );

        if (!board) {
            return;
        }

        board.querySelectorAll("[data-idea-stage]").forEach((column) => {
            column.addEventListener("dragover", (event) => {
                event.preventDefault();
                column.classList.add("is-drag-over");
            });

            column.addEventListener("dragleave", () => {
                column.classList.remove("is-drag-over");
            });

            column.addEventListener("drop", (event) => {
                event.preventDefault();
                column.classList.remove("is-drag-over");

                if (!state.draggedIdeaId) {
                    return;
                }

                const idea = state.ideas.find(
                    (item) => item.id === state.draggedIdeaId
                );

                if (!idea) {
                    return;
                }

                idea.stage = column.dataset.ideaStage;
                idea.updatedAt = new Date().toISOString();
                writeStorage(STORAGE_KEYS.ideas, state.ideas);
                renderIdeaVault();
                showToast(`Idea moved to ${column.dataset.ideaStage}.`, "info");
            });
        });
    }

    function deleteIdea(ideaId) {
        const idea = state.ideas.find((item) => item.id === ideaId);

        if (!idea) {
            return;
        }

        const confirmed = window.confirm(
            `Delete the idea “${idea.title}”? This cannot be undone.`
        );

        if (!confirmed) {
            return;
        }

        state.ideas = state.ideas.filter((item) => item.id !== ideaId);
        writeStorage(STORAGE_KEYS.ideas, state.ideas);
        renderIdeaVault();
        showToast("Idea deleted.", "warning");
    }

    function openIdeaConverter(ideaId) {
        const idea = state.ideas.find((item) => item.id === ideaId);

        if (!idea) {
            showToast("The selected idea could not be found.", "error");
            return;
        }

        const content = `
            <form id="idea-converter-form" class="stack-form">
                <div class="form-field">
                    <label for="project-title">Project title</label>
                    <input id="project-title" name="title" type="text" required value="${escapeHtml(idea.title)}">
                </div>

                <div class="form-field">
                    <label for="project-type">Project type</label>
                    <select id="project-type" name="type">
                        <option value="novel">Novel</option>
                        <option value="novella">Novella</option>
                        <option value="short-story">Short story</option>
                        <option value="collection">Collection</option>
                        <option value="non-fiction">Non-fiction</option>
                        <option value="other">Other</option>
                    </select>
                </div>

                <div class="form-field">
                    <label for="project-summary">Project summary</label>
                    <textarea id="project-summary" name="summary" rows="7">${escapeHtml(idea.notes)}</textarea>
                </div>

                <div class="form-field">
                    <label for="project-tags">Tags</label>
                    <input id="project-tags" name="tags" type="text" value="${escapeHtml(idea.tags.join(", "))}">
                </div>

                <fieldset class="form-field">
                    <legend>Move existing material into</legend>
                    <label class="checkbox-row">
                        <input type="checkbox" name="mapSummary" checked>
                        Project summary
                    </label>
                    <label class="checkbox-row">
                        <input type="checkbox" name="createOpeningNote" checked>
                        Opening project note
                    </label>
                    <label class="checkbox-row">
                        <input type="checkbox" name="archiveIdea" checked>
                        Archive the original idea
                    </label>
                </fieldset>

                <div class="form-actions">
                    <button type="button" class="secondary-button" data-overlay-close>Cancel</button>
                    <button type="submit" class="primary-button">
                        Create in-development project
                    </button>
                </div>
            </form>
        `;

        const modal = createOverlayShell({
            id: "idea-converter-modal",
            title: "Convert idea to project",
            content,
            type: "modal",
            size: "large"
        });

        modal
            .querySelector("#idea-converter-form")
            ?.addEventListener("submit", (event) => {
                event.preventDefault();

                const data = new FormData(event.currentTarget);
                const now = new Date().toISOString();

                const project = {
                    id: generateId("project"),
                    sourceIdeaId: idea.id,
                    title: String(data.get("title") || "").trim(),
                    type: String(data.get("type") || "novel"),
                    summary: data.get("mapSummary")
                        ? String(data.get("summary") || "").trim()
                        : "",
                    tags: normaliseTags(data.get("tags")),
                    status: "in-development",
                    notes: data.get("createOpeningNote")
                        ? [
                            {
                                id: generateId("note"),
                                title: "Original concept",
                                content: idea.notes,
                                createdAt: now
                            }
                        ]
                        : [],
                    createdAt: now,
                    updatedAt: now
                };

                state.projects.unshift(project);

                if (data.get("archiveIdea")) {
                    idea.stage = "archive";
                    idea.convertedProjectId = project.id;
                    idea.updatedAt = now;
                } else {
                    state.ideas = state.ideas.filter(
                        (item) => item.id !== idea.id
                    );
                }

                writeStorage(STORAGE_KEYS.projects, state.projects);
                writeStorage(STORAGE_KEYS.ideas, state.ideas);
                renderIdeaVault();
                renderProjects();
                modal.closeOverlay();
                showToast("Idea converted to an in-development project.");
            });
    }

    function renderProjects() {
        const container = document.querySelector(
            "[data-project-list], #project-list"
        );

        if (!container) {
            return;
        }

        if (state.projects.length === 0) {
            container.innerHTML = `
                <p class="empty-state">No in-development projects yet.</p>
            `;
            return;
        }

        container.innerHTML = state.projects
            .map(
                (project) => `
                    <article class="project-card" data-project-id="${escapeHtml(project.id)}">
                        <span class="status-badge">In development</span>
                        <h3>${escapeHtml(project.title)}</h3>
                        <p>${escapeHtml(project.summary || "No summary added.")}</p>
                        <div class="project-card__tags">
                            ${project.tags
                                .map((tag) => `<span>#${escapeHtml(tag)}</span>`)
                                .join("")}
                        </div>
                    </article>
                `
            )
            .join("");
    }

    function initialiseEditor() {
        const editorElement = document.querySelector(
            "#manuscript-editor, [data-manuscript-editor]"
        );

        if (!editorElement) {
            return;
        }

        if (window.Quill && !editorElement.classList.contains("ql-container")) {
            state.editor = new window.Quill(editorElement, {
                theme: "snow",
                placeholder: "Begin writing your manuscript…",
                modules: {
                    toolbar: [
                        [{ header: [1, 2, 3, false] }],
                        ["bold", "italic", "underline", "strike"],
                        ["blockquote"],
                        [{ list: "ordered" }, { list: "bullet" }],
                        ["link"],
                        ["clean"]
                    ]
                }
            });

            state.editor.root.innerHTML = sanitiseRichText(
                state.manuscript.html || ""
            );

            state.editor.on(
                "text-change",
                debounce(() => {
                    updateEditorStatistics();
                    saveManuscriptLocally(false);
                }, 350)
            );
        } else {
            editorElement.contentEditable = "true";
            editorElement.setAttribute("role", "textbox");
            editorElement.setAttribute("aria-multiline", "true");
            editorElement.innerHTML = sanitiseRichText(
                state.manuscript.html || ""
            );

            state.editor = {
                root: editorElement,
                getText: () => editorElement.innerText,
                getHTML: () => editorElement.innerHTML,
                setHTML: (html) => {
                    editorElement.innerHTML = sanitiseRichText(html);
                }
            };

            editorElement.addEventListener(
                "input",
                debounce(() => {
                    updateEditorStatistics();
                    saveManuscriptLocally(false);
                }, 350)
            );
        }

        state.lastSavedManuscript = getEditorHtml();
        applyEditorMode(
            document.querySelector("[data-editor-mode].is-active")?.dataset
                .editorMode || "light"
        );
        updateEditorStatistics();
        initialiseEditorControls();
        startAutoSave();
        offerCrashRecovery();
    }

    function getEditorHtml() {
        if (!state.editor) {
            return "";
        }

        if (state.editor.root) {
            return sanitiseRichText(state.editor.root.innerHTML);
        }

        if (typeof state.editor.getHTML === "function") {
            return sanitiseRichText(state.editor.getHTML());
        }

        return "";
    }

    function getEditorText() {
        if (!state.editor) {
            return "";
        }

        if (typeof state.editor.getText === "function") {
            return state.editor.getText().trim();
        }

        return state.editor.root?.innerText.trim() || "";
    }

    function setEditorHtml(html) {
        const safeHtml = sanitiseRichText(html);

        if (!state.editor) {
            return;
        }

        if (state.editor.root) {
            state.editor.root.innerHTML = safeHtml;
        } else if (typeof state.editor.setHTML === "function") {
            state.editor.setHTML(safeHtml);
        }

        updateEditorStatistics();
    }

    function saveManuscriptLocally(showConfirmation = true) {
        if (!state.editor) {
            return;
        }

        const html = getEditorHtml();

        state.manuscript = {
            ...state.manuscript,
            html,
            updatedAt: new Date().toISOString()
        };

        const saved = writeStorage(STORAGE_KEYS.manuscript, state.manuscript);

        if (saved) {
            state.lastSavedManuscript = html;
            updateSaveStatus("Saved locally");

            if (showConfirmation) {
                showToast("Draft saved locally.");
            }
        }
    }

    function startAutoSave() {
        window.clearInterval(state.autosaveTimer);

        state.autosaveTimer = window.setInterval(() => {
            if (state.editor && getEditorHtml() !== state.lastSavedManuscript) {
                saveManuscriptLocally(false);
                showToast("Draft auto-saved.", "info", 1800);
            }
        }, 5000);

        window.addEventListener("beforeunload", () => {
            if (state.editor && getEditorHtml() !== state.lastSavedManuscript) {
                saveManuscriptLocally(false);
            }
        });
    }

    function offerCrashRecovery() {
        const stored = readStorage(STORAGE_KEYS.manuscript, null);

        if (
            !stored ||
            !stored.html ||
            stored.html === getEditorHtml() ||
            !stored.updatedAt
        ) {
            return;
        }

        const recoveryBanner = document.querySelector(
            "[data-recovery-banner], #recovery-banner"
        );

        if (recoveryBanner) {
            recoveryBanner.hidden = false;
            recoveryBanner.querySelector("[data-recovery-time]")?.replaceChildren(
                document.createTextNode(formatDate(stored.updatedAt, {
                    includeTime: true
                }))
            );

            recoveryBanner
                .querySelector("[data-recover-draft]")
                ?.addEventListener("click", () => {
                    setEditorHtml(stored.html);
                    recoveryBanner.hidden = true;
                    showToast("Recovered the locally saved draft.");
                });

            recoveryBanner
                .querySelector("[data-dismiss-recovery]")
                ?.addEventListener("click", () => {
                    recoveryBanner.hidden = true;
                });
        }
    }

    function updateSaveStatus(message) {
        document
            .querySelectorAll("[data-save-status]")
            .forEach((element) => {
                element.textContent = message;
            });
    }

    function calculateTextStatistics(text) {
        const cleaned = String(text || "").trim();
        const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
        const paragraphs = cleaned
            ? cleaned.split(/\n\s*\n|\n/).filter((paragraph) => paragraph.trim())
            : [];
        const readingMinutes = words.length === 0
            ? 0
            : Math.max(1, Math.ceil(words.length / 225));

        return {
            words: words.length,
            characters: cleaned.length,
            charactersWithoutSpaces: cleaned.replace(/\s/g, "").length,
            paragraphs: paragraphs.length,
            readingMinutes
        };
    }

    function updateEditorStatistics() {
        const statistics = calculateTextStatistics(getEditorText());

        const mappings = {
            "[data-word-count]": statistics.words,
            "[data-character-count]": statistics.characters,
            "[data-character-no-space-count]": statistics.charactersWithoutSpaces,
            "[data-paragraph-count]": statistics.paragraphs,
            "[data-reading-time]": `${statistics.readingMinutes} min`
        };

        Object.entries(mappings).forEach(([selector, value]) => {
            document.querySelectorAll(selector).forEach((element) => {
                element.textContent = String(value);
            });
        });

        const goal = Math.max(1, Number(state.writingGoal) || 1000);
        const percentage = Math.min(100, (statistics.words / goal) * 100);

        document.querySelectorAll("[data-writing-goal]").forEach((element) => {
            element.textContent = String(goal);
        });

        document
            .querySelectorAll("[data-writing-goal-progress]")
            .forEach((element) => {
                element.style.width = `${percentage}%`;
                element.setAttribute("aria-valuenow", String(Math.round(percentage)));
            });

        document
            .querySelectorAll("[data-writing-goal-percentage]")
            .forEach((element) => {
                element.textContent = `${Math.round(percentage)}%`;
            });
    }

    function initialiseEditorControls() {
        document
            .querySelectorAll("[data-save-manuscript]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    saveManuscriptLocally(true);
                    createManuscriptVersion("Manual save");
                });
            });

        document
            .querySelectorAll("[data-editor-mode]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    applyEditorMode(button.dataset.editorMode);
                });
            });

        document
            .querySelectorAll("[data-focus-mode-toggle]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const workspace = document.querySelector(
                        "[data-editor-workspace], .writer-workspace"
                    );

                    workspace?.classList.toggle("focus-mode");
                    button.setAttribute(
                        "aria-pressed",
                        String(workspace?.classList.contains("focus-mode"))
                    );
                });
            });

        document
            .querySelectorAll("[data-typewriter-toggle]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const root = state.editor?.root;

                    if (!root) {
                        return;
                    }

                    root.classList.toggle("typewriter-mode");
                    button.setAttribute(
                        "aria-pressed",
                        String(root.classList.contains("typewriter-mode"))
                    );
                });
            });

        document
            .querySelectorAll("[data-writing-goal-input]")
            .forEach((input) => {
                input.value = String(state.writingGoal);

                input.addEventListener("change", () => {
                    const value = Math.max(1, Number(input.value) || 1000);
                    state.writingGoal = value;
                    writeStorage(STORAGE_KEYS.writingGoal, value);
                    updateEditorStatistics();
                    showToast(`Daily writing goal set to ${value} words.`, "info");
                });
            });

        state.editor?.root?.addEventListener("keyup", typewriterScroll);
        state.editor?.root?.addEventListener("click", highlightFocusLine);
    }

    function applyEditorMode(mode) {
        const safeMode = ["light", "dark", "sepia"].includes(mode)
            ? mode
            : "light";

        const workspace = document.querySelector(
            "[data-editor-workspace], .writer-workspace"
        );

        workspace?.setAttribute("data-editor-theme", safeMode);

        document.querySelectorAll("[data-editor-mode]").forEach((button) => {
            const active = button.dataset.editorMode === safeMode;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", String(active));
        });
    }

    function typewriterScroll() {
        const root = state.editor?.root;

        if (!root?.classList.contains("typewriter-mode")) {
            return;
        }

        const selection = window.getSelection();

        if (!selection?.rangeCount) {
            return;
        }

        const range = selection.getRangeAt(0);
        const rectangle = range.getBoundingClientRect();
        const viewportMiddle = window.innerHeight * 0.5;
        const difference = rectangle.top - viewportMiddle;

        if (Math.abs(difference) > 40) {
            window.scrollBy({
                top: difference,
                behaviour: "smooth"
            });
        }
    }

    function highlightFocusLine() {
        const root = state.editor?.root;

        if (!root) {
            return;
        }

        root.querySelectorAll(".focus-line").forEach((element) => {
            element.classList.remove("focus-line");
        });

        const selection = window.getSelection();
        let node = selection?.anchorNode;

        if (node?.nodeType === Node.TEXT_NODE) {
            node = node.parentElement;
        }

        node?.closest("p, li, blockquote, h1, h2, h3")?.classList.add("focus-line");
    }

    function createManuscriptVersion(label = "Version") {
        const html = getEditorHtml();

        if (!html.trim()) {
            return;
        }

        const latest = state.manuscriptVersions[0];

        if (latest?.html === html) {
            return;
        }

        const version = {
            id: generateId("version"),
            label,
            html,
            plainText: getEditorText(),
            createdAt: new Date().toISOString()
        };

        state.manuscriptVersions.unshift(version);
        state.manuscriptVersions = state.manuscriptVersions.slice(0, 50);
        writeStorage(
            STORAGE_KEYS.manuscriptVersions,
            state.manuscriptVersions
        );
        renderVersionHistory();
    }

    function renderVersionHistory() {
        const container = document.querySelector(
            "[data-version-history], #version-history"
        );

        if (!container) {
            return;
        }

        if (state.manuscriptVersions.length === 0) {
            container.innerHTML = `
                <p class="empty-state">No manuscript versions have been saved.</p>
            `;
            return;
        }

        container.innerHTML = state.manuscriptVersions
            .map(
                (version, index) => `
                    <article class="version-card">
                        <div>
                            <h3>${escapeHtml(version.label)} ${state.manuscriptVersions.length - index}</h3>
                            <time datetime="${escapeHtml(version.createdAt)}">
                                ${escapeHtml(formatDate(version.createdAt, {
                                    includeTime: true
                                }))}
                            </time>
                        </div>
                        <div class="version-card__actions">
                            <button type="button" data-compare-version="${escapeHtml(version.id)}">
                                Compare
                            </button>
                            <button type="button" data-restore-version="${escapeHtml(version.id)}">
                                Restore
                            </button>
                        </div>
                    </article>
                `
            )
            .join("");

        container
            .querySelectorAll("[data-restore-version]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    restoreVersion(button.dataset.restoreVersion);
                });
            });

        container
            .querySelectorAll("[data-compare-version]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    openVersionComparison(button.dataset.compareVersion);
                });
            });
    }

    function restoreVersion(versionId) {
        const version = state.manuscriptVersions.find(
            (item) => item.id === versionId
        );

        if (!version) {
            return;
        }

        const confirmed = window.confirm(
            "Restore this version? The current draft will be saved as a new version first."
        );

        if (!confirmed) {
            return;
        }

        createManuscriptVersion("Before restoration");
        setEditorHtml(version.html);
        saveManuscriptLocally(false);
        showToast("Previous manuscript version restored.");
    }

    function tokeniseForDiff(text) {
        return String(text || "").match(/\s+|[^\s]+/g) || [];
    }

    function createDiff(oldText, newText) {
        const oldTokens = tokeniseForDiff(oldText);
        const newTokens = tokeniseForDiff(newText);
        const rows = oldTokens.length + 1;
        const columns = newTokens.length + 1;
        const matrix = Array.from({ length: rows }, () =>
            new Uint32Array(columns)
        );

        for (let oldIndex = oldTokens.length - 1; oldIndex >= 0; oldIndex -= 1) {
            for (
                let newIndex = newTokens.length - 1;
                newIndex >= 0;
                newIndex -= 1
            ) {
                matrix[oldIndex][newIndex] =
                    oldTokens[oldIndex] === newTokens[newIndex]
                        ? matrix[oldIndex + 1][newIndex + 1] + 1
                        : Math.max(
                            matrix[oldIndex + 1][newIndex],
                            matrix[oldIndex][newIndex + 1]
                        );
            }
        }

        const result = [];
        let oldIndex = 0;
        let newIndex = 0;

        while (
            oldIndex < oldTokens.length &&
            newIndex < newTokens.length
        ) {
            if (oldTokens[oldIndex] === newTokens[newIndex]) {
                result.push({
                    type: "same",
                    value: oldTokens[oldIndex]
                });
                oldIndex += 1;
                newIndex += 1;
            } else if (
                matrix[oldIndex + 1][newIndex] >=
                matrix[oldIndex][newIndex + 1]
            ) {
                result.push({
                    type: "removed",
                    value: oldTokens[oldIndex]
                });
                oldIndex += 1;
            } else {
                result.push({
                    type: "added",
                    value: newTokens[newIndex]
                });
                newIndex += 1;
            }
        }

        while (oldIndex < oldTokens.length) {
            result.push({
                type: "removed",
                value: oldTokens[oldIndex]
            });
            oldIndex += 1;
        }

        while (newIndex < newTokens.length) {
            result.push({
                type: "added",
                value: newTokens[newIndex]
            });
            newIndex += 1;
        }

        return result;
    }

    function openVersionComparison(versionId) {
        const version = state.manuscriptVersions.find(
            (item) => item.id === versionId
        );

        if (!version) {
            return;
        }

        const currentText = getEditorText();
        const diff = createDiff(version.plainText || "", currentText);

        const diffHtml = diff
            .map((part) => {
                const value = escapeHtml(part.value);

                if (part.type === "added") {
                    return `<ins>${value}</ins>`;
                }

                if (part.type === "removed") {
                    return `<del>${value}</del>`;
                }

                return value;
            })
            .join("");

        createOverlayShell({
            id: "version-diff-modal",
            title: "Manuscript version comparison",
            content: `
                <div class="diff-legend">
                    <span><ins>Added text</ins></span>
                    <span><del>Removed text</del></span>
                </div>
                <article class="diff-viewer">${diffHtml}</article>
                <div class="form-actions">
                    <button type="button" class="secondary-button" data-overlay-close>Close</button>
                    <button type="button" class="primary-button" data-restore-diff-version="${escapeHtml(version.id)}">
                        Restore this version
                    </button>
                </div>
            `,
            type: "modal",
            size: "wide"
        })
            .querySelector("[data-restore-diff-version]")
            ?.addEventListener("click", () => {
                document.getElementById("version-diff-modal")?.closeOverlay();
                restoreVersion(version.id);
            });
    }

    function initialiseWorldBuildingManager() {
        const manager = document.querySelector(
            "[data-world-manager], #world-building-manager"
        );

        if (!manager) {
            return;
        }

        manager
            .querySelectorAll("[data-world-tab]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    state.activeWorldTab = button.dataset.worldTab;
                    renderWorldBuildingManager();
                });
            });

        manager
            .querySelector("[data-add-world-record]")
            ?.addEventListener("click", () => {
                openWorldRecordModal(state.activeWorldTab);
            });

        renderWorldBuildingManager();
    }

    function renderWorldBuildingManager() {
        const manager = document.querySelector(
            "[data-world-manager], #world-building-manager"
        );

        if (!manager) {
            return;
        }

        manager.querySelectorAll("[data-world-tab]").forEach((button) => {
            const active = button.dataset.worldTab === state.activeWorldTab;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-selected", String(active));
        });

        const container = manager.querySelector(
            "[data-world-records], #world-records"
        );

        if (!container) {
            return;
        }

        const records = state.worldRecords[state.activeWorldTab] || [];

        if (records.length === 0) {
            container.innerHTML = `
                <p class="empty-state">
                    No ${escapeHtml(state.activeWorldTab)} records have been added.
                </p>
            `;
            return;
        }

        container.innerHTML = records
            .map(
                (record) => `
                    <article class="world-record-card">
                        <div>
                            <h3>${escapeHtml(record.name)}</h3>
                            <p>${escapeHtml(record.summary || "")}</p>
                        </div>
                        <div class="world-record-card__links">
                            ${(record.references || [])
                                .map((reference) => `<span>${escapeHtml(reference)}</span>`)
                                .join("")}
                        </div>
                        <button type="button" data-edit-world-record="${escapeHtml(record.id)}">
                            Edit
                        </button>
                    </article>
                `
            )
            .join("");

        container
            .querySelectorAll("[data-edit-world-record]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    openWorldRecordModal(
                        state.activeWorldTab,
                        button.dataset.editWorldRecord
                    );
                });
            });
    }

    function openWorldRecordModal(type, recordId = null) {
        const records = state.worldRecords[type] || [];
        const existing = records.find((record) => record.id === recordId);

        const modal = createOverlayShell({
            id: "world-record-modal",
            title: existing
                ? `Edit ${type.slice(0, -1)}`
                : `Add ${type.slice(0, -1)}`,
            content: `
                <form id="world-record-form" class="stack-form">
                    <div class="form-field">
                        <label for="world-record-name">Name</label>
                        <input id="world-record-name" name="name" type="text" required value="${escapeHtml(existing?.name || "")}">
                    </div>

                    <div class="form-field">
                        <label for="world-record-summary">Description</label>
                        <textarea id="world-record-summary" name="summary" rows="7">${escapeHtml(existing?.summary || "")}</textarea>
                    </div>

                    <div class="form-field">
                        <label for="world-record-references">Cross-references</label>
                        <input id="world-record-references" name="references" type="text" value="${escapeHtml((existing?.references || []).join(", "))}" placeholder="Chapter 2, Edinburgh, Gabriel">
                        <small>Separate references with commas.</small>
                    </div>

                    <div class="form-actions">
                        ${
                            existing
                                ? `
                                    <button type="button" class="danger-button" data-delete-world-record="${escapeHtml(existing.id)}">
                                        Delete
                                    </button>
                                `
                                : ""
                        }
                        <button type="button" class="secondary-button" data-overlay-close>Cancel</button>
                        <button type="submit" class="primary-button">Save record</button>
                    </div>
                </form>
            `,
            type: "modal",
            size: "large"
        });

        modal
            .querySelector("#world-record-form")
            ?.addEventListener("submit", (event) => {
                event.preventDefault();

                const data = new FormData(event.currentTarget);
                const record = {
                    id: existing?.id || generateId(type.slice(0, -1)),
                    name: String(data.get("name") || "").trim(),
                    summary: String(data.get("summary") || "").trim(),
                    references: normaliseTags(data.get("references")),
                    updatedAt: new Date().toISOString(),
                    createdAt: existing?.createdAt || new Date().toISOString()
                };

                if (existing) {
                    Object.assign(existing, record);
                } else {
                    state.worldRecords[type].unshift(record);
                }

                writeStorage(STORAGE_KEYS.worldRecords, state.worldRecords);
                renderWorldBuildingManager();
                modal.closeOverlay();
                showToast("World-building record saved.");
            });

        modal
            .querySelector("[data-delete-world-record]")
            ?.addEventListener("click", () => {
                state.worldRecords[type] = state.worldRecords[type].filter(
                    (record) => record.id !== existing.id
                );
                writeStorage(STORAGE_KEYS.worldRecords, state.worldRecords);
                renderWorldBuildingManager();
                modal.closeOverlay();
                showToast("World-building record deleted.", "warning");
            });
    }

    function initialiseMaterialLocker() {
        const input = document.querySelector(
            "#material-file-input, [data-material-file-input]"
        );
        const dropZone = document.querySelector(
            "#material-drop-zone, [data-material-drop-zone]"
        );

        if (!input && !dropZone) {
            return;
        }

        const processFiles = (files) => {
            [...files].forEach(processMaterialFile);
        };

        input?.addEventListener("change", () => {
            processFiles(input.files);
            input.value = "";
        });

        dropZone?.addEventListener("click", () => input?.click());

        ["dragenter", "dragover"].forEach((eventName) => {
            dropZone?.addEventListener(eventName, (event) => {
                event.preventDefault();
                dropZone.classList.add("is-drag-over");
            });
        });

        ["dragleave", "drop"].forEach((eventName) => {
            dropZone?.addEventListener(eventName, (event) => {
                event.preventDefault();
                dropZone.classList.remove("is-drag-over");
            });
        });

        dropZone?.addEventListener("drop", (event) => {
            processFiles(event.dataTransfer.files);
        });

        renderMaterialLocker();
    }

    function processMaterialFile(file) {
        const maxPreviewSize = 5 * 1024 * 1024;
        const material = {
            id: generateId("material"),
            name: file.name,
            type: file.type || "application/octet-stream",
            size: file.size,
            previewUrl: "",
            createdAt: new Date().toISOString()
        };

        const canPreview =
            file.size <= maxPreviewSize &&
            (
                file.type.startsWith("image/") ||
                file.type.startsWith("audio/") ||
                file.type === "application/pdf"
            );

        if (!canPreview) {
            state.materials.unshift(material);
            persistMaterials();
            return;
        }

        const reader = new FileReader();

        reader.addEventListener("load", () => {
            material.previewUrl = String(reader.result || "");
            state.materials.unshift(material);
            persistMaterials();
        });

        reader.addEventListener("error", () => {
            showToast(`Unable to preview ${file.name}.`, "error");
            state.materials.unshift(material);
            persistMaterials();
        });

        reader.readAsDataURL(file);
    }

    function persistMaterials() {
        const storedMaterials = state.materials.map((material) => {
            if (
                material.previewUrl &&
                material.previewUrl.length > 1500000
            ) {
                return {
                    ...material,
                    previewUrl: ""
                };
            }

            return material;
        });

        writeStorage(STORAGE_KEYS.materials, storedMaterials);
        renderMaterialLocker();
        showToast("Material added to the locker.");
    }

    function formatFileSize(bytes) {
        const value = Number(bytes) || 0;

        if (value < 1024) {
            return `${value} B`;
        }

        if (value < 1024 * 1024) {
            return `${(value / 1024).toFixed(1)} KB`;
        }

        return `${(value / (1024 * 1024)).toFixed(1)} MB`;
    }

    function createMaterialPreview(material) {
        if (!material.previewUrl) {
            return `
                <div class="material-card__placeholder">
                    <i class="fa-solid fa-file" aria-hidden="true"></i>
                </div>
            `;
        }

        if (material.type.startsWith("image/")) {
            return `
                <img src="${material.previewUrl}" alt="Preview of ${escapeHtml(material.name)}">
            `;
        }

        if (material.type.startsWith("audio/")) {
            return `
                <audio controls preload="metadata">
                    <source src="${material.previewUrl}" type="${escapeHtml(material.type)}">
                </audio>
            `;
        }

        if (material.type === "application/pdf") {
            return `
                <object data="${material.previewUrl}" type="application/pdf">
                    <p>PDF preview unavailable.</p>
                </object>
            `;
        }

        return "";
    }

    function renderMaterialLocker() {
        const container = document.querySelector(
            "#material-list, [data-material-list]"
        );

        if (!container) {
            return;
        }

        if (state.materials.length === 0) {
            container.innerHTML = `
                <p class="empty-state">No research materials uploaded.</p>
            `;
            return;
        }

        container.innerHTML = state.materials
            .map(
                (material) => `
                    <article class="material-card">
                        <div class="material-card__preview">
                            ${createMaterialPreview(material)}
                        </div>
                        <div class="material-card__details">
                            <h3>${escapeHtml(material.name)}</h3>
                            <p>${escapeHtml(formatFileSize(material.size))}</p>
                            <button type="button" data-delete-material="${escapeHtml(material.id)}">
                                Remove
                            </button>
                        </div>
                    </article>
                `
            )
            .join("");

        container
            .querySelectorAll("[data-delete-material]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    state.materials = state.materials.filter(
                        (material) => material.id !== button.dataset.deleteMaterial
                    );
                    writeStorage(STORAGE_KEYS.materials, state.materials);
                    renderMaterialLocker();
                    showToast("Material removed.", "warning");
                });
            });
    }

    function initialiseChapterManager() {
        const container = document.querySelector(
            "#chapter-list, [data-chapter-list]"
        );

        if (!container) {
            return;
        }

        document
            .querySelectorAll("[data-add-chapter]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const title = window.prompt(
                        "Chapter title",
                        `Chapter ${state.chapters.length + 1}`
                    );

                    if (!title?.trim()) {
                        return;
                    }

                    state.chapters.push({
                        id: generateId("chapter"),
                        title: title.trim(),
                        content: "",
                        order: state.chapters.length + 1
                    });

                    persistChapters();
                });
            });

        renderChapters();
    }

    function renderChapters() {
        const container = document.querySelector(
            "#chapter-list, [data-chapter-list]"
        );

        if (!container) {
            return;
        }

        state.chapters
            .sort((first, second) => first.order - second.order)
            .forEach((chapter, index) => {
                chapter.order = index + 1;
            });

        container.innerHTML = state.chapters
            .map(
                (chapter) => `
                    <article
                        class="chapter-item"
                        draggable="true"
                        data-chapter-id="${escapeHtml(chapter.id)}"
                    >
                        <span class="chapter-item__handle" aria-hidden="true">
                            <i class="fa-solid fa-grip-vertical"></i>
                        </span>
                        <span class="chapter-item__number">${chapter.order}</span>
                        <h3>${escapeHtml(chapter.title)}</h3>
                        <button type="button" data-delete-chapter="${escapeHtml(chapter.id)}" aria-label="Delete ${escapeHtml(chapter.title)}">
                            <i class="fa-solid fa-trash" aria-hidden="true"></i>
                        </button>
                    </article>
                `
            )
            .join("");

        container.querySelectorAll("[data-chapter-id]").forEach((item) => {
            item.addEventListener("dragstart", () => {
                state.draggedChapterId = item.dataset.chapterId;
                item.classList.add("is-dragging");
            });

            item.addEventListener("dragend", () => {
                state.draggedChapterId = null;
                item.classList.remove("is-dragging");
            });

            item.addEventListener("dragover", (event) => {
                event.preventDefault();
                item.classList.add("is-drag-over");
            });

            item.addEventListener("dragleave", () => {
                item.classList.remove("is-drag-over");
            });

            item.addEventListener("drop", (event) => {
                event.preventDefault();
                item.classList.remove("is-drag-over");

                const sourceIndex = state.chapters.findIndex(
                    (chapter) => chapter.id === state.draggedChapterId
                );
                const targetIndex = state.chapters.findIndex(
                    (chapter) => chapter.id === item.dataset.chapterId
                );

                if (
                    sourceIndex < 0 ||
                    targetIndex < 0 ||
                    sourceIndex === targetIndex
                ) {
                    return;
                }

                const [movedChapter] = state.chapters.splice(sourceIndex, 1);
                state.chapters.splice(targetIndex, 0, movedChapter);
                persistChapters();
            });
        });

        container
            .querySelectorAll("[data-delete-chapter]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    state.chapters = state.chapters.filter(
                        (chapter) => chapter.id !== button.dataset.deleteChapter
                    );
                    persistChapters();
                });
            });

        renderTableOfContents();
    }

    function persistChapters() {
        state.chapters.forEach((chapter, index) => {
            chapter.order = index + 1;
        });

        writeStorage(STORAGE_KEYS.chapters, state.chapters);
        renderChapters();
        showToast("Chapter order updated.", "info");
    }

    function renderTableOfContents() {
        const container = document.querySelector(
            "#table-of-contents, [data-table-of-contents]"
        );

        if (!container) {
            return;
        }

        container.innerHTML = state.chapters
            .map(
                (chapter) => `
                    <li>
                        <span>${chapter.order}</span>
                        ${escapeHtml(chapter.title)}
                    </li>
                `
            )
            .join("");
    }

    function getPublishingFields() {
        return {
            manuscriptComplete: document.querySelector(
                "[data-readiness-manuscript]"
            ),
            coverInput: document.querySelector(
                "[data-cover-upload], #cover-upload"
            ),
            title: document.querySelector(
                "[data-publishing-title], #publishing-title"
            ),
            author: document.querySelector(
                "[data-publishing-author], #publishing-author"
            ),
            description: document.querySelector(
                "[data-publishing-description], #publishing-description"
            ),
            genre: document.querySelector(
                "[data-publishing-genre], #publishing-genre"
            ),
            isbn: document.querySelector(
                "[data-publishing-isbn], #publishing-isbn"
            ),
            digitalPrice: document.querySelector(
                "[data-digital-price], #digital-price"
            ),
            paperbackPrice: document.querySelector(
                "[data-paperback-price], #paperback-price"
            ),
            pageCount: document.querySelector(
                "[data-page-count], #page-count"
            ),
            publishButton: document.querySelector(
                "[data-publish-button], #publish-button"
            )
        };
    }

    function initialisePublishingReadiness() {
        const checklist = document.querySelector(
            "[data-publishing-checklist], #publishing-checklist"
        );

        if (!checklist) {
            return;
        }

        const fields = getPublishingFields();

        Object.values(fields).forEach((field) => {
            if (
                field instanceof HTMLInputElement ||
                field instanceof HTMLTextAreaElement ||
                field instanceof HTMLSelectElement
            ) {
                field.addEventListener("input", evaluatePublishingReadiness);
                field.addEventListener("change", evaluatePublishingReadiness);
            }
        });

        fields.coverInput?.addEventListener("change", previewCoverUpload);
        fields.publishButton?.addEventListener("click", publishBook);
        evaluatePublishingReadiness();
    }

    function evaluatePublishingReadiness() {
        const fields = getPublishingFields();
        const coverPreview = document.querySelector("[data-cover-preview]");
        const coverValid =
            coverPreview?.dataset.coverValid === "true" ||
            Boolean(state.publishingDraft.coverImage);

        const checks = [
            {
                key: "manuscript",
                complete:
                    fields.manuscriptComplete?.checked ||
                    getEditorText().split(/\s+/).filter(Boolean).length >= 1000
            },
            {
                key: "cover",
                complete: coverValid
            },
            {
                key: "title",
                complete: Boolean(fields.title?.value.trim())
            },
            {
                key: "author",
                complete: Boolean(fields.author?.value.trim())
            },
            {
                key: "description",
                complete:
                    Boolean(fields.description?.value.trim()) &&
                    fields.description.value.trim().length >= 50
            },
            {
                key: "genre",
                complete: Boolean(fields.genre?.value)
            },
            {
                key: "pricing",
                complete:
                    Number(fields.digitalPrice?.value || 0) > 0 ||
                    Number(fields.paperbackPrice?.value || 0) > 0
            },
            {
                key: "pageCount",
                complete: Number(fields.pageCount?.value || 0) > 0
            }
        ];

        const completed = checks.filter((check) => check.complete).length;
        const percentage = Math.round((completed / checks.length) * 100);

        checks.forEach((check) => {
            const item = document.querySelector(
                `[data-readiness-item="${check.key}"]`
            );

            item?.classList.toggle("is-complete", check.complete);
            item
                ?.querySelector("input[type='checkbox']")
                ?.toggleAttribute("checked", check.complete);
        });

        document
            .querySelectorAll("[data-readiness-progress]")
            .forEach((progress) => {
                progress.style.width = `${percentage}%`;
                progress.setAttribute("aria-valuenow", String(percentage));
            });

        document
            .querySelectorAll("[data-readiness-percentage]")
            .forEach((element) => {
                element.textContent = `${percentage}%`;
            });

        if (fields.publishButton) {
            fields.publishButton.disabled = percentage < 100;
        }

        updatePublishingDraft();
        calculateRoyalties();
        updateCoverPreviewText();
        return percentage;
    }

    function previewCoverUpload(event) {
        const file = event.target.files?.[0];

        if (!file) {
            return;
        }

        if (!file.type.startsWith("image/")) {
            showToast("Please select a valid cover image.", "error");
            return;
        }

        const reader = new FileReader();

        reader.addEventListener("load", () => {
            const image = new Image();

            image.addEventListener("load", () => {
                const ratio = image.width / image.height;
                const ratioValid = ratio >= 0.6 && ratio <= 0.75;
                const dimensionsValid =
                    image.width >= 1000 && image.height >= 1500;
                const valid = ratioValid && dimensionsValid;
                const preview = document.querySelector("[data-cover-preview]");

                if (preview) {
                    preview.style.setProperty(
                        "--cover-image",
                        `url("${reader.result}")`
                    );
                    preview.classList.add("has-cover-image");
                    preview.dataset.coverValid = String(valid);
                }

                state.publishingDraft.coverImage = reader.result;
                state.publishingDraft.coverWidth = image.width;
                state.publishingDraft.coverHeight = image.height;
                writeStorage(
                    STORAGE_KEYS.publishingDraft,
                    state.publishingDraft
                );

                showToast(
                    valid
                        ? "Cover image accepted."
                        : "Cover preview added, but use at least 1000 × 1500 pixels with a standard book-cover ratio.",
                    valid ? "success" : "warning",
                    5500
                );

                evaluatePublishingReadiness();
            });

            image.src = String(reader.result);
        });

        reader.readAsDataURL(file);
    }

    function updatePublishingDraft() {
        const fields = getPublishingFields();

        state.publishingDraft = {
            ...state.publishingDraft,
            title: fields.title?.value.trim() || "",
            author: fields.author?.value.trim() || "",
            description: fields.description?.value.trim() || "",
            genre: fields.genre?.value || "",
            isbn: fields.isbn?.value.trim() || "",
            digitalPrice: Number(fields.digitalPrice?.value || 0),
            paperbackPrice: Number(fields.paperbackPrice?.value || 0),
            pageCount: Number(fields.pageCount?.value || 0),
            updatedAt: new Date().toISOString()
        };

        writeStorage(STORAGE_KEYS.publishingDraft, state.publishingDraft);
    }

    function updateCoverPreviewText() {
        const draft = state.publishingDraft;

        document.querySelectorAll("[data-cover-title]").forEach((element) => {
            element.textContent = draft.title || "Book title";
        });

        document.querySelectorAll("[data-cover-subtitle]").forEach((element) => {
            const subtitleInput = document.querySelector(
                "[data-publishing-subtitle], #publishing-subtitle"
            );
            element.textContent = subtitleInput?.value.trim() || "";
        });

        document.querySelectorAll("[data-cover-author]").forEach((element) => {
            element.textContent = draft.author || "Author name";
        });

        const colourStart = document.querySelector(
            "[data-cover-colour-start], #cover-colour-start"
        )?.value;
        const colourEnd = document.querySelector(
            "[data-cover-colour-end], #cover-colour-end"
        )?.value;

        document.querySelectorAll("[data-cover-preview]").forEach((preview) => {
            if (colourStart && colourEnd) {
                preview.style.backgroundImage = `linear-gradient(135deg, ${colourStart}, ${colourEnd})`;
            }
        });
    }

    function initialiseCoverPreviewControls() {
        document
            .querySelectorAll(
                "[data-publishing-title], [data-publishing-subtitle], [data-publishing-author], [data-cover-colour-start], [data-cover-colour-end]"
            )
            .forEach((input) => {
                input.addEventListener("input", () => {
                    updatePublishingDraft();
                    updateCoverPreviewText();
                });
            });

        document
            .querySelectorAll("[data-cover-3d-toggle]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const preview = document.querySelector(
                        "[data-cover-preview]"
                    );

                    preview?.classList.toggle("cover-preview--3d");
                    button.setAttribute(
                        "aria-pressed",
                        String(preview?.classList.contains("cover-preview--3d"))
                    );
                });
            });
    }

    function calculateRoyalties() {
        const fields = getPublishingFields();
        const digitalPrice = Number(fields.digitalPrice?.value || 0);
        const paperbackPrice = Number(fields.paperbackPrice?.value || 0);
        const pageCount = Number(fields.pageCount?.value || 0);

        const digitalPlatformFeeRate = 0.3;
        const digitalDeliveryCost = digitalPrice > 0 ? 0.10 : 0;
        const digitalRoyalty = Math.max(
            0,
            digitalPrice * (1 - digitalPlatformFeeRate) - digitalDeliveryCost
        );

        const printBaseCost = 2.15;
        const printPerPageCost = 0.012;
        const paperbackPlatformFeeRate = 0.2;
        const printCost =
            pageCount > 0
                ? printBaseCost + pageCount * printPerPageCost
                : 0;
        const paperbackPlatformFee =
            paperbackPrice * paperbackPlatformFeeRate;
        const paperbackRoyalty = Math.max(
            0,
            paperbackPrice - printCost - paperbackPlatformFee
        );

        const values = {
            "[data-digital-platform-fee]":
                digitalPrice * digitalPlatformFeeRate,
            "[data-digital-royalty]": digitalRoyalty,
            "[data-print-cost]": printCost,
            "[data-paperback-platform-fee]": paperbackPlatformFee,
            "[data-paperback-royalty]": paperbackRoyalty
        };

        Object.entries(values).forEach(([selector, value]) => {
            document.querySelectorAll(selector).forEach((element) => {
                element.textContent = formatCurrency(value);
            });
        });
    }

    function publishBook(event) {
        event?.preventDefault();

        if (evaluatePublishingReadiness() < 100) {
            showToast(
                "Complete every publishing requirement before publishing.",
                "warning"
            );
            return;
        }

        const fields = getPublishingFields();
        const book = {
            id: state.publishingDraft.id || generateId("book"),
            slug: slugify(state.publishingDraft.title),
            title: state.publishingDraft.title,
            author: state.publishingDraft.author,
            description: state.publishingDraft.description,
            genre: state.publishingDraft.genre,
            isbn: state.publishingDraft.isbn,
            digitalPrice: state.publishingDraft.digitalPrice,
            paperbackPrice: state.publishingDraft.paperbackPrice,
            pageCount: state.publishingDraft.pageCount,
            coverImage: state.publishingDraft.coverImage || "",
            status: "published",
            publishedAt: new Date().toISOString()
        };

        const existingIndex = state.publishedBooks.findIndex(
            (item) => item.id === book.id
        );

        if (existingIndex >= 0) {
            state.publishedBooks[existingIndex] = book;
        } else {
            state.publishedBooks.unshift(book);
        }

        writeStorage(STORAGE_KEYS.publishedBooks, state.publishedBooks);

        if (fields.publishButton) {
            fields.publishButton.textContent = "Published";
            fields.publishButton.disabled = true;
        }

        renderPublishedBooks();
        showToast("Book published to the storefront!", "success", 5000);

        document.dispatchEvent(
            new CustomEvent("bookplatform:published", {
                detail: book
            })
        );
    }

    function renderPublishedBooks() {
        const container = document.querySelector(
            "[data-published-book-grid], #published-book-grid"
        );

        if (!container || state.publishedBooks.length === 0) {
            return;
        }

        state.publishedBooks.forEach((book) => {
            if (container.querySelector(`[data-book-id="${book.id}"]`)) {
                return;
            }

            const article = document.createElement("article");
            article.className = "book-card";
            article.dataset.bookId = book.id;
            article.dataset.title = book.title;
            article.dataset.author = book.author;
            article.dataset.genre = book.genre;
            article.dataset.digitalPrice = String(book.digitalPrice || 0);
            article.dataset.paperbackPrice = String(book.paperbackPrice || 0);
            article.innerHTML = `
                <div class="book-card__cover"${book.coverImage ? ` style="background-image:url('${book.coverImage}')"` : ""}>
                    <h3>${escapeHtml(book.title)}</h3>
                    <p>${escapeHtml(book.author)}</p>
                </div>
                <div class="book-card__body">
                    <span class="status-badge">Available</span>
                    <h3>${escapeHtml(book.title)}</h3>
                    <p>By ${escapeHtml(book.author)}</p>
                    <p>${escapeHtml(book.description)}</p>
                    <div class="format-toggle" data-format-toggle>
                        <button type="button" data-format="digital" class="is-active">Digital</button>
                        <button type="button" data-format="paperback">Paperback</button>
                    </div>
                    <strong data-book-price>${formatCurrency(book.digitalPrice)}</strong>
                    <button type="button" class="primary-button" data-add-to-basket data-book-id="${escapeHtml(book.id)}">
                        Add to basket
                    </button>
                </div>
            `;

            container.prepend(article);
        });

        initialiseFormatToggles(container);
        initialiseBasketButtons(container);
    }

    function initialiseStoreSearch() {
        const searchInput = document.querySelector(
            "#book-search, [data-book-search]"
        );
        const genreFilter = document.querySelector(
            "#genre-filter, [data-genre-filter]"
        );

        if (!searchInput && !genreFilter) {
            return;
        }

        const filterBooks = () => {
            const query = String(searchInput?.value || "").trim().toLowerCase();
            const genre = String(genreFilter?.value || "").trim().toLowerCase();
            const cards = document.querySelectorAll(
                "[data-book-id], .book-card"
            );
            let visibleCount = 0;

            cards.forEach((card) => {
                const title =
                    card.dataset.title ||
                    card.querySelector("h3")?.textContent ||
                    "";
                const author =
                    card.dataset.author ||
                    card.querySelector(".book-card__author")?.textContent ||
                    card.textContent ||
                    "";
                const cardGenre = card.dataset.genre || "";
                const searchable = `${title} ${author} ${cardGenre}`.toLowerCase();

                const queryMatches =
                    !query || searchable.includes(query);
                const genreMatches =
                    !genre || cardGenre.toLowerCase() === genre;
                const visible = queryMatches && genreMatches;

                card.hidden = !visible;

                if (visible) {
                    visibleCount += 1;
                }
            });

            document
                .querySelectorAll("[data-book-result-count]")
                .forEach((element) => {
                    element.textContent = String(visibleCount);
                });

            const empty = document.querySelector("[data-book-search-empty]");

            if (empty) {
                empty.hidden = visibleCount > 0;
            }
        };

        searchInput?.addEventListener("input", debounce(filterBooks, 120));
        genreFilter?.addEventListener("change", filterBooks);
    }

    function getBookDataFromElement(element) {
        const card = element.closest("[data-book-id], .book-card");

        if (!card) {
            return null;
        }

        const activeFormat =
            card.querySelector("[data-format].is-active")?.dataset.format ||
            "digital";

        const digitalPrice = Number(card.dataset.digitalPrice || 0);
        const paperbackPrice = Number(card.dataset.paperbackPrice || 0);

        return {
            id: card.dataset.bookId || slugify(
                card.dataset.title ||
                card.querySelector("h3")?.textContent ||
                "book"
            ),
            title:
                card.dataset.title ||
                card.querySelector("h3")?.textContent?.trim() ||
                "Untitled book",
            author:
                card.dataset.author ||
                card.querySelector("[data-book-author]")?.textContent?.trim() ||
                "Unknown author",
            coverImage:
                card.dataset.coverImage ||
                card.querySelector("img")?.src ||
                "",
            format: activeFormat,
            unitPrice:
                activeFormat === "paperback"
                    ? paperbackPrice
                    : digitalPrice
        };
    }

    function initialiseFormatToggles(scope = document) {
        scope
            .querySelectorAll("[data-format-toggle]")
            .forEach((toggle) => {
                if (toggle.dataset.initialised === "true") {
                    return;
                }

                toggle.dataset.initialised = "true";

                toggle.querySelectorAll("[data-format]").forEach((button) => {
                    button.addEventListener("click", () => {
                        const card = button.closest(
                            "[data-book-id], .book-card"
                        );
                        const format = button.dataset.format;

                        toggle
                            .querySelectorAll("[data-format]")
                            .forEach((option) => {
                                const active = option === button;
                                option.classList.toggle("is-active", active);
                                option.setAttribute(
                                    "aria-pressed",
                                    String(active)
                                );
                            });

                        const price =
                            format === "paperback"
                                ? Number(card?.dataset.paperbackPrice || 0)
                                : Number(card?.dataset.digitalPrice || 0);

                        card
                            ?.querySelectorAll("[data-book-price]")
                            .forEach((element) => {
                                element.textContent = formatCurrency(price);
                            });

                        card
                            ?.querySelectorAll("[data-format-details]")
                            .forEach((element) => {
                                element.hidden =
                                    element.dataset.formatDetails !== format;
                            });
                    });
                });
            });
    }

    function initialiseSampleReader() {
        document
            .querySelectorAll("[data-look-inside]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const card = button.closest(
                        "[data-book-id], .book-card"
                    );
                    const title =
                        card?.dataset.title ||
                        card?.querySelector("h3")?.textContent ||
                        "Book sample";
                    const sampleSelector = button.dataset.sampleTarget;
                    const source = sampleSelector
                        ? document.querySelector(sampleSelector)
                        : card?.querySelector("[data-book-sample]");
                    const sampleHtml =
                        source?.innerHTML ||
                        button.dataset.sampleHtml ||
                        "<p>No sample is currently available.</p>";

                    state.currentSampleBook = card?.dataset.bookId || null;
                    openSampleReader(title, sampleHtml);
                });
            });
    }

    function openSampleReader(title, html) {
        const preferences = readStorage(
            STORAGE_KEYS.readerPreferences,
            DEFAULT_READER_PREFERENCES
        );

        const modal = createOverlayShell({
            id: "sample-reader-modal",
            title: `Look inside: ${title}`,
            content: `
                <div class="reader-toolbar">
                    <button type="button" data-reader-font-decrease aria-label="Decrease font size">
                        A−
                    </button>
                    <button type="button" data-reader-font-increase aria-label="Increase font size">
                        A+
                    </button>
                    <select data-reader-font-family aria-label="Reading font">
                        <option value="serif">Serif</option>
                        <option value="sans-serif">Sans serif</option>
                    </select>
                    <select data-reader-theme aria-label="Reading colour theme">
                        <option value="light">Light</option>
                        <option value="sepia">Sepia</option>
                        <option value="dark">Dark</option>
                    </select>
                    <label>
                        Line spacing
                        <input type="range" data-reader-line-height min="1.3" max="2.2" step="0.1">
                    </label>
                </div>

                <article class="sample-reader" data-reader-content>
                    ${sanitiseRichText(html)}
                </article>
            `,
            type: "modal",
            size: "reader"
        });

        const reader = modal.querySelector("[data-reader-content]");
        const family = modal.querySelector("[data-reader-font-family]");
        const theme = modal.querySelector("[data-reader-theme]");
        const lineHeight = modal.querySelector("[data-reader-line-height]");

        family.value = preferences.fontFamily;
        theme.value = preferences.readingTheme;
        lineHeight.value = String(preferences.lineHeight);

        const applyPreferences = () => {
            const nextPreferences = {
                fontSize: preferences.fontSize,
                lineHeight: Number(lineHeight.value),
                fontFamily: family.value,
                readingTheme: theme.value
            };

            Object.assign(preferences, nextPreferences);
            reader.style.fontSize = `${preferences.fontSize}px`;
            reader.style.lineHeight = String(preferences.lineHeight);
            reader.dataset.fontFamily = preferences.fontFamily;
            reader.dataset.readerTheme = preferences.readingTheme;
            writeStorage(STORAGE_KEYS.readerPreferences, preferences);
        };

        modal
            .querySelector("[data-reader-font-decrease]")
            ?.addEventListener("click", () => {
                preferences.fontSize = Math.max(
                    14,
                    preferences.fontSize - 1
                );
                applyPreferences();
            });

        modal
            .querySelector("[data-reader-font-increase]")
            ?.addEventListener("click", () => {
                preferences.fontSize = Math.min(
                    32,
                    preferences.fontSize + 1
                );
                applyPreferences();
            });

        family.addEventListener("change", applyPreferences);
        theme.addEventListener("change", applyPreferences);
        lineHeight.addEventListener("input", applyPreferences);
        applyPreferences();
    }

    function getBasketItemKey(item) {
        return `${item.id}:${item.format}`;
    }

    function initialiseBasketButtons(scope = document) {
        scope
            .querySelectorAll("[data-add-to-basket]")
            .forEach((button) => {
                if (button.dataset.initialised === "true") {
                    return;
                }

                button.dataset.initialised = "true";

                button.addEventListener("click", () => {
                    const book = getBookDataFromElement(button);

                    if (!book) {
                        showToast("Unable to add this book.", "error");
                        return;
                    }

                    addToBasket(book);
                });
            });
    }

    function addToBasket(book) {
        const key = getBasketItemKey(book);
        const existing = state.basket.find(
            (item) => getBasketItemKey(item) === key
        );

        if (existing) {
            if (book.format === "digital") {
                showToast(
                    "This digital edition is already in your basket.",
                    "info"
                );
                return;
            }

            existing.quantity += 1;
        } else {
            state.basket.push({
                ...book,
                quantity: 1
            });
        }

        persistBasket();
        showToast(`${book.title} added to your basket.`);
    }

    function persistBasket() {
        writeStorage(STORAGE_KEYS.basket, state.basket);
        updateBasketBadges();
        renderBasket();
    }

    function updateBasketBadges() {
        const count = state.basket.reduce(
            (total, item) => total + item.quantity,
            0
        );

        document
            .querySelectorAll("[data-basket-count], .basket-count")
            .forEach((element) => {
                element.textContent = String(count);
                element.hidden = count === 0;
            });
    }

    function calculateBasketTotal() {
        return state.basket.reduce(
            (total, item) => total + item.unitPrice * item.quantity,
            0
        );
    }

    function renderBasket() {
        const container = document.querySelector(
            "#basket-items, [data-basket-items]"
        );

        if (!container) {
            return;
        }

        if (state.basket.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-basket-shopping" aria-hidden="true"></i>
                    <h2>Your basket is empty</h2>
                    <p>Browse the bookstore to add a digital or paperback book.</p>
                </div>
            `;
        } else {
            container.innerHTML = state.basket
                .map(
                    (item) => `
                        <article class="basket-item" data-basket-key="${escapeHtml(getBasketItemKey(item))}">
                            <div class="basket-item__cover">
                                ${
                                    item.coverImage
                                        ? `<img src="${escapeHtml(item.coverImage)}" alt="">`
                                        : `<i class="fa-solid fa-book" aria-hidden="true"></i>`
                                }
                            </div>

                            <div class="basket-item__details">
                                <h3>${escapeHtml(item.title)}</h3>
                                <p>${escapeHtml(item.author)}</p>
                                <span>${escapeHtml(item.format === "paperback" ? "Paperback" : "Digital EPUB")}</span>
                            </div>

                            <div class="basket-item__quantity">
                                ${
                                    item.format === "paperback"
                                        ? `
                                            <button type="button" data-basket-decrease aria-label="Decrease quantity">−</button>
                                            <span>${item.quantity}</span>
                                            <button type="button" data-basket-increase aria-label="Increase quantity">+</button>
                                        `
                                        : `<span>1</span>`
                                }
                            </div>

                            <strong>${formatCurrency(item.unitPrice * item.quantity)}</strong>

                            <button type="button" data-basket-remove aria-label="Remove ${escapeHtml(item.title)}">
                                <i class="fa-solid fa-trash" aria-hidden="true"></i>
                            </button>
                        </article>
                    `
                )
                .join("");

            container.querySelectorAll("[data-basket-key]").forEach((row) => {
                const item = state.basket.find(
                    (entry) => getBasketItemKey(entry) === row.dataset.basketKey
                );

                row
                    .querySelector("[data-basket-increase]")
                    ?.addEventListener("click", () => {
                        item.quantity += 1;
                        persistBasket();
                    });

                row
                    .querySelector("[data-basket-decrease]")
                    ?.addEventListener("click", () => {
                        item.quantity = Math.max(1, item.quantity - 1);
                        persistBasket();
                    });

                row
                    .querySelector("[data-basket-remove]")
                    ?.addEventListener("click", () => {
                        state.basket = state.basket.filter(
                            (entry) =>
                                getBasketItemKey(entry) !== row.dataset.basketKey
                        );
                        persistBasket();
                        showToast("Book removed from the basket.", "warning");
                    });
            });
        }

        const total = calculateBasketTotal();

        document
            .querySelectorAll("[data-basket-subtotal], [data-basket-total]")
            .forEach((element) => {
                element.textContent = formatCurrency(total);
            });

        document
            .querySelectorAll("[data-checkout-button]")
            .forEach((button) => {
                button.disabled = state.basket.length === 0;
            });
    }

    function initialiseReviews() {
        document
            .querySelectorAll("[data-open-review-modal]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    openReviewModal(button.dataset.bookId);
                });
            });

        renderReviews();
    }

    function openReviewModal(bookId) {
        state.selectedReviewRating = 0;

        const modal = createOverlayShell({
            id: "review-modal",
            title: "Write a review",
            content: `
                <form id="review-form" class="stack-form">
                    <input type="hidden" name="bookId" value="${escapeHtml(bookId || "")}">

                    <fieldset class="form-field">
                        <legend>Your rating</legend>
                        <div class="star-selector" role="radiogroup" aria-label="Star rating">
                            ${[1, 2, 3, 4, 5]
                                .map(
                                    (rating) => `
                                        <button
                                            type="button"
                                            data-star-rating="${rating}"
                                            role="radio"
                                            aria-checked="false"
                                            aria-label="${rating} star${rating === 1 ? "" : "s"}"
                                        >
                                            <i class="fa-regular fa-star" aria-hidden="true"></i>
                                        </button>
                                    `
                                )
                                .join("")}
                        </div>
                    </fieldset>

                    <div class="form-field">
                        <label for="review-name">Your name</label>
                        <input id="review-name" name="name" type="text" required>
                    </div>

                    <div class="form-field">
                        <label for="review-title">Review title</label>
                        <input id="review-title" name="title" type="text" required maxlength="120">
                    </div>

                    <div class="form-field">
                        <label for="review-body">Review</label>
                        <textarea id="review-body" name="body" rows="7" required maxlength="3000"></textarea>
                    </div>

                    <div class="form-actions">
                        <button type="button" class="secondary-button" data-overlay-close>Cancel</button>
                        <button type="submit" class="primary-button">Submit review</button>
                    </div>
                </form>
            `,
            type: "modal",
            size: "medium"
        });

        const stars = modal.querySelectorAll("[data-star-rating]");

        stars.forEach((star) => {
            star.addEventListener("mouseenter", () => {
                updateStarSelector(stars, Number(star.dataset.starRating));
            });

            star.addEventListener("click", () => {
                state.selectedReviewRating = Number(star.dataset.starRating);
                updateStarSelector(stars, state.selectedReviewRating, true);
            });
        });

        modal
            .querySelector(".star-selector")
            ?.addEventListener("mouseleave", () => {
                updateStarSelector(
                    stars,
                    state.selectedReviewRating,
                    true
                );
            });

        modal
            .querySelector("#review-form")
            ?.addEventListener("submit", (event) => {
                event.preventDefault();

                if (state.selectedReviewRating < 1) {
                    showToast("Please select a star rating.", "warning");
                    return;
                }

                const data = new FormData(event.currentTarget);
                const review = {
                    id: generateId("review"),
                    bookId: String(data.get("bookId") || ""),
                    rating: state.selectedReviewRating,
                    name: String(data.get("name") || "").trim(),
                    title: String(data.get("title") || "").trim(),
                    body: String(data.get("body") || "").trim(),
                    createdAt: new Date().toISOString()
                };

                state.reviews.unshift(review);
                writeStorage(STORAGE_KEYS.reviews, state.reviews);
                renderReviews();
                modal.closeOverlay();
                showToast("Thank you. Your review has been added.");
            });
    }

    function updateStarSelector(stars, rating, selected = false) {
        stars.forEach((star) => {
            const value = Number(star.dataset.starRating);
            const active = value <= rating;
            const icon = star.querySelector("i");

            star.classList.toggle("is-active", active);
            star.setAttribute(
                "aria-checked",
                String(selected && value === rating)
            );

            icon?.classList.toggle("fa-solid", active);
            icon?.classList.toggle("fa-regular", !active);
        });
    }

    function renderReviews() {
        document
            .querySelectorAll("[data-review-list]")
            .forEach((container) => {
                const bookId = container.dataset.bookId;
                const reviews = state.reviews.filter(
                    (review) => !bookId || review.bookId === bookId
                );

                if (reviews.length === 0) {
                    container.innerHTML = `
                        <p class="empty-state">No reviews have been submitted.</p>
                    `;
                    return;
                }

                container.innerHTML = reviews
                    .map(
                        (review) => `
                            <article class="review-card">
                                <div class="review-card__stars" aria-label="${review.rating} out of 5 stars">
                                    ${[1, 2, 3, 4, 5]
                                        .map(
                                            (star) => `
                                                <i class="${star <= review.rating ? "fa-solid" : "fa-regular"} fa-star" aria-hidden="true"></i>
                                            `
                                        )
                                        .join("")}
                                </div>
                                <h3>${escapeHtml(review.title)}</h3>
                                <p>${escapeHtml(review.body)}</p>
                                <footer>
                                    <strong>${escapeHtml(review.name)}</strong>
                                    <time datetime="${escapeHtml(review.createdAt)}">
                                        ${escapeHtml(formatDate(review.createdAt))}
                                    </time>
                                </footer>
                            </article>
                        `
                    )
                    .join("");
            });
    }

    function initialiseAuthenticationState() {
        renderAuthenticationState();

        document
            .querySelectorAll("[data-demo-login]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    const role = button.dataset.demoLogin || "reader";

                    state.userSession = {
                        authenticated: true,
                        role,
                        displayName:
                            button.dataset.displayName ||
                            (role === "writer" ? "Writer" : "Reader")
                    };

                    writeStorage(
                        STORAGE_KEYS.userSession,
                        state.userSession
                    );
                    renderAuthenticationState();
                    showToast(`Signed in as ${state.userSession.displayName}.`);
                });
            });

        document
            .querySelectorAll("[data-sign-out]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    state.userSession = {
                        authenticated: false,
                        role: "guest",
                        displayName: "Guest"
                    };
                    removeStorage(STORAGE_KEYS.userSession);
                    renderAuthenticationState();
                    showToast("You have signed out.", "info");
                });
            });
    }

    function renderAuthenticationState() {
        const session = state.userSession;

        document.documentElement.dataset.userRole = session.role;
        document
            .querySelectorAll("[data-user-name]")
            .forEach((element) => {
                element.textContent = session.displayName;
            });

        document
            .querySelectorAll("[data-auth-visible]")
            .forEach((element) => {
                const required = element.dataset.authVisible;
                let visible = false;

                if (required === "guest") {
                    visible = !session.authenticated;
                } else if (required === "authenticated") {
                    visible = session.authenticated;
                } else {
                    visible =
                        session.authenticated &&
                        required.split(",").includes(session.role);
                }

                element.hidden = !visible;
            });
    }

    function initialiseDigitalLibrary() {
        const container = document.querySelector(
            "#digital-library, [data-digital-library]"
        );

        if (!container) {
            return;
        }

        if (!state.userSession.authenticated) {
            container.innerHTML = `
                <div class="empty-state">
                    <h2>Sign in to view your library</h2>
                    <p>Your server must verify purchases before supplying protected book files.</p>
                    <a href="login.html" class="primary-button">Sign in</a>
                </div>
            `;
            return;
        }

        renderDigitalLibrary();
    }

    function renderDigitalLibrary() {
        const container = document.querySelector(
            "#digital-library, [data-digital-library]"
        );

        if (!container) {
            return;
        }

        if (state.digitalLibrary.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h2>Your digital library is empty</h2>
                    <p>Purchased digital books will appear here after server verification.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = state.digitalLibrary
            .map(
                (book) => `
                    <article class="library-book">
                        <h3>${escapeHtml(book.title)}</h3>
                        <p>${escapeHtml(book.author)}</p>
                        <button
                            type="button"
                            class="primary-button"
                            data-open-library-book="${escapeHtml(book.id)}"
                        >
                            Read book
                        </button>
                    </article>
                `
            )
            .join("");

        container
            .querySelectorAll("[data-open-library-book]")
            .forEach((button) => {
                button.addEventListener("click", () => {
                    openProtectedLibraryBook(button.dataset.openLibraryBook);
                });
            });
    }

    async function openProtectedLibraryBook(bookId) {
        if (!state.userSession.authenticated) {
            showToast("Sign in before opening this book.", "warning");
            return;
        }

        try {
            const response = await fetch(
                `/api/library/${encodeURIComponent(bookId)}/access`,
                {
                    method: "GET",
                    credentials: "include",
                    headers: {
                        Accept: "application/json"
                    }
                }
            );

            if (!response.ok) {
                throw new Error("The server did not authorise access.");
            }

            const data = await response.json();

            if (!data.readerUrl) {
                throw new Error("No secure reader address was supplied.");
            }

            window.location.assign(data.readerUrl);
        } catch (error) {
            console.error(error);
            showToast(
                "The protected reader requires a connected server and a verified purchase.",
                "error",
                5500
            );
        }
    }

    function initialiseCheckout() {
        document
            .querySelectorAll("[data-checkout-button]")
            .forEach((button) => {
                button.addEventListener("click", beginCheckout);
            });

        const paymentForm = document.querySelector(
            "#payment-form, [data-payment-form]"
        );

        if (paymentForm) {
            initialiseStripeElements(paymentForm);
        }
    }

    async function beginCheckout(event) {
        event.preventDefault();

        if (state.basket.length === 0) {
            showToast("Your basket is empty.", "warning");
            return;
        }

        const button = event.currentTarget;
        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Preparing secure checkout…";

        try {
            const response = await fetch("/api/checkout/session", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                body: JSON.stringify({
                    items: state.basket.map((item) => ({
                        bookId: item.id,
                        format: item.format,
                        quantity: item.quantity
                    }))
                })
            });

            if (!response.ok) {
                throw new Error("Unable to create a checkout session.");
            }

            const data = await response.json();

            if (data.checkoutUrl) {
                window.location.assign(data.checkoutUrl);
                return;
            }

            if (data.sessionId && window.Stripe && data.publishableKey) {
                const stripe = window.Stripe(data.publishableKey);
                const result = await stripe.redirectToCheckout({
                    sessionId: data.sessionId
                });

                if (result.error) {
                    throw result.error;
                }

                return;
            }

            throw new Error("The checkout response was incomplete.");
        } catch (error) {
            console.error(error);
            showToast(
                "Secure checkout needs the Stripe server endpoint at /api/checkout/session.",
                "error",
                6000
            );
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    async function initialiseStripeElements(form) {
        if (!window.Stripe) {
            form.addEventListener("submit", (event) => {
                event.preventDefault();
                showToast(
                    "Load Stripe.js and connect the payment-intent server endpoint before accepting payment.",
                    "warning",
                    6000
                );
            });
            return;
        }

        const publishableKey = form.dataset.stripePublishableKey;

        if (!publishableKey) {
            return;
        }

        try {
            const response = await fetch("/api/checkout/payment-intent", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    items: state.basket.map((item) => ({
                        bookId: item.id,
                        format: item.format,
                        quantity: item.quantity
                    }))
                })
            });

            if (!response.ok) {
                throw new Error("Unable to initialise payment.");
            }

            const { clientSecret } = await response.json();
            const stripe = window.Stripe(publishableKey);
            const elements = stripe.elements({ clientSecret });
            const paymentElement = elements.create("payment");

            paymentElement.mount(
                form.querySelector("[data-payment-element]")
            );

            form.addEventListener("submit", async (event) => {
                event.preventDefault();

                const submitButton = form.querySelector(
                    "button[type='submit']"
                );

                submitButton.disabled = true;

                const result = await stripe.confirmPayment({
                    elements,
                    confirmParams: {
                        return_url:
                            form.dataset.returnUrl ||
                            `${window.location.origin}/checkout-success.html`
                    }
                });

                if (result.error) {
                    showToast(
                        result.error.message || "Payment was not completed.",
                        "error"
                    );
                    submitButton.disabled = false;
                }
            });
        } catch (error) {
            console.error(error);
            showToast(
                "Payment Elements could not connect to the server.",
                "error"
            );
        }
    }

    function initialiseReaderPreferenceControls() {
        const preferences = readStorage(
            STORAGE_KEYS.readerPreferences,
            DEFAULT_READER_PREFERENCES
        );

        document
            .querySelectorAll("[data-global-font-size]")
            .forEach((input) => {
                input.value = String(preferences.fontSize);
                input.addEventListener("input", () => {
                    preferences.fontSize = Number(input.value);
                    applyGlobalReadingPreferences(preferences);
                });
            });

        document
            .querySelectorAll("[data-global-line-height]")
            .forEach((input) => {
                input.value = String(preferences.lineHeight);
                input.addEventListener("input", () => {
                    preferences.lineHeight = Number(input.value);
                    applyGlobalReadingPreferences(preferences);
                });
            });

        document
            .querySelectorAll("[data-global-font-family]")
            .forEach((select) => {
                select.value = preferences.fontFamily;
                select.addEventListener("change", () => {
                    preferences.fontFamily = select.value;
                    applyGlobalReadingPreferences(preferences);
                });
            });

        applyGlobalReadingPreferences(preferences);
    }

    function applyGlobalReadingPreferences(preferences) {
        document.documentElement.style.setProperty(
            "--reader-font-size",
            `${preferences.fontSize}px`
        );
        document.documentElement.style.setProperty(
            "--reader-line-height",
            String(preferences.lineHeight)
        );
        document.documentElement.dataset.readerFont = preferences.fontFamily;
        writeStorage(STORAGE_KEYS.readerPreferences, preferences);
    }

    function initialiseGeneralInteractions() {
        document
            .querySelectorAll("[data-current-year], #current-year")
            .forEach((element) => {
                element.textContent = String(new Date().getFullYear());
            });

        document.addEventListener("keydown", (event) => {
            const target = event.target;
            const typing =
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target?.isContentEditable;

            if (!typing && event.key.toLowerCase() === "i") {
                openQuickIdeaDrawer();
            }

            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
                if (state.editor) {
                    event.preventDefault();
                    saveManuscriptLocally(true);
                    createManuscriptVersion("Keyboard save");
                }
            }
        });
    }

    function injectRequiredUtilityStyles() {
        if (document.querySelector("#book-platform-script-styles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "book-platform-script-styles";
        style.textContent = `
            .toast-region {
                position: fixed;
                z-index: 10000;
                right: 1rem;
                bottom: 1rem;
                display: grid;
                width: min(26rem, calc(100vw - 2rem));
                gap: .75rem;
                pointer-events: none;
            }

            .toast {
                display: grid;
                grid-template-columns: auto minmax(0, 1fr) auto;
                align-items: center;
                gap: .75rem;
                padding: 1rem;
                border: 1px solid #d6d3d1;
                border-radius: .75rem;
                background: #fff;
                color: #1c1917;
                box-shadow: 0 20px 25px -5px rgba(0, 0, 0, .18);
                opacity: 0;
                transform: translateY(1rem);
                transition: opacity .2s ease, transform .2s ease;
                pointer-events: auto;
            }

            .toast--visible {
                opacity: 1;
                transform: translateY(0);
            }

            .toast--leaving {
                opacity: 0;
                transform: translateY(.5rem);
            }

            .toast--success > i {
                color: #047857;
            }

            .toast--error > i {
                color: #b91c1c;
            }

            .toast--warning > i {
                color: #b45309;
            }

            .toast--info > i {
                color: #1d4ed8;
            }

            .toast__close {
                border: 0;
                background: transparent;
                color: inherit;
                cursor: pointer;
            }

            .overlay-open {
                overflow: hidden;
            }

            .overlay-shell {
                position: fixed;
                z-index: 9999;
                inset: 0;
                visibility: hidden;
            }

            .overlay-shell--open {
                visibility: visible;
            }

            .overlay-shell__backdrop {
                position: absolute;
                inset: 0;
                background: rgba(12, 10, 9, .66);
                opacity: 0;
                transition: opacity .2s ease;
            }

            .overlay-shell--open .overlay-shell__backdrop {
                opacity: 1;
            }

            .overlay-shell__panel {
                position: absolute;
                display: flex;
                max-height: calc(100vh - 2rem);
                flex-direction: column;
                overflow: hidden;
                border: 1px solid #e7e5e4;
                border-radius: 1rem;
                background: #fff;
                color: #1c1917;
                box-shadow: 0 30px 60px -15px rgba(0, 0, 0, .45);
                opacity: 0;
                transition: opacity .2s ease, transform .2s ease;
            }

            .modal-shell .overlay-shell__panel {
                top: 50%;
                left: 50%;
                width: min(40rem, calc(100vw - 2rem));
                transform: translate(-50%, calc(-50% + 1rem));
            }

            .modal-shell .overlay-shell__panel--wide {
                width: min(70rem, calc(100vw - 2rem));
            }

            .modal-shell .overlay-shell__panel--reader {
                width: min(64rem, calc(100vw - 2rem));
                height: min(52rem, calc(100vh - 2rem));
            }

            .drawer-shell .overlay-shell__panel {
                top: 0;
                right: 0;
                bottom: 0;
                width: min(32rem, 100vw);
                max-height: none;
                border-radius: 1rem 0 0 1rem;
                transform: translateX(100%);
            }

            .modal-shell.overlay-shell--open .overlay-shell__panel {
                opacity: 1;
                transform: translate(-50%, -50%);
            }

            .drawer-shell.overlay-shell--open .overlay-shell__panel {
                opacity: 1;
                transform: translateX(0);
            }

            .overlay-shell__header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 1rem;
                padding: 1rem 1.25rem;
                border-bottom: 1px solid #e7e5e4;
            }

            .overlay-shell__header h2 {
                margin: 0;
                font-size: 1.25rem;
            }

            .overlay-shell__close {
                display: inline-grid;
                width: 2.5rem;
                height: 2.5rem;
                place-items: center;
                border: 0;
                border-radius: .5rem;
                background: transparent;
                cursor: pointer;
            }

            .overlay-shell__close:hover {
                background: #f5f5f4;
            }

            .overlay-shell__body {
                overflow: auto;
                padding: 1.25rem;
            }

            .stack-form {
                display: grid;
                gap: 1.25rem;
            }

            .form-field {
                display: grid;
                gap: .5rem;
            }

            .form-field label,
            .form-field legend {
                font-weight: 700;
            }

            .form-field small {
                color: #78716c;
            }

            .form-actions,
            .inline-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: flex-end;
                gap: .75rem;
            }

            .checkbox-row {
                display: flex;
                align-items: center;
                gap: .75rem;
                font-weight: 400 !important;
            }

            .checkbox-row input {
                width: auto;
            }

            .danger-button {
                margin-right: auto;
                border: 1px solid #dc2626;
                border-radius: .5rem;
                background: #fff;
                padding: .7rem 1rem;
                color: #b91c1c;
                cursor: pointer;
            }

            .tag-filter,
            .idea-tag {
                display: inline-flex;
                border: 1px solid #d6d3d1;
                border-radius: 999px;
                background: #fff;
                padding: .35rem .7rem;
                color: #57534e;
                font-size: .8rem;
            }

            .tag-filter {
                cursor: pointer;
            }

            .tag-filter--active {
                border-color: #7e4935;
                background: #7e4935;
                color: #fff;
            }

            .idea-card {
                display: grid;
                gap: .75rem;
                padding: 1rem;
                border: 1px solid #e7e5e4;
                border-radius: .75rem;
                background: #fff;
                box-shadow: 0 1px 2px rgba(0, 0, 0, .06);
                cursor: grab;
            }

            .idea-card.is-dragging {
                opacity: .45;
            }

            .idea-card__heading,
            .idea-card__footer,
            .idea-card__actions,
            .idea-card__tags {
                display: flex;
                align-items: center;
                gap: .5rem;
            }

            .idea-card__heading,
            .idea-card__footer {
                justify-content: space-between;
            }

            .idea-card__tags {
                flex-wrap: wrap;
            }

            .idea-card__actions button,
            .world-record-card button,
            .version-card button {
                border: 0;
                background: transparent;
                color: #7e4935;
                font-weight: 700;
                cursor: pointer;
            }

            [data-idea-stage].is-drag-over,
            .chapter-item.is-drag-over,
            [data-material-drop-zone].is-drag-over {
                outline: 3px dashed #aa794d;
                outline-offset: -4px;
                background: #faf7f2;
            }

            .typewriter-mode {
                min-height: 70vh;
                padding-block: 35vh;
            }

            .focus-line {
                border-radius: .25rem;
                background: rgba(170, 121, 77, .12);
            }

            [data-editor-theme="dark"] {
                background: #1c1917;
                color: #f5f5f4;
            }

            [data-editor-theme="sepia"] {
                background: #f3ece2;
                color: #3f2e24;
            }

            .material-card {
                display: grid;
                grid-template-columns: 7rem minmax(0, 1fr);
                gap: 1rem;
                overflow: hidden;
                border: 1px solid #e7e5e4;
                border-radius: .75rem;
                background: #fff;
            }

            .material-card__preview {
                display: grid;
                min-height: 7rem;
                place-items: center;
                overflow: hidden;
                background: #f5f5f4;
            }

            .material-card__preview img,
            .material-card__preview object {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }

            .material-card__details {
                padding: 1rem 1rem 1rem 0;
            }

            .chapter-item,
            .version-card,
            .world-record-card,
            .basket-item {
                display: flex;
                align-items: center;
                gap: 1rem;
                padding: 1rem;
                border: 1px solid #e7e5e4;
                border-radius: .75rem;
                background: #fff;
            }

            .chapter-item h3,
            .basket-item__details,
            .version-card > div:first-child,
            .world-record-card > div:first-child {
                min-width: 0;
                flex: 1;
            }

            .chapter-item__handle {
                cursor: grab;
            }

            .diff-viewer {
                white-space: pre-wrap;
                font-family: Georgia, serif;
                font-size: 1.05rem;
                line-height: 1.8;
            }

            .diff-viewer ins {
                background: #d1fae5;
                color: #065f46;
                text-decoration: none;
            }

            .diff-viewer del {
                background: #fee2e2;
                color: #991b1b;
            }

            .diff-legend {
                display: flex;
                gap: 1rem;
                margin-bottom: 1rem;
            }

            .cover-preview--3d {
                transform: perspective(900px) rotateY(-20deg);
                transform-origin: center left;
                box-shadow: 18px 20px 25px rgba(0, 0, 0, .25);
            }

            .has-cover-image {
                background-image: var(--cover-image) !important;
                background-position: center;
                background-size: cover;
            }

            .format-toggle,
            .star-selector,
            .reader-toolbar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: .5rem;
            }

            .format-toggle button,
            .star-selector button,
            .reader-toolbar button {
                border: 1px solid #d6d3d1;
                border-radius: .5rem;
                background: #fff;
                padding: .5rem .75rem;
                cursor: pointer;
            }

            .format-toggle button.is-active {
                border-color: #7e4935;
                background: #7e4935;
                color: #fff;
            }

            .star-selector button {
                border: 0;
                padding: .25rem;
                color: #a8a29e;
                font-size: 1.75rem;
            }

            .star-selector button.is-active,
            .review-card__stars {
                color: #f59e0b;
            }

            .reader-toolbar {
                position: sticky;
                z-index: 2;
                top: -1.25rem;
                margin: -1.25rem -1.25rem 1.5rem;
                padding: 1rem 1.25rem;
                border-bottom: 1px solid #e7e5e4;
                background: #fff;
            }

            .sample-reader {
                max-width: 46rem;
                margin-inline: auto;
                font-size: var(--reader-font-size, 18px);
                line-height: var(--reader-line-height, 1.75);
            }

            .sample-reader[data-font-family="serif"] {
                font-family: Georgia, serif;
            }

            .sample-reader[data-font-family="sans-serif"] {
                font-family: Arial, sans-serif;
            }

            .sample-reader[data-reader-theme="sepia"] {
                border-radius: .75rem;
                background: #f3e7d3;
                color: #402f24;
                padding: 2rem;
            }

            .sample-reader[data-reader-theme="dark"] {
                border-radius: .75rem;
                background: #1c1917;
                color: #f5f5f4;
                padding: 2rem;
            }

            .basket-item__cover {
                display: grid;
                width: 4rem;
                height: 5.5rem;
                flex: 0 0 auto;
                place-items: center;
                overflow: hidden;
                border-radius: .25rem;
                background: #693d30;
                color: #fff;
            }

            .basket-item__cover img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }

            .basket-item__quantity {
                display: flex;
                align-items: center;
                gap: .5rem;
            }

            .basket-item__quantity button {
                display: grid;
                width: 2rem;
                height: 2rem;
                place-items: center;
                border: 1px solid #d6d3d1;
                border-radius: .35rem;
                background: #fff;
                cursor: pointer;
            }

            html[data-theme="dark"] .toast,
            html[data-theme="dark"] .overlay-shell__panel,
            html[data-theme="dark"] .idea-card,
            html[data-theme="dark"] .material-card,
            html[data-theme="dark"] .chapter-item,
            html[data-theme="dark"] .version-card,
            html[data-theme="dark"] .world-record-card,
            html[data-theme="dark"] .basket-item,
            html[data-theme="dark"] .reader-toolbar {
                border-color: #44403c;
                background: #1c1917;
                color: #f5f5f4;
            }

            html[data-theme="dark"] body {
                background: #0c0a09;
                color: #f5f5f4;
            }

            html[data-theme="dark"] .site-header {
                border-color: #292524;
                background: rgba(12, 10, 9, .94);
            }

            html[data-theme="dark"] .site-header a[aria-label="Book Platform home"] > span:last-child > span:first-child,
            html[data-theme="dark"] h1,
            html[data-theme="dark"] h2,
            html[data-theme="dark"] h3,
            html[data-theme="dark"] h4,
            html[data-theme="dark"] h5,
            html[data-theme="dark"] h6 {
                color: #fafaf9;
            }

            @media (max-width: 40rem) {
                .drawer-shell .overlay-shell__panel {
                    width: 100%;
                    border-radius: 0;
                }

                .basket-item {
                    display: grid;
                    grid-template-columns: 4rem minmax(0, 1fr) auto;
                }

                .basket-item__quantity,
                .basket-item > strong {
                    grid-column: 2;
                }
            }

            @media (prefers-reduced-motion: reduce) {
                .toast,
                .overlay-shell__panel,
                .overlay-shell__backdrop {
                    transition: none;
                }
            }
        `;

        document.head.append(style);
    }

    function initialiseApplication() {
        injectRequiredUtilityStyles();
        loadState();
        cacheDom();

        initialiseGeneralInteractions();
        initialiseMobileNavigation();
        initialiseTheme();
        initialiseIdeaCapture();
        initialiseIdeaKanban();
        initialiseEditor();
        initialiseWorldBuildingManager();
        initialiseMaterialLocker();
        initialiseChapterManager();
        initialisePublishingReadiness();
        initialiseCoverPreviewControls();
        initialiseStoreSearch();
        initialiseFormatToggles();
        initialiseSampleReader();
        initialiseBasketButtons();
        initialiseReviews();
        initialiseAuthenticationState();
        initialiseDigitalLibrary();
        initialiseCheckout();
        initialiseReaderPreferenceControls();

        renderIdeaVault();
        renderProjects();
        renderVersionHistory();
        renderPublishedBooks();
        renderBasket();
        updateBasketBadges();
        updateCoverPreviewText();
        calculateRoyalties();

        document.dispatchEvent(
            new CustomEvent("bookplatform:ready", {
                detail: {
                    version: "1.0.0"
                }
            })
        );
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialiseApplication);
    } else {
        initialiseApplication();
    }
})();