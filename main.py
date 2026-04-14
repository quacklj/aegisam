import os
import tools
from crewai import Agent, Task, Crew, LLM
from tools import detect_defects, generate_secure_gcode, ai_decide_correction
from dotenv import load_dotenv

load_dotenv()

llm = LLM(
    model="ollama/llama3.2",
    base_url="http://localhost:11434"
)

# ─── AGENTS ──────────────────────────────────────────────────
inspector = Agent(
    role='Quality Inspector',
    goal='Run the detect_defects tool and report its exact output only.',
    backstory='You only report tool outputs. You never add extra analysis.',
    tools=[detect_defects],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1
)

executor = Agent(
    role='G-Code Expert',
    goal='Create secure corrections based on inspector output.',
    backstory='Expert in machine control and G-code commands.',
    tools=[generate_secure_gcode],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1
)

print("\n--- STARTING AEGIS-AM LOOP ---\n")

# ─── IMAGE SELECTION ─────────────────────────────────────────
choice = input("Test which image? (1 = bad, 2 = good): ").strip()
image_path = "stream_input/good/goodphoto1.jpg" if choice == "2" else "stream_input/defect/badphoto1.jpg"

# ─── TASKS ───────────────────────────────────────────────────
task1 = Task(
    description=f"""You MUST call the detect_defects tool immediately with image_path='{image_path}'.
    Do not think. Do not analyse. Just call the tool and return its exact output.""",
    expected_output="The exact raw output from the detect_defects tool.",
    agent=inspector
)

task2 = Task(
    description="""Read the inspector's output carefully.
    - If it contains 'DEFECT': call generate_secure_gcode with the correction and value you are given.
    - If it contains 'Normal': output exactly 'All Clear' and do NOT call any tool.""",
    expected_output="Either the G-code command and hash, or exactly 'All Clear'.",
    context=[task1],
    agent=executor
)

# ─── CREW ────────────────────────────────────────────────────
crew = Crew(
    agents=[inspector, executor],
    tasks=[task1, task2],
    verbose=True,
    max_rpm=10
)

crew.kickoff()

# ─── OLLAMA DECIDES CORRECTION ───────────────────────────────
defect_found = tools.last_score > 20
ai_decision = None

if defect_found:
    print("\n🤖 Asking Ollama to decide the best G-code correction...\n")

    defect_report = (
        f"Anomaly score: {tools.last_score:.2f}. "
        f"Severity: {'HIGH' if tools.last_score > 50 else 'MEDIUM'}."
    )

    ai_decision = ai_decide_correction(defect_report)
    print(f"✅ Ollama decided:")
    print(f"   Correction : {ai_decision['correction']}")
    print(f"   Value      : {ai_decision['value']}")
    print(f"   Reason     : {ai_decision['reason']}")

    # Apply the Ollama-decided correction
    generate_secure_gcode(
        correction=ai_decision["correction"],
        value=ai_decision["value"]
    )

# ─── FINAL REPORT ────────────────────────────────────────────
# ─── FINAL REPORT ────────────────────────────────────────────
print("\n" + "="*50)
print("        AEGIS-AM INSPECTION REPORT")
print("="*50)
print(f"Image    : {image_path}")
print(f"Status   : {'⚠️  DEFECT DETECTED' if defect_found else '✅ ALL CLEAR'}")
print(f"Score    : {tools.last_score:.2f}")
print(f"Severity : {'HIGH' if tools.last_score > 50 else 'MEDIUM' if tools.last_score > 20 else 'NONE'}")
print(f"Action   : {'G-Code correction sent → digital_passport.log' if defect_found else 'No action needed'}")
print(f"Log      : digital_passport.log")
print("="*50)