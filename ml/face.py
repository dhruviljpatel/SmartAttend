import os
import io
import json
import base64
import threading
from contextlib import asynccontextmanager
from typing import Optional, List, Dict, Any
from dotenv import load_dotenv
from PIL import Image, ImageOps

import dlib
import numpy as np
import face_recognition_models
from sklearn.svm import SVC
import requests

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load environment variables from .env
load_dotenv()

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:5000").rstrip('/')
RESEMBLANCE_THRESHOLD = float(os.getenv("RESEMBLANCE_THRESHOLD", "0.6"))

# ==========================================
# ML Pipeline (Original Logic Preserved & Enhanced)
# ==========================================

# Cache models in memory to avoid reading heavy dlib weights on every request
_CACHED_MODELS = None
_MODEL_LOCK = threading.Lock()

def load_dlib_models():
    global _CACHED_MODELS
    if _CACHED_MODELS is None:
        with _MODEL_LOCK:
            if _CACHED_MODELS is None:
                detector = dlib.get_frontal_face_detector()
                sp = dlib.shape_predictor(
                    face_recognition_models.pose_predictor_model_location()
                )
                facerec = dlib.face_recognition_model_v1(
                    face_recognition_models.face_recognition_model_location()
                )
                _CACHED_MODELS = (detector, sp, facerec)
    return _CACHED_MODELS

def _preload_models_background():
    """Preloads dlib models after server boot so the first face request doesn't stall."""
    try:
        load_dlib_models()
        print("[ML Service] dlib models preloaded into memory.")
    except Exception as e:
        print(f"[ML Service] Background model preload failed: {e}")


def get_face_embeddings(image_np: np.ndarray) -> List[np.ndarray]:
    detector, sp, facerec = load_dlib_models()
    faces = detector(image_np, 1)

    # If no face is detected with standard 1x upsampling, attempt 2x upsampling
    # This helps detect smaller faces, faces slightly further from the camera, or softer lighting
    if len(faces) == 0:
        try:
            faces = detector(image_np, 2)
        except Exception:
            pass

    embeddings = []

    for face in faces:
        shape = sp(image_np, face)
        face_descriptor = facerec.compute_face_descriptor(image_np, shape, 1)  # 128 embeddings
        embeddings.append(np.array(face_descriptor))

    return embeddings


def parse_embedding_safe(emb: Any) -> Optional[np.ndarray]:
    """Safely extracts a 128-d float numpy vector from a list, np array, or stringified JSON."""
    if emb is None:
        return None
    try:
        if isinstance(emb, str):
            emb = json.loads(emb)
        if isinstance(emb, (list, tuple, np.ndarray)):
            arr = np.array(emb, dtype=np.float64)
            if arr.ndim == 1 and len(arr) == 128:
                return arr
    except Exception as e:
        print(f"[ML Service] Could not parse student embedding: {e}")
    return None


