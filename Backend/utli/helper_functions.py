from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_chroma import Chroma
from ollama import Client
from fastapi import HTTPException
from dotenv import load_dotenv
from typing import List, Dict, Any
from langchain_ollama import ChatOllama
from langchain_ollama import OllamaEmbeddings
import os
load_dotenv()

# from typing import Dict, Any
# from langchain_community.chat_models import ChatOllama

EMBEDDING_MODEL_NAME = "mxbai-embed-large:latest"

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
    embeddings = OllamaEmbeddings(model=EMBEDDING_MODEL_NAME,)
    return embeddings

def create_embeddings_and_store(split_docs: List[Any], collection_name: str) -> int:
    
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
            collection_name=collection_name,
            embedding_function=embeddings,
            persist_directory=CHROMA_DB_PATH,
            
        )
        
        # Add documents to the vector store
        vectorstore.add_documents(split_docs)
        
        return len(split_docs)
    
    except Exception as e:
        raise Exception(f"Error creating embeddings and storing: {str(e)}")


def query_vector_store(query_text: str, collection_name: str, top_k: int = 5) -> List[Dict[str, Any]]:
    """
    Query the vector store for relevant documents in the specified collection.
    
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
            collection_name=collection_name
            
        )        
        search_results = vectorstore.similarity_search_with_score(
            query_text,
            k=top_k
        )
        
        results = []
        for doc, score in search_results:
            results.append({
                "content": doc.page_content,
                "metadata": doc.metadata,
                "distance": float(score)
            })
        
        return results
    
    except Exception as e:
        raise Exception(f"Error querying vector store: {str(e)}")
    
# def generate_response(query_text: str, collection_name: str, top_k: int = 5) -> Dict[str, Any]:
#     """
#     Generate a response using Google Gemini based on retrieved documents.
    
#     Args:
#         query_text: User query
#         collection_name: Name of the Chroma collection
#         top_k: Number of documents to retrieve
    
#     Returns:
#         Dictionary with generated response and sources
#     """
#     try:
#         # Retrieve relevant documents
#         retrieved_docs = query_vector_store(
#             query_text,
#             top_k=top_k,
#             collection_name=collection_name
#         )
        
#         if not retrieved_docs:
#             return {
#                 "query": query_text,
#                 "response": "No relevant documents found to answer your query.",
#                 "sources": [],
#                 "collection_name": collection_name
#             }
        
#         # Build context from retrieved documents
#         context = "\n\n".join([
#             f"Document {i+1}: {doc['content']}"
#             for i, doc in enumerate(retrieved_docs)
#         ])        
#         prompt = f"""Based on the following context, answer the user's question. if the context does not provide enough information, respond with "I don't know". Context for the querry is :{context} User Question: {query_text}"""
#         llm = ChatOllama(model="gemini-3-flash-preview:latest",temperature=0)
#         response_text = llm.invoke(prompt).content                      
#         return {
#             "query": query_text,
#             "response": response_text,
#             "collection_name": collection_name
#         }
    
#     except Exception as e:
#         raise Exception(f"Error generating response: {str(e)}")

def generate_response(query_text: str,collection_name: str, top_k: int = 5) -> Dict[str, Any]:
    """
    Generate a response using a local Ollama model based on retrieved documents.
    """
    try:
        retrieved_docs = query_vector_store(
            query_text=query_text,
            collection_name=collection_name,
            top_k=top_k,
        )

        if not retrieved_docs:
            return {
                "query": query_text,
                "response": "No relevant documents found to answer your query.",
                "sources": [],
                "collection_name": collection_name,
            }

        context = "\n\n".join(
            f"Document {i+1}:\n{doc['content']}"
            for i, doc in enumerate(retrieved_docs)
        )

        prompt = f"""
        You are a helpful assistant. Answer the question strictly using the provided context. If the answer is not contained in the context, reply exactly with: "I don't know"<context>{context}</context> Question:  {query_text}"""

        llm = ChatOllama(
            model="gemini-3-flash-preview:latest",
            temperature=0
        )

        response = llm.invoke(prompt)
        # response = llm.invoke("what is attentions in transformers?")
        # print("This is the response2:", response2.content.strip())
        

        return {
            "query": query_text,
            "response": response.content.strip(),
            # "response2": response2.content.strip(),                       
            "sources": [doc["metadata"] for doc in retrieved_docs],
            "collection_name": collection_name,
        }

    except Exception as e:
        raise RuntimeError(f"Error generating response: {e}")


