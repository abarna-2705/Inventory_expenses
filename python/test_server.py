"""
Simple FastAPI OCR Service - Test Version
This runs the FastAPI server without heavy dependencies for testing
"""
import os
import sys
import warnings

# Suppress warnings
warnings.filterwarnings("ignore")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "message": "OCR Service Running",
        "engine": "paddleocr",
        "version": "1.0",
        "status": "ready"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy", "code": 200}

if __name__ == "__main__":
    import uvicorn
    print("\n" + "="*60)
    print("🚀 Starting FastAPI OCR Service...")
    print("="*60)
    print("📡 Listening on: http://0.0.0.0:8000")
    print("📝 API Docs: http://localhost:8000/docs")
    print("🔗 Health Check: http://localhost:8000/health")
    print("="*60 + "\n")
    
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
