from fastapi import FastAPI, File, UploadFile, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import io
import edge_tts
from fastapi.responses import StreamingResponse
import os
import tempfile
from typing import Optional, List
from Backend.utli.helper_functions import (
    load_pdf,
    split_documents,
    create_embeddings_and_store,
    query_vector_store,
    generate_response
)

app = FastAPI(title="RAG System", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuration
CHROMA_DB_PATH = "./chroma_db"
os.makedirs(CHROMA_DB_PATH, exist_ok=True)


@app.get("/")
def read_root():
    return {
        "message": "RAG System API",
        "endpoints": {
            "upload": "POST /upload-pdf",
            "query": "POST /query",
            "collections": "GET /collections",
            "delete": "DELETE /collections/{collection_name}"
        }
    }


@app.post("/upload-pdf")
async def upload_pdf(
    file: UploadFile = File(...),
    chunk_size: int = Query(1000),
    chunk_overlap: int = Query(200)
):
    """
    Upload a PDF file, chunk it, create embeddings, and store in Chroma vector database.
    
    Args:
        file: PDF file to upload
        chunk_size: Size of text chunks
        chunk_overlap: Overlap between chunks
    
    Returns:
        JSON response with upload status and collection info
    """
    try:
        # Validate file is PDF
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(status_code=400, detail="File must be a PDF")
        
        # Create temporary directory and save uploaded file
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_file_path = os.path.join(temp_dir, file.filename)
            
            # Save uploaded file
            contents = await file.read()
            with open(temp_file_path, "wb") as f:
                f.write(contents)
            
            # Load PDF
            documents = load_pdf(temp_file_path)
            
            if not documents:
                raise HTTPException(status_code=400, detail="PDF is empty or could not be read")
            
            # Split documents
            chunks = split_documents(documents, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
            
            collection_name = os.path.splitext(file.filename)[0]
            
            # Create embeddings and store in Chroma
            num_chunks = create_embeddings_and_store(
                chunks,
                collection_name
            )
            
            return JSONResponse(
                status_code=200,
                content={
                    "status": "success",
                    "message": "PDF processed and stored successfully",
                    "filename": file.filename,
                    "chunks_created": num_chunks,
                    "total_documents": len(documents),
                    "chroma_db_path": CHROMA_DB_PATH,
                    "collection_name": collection_name
                }
            )
    
    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing PDF: {str(e)}"
        )


@app.post("/query")
async def query_documents(
    query: str = Query(..., min_length=1),
    top_k: int = Query(5, ge=1, le=50),
    collection_name:str= Query(None)
):
    """
    Query the vector store to retrieve relevant documents across all collections.
    
    Args:
        query: Search query string
        top_k: Number of top results to return
    
    Returns:
        JSON response with retrieved documents and metadata
    """
    try:
        results = query_vector_store(
            query,
            top_k = top_k,
            collection_name = collection_name 
        )
        
        if not results:
            return JSONResponse(
                status_code=200,
                content={
                    "status": "success",
                    "message": "No relevant documents found",
                    "query": query,
                    "results": []
                }
            )
        
        return JSONResponse(
            status_code=200,
            content={
                "status": "success",
                "query": query,
                "num_results": len(results),
                "results": results
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error querying documents: {str(e)}"
        )
        
@app.post("/chat")
async def chat_with_documents(
    query: str = Query(..., min_length=1),
    collection_name: str = Query(...),
    top_k: int = Query(5, ge=1, le=50)
):
    """
    Chat with your documents using ti.
    Retrieves relevant documents and generates an AI response.
    
    Args:
        query: Your question/prompt
        collection_name: Name of the collection to query
        top_k: Number of documents to retrieve for context
    
    Returns:
        AI-generated response with source documents
    """
    try:
        result = generate_response(
            query,
            collection_name,
            top_k=top_k
        )
        
        return JSONResponse(
            status_code=200,
            content={
                "status": "success",
                "query": result["query"],
                "response": result["response"],
                "collection_name": result["collection_name"],
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error generating response: {str(e)}"
        )
        
@app.post("/text-to-speech")
async def text_to_speech(
    text: str = Query(..., min_length=1),
    voice: str = Query("en-US-AriaNeural")
):
    """
    Convert text to speech using Microsoft Edge TTS.
    
    Args:
        text: Text to convert to speech
        voice: Voice ID (e.g., "en-US-AriaNeural", "en-US-GuyNeural")
    
    Returns:
        Audio stream in MP3 format
    """
    try:
        # Create a bytes buffer to store audio
        audio_buffer = io.BytesIO()
        
        # Generate speech
        communicate = edge_tts.Communicate(text, voice)
        
        # Save audio to buffer
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_buffer.write(chunk["data"])
        
        audio_buffer.seek(0)
        
        return StreamingResponse(
            iter([audio_buffer.getvalue()]),
            media_type="audio/mpeg",
            headers={"Content-Disposition": "attachment; filename=speech.mp3"}
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error generating speech: {str(e)}"
        )
