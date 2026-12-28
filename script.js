
// =====================================
// STUDYHUB - DIGITAL NOTES ORGANIZER
// =====================================

// IndexedDB database
const request = indexedDB.open("StudyHubDB", 1);

let db;
let notes = [];
let currentPage = "dashboard";
let currentPDFUrl = null;

// Create database
request.onupgradeneeded = function(event) {
    db = event.target.result;

    if (!db.objectStoreNames.contains("notes")) {
        db.createObjectStore("notes", {
            keyPath: "id",
            autoIncrement: true
        });
    }
};

request.onsuccess = function(event) {
    db = event.target.result;
    loadNotes();
};

request.onerror = function() {
    alert("Database could not be opened!");
};

// =====================================
// DATABASE FUNCTIONS
// =====================================

function getAllNotes() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("notes", "readonly");
        const store = transaction.objectStore("notes");
        const req = store.getAll();

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function saveNote(note) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("notes", "readwrite");
        const store = transaction.objectStore("notes");
        const req = store.add(note);

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function updateNote(note) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("notes", "readwrite");
        const req = transaction.objectStore("notes").put(note);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

function deleteNoteFromDB(id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("notes", "readwrite");
        const req = transaction.objectStore("notes").delete(id);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

// =====================================
// LOAD NOTES
// =====================================

async function loadNotes() {
    try {
        notes = await getAllNotes();
        renderNotes();
        updateDashboard();
    } catch (error) {
        alert("Unable to load notes.");
        console.error(error);
    }
}

// =====================================
// UPLOAD FORM
// =====================================

const uploadBtn = document.getElementById("uploadBtn");
const uploadSection = document.getElementById("uploadSection");
const notesForm = document.getElementById("notesForm");

uploadBtn.addEventListener("click", () => {
    uploadSection.classList.toggle("hidden");
});

document.getElementById("cancelBtn").onclick = () => {
    uploadSection.classList.add("hidden");
    notesForm.reset();
};

notesForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const title = document.getElementById("noteTitle").value.trim();
    const subject = document.getElementById("noteSubject").value;
    const description =
        document.getElementById("noteDescription").value.trim();

    const file = document.getElementById("noteFile").files[0];

    if (!file) {
        alert("Please select a PDF file.");
        return;
    }

    if (file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")) {
        alert("Only PDF files are allowed.");
        return;
    }

    if (file.size > 20 * 1024 * 1024) {
        alert("Please upload a PDF below 20 MB.");
        return;
    }

    const newNote = {
        title: title,
        subject: subject,
        description: description,
        file: file,
        bookmarked: false,
        date: new Date().toLocaleDateString()
    };

    try {
        await saveNote(newNote);

        alert("Study material uploaded successfully!");

        notesForm.reset();
        uploadSection.classList.add("hidden");

        await loadNotes();

    } catch (error) {
        alert("Upload failed. Please try again.");
        console.error(error);
    }
});

// =====================================
// DISPLAY NOTES
// =====================================

const notesContainer = document.getElementById("notesContainer");

function renderNotes() {

    const search =
        document.getElementById("searchInput").value.toLowerCase();

    const subject =
        document.getElementById("subjectFilter").value;

    let filteredNotes = notes.filter(note => {

        const matchesSearch =
            note.title.toLowerCase().includes(search) ||
            note.subject.toLowerCase().includes(search) ||
            note.description.toLowerCase().includes(search);

        const matchesSubject =
            subject === "All" || note.subject === subject;

        const matchesPage =
            currentPage !== "bookmarks" || note.bookmarked;

        return matchesSearch && matchesSubject && matchesPage;
    });

    if (currentPage === "subjects") {
        filteredNotes = filteredNotes.filter(note =>
            note.subject.toLowerCase().includes(search)
        );
    }

    notesContainer.innerHTML = "";

    document.getElementById("resultCount").textContent =
        filteredNotes.length + " materials";

    document.getElementById("emptyMessage").style.display =
        filteredNotes.length === 0 ? "block" : "none";

    filteredNotes.forEach(note => {

        const card = document.createElement("div");
        card.className = "note-card";

        const icon = document.createElement("div");
        icon.className = "note-icon";
        icon.textContent = "📄";

        const title = document.createElement("h3");
        title.textContent = note.title;

        const desc = document.createElement("p");
        desc.textContent = note.description || "No description added.";

        const tag = document.createElement("span");
        tag.className = "subject-tag";
        tag.textContent = note.subject;

        const date = document.createElement("p");
        date.textContent = "Uploaded: " + note.date;

        const actions = document.createElement("div");
        actions.className = "card-actions";

        const viewButton = document.createElement("button");
        viewButton.className = "view-btn";
        viewButton.textContent = "View PDF";
        viewButton.onclick = () => openPDF(note.id);

        const bookmarkButton = document.createElement("button");
        bookmarkButton.className = "bookmark-btn";
        bookmarkButton.textContent =
            note.bookmarked ? "★ Saved" : "☆ Bookmark";

        bookmarkButton.onclick = () => toggleBookmark(note);

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete";
        deleteButton.onclick = () => deleteNote(note.id);

        actions.append(viewButton, bookmarkButton, deleteButton);

        card.append(icon, title, desc, tag, date, actions);

        notesContainer.appendChild(card);
    });
}

