// Configuration
const API_BASE_URL = 'http://localhost:8000';
const API_ENDPOINTS = {
    uploadPdf: `${API_BASE_URL}/upload-pdf`,
    query: `${API_BASE_URL}/query`,
    chat: `${API_BASE_URL}/chat`,
};

// State Management
let uploadedFileName = null;
let isLoading = false;
let currentCollectionName = 'sample';

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const pdfInput = document.getElementById('pdfInput');
const uploadStatus = document.getElementById('uploadStatus');
const queryInput = document.getElementById('queryInput');
const sendBtn = document.getElementById('sendBtn');
const messagesContainer = document.getElementById('messagesContainer');
const loadingModal = document.getElementById('loadingModal');
const loadingText = document.getElementById('loadingText');
const errorToast = document.getElementById('errorToast');
const chunkSizeInput = document.getElementById('chunkSize');
const chunkOverlapInput = document.getElementById('chunkOverlap');
const topKInput = document.getElementById('topK');

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    checkBackendConnection();
});

function setupEventListeners() {
    uploadArea.addEventListener('click', () => pdfInput.click());
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);

    pdfInput.addEventListener('change', handleFileSelect);

    queryInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !isLoading) {
            sendQuery();
        }
    });

    sendBtn.addEventListener('click', sendQuery);
}

function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        if (file.type === 'application/pdf') {
            uploadPdf(file);
        } else {
            showError('Please drop a PDF file');
        }
    }
}

function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        uploadPdf(files[0]);
    }
}

async function uploadPdf(file) {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
        showError('Please select a PDF file');
        return;
    }

    const maxSize = 50 * 1024 * 1024; 
    if (file.size > maxSize) {
        showError('File size exceeds 50MB limit');
        return;
    }

    setLoading(true, 'Uploading and processing PDF...');
    uploadStatus.textContent = '';

    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('chunk_size', chunkSizeInput.value);
        formData.append('chunk_overlap', chunkOverlapInput.value);

        const response = await fetch(API_ENDPOINTS.uploadPdf, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            throw new Error(`Upload failed: ${response.status}`);
        }

        const data = await response.json();

        if (data.status === 'success') {
            uploadedFileName = data.filename;
            uploadStatus.className = 'upload-status success';
            uploadStatus.textContent = `${data.filename}\n${data.chunks_created} chunks created`;
            
            addMessage('bot', `📄 Great! I've processed "${data.filename}" with ${data.chunks_created} chunks. Feel free to ask me questions about this document!`);
            
            showToast(`Successfully uploaded and processed "${data.filename}"!`, 'success');
        }
    } catch (error) {
        console.error('Upload error:', error);
        uploadStatus.className = 'upload-status error';
        uploadStatus.textContent = ` Upload failed: ${error.message}`;
        showError(`Upload failed: ${error.message}`);
    } finally {
        setLoading(false);
    }
}

async function sendQuery() {
    const query = queryInput.value.trim();

    if (!query) {
        showError('Please enter a question');
        return;
    }

    if (!uploadedFileName) {
        showError('Please upload a PDF file first');
        return;
    }

    addMessage('user', query);
    queryInput.value = '';
    sendBtn.disabled = true;

    setLoading(true, 'Processing your question...');

    try {
        const response = await fetch(
            `${API_ENDPOINTS.chat}?query=${encodeURIComponent(query)}&collection_name=${currentCollectionName}&top_k=${topKInput.value}`,
            {
                method: 'POST',
            }
        );

        if (!response.ok) {
            throw new Error(`Query failed: ${response.status}`);
        }

        const data = await response.json();

        if (data.status === 'success') {
            addMessage('bot', data.response);
        } else {
            showError('Unexpected response format');
        }
    } catch (error) {
        console.error('Query error:', error);
        addMessage('bot', `Error: ${error.message}. Please try again.`);
        showError(`Query failed: ${error.message}`);
    } finally {
        setLoading(false);
        sendBtn.disabled = false;
        queryInput.focus();
    }
}

function addMessage(sender, text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender === 'user' ? 'user-message' : 'bot-message'}`;

    const avatar = sender === 'user' ? '👤' : '🤖';
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const formattedText = formatMessageText(text);
    const p = document.createElement('p');
    p.innerHTML = formattedText;

    contentDiv.appendChild(p);

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    avatarDiv.textContent = avatar;

    if (sender === 'user') {
        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(avatarDiv);
    } else {
        messageDiv.appendChild(avatarDiv);
        messageDiv.appendChild(contentDiv);
    }

    messagesContainer.appendChild(messageDiv);

    setTimeout(() => {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }, 0);
}

function formatMessageText(text) {
    let formatted = escapeHtml(text);

    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');

    formatted = formatted.replace(/\n/g, '<br>');

    formatted = formatted.replace(
        /\[([^\]]+)\]\(([^)]+)\)/g,
        '<a href="$2" target="_blank" style="color: var(--primary-light); text-decoration: underline;">$1</a>'
    );

    return formatted;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function setLoading(loading, message = '') {
    isLoading = loading;
    loadingModal.classList.toggle('active', loading);
    if (message) {
        loadingText.textContent = message;
    }
    sendBtn.disabled = loading;
    queryInput.disabled = loading;
}

function showError(message) {
    errorToast.textContent = `${message}`;
    errorToast.className = 'toast show';
    setTimeout(() => {
        errorToast.classList.remove('show');
    }, 5000);
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast show ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

async function checkBackendConnection() {
    try {
        const response = await fetch(`${API_BASE_URL}/`);
        if (response.ok) {
            const data = await response.json();
            console.log('Backend connected:', data);
            addMessage('bot', ' Backend connected! You can now upload documents and ask questions.');
        }
    } catch (error) {
        console.error('Backend connection failed:', error);
        addMessage('bot', 'Cannot reach the backend server. Make sure it\'s running on http://localhost:8000');
        showError('Backend server is not running. Please start the FastAPI server.');
    }
}

function formatTimestamp() {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
    });
}