def get_all_students(backend_url: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Fetches the list of students with their face embeddings from the Express backend API.
    """
    url = f"{(backend_url or BACKEND_URL).rstrip('/')}/api/students"
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()
        if isinstance(data, list):
            return data
        elif isinstance(data, dict) and "students" in data:
            return data["students"]
        return []
    except Exception as e:
        print(f"[ML Service] Error fetching students from backend ({url}): {e}")
        return []


def get_trained_model(backend_url: Optional[str] = None):
    X = []
    y = []

    student_db = get_all_students(backend_url)

    if not student_db:
        return None

    for student in student_db:
        embedding = student.get('face_embedding') or student.get('faceEmbedding')
        student_id = student.get('student_id') or student.get('id')
        parsed_emb = parse_embedding_safe(embedding)
        if parsed_emb is not None and student_id is not None:
            X.append(parsed_emb)
            y.append(student_id)

    if len(X) == 0:
        return 0

    clf = SVC(kernel="linear", probability=True, class_weight="balanced")

    try:
        clf.fit(X, y)
    except ValueError:
        pass

    return {'clf': clf, 'X': X, 'y': y}


def trained_classifier():
    model_data = get_trained_model()
    return bool(model_data)


def predict_attendance(class_image_np: np.ndarray, backend_url: Optional[str] = None):
    embeddings = get_face_embeddings(class_image_np)

    detected_students = {}

    model_data = get_trained_model(backend_url)

    if not model_data:
        return detected_students, [], len(embeddings)

    clf = model_data['clf']
    X_train = model_data['X']
    y_train = model_data['y']

    all_students = sorted(list(set(y_train)))

    for embedding in embeddings:
        if len(all_students) >= 2:
            predicted_id = int(clf.predict([embedding])[0])
        else:
            predicted_id = int(all_students[0])

        student_embedding = X_train[y_train.index(predicted_id)]

        best_match_score = np.linalg.norm(student_embedding - embedding)

        resemblance_threshold = RESEMBLANCE_THRESHOLD

        if best_match_score <= resemblance_threshold:
            detected_students[predicted_id] = True

    return detected_students, all_students, len(embeddings)


# ==========================================
# Direct Embedding Matching (1-to-N Student Verification)
# ==========================================

def verify_or_find_student(image_np: np.ndarray, threshold: Optional[float] = None, backend_url: Optional[str] = None) -> Dict[str, Any]:
    """
    Direct 1-to-N Euclidean embedding distance matching for student login/auth:
    1. Extracts 128-d face embedding from query image.
    2. Returns NO_FACE or MULTIPLE_FACES if frame is not ideal.
    3. Compares with all registered students in the database.
    4. If minimum Euclidean distance <= threshold (0.6) -> student exists!
    5. If minimum Euclidean distance > threshold -> new student!
    """
    if threshold is None:
        threshold = RESEMBLANCE_THRESHOLD

    embeddings = get_face_embeddings(image_np)

    if len(embeddings) == 0:
        return {
            "status": "NO_FACE",
            "exists": False,
            "message": "No face detected in the image. Please center your face and ensure good lighting.",
            "faces_detected": 0,
            "face_embedding": None
        }

    if len(embeddings) > 1:
        return {
            "status": "MULTIPLE_FACES",
            "exists": False,
            "message": "Multiple faces detected. Please make sure only you are in the camera frame.",
            "faces_detected": len(embeddings),
            "face_embedding": None
        }

    query_embedding = embeddings[0]
    student_db = get_all_students(backend_url)

    best_match = None
    min_distance = float('inf')

    for student in student_db:
        emb = student.get('face_embedding') or student.get('faceEmbedding')
        parsed_emb = parse_embedding_safe(emb)
        if parsed_emb is not None:
            try:
                dist = float(np.linalg.norm(parsed_emb - query_embedding))
                if dist < min_distance:
                    min_distance = dist
                    best_match = student
            except Exception as e:
                print(f"[ML Service] Error computing distance: {e}")

    if best_match is not None and min_distance <= threshold:
        student_id = best_match.get("id") or best_match.get("student_id")
        return {
            "status": "MATCH_FOUND",
            "exists": True,
            "student": {
                "id": student_id,
                "student_id": student_id,
                "name": best_match.get("name"),
            },
            "distance": round(min_distance, 4),
            "threshold": threshold,
            "face_embedding": query_embedding.tolist(),
            "message": f"Student verified: {best_match.get('name')}"
        }
    else:
        return {
            "status": "NO_MATCH",
            "exists": False,
            "student": None,
            "distance": round(min_distance, 4) if min_distance != float('inf') else None,
            "threshold": threshold,
            "face_embedding": query_embedding.tolist(),
            "message": "Student not recognized. Ready for registration."
        }


# ==========================================
# Helpers for Image Processing
# ==========================================

def bytes_to_image_np(image_bytes: bytes) -> np.ndarray:
    """
    Converts raw image bytes (JPEG, PNG, etc.) to an RGB NumPy array.
    Automatically applies EXIF transpose to ensure smartphone camera orientations (portrait/landscape)
    are upright before passing to face detection models.
    """
    raw_img = Image.open(io.BytesIO(image_bytes))
    image = ImageOps.exif_transpose(raw_img)
    image = image.convert("RGB")
    # Downscale very large photos (e.g. 12MP-48MP mobile cameras) to keep memory usage minimal
    max_dim = 1600
    if max(image.size) > max_dim:
        image.thumbnail((max_dim, max_dim))
    return np.array(image)


def base64_to_image_np(base64_str: str) -> np.ndarray:
    """Converts a base64 encoded image string to an RGB NumPy array."""
    if "," in base64_str:
        base64_str = base64_str.split(",", 1)[1]
    image_bytes = base64.b64decode(base64_str)
    return bytes_to_image_np(image_bytes)


# ==========================================
# FastAPI Application & Endpoints
# ==========================================

@asynccontextmanager
async def lifespan(_app: FastAPI):
    threading.Thread(target=_preload_models_background, daemon=True).start()
    yield


app = FastAPI(
    title="SmartAttend Face Recognition API",
    description="FastAPI service for facial embedding extraction and attendance prediction",
    version="1.0.0",
    lifespan=lifespan,
)

DEFAULT_FRONTEND_ORIGIN = "https://smartattend.dhruviljpatel.me"
DEFAULT_BACKEND_ORIGIN = "https://smartattend-f8w0.onrender.com"


def get_allowed_origins() -> List[str]:
    origins = {DEFAULT_FRONTEND_ORIGIN, DEFAULT_BACKEND_ORIGIN}
    for env_key in ("FRONTEND_URL", "CORS_ORIGIN", "BACKEND_URL"):
        raw = os.getenv(env_key, "")
        for item in raw.split(","):
            cleaned = item.strip().rstrip("/")
            if cleaned:
                origins.add(cleaned)

    is_local = (
        os.getenv("ENVIRONMENT", "").lower() == "development"
        or BACKEND_URL.startswith("http://localhost")
        or BACKEND_URL.startswith("http://127.0.0.1")
    )
    if is_local:
        origins.add("http://localhost:5173")
        origins.add("http://127.0.0.1:5173")
        origins.add("http://localhost:5000")

    return sorted(origins)


# Restricted CORS Middleware (allows configured frontend and backend origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Base64ImageRequest(BaseModel):
    image_base64: str
    backend_url: Optional[str] = None


@app.get("/")
@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "SmartAttend ML Pipeline",
        "backend_url": BACKEND_URL,
        "resemblance_threshold": RESEMBLANCE_THRESHOLD,
        "models_loaded": _CACHED_MODELS is not None,
    }


@app.get("/train-status")
def check_train_status():
    """Checks whether the classifier has enough student embeddings to train."""
    is_trained = trained_classifier()
    return {
        "trained": is_trained,
        "message": "Model is trained and ready" if is_trained else "Insufficient student embeddings or backend unreachable",
    }


@app.post("/verify-face")
async def verify_face_endpoint(file: Optional[UploadFile] = File(None), backend_url: Optional[str] = Form(None)):
    """
    Verifies if a single face matches an existing student in the database.
    Used for 1-to-N student face login / authentication.
    """
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An image file is required.",
        )

    try:
        image_bytes = await file.read()
        image_np = bytes_to_image_np(image_bytes)
        return verify_or_find_student(image_np, backend_url=backend_url)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error verifying face: {str(e)}",
        )


@app.post("/verify-face/base64")
def verify_face_base64_endpoint(payload: Base64ImageRequest):
    """
    Verifies if a single face matches an existing student in the database via base64.
    Used for 1-to-N student face login / authentication from webcams.
    """
    try:
        image_np = base64_to_image_np(payload.image_base64)
        return verify_or_find_student(image_np, backend_url=payload.backend_url)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error verifying face: {str(e)}",
        )


@app.post("/extract-embeddings")
async def extract_embeddings_endpoint(file: Optional[UploadFile] = File(None)):
    """
    Extracts 128-dimensional face embedding(s) from an uploaded student photo.
    Used during student registration/enrollment to save into the database.
    """
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An image file is required.",
        )

    try:
        image_bytes = await file.read()
        image_np = bytes_to_image_np(image_bytes)
        embeddings = get_face_embeddings(image_np)

        return {
            "success": True,
            "faces_detected": len(embeddings),
            "embeddings": [emb.tolist() for emb in embeddings],
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error extracting embeddings: {str(e)}",
        )


@app.post("/extract-embeddings/base64")
def extract_embeddings_base64_endpoint(payload: Base64ImageRequest):
    """
    Extracts 128-dimensional face embedding(s) from a base64 encoded image string.
    Does not require any connection to PostgreSQL or backend.
    """
    try:
        image_np = base64_to_image_np(payload.image_base64)
        embeddings = get_face_embeddings(image_np)

        return {
            "success": True,
            "faces_detected": len(embeddings),
            "embeddings": [emb.tolist() for emb in embeddings],
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error extracting embeddings: {str(e)}",
        )


@app.post("/predict-attendance")
async def predict_attendance_endpoint(file: Optional[UploadFile] = File(None), backend_url: Optional[str] = Form(None)):
    """
    Takes a classroom image (file upload), detects all faces, matches them against
    the enrolled students in the database, and returns detected student IDs.
    """
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An image file is required.",
        )

    try:
        image_bytes = await file.read()
        image_np = bytes_to_image_np(image_bytes)

        detected_students, all_students, face_count = predict_attendance(image_np, backend_url=backend_url)
        detected_student_ids = [int(sid) for sid in detected_students.keys()]

        return {
            "success": True,
            "detected_student_ids": detected_student_ids,
            "detected_students_map": detected_students,
            "all_student_ids": all_students,
            "total_faces_detected": face_count,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error predicting attendance: {str(e)}",
        )


@app.post("/predict-attendance/base64")
def predict_attendance_base64_endpoint(payload: Base64ImageRequest):
    """
    Takes a classroom image (base64 string), detects all faces, matches them against
    the enrolled students in the database, and returns detected student IDs.
    """
    try:
        image_np = base64_to_image_np(payload.image_base64)
        detected_students, all_students, face_count = predict_attendance(image_np, backend_url=payload.backend_url)
        detected_student_ids = [int(sid) for sid in detected_students.keys()]

        return {
            "success": True,
            "detected_student_ids": detected_student_ids,
            "detected_students_map": detected_students,
            "all_student_ids": all_students,
            "total_faces_detected": face_count,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error predicting attendance: {str(e)}",
        )


# ==========================================
# Run Server Directly
# ==========================================
if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    is_dev = os.getenv("ENVIRONMENT", "").lower() == "development"
    print(f"Starting SmartAttend ML FastAPI server on http://{host}:{port} (reload={is_dev})")
    uvicorn.run("face:app", host=host, port=port, reload=is_dev)
