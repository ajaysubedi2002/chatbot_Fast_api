const API_BASE_URL = 'http://localhost:8000';
const API_ENDPOINTS = {
    uploadPdf: `${API_BASE_URL}/upload-pdf`,
    query: `${API_BASE_URL}/query`,
    chat: `${API_BASE_URL}/chat`,
    tts: `${API_BASE_URL}/text-to-speech`,
};
let currentAudio = null;
let isPlaying = false;

let uploadedFileName = sessionStorage.getItem('uploadedFileName') || null;
let isLoading = false;
let currentCollectionName = sessionStorage.getItem('collectionName') || 'sample';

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
const collectionNameDisplay = document.getElementById('collectionNameDisplay');

document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('submit', (e) => {
        e.preventDefault();
        return false;
    });
    
    setupEventListeners();
    checkBackendConnection();
    restoreUploadStatus();
});

function setupEventListeners() {
    uploadArea.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        pdfInput.click();
        return false;
    });
    
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);

    pdfInput.addEventListener('change', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleFileSelect(e);
        return false;
    });

    queryInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !isLoading) {
            e.preventDefault();
            e.stopPropagation();
            sendQuery();
            return false;
        }
    });

    sendBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        sendQuery();
        return false;
    });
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
    return false;
}

function handleFileSelect(e) {
    e.preventDefault();
    e.stopPropagation();
    const files = e.target.files;
    if (files.length > 0) {
        uploadPdf(files[0]);
    }
    e.target.value = '';
    return false;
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
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `Upload failed: ${response.status}`);
        }

        const data = await response.json();

        if (data.status === 'success') {
            uploadedFileName = data.filename;
            sessionStorage.setItem('uploadedFileName', data.filename);
            sessionStorage.setItem('chunksCreated', data.chunks_created);
            currentCollectionName = data.collection_name || currentCollectionName;
            sessionStorage.setItem('collectionName', currentCollectionName);
            updateCollectionDisplay(currentCollectionName);
            
            uploadStatus.className = 'upload-status success';
            uploadStatus.textContent = `${data.filename}\n${data.chunks_created} chunks created`;
            
            addMessage('bot', `Great! I've processed "${data.filename}" with ${data.chunks_created} chunks. Feel free to ask me questions about this document!`);
            
            showToast(`Successfully uploaded and processed "${data.filename}"!`, 'success');
        }
    } catch (error) {
        console.error('Upload error:', error);
        uploadStatus.className = 'upload-status error';
        uploadStatus.textContent = `✗ Upload failed: ${error.message}`;
        showError(`Upload failed: ${error.message}`);
    } finally {
        setLoading(false);
    }
}

function restoreUploadStatus() {
    const storedFileName = sessionStorage.getItem('uploadedFileName');
    const chunksCreated = sessionStorage.getItem('chunksCreated') || 'unknown';
    const storedCollection = sessionStorage.getItem('collectionName');

    if (storedFileName) {
        uploadedFileName = storedFileName;
        uploadStatus.className = 'upload-status success';
        uploadStatus.textContent = `${storedFileName}\n${chunksCreated} chunks created`;
        console.log('Restored upload status:', storedFileName);
    }

    if (storedCollection) {
        currentCollectionName = storedCollection;
    }

    updateCollectionDisplay(currentCollectionName);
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
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `Query failed: ${response.status}`);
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

    if (sender === 'bot') {
        const ttsButton = document.createElement('button');
        ttsButton.className = 'tts-button';
        ttsButton.innerHTML = `
            <svg class="speaker-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            </svg>
            <span class="tts-text">Listen</span>
        `;
        ttsButton.title = 'Listen to this message';
        ttsButton.onclick = () => playTextToSpeech(text, ttsButton);
        contentDiv.appendChild(ttsButton);
    }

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
            addMessage('bot', 'Backend connected! You can now upload documents and ask questions.');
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

async function playTextToSpeech(text, button) {
    try {
        if (currentAudio && isPlaying) {
            currentAudio.pause();
            currentAudio = null;
            isPlaying = false;
            resetAllTTSButtons();
            return;
        }

        button.classList.add('loading');
        button.querySelector('.tts-text').textContent = 'Loading...';

        const cleanText = cleanTextForTTS(text);

        const response = await fetch(
            `${API_ENDPOINTS.tts}?text=${encodeURIComponent(cleanText)}&voice=en-US-AriaNeural`,
            {
                method: 'POST',
            }
        );

        if (!response.ok) {
            throw new Error(`TTS failed: ${response.status}`);
        }
        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        currentAudio = new Audio(audioUrl);
        
        currentAudio.onplay = () => {
            isPlaying = true;
            button.classList.remove('loading');
            button.classList.add('playing');
            button.querySelector('.tts-text').textContent = 'Stop';
        };

        currentAudio.onended = () => {
            isPlaying = false;
            button.classList.remove('playing');
            button.querySelector('.tts-text').textContent = 'Listen';
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
        };

        currentAudio.onerror = () => {
            isPlaying = false;
            button.classList.remove('loading', 'playing');
            button.querySelector('.tts-text').textContent = 'Listen';
            showError('Error playing audio');
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
        };

        await currentAudio.play();

    } catch (error) {
        console.error('TTS error:', error);
        button.classList.remove('loading', 'playing');
        button.querySelector('.tts-text').textContent = 'Listen';
        showError(`Failed to generate speech: ${error.message}`);
        isPlaying = false;
        currentAudio = null;
    }
}

function cleanTextForTTS(text) {
    let cleaned = text.replace(/\*\*(.*?)\*\*/g, '$1'); 
    cleaned = cleaned.replace(/`([^`]+)`/g, '$1'); 
    cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); 
    
    cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}]/gu, ''); 
    cleaned = cleaned.replace(/[\u{1F300}-\u{1F5FF}]/gu, ''); 
    cleaned = cleaned.replace(/[\u{1F680}-\u{1F6FF}]/gu, ''); 
    cleaned = cleaned.replace(/[\u{2600}-\u{26FF}]/gu, ''); 
    cleaned = cleaned.replace(/[\u{2700}-\u{27BF}]/gu, ''); 
    cleaned = cleaned.replace(/[\u{1F900}-\u{1F9FF}]/gu, ''); 
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return cleaned;
}

function resetAllTTSButtons() {
    const allButtons = document.querySelectorAll('.tts-button');
    allButtons.forEach(btn => {
        btn.classList.remove('playing', 'loading');
        btn.querySelector('.tts-text').textContent = 'Listen';
    });
}

function updateCollectionDisplay(name) {
    if (!collectionNameDisplay) {
        return;
    }
    const displayName = name && name.trim() ? name : 'sample';
    collectionNameDisplay.textContent = displayName;
}