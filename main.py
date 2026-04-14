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

vision_agent = Agent(
    role='Vision Agent',
    goal='Run detect_defects tool and report exact output only.',
    backstory='Machine vision system. Only calls tools and reports raw output.',
    tools=[detect_defects],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1
)

decision_agent = Agent(
    role='Decision Agent',
    goal='Analyze defect severity and decide the exact G-code correction needed.',
    backstory="""You are an AI decision engine for additive manufacturing.
    Rules:
    - Score > 50 (HIGH severity): use LASER_POWER with value 200
    - Score > 20 (MEDIUM severity): use LASER_POWER with value 150
    - No defect: recommend No Action""",
    tools=[],  # pure reasoning, no tools
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1
)

control_agent = Agent(
    role='Control Agent',
    goal='Execute the G-code correction decided by the Decision Agent.',
    backstory='Machine control system. Executes corrections and logs them securely.',
    tools=[generate_secure_gcode],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1
)

# ─── TASKS ───────────────────────────────────────────────────

task1 = Task(
    description=f"""Call detect_defects tool with image_path='{"stream_input/defect/badphoto2.jpg"}'.
    Return ONLY the exact tool output. Nothing else.""",
    expected_output="Exact output from detect_defects tool.",
    agent=vision_agent
)

task2 = Task(
    description="""Read the vision agent's output.
    Decide the correction:
    - 'DEFECT' + HIGH (score > 50): recommend LASER_POWER=200
    - 'DEFECT' + MEDIUM (score > 20): recommend LASER_POWER=150
    - 'Normal': recommend No Action
    Output your recommendation clearly as: CORRECTION=X VALUE=Y""",
    expected_output="Clear recommendation like: CORRECTION=LASER_POWER VALUE=150",
    context=[task1],
    agent=decision_agent
)

task3 = Task(
    description="""Read the decision agent's recommendation.
    - If CORRECTION and VALUE given: call generate_secure_gcode with those values
    - If 'No Action': output exactly 'All Clear'""",
    expected_output="G-code command with hash, or 'All Clear'.",
    context=[task2],
    agent=control_agent
)

# ─── CREW ────────────────────────────────────────────────────
crew = Crew(
    agents=[vision_agent, decision_agent, control_agent],
    tasks=[task1, task2, task3],
    verbose=True,
    max_rpm=10
)

crew.kickoff()

# ─── FINAL REPORT ────────────────────────────────────────────
defect_found = tools.last_score > 20

print("\n" + "="*50)
print("        AEGIS-AM INSPECTION REPORT")
print("="*50)
print(f"Image    : {"stream_input/defect/badphoto1.jpg"}")
print(f"Status   : {'⚠️  DEFECT DETECTED' if defect_found else '✅ ALL CLEAR'}")
print(f"Score    : {tools.last_score:.2f}")
print(f"Severity : {'HIGH' if tools.last_score > 50 else 'MEDIUM' if tools.last_score > 20 else 'NONE'}")
print(f"Action   : {'G-Code correction sent → digital_passport.log' if defect_found else 'No action needed'}")
print(f"Log      : digital_passport.log")
print("="*50)