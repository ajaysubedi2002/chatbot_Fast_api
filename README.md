# RAG Chatbot - Document Q&A System

A full-stack Retrieval-Augmented Generation (RAG) chatbot application that allows users to upload PDF documents and ask questions about their content. The system uses FastAPI for the backend, a modern web interface for the frontend, and leverages vector databases for efficient document retrieval.

## 🎯 Features

- **PDF Upload & Processing**: Upload PDF documents that are automatically processed and chunked
- **Vector Database Storage**: Uses Chroma DB to store document embeddings for efficient retrieval
- **AI-Powered Responses**: Integrates with Google Generative AI (Gemini) for intelligent question answering
- **Customizable Settings**: Adjust chunk size, overlap, and retrieval parameters
- **REST API**: FastAPI backend with comprehensive endpoints
- **Modern Web Interface**: Clean and intuitive frontend for document interaction
- **CORS Support**: Cross-origin resource sharing enabled for frontend-backend communication

## 🏗️ Project Structure

```
Chat_bot/
├── Backend/
│   ├── main.py                    # FastAPI application and endpoints
│   ├── utli/
│   │   └── helper_functions.py    # Core RAG functions
│   └── __init__.py
├── Frontend/
│   ├── index.html                 # Main HTML interface
│   ├── script.js                  # Frontend JavaScript logic
│   └── styles.css                 # Styling
├── chroma_db/                     # Vector database storage
├── env/                           # Python virtual environment
├── requirements.txt               # Python dependencies
└── README.md                      # This file
```

## 📋 Requirements

- Python 3.13+
- FastAPI 0.128.0+
- LangChain ecosystem
- Chroma DB 1.4.1+
- Google Generative AI API key
- Modern web browser

## 🚀 Installation & Setup

### 1. Clone or Extract the Project
```bash
cd Chat_bot
```

### 2. Create and Activate Virtual Environment
```bash
# Windows
python -m venv env
.\env\Scripts\Activate.ps1

# macOS/Linux
python3 -m venv env
source env/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Create a `.env` file in the project root:
```env
GOOGLE_API_KEY=your_google_api_key_here
```

Get your Google API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

### 5. Run the Application

**Backend Server**:
```bash
uvicorn Backend.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend**:
Open `Frontend/index.html` in your web browser or serve it using a local server:
```bash
# Python 3
python -m http.server 8001 --directory Frontend

# Or use any other HTTP server
```

Then navigate to `http://localhost:8001` in your browser.

## 📡 API Endpoints

### Root Endpoint
```http
GET /
```
Returns available endpoints and API information.

### Upload PDF
```http
POST /upload-pdf
```
**Parameters**:
- `file` (file): PDF file to upload
- `chunk_size` (int, optional): Size of text chunks (default: 1000)
- `chunk_overlap` (int, optional): Overlap between chunks (default: 200)

**Response**:
```json
{
  "status": "success",
  "message": "PDF processed and stored successfully",
  "filename": "document.pdf",
  "chunks_created": 45,
  "total_documents": 10,
  "chroma_db_path": "./chroma_db"
}
```

### Query Documents
```http
POST /query
```
Send a question to retrieve relevant information from uploaded documents.

### Get Collections
```http
GET /collections
```
List all available document collections in the vector database.

### Delete Collection
```http
DELETE /collections/{collection_name}
```
Remove a collection from the vector database.

## 🔧 Key Technologies

### Backend
- **FastAPI**: Modern Python web framework for building APIs
- **LangChain**: Framework for developing applications with language models
- **Chroma DB**: Vector database for storing and retrieving embeddings
- **HuggingFace**: Sentence transformers for embeddings
- **Google Generative AI**: Gemini API for generating responses
- **PyPDF**: PDF loading and processing

### Frontend
- **HTML5**: Markup structure
- **CSS3**: Modern styling with responsive design
- **JavaScript (Vanilla)**: Frontend logic and API communication

## 📝 Configuration

### Embedding Model
Default: `sentence-transformers/all-MiniLM-L6-v2`
- Located in: `Backend/utli/helper_functions.py`
- Configure: `EMBEDDING_MODEL_NAME` variable

### Chat Model
Default: `gemini-2.5-flash`
- Located in: `Backend/utli/helper_functions.py`
- Configure: `CHAT_MODEL` variable

### Vector Database
Default path: `./chroma_db`
- Located in: `Backend/main.py`
- Configure: `CHROMA_DB_PATH` variable

## 🔄 How It Works

1. **Document Upload**: User uploads a PDF through the web interface
2. **Processing**: 
   - PDF is loaded and text is extracted
   - Text is split into chunks with configurable overlap
3. **Embedding Generation**: 
   - Each chunk is converted to vector embeddings using HuggingFace model
   - Embeddings are stored in Chroma vector database
4. **Query Processing**:
   - User question is embedded using the same model
   - Similar chunks are retrieved from the database
   - Retrieved chunks are sent to Gemini AI with the question
5. **Response Generation**: 
   - Gemini generates a contextualized answer based on retrieved information
   - Response is displayed to the user

## 📦 Dependencies

Key packages (see `requirements.txt` for complete list):
- fastapi==0.128.0
- langchain==1.2.6
- langchain-chroma==1.1.0
- chromadb==1.4.1
- google-genai==1.59.0
- huggingface-hub==0.36.0
- pypdf
- python-dotenv

## 🛠️ Troubleshooting

### API Key Issues
- Ensure `GOOGLE_API_KEY` is set in `.env` file
- Verify the key is valid at Google AI Studio

### PDF Not Uploading
- Check file is a valid PDF
- Ensure file size is reasonable
- Verify backend is running

### Slow Responses
- Check chunk size settings (smaller chunks = more retrieval)
- Monitor available system memory
- Consider using a more powerful embedding model

### Database Issues
- Verify `chroma_db` directory exists
- Check disk space availability
- Try deleting the `chroma_db` folder to reset (will lose all data)

## 🔐 Security Considerations

- CORS is currently set to allow all origins (`allow_origins=["*"]`)
  - For production, restrict to specific domains
- API key should be kept secret in `.env` file
- Never commit `.env` file to version control
- Add authentication layer for production deployment

## 📈 Future Enhancements

- [ ] Support for multiple document formats (DOCX, TXT, etc.)
- [ ] User authentication and session management
- [ ] Document metadata and tagging
- [ ] Chat history and conversation management
- [ ] Multiple LLM model options
- [ ] Advanced search filters
- [ ] Real-time processing status
- [ ] Export functionality for Q&A results

## 📄 License

[Add your license here]

## 👥 Contributing

[Add contribution guidelines here]

## 📧 Support

For issues or questions, please [add support contact here]

---

**Last Updated**: January 20, 2026
**Version**: 1.0.0
