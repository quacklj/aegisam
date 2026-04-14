"""
main.py — AEGIS-AM Main Entry Point
Orchestrates the full inspection → decision → correction → logging pipeline
using CrewAI agents backed by a local Ollama LLM.

Usage:
    python main.py
    python main.py --image stream_input/defect/badphoto1.jpg
    python main.py --layer 42 --defect keyholing --confidence 0.91
"""

import argparse
import os
import re

from crewai import Agent, Crew, LLM, Task
from dotenv import load_dotenv

from tools import (
    decide_action,
    detect_defects,
    execute_action,
    generate_secure_gcode,
    get_state,
    last_score,
    printer,
    _save_event_log,
)

# ──────────────────────────────────────────────────────────────────────────────
# ENV & LLM
# ──────────────────────────────────────────────────────────────────────────────

load_dotenv()

llm = LLM(
    model="ollama/llama3.2",
    base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
)

# ──────────────────────────────────────────────────────────────────────────────
# AGENTS
# ──────────────────────────────────────────────────────────────────────────────

inspector = Agent(
    role="Quality Inspector",
    goal="Call the detect_defects tool and return its output verbatim.",
    backstory=(
        "You only have one job: call detect_defects tool with the given image_path "
        "and return the exact output. Never call any other tool."
    ),
    tools=[detect_defects],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1,
    verbose=True,
)

executor = Agent(
    role="G-Code Expert",
    goal="Translate defect reports into secure machine corrections.",
    backstory=(
        "You are an expert in LPBF process control and CNC G-code. "
        "You interpret inspection results and emit corrective commands with integrity hashes."
    ),
    tools=[generate_secure_gcode],
    llm=llm,
    allow_delegation=False,
    max_iter=3,
    max_retry_limit=1,
    verbose=True,
)

# ──────────────────────────────────────────────────────────────────────────────
# HELPERS
# ──────────────────────────────────────────────────────────────────────────────

def _parse_defect_from_report(report: str) -> dict | None:
    """
    Extract structured vision data from the inspector's free-text report.
    Returns a vision_data dict or None if no defect was found.
    """
    if "DEFECT" not in report.upper():
        return None

    # Extract defect_type
    match_type = re.search(r"defect_type=(\w+)", report)
    defect_type = match_type.group(1) if match_type else "unknown"

    # Extract confidence
    match_conf = re.search(r"confidence=([\d.]+)", report)
    confidence = float(match_conf.group(1)) if match_conf else 0.90

    # Extract score
    match_score = re.search(r"score\s+([\d.]+)", report)
    score = float(match_score.group(1)) if match_score else 0.0

    return {
        "defect_type": defect_type,
        "confidence": confidence,
        "score": score,
    }


def _print_banner(image_path: str, defect_found: bool, score: float) -> None:
    severity = (
        "HIGH"   if score > 30 else
        "MEDIUM" if score > 20 else
        "LOW"    if score > 12 else
        "NONE"
    )
    print("\n" + "=" * 54)
    print("         AEGIS-AM INSPECTION REPORT")
    print("=" * 54)
    print(f"  Image    : {image_path}")
    print(f"  Status   : {'⚠️  DEFECT DETECTED' if defect_found else '✅ ALL CLEAR'}")
    print(f"  Score    : {score:.2f}")
    print(f"  Severity : {severity}")
    print(f"  Action   : "
          f"{'G-Code correction sent → digital_passport.log' if defect_found else 'No action needed'}")
    print(f"  Log      : outputs/digital_passport.log")
    print("=" * 54)


# ──────────────────────────────────────────────────────────────────────────────
# MAIN PIPELINE
# ──────────────────────────────────────────────────────────────────────────────