// =====================================
// SEARCH AND FILTER
// =====================================

document.getElementById("searchInput").addEventListener(
    "input", renderNotes
);

document.getElementById("subjectFilter").addEventListener(
    "change", renderNotes
);

// =====================================
// BOOKMARK
// =====================================

async function toggleBookmark(note) {

    note.bookmarked = !note.bookmarked;

    await updateNote(note);
    await loadNotes();
}

// =====================================
// DELETE NOTES
// =====================================

async function deleteNote(id) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this note?"
    );

    if (!confirmDelete) return;

    await deleteNoteFromDB(id);

    alert("Note deleted successfully!");

    await loadNotes();
}

// =====================================
// PDF PREVIEW
// =====================================

async function openPDF(id) {

    const note = notes.find(item => item.id === id);

    if (!note || !note.file) {
        alert("PDF file not found.");
        return;
    }

    if (currentPDFUrl) {
        URL.revokeObjectURL(currentPDFUrl);
    }

    currentPDFUrl = URL.createObjectURL(note.file);

    document.getElementById("pdfTitle").textContent = note.title;

    document.getElementById("pdfFrame").src = currentPDFUrl;

    document.getElementById("pdfModal").style.display = "block";
}

function closePDF() {

    document.getElementById("pdfModal").style.display = "none";

    document.getElementById("pdfFrame").src = "about:blank";

    if (currentPDFUrl) {
        URL.revokeObjectURL(currentPDFUrl);
        currentPDFUrl = null;
    }
}

document.getElementById("closeModal").onclick = closePDF;

// =====================================
// DASHBOARD STATISTICS
// =====================================

function updateDashboard() {

    document.getElementById("totalNotes").textContent =
        notes.length;

    const subjects = [...new Set(
        notes.map(note => note.subject)
    )];

    document.getElementById("totalSubjects").textContent =
        subjects.length;

    document.getElementById("totalBookmarks").textContent =
        notes.filter(note => note.bookmarked).length;
}

// =====================================
// PAGE NAVIGATION
// =====================================

const navigationLinks = document.querySelectorAll(
    ".sidebar nav a"
);

navigationLinks.forEach(link => {

    link.addEventListener("click", function(event) {

        event.preventDefault();

        currentPage = this.dataset.page;

        navigationLinks.forEach(item =>
            item.classList.remove("active")
        );

        this.classList.add("active");

        const titles = {
            dashboard: "Dashboard",
            library: "My Study Library",
            bookmarks: "Bookmarked Notes",
            subjects: "Subject Materials"
        };

        document.getElementById("pageTitle").textContent =
            titles[currentPage];

        document.getElementById("sectionTitle").textContent =
            currentPage === "bookmarks"
                ? "Important Notes"
                : currentPage === "subjects"
                ? "Subject Materials"
                : "Study Materials";

        uploadSection.classList.add("hidden");

        renderNotes();
    });
});

// =====================================
// DARK MODE
// =====================================

const themeBtn = document.getElementById("themeBtn");

if (localStorage.getItem("studyhubTheme") === "dark") {
    document.body.classList.add("dark");
    themeBtn.textContent = "☀️ Light Mode";
}

themeBtn.onclick = () => {

    document.body.classList.toggle("dark");

    const darkMode = document.body.classList.contains("dark");

    themeBtn.textContent =
        darkMode ? "☀️ Light Mode" : "🌙 Dark Mode";

    localStorage.setItem(
        "studyhubTheme",
        darkMode ? "dark" : "light"
    );
};
