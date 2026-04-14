import hashlib
import numpy as np
import json
import os
import re
import requests
from datetime import datetime
from typing import Any
from crewai.tools import tool
from PIL import Image

last_score = 0.0

# ─── GCODE MAP ───────────────────────────────────────────────
GCODE_MAP = {
    "LASER_POWER": "M200 S{value}",
    "FAN_SPEED":   "M106 S{value}",
    "TEMP":        "M104 S{value}",
    "EMERGENCY":   "M112",
    "PAUSE":       "M601"
}

# ─── OLLAMA: AUTO DECIDE CORRECTION ──────────────────────────
def ai_decide_correction(defect_report: str) -> dict:
    """
    Sends defect report to local Ollama.
    Ollama decides the best G-code correction and value.
    Returns: {"correction": "...", "value": "...", "reason": "..."}
    """
    prompt = f"""
You are a 3D printing expert. A defect was detected in a print layer.

Defect Report:
{defect_report}

Based on this report, decide the best G-code correction.
Available corrections:
- LASER_POWER (M200): Adjust laser/extrusion power. Value range: 100-255
- FAN_SPEED (M106): Adjust cooling fan speed. Value range: 0-255
- TEMP (M104): Adjust nozzle temperature. Value range: 180-250
- EMERGENCY (M112): Emergency stop. No value needed, use 0
- PAUSE (M601): Pause print for manual inspection. No value needed, use 0

Respond ONLY in this JSON format with no extra text or markdown:
{{"correction": "LASER_POWER", "value": "180", "reason": "your reason here"}}
"""

    try:
        response = requests.post(
            "http://localhost:11434/api/generate",
            json={
                "model": "llama3.2",
                "prompt": prompt,
                "stream": False
            }
        )

        raw = response.json()["response"].strip()

        # Strip markdown if present
        raw = re.sub(r"```json|```", "", raw).strip()

        # Extract JSON block if there's extra text around it
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        if json_match:
            raw = json_match.group()

        return json.loads(raw)

    except Exception as e:
        print(f"⚠️  Ollama decision error: {e}")
        return {
            "correction": "PAUSE",
            "value": "0",
            "reason": "Could not parse Ollama response, defaulting to PAUSE"
        }

# ─── NORMAL PROFILE ──────────────────────────────────────────
def build_normal_profile(normal_image_folder: str):
    """Learn what normal looks like from good images."""
    pixels = []
    for f in sorted(os.listdir(normal_image_folder)):
        if f.endswith(('.jpg', '.png')):
            img = Image.open(f"{normal_image_folder}/{f}").resize((64, 64)).convert('L')
            pixels.append(np.array(img, dtype=np.float32).flatten())
    pixels = np.array(pixels)
    return pixels.mean(axis=0)

NORMAL_MEAN = build_normal_profile("stream_input/good")

# ─── TOOL: DETECT DEFECTS ────────────────────────────────────
@tool("detect_defects")
def detect_defects(image_path: Any = "stream_input/defect/badphoto1.jpg") -> str:
    """Analyzes a 3D printing layer image for defects using anomaly detection.
    Args:
        image_path: path to the image file to analyze
    """
    global last_score

    if not image_path or isinstance(image_path, dict):
        image_path = "stream_input/defect/badphoto1.jpg"

    image_path = str(image_path).strip().strip('"').strip("'")
    print(f"DEBUG — Opening image: {image_path}")

    try:
        img = Image.open(image_path).resize((64, 64)).convert('L')
        pixel_array = np.array(img, dtype=np.float32).flatten()
    except Exception as e:
        return f"Error opening image: {e}"

    diff_score = np.mean(np.abs(pixel_array - NORMAL_MEAN))
    last_score = diff_score
    print(f"DEBUG — Score: {diff_score:.2f}")

    if diff_score > 50:
        severity = "HIGH"
    elif diff_score > 20:
        severity = "MEDIUM"
    else:
        severity = None

    if severity:
        return (
            f"DEFECT DETECTED — Anomaly score: {diff_score:.2f} | Severity: {severity}"
        )
    else:
        return f"Layer is Normal. Anomaly score: {diff_score:.2f}"

# ─── TOOL: GENERATE SECURE GCODE ─────────────────────────────
@tool("generate_secure_gcode")
def generate_secure_gcode(correction: Any = "LASER_POWER", value: Any = "180") -> str:
    """Generates a secure hashed G-code command for 3D printer correction.
    Args:
        correction: type of correction (LASER_POWER, FAN_SPEED, TEMP, EMERGENCY, PAUSE)
        value: correction value
    """
    if not correction or isinstance(correction, dict):
        correction = "LASER_POWER"
    if not value or isinstance(value, dict):
        value = "180"

    correction = str(correction).strip().strip('"').strip("'").upper()
    value = str(value).strip().strip('"').strip("'")

    template = GCODE_MAP.get(correction, "M112")
    gcode = template.replace("{value}", value)

    timestamp = datetime.now().isoformat()
    secure_hash = hashlib.sha256(f"{gcode}|{timestamp}".encode()).hexdigest()

    with open("digital_passport.log", "a") as f:
        f.write(
            f"[{timestamp}] {gcode} | "
            f"CORRECTION: {correction} | "
            f"VALUE: {value} | "
            f"HASH: {secure_hash}\n"
        )

    return (
        f"COMMAND: {gcode}\n"
        f"CORRECTION: {correction}\n"
        f"VALUE: {value}\n"
        f"HASH: {secure_hash}\n"
        f"STATUS: SENT"
    )