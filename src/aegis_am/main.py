from tools.control_tool import execute_action
from tools.openrouter_tool import get_reasoning
import os
import json

def log_event(vision, decision, result):
    log = {
    "timestamp": __import__("time").time(),
    "layer": vision.get("layer"),
    "defect": vision.get("defect_type"),
    "confidence": vision.get("confidence"),
    "chain_of_thought": decision.get("chain_of_thought", []),
    "selected_action": decision.get("selected_action", {}),
    "rejected_actions": decision.get("rejected_actions", []),

    "status": result.get("status")
}

    base_dir = os.getcwd()  # current working directory
    output_path = os.path.join(base_dir, "outputs", "log.json")

    print("Saving to:", output_path)

    with open(output_path, "a") as f:
        json.dump(log, f)
        f.write("\n")

#deciding action
def decide_action(vision_data):
    defect = vision_data["defect_type"]
    confidence = vision_data.get("confidence", 1.0)

    if defect == "porosity":

        chain_of_thought = [
            "Defect detected: porosity",
            "Porosity indicates excessive energy input",
            "Evaluating possible corrective actions",
            "Reducing laser power stabilizes melt pool",
            "Selected optimal corrective action"
        ]

        selected_action = {
            "action": "adjust_laser_power",
            "value": -3,
            "confidence": confidence,
            "severity": "medium",
            "reasoning": "Porosity detected → excess energy → reducing laser power stabilizes melt pool"
        }

        rejected_actions = [
            {
                "action": "reduce_scan_speed",
                "reason": "Less direct control over melt pool stability"
            },
            {
                "action": "increase_hatch_spacing",
                "reason": "Slower correction response"
            }
        ]

    elif defect == "recoater_hop":

        chain_of_thought = [
            "Defect detected: recoater hop",
            "Recoater collision risk identified",
            "Continuing may damage part",
            "Immediate pause is safest action"
        ]

        selected_action = {
            "action": "pause_print",
            "confidence": confidence,
            "severity": "high",
            "reasoning": "Recoater collision risk → pausing prevents damage"
        }

        rejected_actions = [
            {
                "action": "adjust_recoater_height",
                "reason": "Requires recalibration and delay"
            },
            {
                "action": "restart_layer",
                "reason": "Time-consuming process"
            }
        ]

    elif defect == "surface_balling":

        chain_of_thought = [
            "Defect detected: surface balling",
            "Balling indicates poor melt flow",
            "Evaluating speed and energy parameters",
            "Increasing scan speed improves spread"
        ]

        selected_action = {
            "action": "adjust_scan_speed",
            "value": 5,
            "confidence": confidence,
            "severity": "low",
            "reasoning": "Balling indicates poor melt flow → increasing speed improves spread"
        }

        rejected_actions = [
            {
                "action": "reduce_laser_power",
                "reason": "Less effective for improving flow"
            },
            {
                "action": "increase_layer_thickness",
                "reason": "May worsen defect"
            }
        ]

    elif defect == "lack_of_fusion":
        chain_of_thought = [
            "Defect detected: lack of fusion",
            "Indicates insufficient energy input",
            "Material not fully melted",
            "Increasing laser power improves bonding"
        ]

        selected_action = {
            "action": "increase_laser_power",
            "value": 5,
            "confidence": confidence,
            "severity": "high",
            "reasoning": "Insufficient energy → increasing laser power improves fusion"
        }

        rejected_actions = [
            {"action": "reduce_scan_speed", "reason": "slower but less effective"},
            {"action": "increase_layer_thickness", "reason": "may worsen bonding"}
        ]
    elif defect == "warping":
        chain_of_thought = [
            "Defect detected: warping",
            "Thermal stress accumulation identified",
            "Uneven cooling causing distortion",
            "Reducing temperature gradients needed"
        ]

        selected_action = {
            "action": "adjust_scan_pattern",
            "confidence": confidence,
            "severity": "high",
            "reasoning": "Thermal stress → adjusting scan pattern reduces distortion"
        }

        rejected_actions = [
            {"action": "increase_laser_power", "reason": "may worsen stress"},
            {"action": "increase_speed", "reason": "insufficient control"}
        ]
    elif defect == "keyholing":

        chain_of_thought = [
            "Defect detected: keyholing",
            "Excessive laser energy causing deep vapor cavity",
            "Unstable melt pool observed",
            "Reducing energy input stabilizes process"
        ]

        selected_action = {
            "action": "reduce_laser_power",
            "value": -5,
            "confidence": confidence,
            "severity": "high",
            "reasoning": "Excess energy → reducing laser power prevents keyhole formation"
        }

        rejected_actions = [
            {"action": "increase_speed", "reason": "less effective control"},
            {"action": "increase_hatch_spacing", "reason": "slower impact"}
        ]

    else:

        chain_of_thought = [
            "No known defect detected",
            "No corrective action required"
        ]

        selected_action = {
            "action": "no_action",
            "confidence": confidence,
            "severity": "low",
            "reasoning": "No defect detected"
        }

        rejected_actions = []

    return {
        "chain_of_thought": chain_of_thought,
        "selected_action": selected_action,
        "rejected_actions": rejected_actions
    }

#testing
sample = {
    "layer": 101,
    "defect_type": "keyholing",
    "confidence": 0.95
}


#output

decision = decide_action(sample)

print("\n--- CHAIN OF THOUGHT ---")
for step in decision["chain_of_thought"]:
    print("→", step)

result = execute_action(decision["selected_action"])

log_event(sample, decision, result)