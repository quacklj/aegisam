# aegisam
# AEGIS-AM 🔍
AI-powered defect detection for Additive Manufacturing using CrewAI + Ollama

## How It Works
- Inspector Agent detects defects using anomaly detection on Aalto University dataset
- Executor Agent generates secure G-code corrections with cryptographic hash logging

## Setup
1. Install Ollama from ollama.com
2. Run: `ollama pull llama3.2`
3. `pip install -r requirements.txt`
4. `python main.py`

## Project Structure
stream_input/
├── good/    ← normal layer images
└── defect/  ← defective layer images