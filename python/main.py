import os
import sys
import warnings

# Set environment variables FIRST before any imports
os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
os.environ["FLAGS_enable_pir_in_executor"] = "0"
os.environ["FLAGS_enable_pir_api"] = "0"
os.environ["FLAGS_enable_onednn"] = "0"
os.environ["FLAGS_use_mkldnn"] = "0"

# Suppress protobuf deprecation warnings (Python 3.11 compatibility)
warnings.filterwarnings("ignore", category=DeprecationWarning)
warnings.filterwarnings("ignore", message=".*FileDescriptor.*")
warnings.filterwarnings("ignore", message=".*create_unlinked.*")

from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import shutil
import uuid
import logging

# Try importing PaddleOCR with better error handling
ocr_available = False
ocr = None

try:
    from paddleocr import PaddleOCR
    ocr_available = True
    print("[OK] PaddleOCR module imported successfully")
except Exception as e:
    print(f"[WARN] PaddleOCR import failed: {e}")
    print("[WARN] Server will run in limited mode (no OCR extraction)")

try:
    from parser_utils import parse_all_categories
except Exception as e:
    print(f"[WARN] parser_utils import failed: {e}")

# Configure logging
logging.getLogger('ppocr').setLevel(logging.ERROR)
logging.getLogger('protobuf').setLevel(logging.ERROR)

def get_ocr():
    """Lazy load OCR engine only when first request comes in"""
    global ocr, ocr_available
    
    if not ocr_available:
        raise Exception("PaddleOCR is not available. Please install paddleocr.")
    
    if ocr is None:
        print("[INFO] Initializing PaddleOCR... (this may take a moment)")
        try:
            ocr = PaddleOCR(use_angle_cls=True, lang='en', use_mkldnn=False, use_gpu=False)
            print("[OK] PaddleOCR initialized successfully!")
        except Exception as e:
            print(f"[ERROR] Failed to initialize PaddleOCR: {e}")
            raise
    return ocr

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
        "ocr_available": ocr_available
    }

@app.post("/extract")
async def extract_image_data(file: UploadFile = File(...)):
    if not ocr_available:
        return {
            "success": False,
            "error": "OCR service is not available. PaddleOCR module failed to load.",
            "message": "Please check the server logs for details."
        }
    
    temp_dir = "temp_uploads"
    os.makedirs(temp_dir, exist_ok=True)

    temp_file_path = os.path.join(temp_dir, f"{uuid.uuid4()}_{file.filename}")

    with open(temp_file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        # Get OCR engine (lazily initialized on first use)
        ocr_engine = get_ocr()
        
        # Run PaddleOCR
        result = ocr_engine.ocr(temp_file_path)
        
        extracted_text_list = []
        if result and result[0]:
            for line in result[0]:
                extracted_text_list.append(line[1][0].strip())

        parsed_data = parse_all_categories(extracted_text_list)
        parsed_data["raw_text"] = extracted_text_list

        return parsed_data

    except Exception as e:
        return {"error": str(e), "success": False}

    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

if __name__ == "__main__":
    import uvicorn
    print("\n" + "="*70)
    print("[START] FastAPI OCR Service")
    print("="*70)
    print(f"[INFO] PaddleOCR Available: {'YES' if ocr_available else 'NO'}")
    print("[INFO] Listening on: http://0.0.0.0:8000")
    print("[INFO] API Docs: http://127.0.0.1:8000/docs")
    print("[INFO] Root endpoint: http://127.0.0.1:8000/")
    print("[INFO] Extract endpoint: POST http://127.0.0.1:8000/extract")
    print("="*70 + "\n")
    
    uvicorn.run(app, host="0.0.0.0", port=8000)