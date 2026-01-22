from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_chroma import Chroma
from ollama import Client
from fastapi import HTTPException
from dotenv import load_dotenv
load_dotenv()

from typing import List, Dict, Any
import os


# Configuration
# HuggingFace Embedding Model
EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# Google Generative AI Chat Model
CHAT_MODEL = "gemini-2.5-flash"
# GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")  # Set via environment variable

# Chroma Database Path
CHROMA_DB_PATH = "./chroma_db"  # Relative path to Chroma database


def load_pdf(file_path: str) -> List[Any]:
    """
    Load a PDF file and extract documents.
    
    Args:
        file_path: Path to the PDF file
    
    Returns:
        List of documents
    """
    loader = PyPDFLoader(file_path)
    documents = loader.load()
    return documents


def split_documents(documents: List[Any], chunk_size: int = 1000, chunk_overlap: int =30 ) -> List[Any]:
    """
    Split documents into smaller chunks.
    
    Args:
        documents: List of documents to split
        chunk_size: Size of each chunk
        chunk_overlap: Overlap between chunks
    
    Returns:
        List of split documents
    """
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", " ", ""]
    )
    split_docs = text_splitter.split_documents(documents)
    return split_docs


def get_embeddings_model():
    """
    Initialize and return the SentenceTransformer embeddings model.
    
    Returns:
        HuggingFaceEmbeddings instance wrapping SentenceTransformer
    """
    embeddings = HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL_NAME)
    return embeddings


def create_embeddings_and_store(
    split_docs: List[Any],
    collection_name: str
) -> int:
    
    """
    Create embeddings for documents and store them in Chroma vector database.
    
    Args:
        split_docs: List of split documents
        collection_name: Name of the Chroma collection
    
    Returns:
        Number of documents stored
    """
    try:
        embeddings = get_embeddings_model()
        
        # Create Chroma vector store
        vectorstore = Chroma(
            collection_name="sample",
            embedding_function=embeddings,
            persist_directory=CHROMA_DB_PATH,
            
        )
        
        # Add documents to the vector store
        vectorstore.add_documents(split_docs)
        
        return len(split_docs)
    
    except Exception as e:
        raise Exception(f"Error creating embeddings and storing: {str(e)}")


def query_vector_store(
    query_text: str,
    top_k: int = 5
) -> List[Dict[str, Any]]:
    """
    Query the vector store for relevant documents across all collections.
    
    Args:
        query_text: Query string
        top_k: Number of top results to return
    
    Returns:
        List of relevant documents with metadata
    """
    try:
        embeddings = get_embeddings_model()
        
        # Initialize Chroma vector store without collection name to search all
        vectorstore = Chroma(
            persist_directory=CHROMA_DB_PATH,
            embedding_function=embeddings,
            collection_name='sample'
            
        )
        
        # Search for similar documents
        search_results = vectorstore.similarity_search_with_score(
            query_text,
            k=top_k
        )
        
        # Format results
        results = []
        for doc, score in search_results:
            results.append({
                "content": doc.page_content,
                "metadata": doc.metadata,
                "similarity_score": float(score)
            })
        
        return results
    
    except Exception as e:
        raise Exception(f"Error querying vector store: {str(e)}")



def generate_response(
    query_text: str,
    collection_name: str = "sample",    
    top_k: int = 5
) -> Dict[str, Any]:
    """
    Generate a response using Google Gemini based on retrieved documents.
    
    Args:
        query_text: User query
        collection_name: Name of the Chroma collection
        top_k: Number of documents to retrieve
    
    Returns:
        Dictionary with generated response and sources
    """
    try:
        # Retrieve relevant documents
        retrieved_docs = query_vector_store(
            query_text,
            top_k=top_k
        )
        
        if not retrieved_docs:
            return {
                "query": query_text,
                "response": "No relevant documents found to answer your query.",
                "sources": [],
                "collection_name": collection_name
            }
        
        # Build context from retrieved documents
        context = "\n\n".join([
            f"Document {i+1}: {doc['content']}"
            for i, doc in enumerate(retrieved_docs)
        ])
        
        # Create prompt with context
        prompt = f"""Based on the following context, answer the user's question.

Context:
{context}

User Question: {query_text}

Answer:"""
        # api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
        # if not api_key:
        #     raise ValueError("API key not found. Set GOOGLE_API_KEY or GEMINI_API_KEY environment variable.")
        # # Initialize the client
        client = Client()


        model_name = "tinyllama:latest"  # e.g., "llama2", "bloom", etc.


        # Generate a response from the model
        response = client.chat(model=model_name, messages=[{"role": "user", "content": prompt}])
        
        # Extract the actual message content from Ollama response
        response_text = response.message.content if hasattr(response, 'message') else str(response)
        
        # llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0, google_api_key=api_key)  
                
        # # Generate response
        # response = llm.invoke(prompt)
        
               
        return {
            "query": query_text,
            "response": response_text,
            "collection_name": collection_name
        }
    
    except Exception as e:
        raise Exception(f"Error generating response: {str(e)}")

