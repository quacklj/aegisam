import os
from dotenv import load_dotenv
import google.generativeai as genai

# load env
load_dotenv()

# configure API
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

# use working model
model = genai.GenerativeModel("gemini-1.5-flash")

def get_reasoning(defect):
    prompt = f"""
    You are an expert in LPBF (3D metal printing).

    Defect: {defect}

    Explain briefly:
    - why it occurs
    - best corrective action
    """

    try:
        response = model.generate_content(prompt)
        return response.text.strip()

    except Exception as e:
        return f"LLM failed: {str(e)}"