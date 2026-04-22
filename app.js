// DOM Elements
const noteForm = document.getElementById('note-form');
const noteTitle = document.getElementById('note-title');
const noteBody = document.getElementById('note-body');
const notesGrid = document.getElementById('notes-grid');
const themeToggle = document.getElementById('theme-toggle');
const loading = document.getElementById('loading');

// New Recycle Bin Elements
const binToggle = document.getElementById('bin-toggle');
const noteInputContainer = document.getElementById('note-input-container');
const viewTitle = document.getElementById('view-title');

// PIN Elements
const pinOverlay = document.getElementById('pin-overlay');
const pinTitle = document.getElementById('pin-title');
const pinSubtitle = document.getElementById('pin-subtitle');
const pinInputs = [
    document.getElementById('pin-1'),
    document.getElementById('pin-2'),
    document.getElementById('pin-3'),
    document.getElementById('pin-4')
];
const pinError = document.getElementById('pin-error');

// Modal Elements
const modalOverlay = document.getElementById('modal-overlay');
const editNoteForm = document.getElementById('edit-note-form');
const editNoteId = document.getElementById('edit-note-id');
const editNoteTitle = document.getElementById('edit-note-title');
const editNoteBody = document.getElementById('edit-note-body');
const btnDelete = document.getElementById('btn-delete');

const modalActionsActive = document.getElementById('modal-actions-active');
const modalActionsBin = document.getElementById('modal-actions-bin');
const btnRestore = document.getElementById('btn-restore');
const btnPermanentDelete = document.getElementById('btn-permanent-delete');

// API URL
const API_URL = 'http://localhost:3000/notes';
let localNotes = [];
let isBinMode = false;

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    themeToggle.textContent = savedTheme === 'dark' ? 'light_mode' : 'dark_mode';
}

themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    themeToggle.textContent = newTheme === 'dark' ? 'light_mode' : 'dark_mode';
});

initTheme();

// --- Recycle Bin Mode Toggle ---
binToggle.addEventListener('click', () => {
    isBinMode = !isBinMode;
    if (isBinMode) {
        binToggle.classList.add('active');
        noteInputContainer.classList.add('hidden');
        viewTitle.classList.remove('hidden');
        fetchDeletedNotes();
    } else {
        binToggle.classList.remove('active');
        noteInputContainer.classList.remove('hidden');
        viewTitle.classList.add('hidden');
        fetchNotes();
    }
});


// --- UI Expansion ---
noteBody.addEventListener('focus', () => {
    noteForm.classList.add('expanded');
});

// Auto-resize textarea
function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
}
noteBody.addEventListener('input', () => autoResize(noteBody));
editNoteBody.addEventListener('input', () => autoResize(editNoteBody));

document.addEventListener('click', (e) => {
    if (!noteForm.contains(e.target)) {
        closeForm();
    }
});

function closeForm() {
    if (noteForm.classList.contains('expanded')) {
        saveNote();
        noteForm.classList.remove('expanded');
        noteTitle.value = '';
        noteBody.value = '';
        noteBody.style.height = 'auto';
    }
}

noteForm.addEventListener('submit', (e) => {
    e.preventDefault();
    closeForm();
});

// --- Data Operations ---

async function saveNote() {
    const title = noteTitle.value.trim();
    const body = noteBody.value.trim();

    if (!title && !body) return;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, body })
        });
        const newNote = await response.json();
        localNotes.unshift(newNote);
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error saving note:', error);
        alert('Failed to save note to the database.');
    }
}

async function updateNote(id, title, body) {
    try {
        await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, body })
        });
        const index = localNotes.findIndex(n => n.id == id);
        if (index !== -1) {
            localNotes[index] = { ...localNotes[index], title, body };
            renderNotes(localNotes);
        }
    } catch (error) {
        console.error('Error updating note:', error);
    }
}

async function deleteNote(id) {
    try {
        await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        localNotes = localNotes.filter(n => n.id != id);
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error deleting note:', error);
    }
}

async function restoreNote(id) {
    try {
        await fetch(`${API_URL}/${id}/restore`, { method: 'PUT' });
        localNotes = localNotes.filter(n => n.id != id);
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error restoring note:', error);
    }
}

async function permanentlyDeleteNote(id) {
    try {
        await fetch(`${API_URL}/${id}/permanent`, { method: 'DELETE' });
        localNotes = localNotes.filter(n => n.id != id);
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error permanently deleting note:', error);
    }
}

// --- Realtime Updates & Rendering ---