def run_pipeline(image_path: str, layer: int = 0,
                 manual_defect: str | None = None,
                 manual_confidence: float = 1.0) -> None:
    """
    Full AEGIS-AM pipeline:
      1. CrewAI inspection → defect report
      2. Rule-based decision engine → corrective action
      3. Control agent → execute action on printer state
      4. JSON event log
      5. Optional G-code emission (via CrewAI executor agent)
    """
    printer["layer"] = layer

    # ── Task 1: Defect Detection ──────────────────────────────────────────────
    task1 = Task(
        description=(
            f"Call detect_defects with image_path='{image_path}'. "
            f"Return the tool output exactly as-is. No commentary."
        ),
        expected_output=(
            "Exact string from detect_defects tool, either: "
            "'DEFECT DETECTED — score X.XX | defect_type=Y | confidence=Z' "
            "or 'Normal — score X.XX | No defect detected'"
        ),
        agent=inspector,
    )

    # ── Task 2: G-Code Correction (conditional) ───────────────────────────────
    task2 = Task(
        description=(
            "Read the inspector's output carefully.\n"
            "- If it contains the word 'DEFECT': call generate_secure_gcode "
            "  with correction='LASER_POWER' and value='180'.\n"
            "- If it contains 'Normal': output exactly 'All Clear' and do NOT call any tool."
        ),
        expected_output="Either the G-code command and hash, or exactly 'All Clear'.",
        context=[task1],
        agent=executor,
    )

    crew = Crew(
        agents=[inspector, executor],
        tasks=[task1, task2],
        verbose=True,
        max_rpm=10,
    )

    print("\n--- STARTING AEGIS-AM LOOP ---\n")
    crew_result = crew.kickoff()

    # ── Retrieve actual score set during tool call ────────────────────────────
    from tools import last_score  # re-import to get updated module-level value
    score       = last_score
    defect_found = score > 12

    # ── Structured decision + control ─────────────────────────────────────────
    if manual_defect:
        # CLI override: skip image analysis, use supplied defect directly
        vision_data = {
            "layer": layer,
            "defect_type": manual_defect,
            "confidence": manual_confidence,
        }
    elif defect_found:
        # Parse defect type from inspector report (task1 output)
        inspector_report = str(crew_result)
        parsed = _parse_defect_from_report(inspector_report)
        vision_data = {
            "layer": layer,
            "defect_type": parsed["defect_type"] if parsed else "porosity",
            "confidence": parsed["confidence"]    if parsed else 0.90,
        }
    else:
        vision_data = {
            "layer": layer,
            "defect_type": "none",
            "confidence": 1.0,
        }

    decision = decide_action(vision_data)

    print("\n--- CHAIN OF THOUGHT ---")
    for step in decision["chain_of_thought"]:
        print("→", step)

    result = execute_action(decision["selected_action"])
    _save_event_log(vision_data, decision, result)

    _print_banner(image_path, defect_found, score)

    # ── Final state dump ───────────────────────────────────────────────────────
    state = get_state()
    print(f"\nFinal Printer State : {state['printer']}")
    print(f"Action Log Entries  : {len(state['log'])}")


# ──────────────────────────────────────────────────────────────────────────────
# CLI ENTRY POINT
# ──────────────────────────────────────────────────────────────────────────────

def _parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="AEGIS-AM — Autonomous Inspection & Correction for LPBF Printing"
    )
    p.add_argument(
        "--image", "-i",
        default=None,
        help="Path to layer image. If omitted, interactive prompt is shown.",
    )
    p.add_argument(
        "--layer", "-l",
        type=int, default=0,
        help="Current layer number (default: 0).",
    )
    p.add_argument(
        "--defect", "-d",
        default=None,
        choices=["porosity", "recoater_hop", "surface_balling",
                 "lack_of_fusion", "warping", "keyholing"],
        help="Manually inject a defect type, bypassing image analysis.",
    )
    p.add_argument(
        "--confidence", "-c",
        type=float, default=1.0,
        help="Confidence for manually injected defect (0.0–1.0, default: 1.0).",
    )
    return p.parse_args()


if __name__ == "__main__":
    args = _parse_args()

    # Interactive image selection (original UX) when no --image flag is given
    if args.image is None and args.defect is None:
        choice = input("Test which image? (1 = bad/defect, 2 = good): ").strip()
        image_path = (
            "stream_input/good/goodphoto1.jpg"
            if choice == "2"
            else "stream_input/defect/badphoto1.jpg"
        )
    elif args.image:
        image_path = args.image
    else:
        # Manual defect mode — use a placeholder path
        image_path = "stream_input/manual_override.jpg"

    run_pipeline(
        image_path=image_path,
        layer=args.layer,
        manual_defect=args.defect,
        manual_confidence=args.confidence,
    )

    