function renderNotes(notesArray) {
    notesGrid.innerHTML = '';
    notesArray.forEach(note => {
        const titleText = note.title || "";
        const bodyText = note.body || "";

        const card = document.createElement('div');
        card.className = 'note-card';
        card.dataset.id = note.id;

        const titleEl = document.createElement('div');
        titleEl.className = 'note-card-title';
        titleEl.textContent = titleText;
        if (!titleText) titleEl.style.display = 'none';

        const bodyEl = document.createElement('div');
        bodyEl.className = 'note-card-body';
        bodyEl.textContent = bodyText;

        const overlay = document.createElement('div');
        overlay.className = 'note-card-overlay';
        overlay.addEventListener('click', () => openModal(note));

        card.appendChild(titleEl);
        card.appendChild(bodyEl);
        card.appendChild(overlay);

        notesGrid.appendChild(card);
    });
}

// Initialize fetching and rendering
async function fetchNotes() {
    if (loading) loading.classList.remove('hidden');
    try {
        const response = await fetch(API_URL);
        localNotes = await response.json();
        if (loading) loading.classList.add('hidden');
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error fetching notes:', error);
        if (loading) loading.classList.add('hidden');
        notesGrid.innerHTML = '<p style="color:red; text-align:center;">Failed to load notes from database. Is the server running?</p>';
    }
}

async function fetchDeletedNotes() {
    if (loading) loading.classList.remove('hidden');
    try {
        const response = await fetch(`${API_URL}/deleted`);
        localNotes = await response.json();
        if (loading) loading.classList.add('hidden');
        renderNotes(localNotes);
    } catch (error) {
        console.error('Error fetching deleted notes:', error);
        if (loading) loading.classList.add('hidden');
        notesGrid.innerHTML = '<p style="color:red; text-align:center;">Failed to load notes from database.</p>';
    }
}

// --- PIN Security Layer ---
const HARDCODED_PIN = '7679';

function initPinLayer() {
    if (sessionStorage.getItem('app-unlocked') === 'true') {
        unlockApp();
        return;
    }
    
    pinOverlay.classList.add('active');
    pinInputs[0].focus();

    pinInputs.forEach((input, index) => {
        input.addEventListener('input', (e) => {
            pinError.textContent = '';
            if (e.target.value.length === 1) {
                if (index < 3) {
                    pinInputs[index + 1].focus();
                } else {
                    processPin();
                }
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !e.target.value && index > 0) {
                pinInputs[index - 1].focus();
            }
        });
    });
}

function processPin() {
    const enteredPin = pinInputs.map(i => i.value).join('');
    
    if (enteredPin.length !== 4) return;

    if (enteredPin === HARDCODED_PIN) {
        sessionStorage.setItem('app-unlocked', 'true');
        unlockApp();
    } else {
        pinError.textContent = 'Incorrect PIN. Try again.';
        pinInputs.forEach(i => i.value = '');
        pinInputs[0].focus();
    }
}

function unlockApp() {
    pinOverlay.classList.remove('active');
    pinInputs.forEach(i => i.value = '');
    fetchNotes();
}

// Start App
initPinLayer();

// --- Modal Management ---

function openModal(note) {
    editNoteId.value = note.id;
    editNoteTitle.value = note.title || '';
    editNoteBody.value = note.body || '';
    
    if (isBinMode) {
        modalActionsActive.classList.add('hidden');
        modalActionsBin.classList.remove('hidden');
        editNoteTitle.readOnly = true;
        editNoteBody.readOnly = true;
    } else {
        modalActionsActive.classList.remove('hidden');
        modalActionsBin.classList.add('hidden');
        editNoteTitle.readOnly = false;
        editNoteBody.readOnly = false;
    }
    
    modalOverlay.classList.add('active');
    autoResize(editNoteBody);
}

function closeModal() {
    if (isBinMode) {
        modalOverlay.classList.remove('active');
        return; // No saves on close in bin mode
    }

    const id = editNoteId.value;
    const title = editNoteTitle.value.trim();
    const body = editNoteBody.value.trim();

    if (title || body) {
        updateNote(id, title, body);
    } else {
        deleteNote(id);
    }

    modalOverlay.classList.remove('active');
}

editNoteForm.addEventListener('submit', (e) => {
    e.preventDefault();
    closeModal();
});

modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
        closeModal();
    }
});

btnDelete.addEventListener('click', () => {
    deleteNote(editNoteId.value);
    modalOverlay.classList.remove('active');
});

btnRestore.addEventListener('click', () => {
    restoreNote(editNoteId.value);
    modalOverlay.classList.remove('active');
});

btnPermanentDelete.addEventListener('click', () => {
    if (confirm("Are you sure you want to permanently delete this note?")) {
        permanentlyDeleteNote(editNoteId.value);
        modalOverlay.classList.remove('active');
    }
});
