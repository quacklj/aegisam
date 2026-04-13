import datetime

print("Control Agent Loaded")

# Simulated printer state
printer = {
    "laser_power": 200,
    "scan_speed": 1000,
    "hatch_distance": 0.1,
    "layer": 0,
    "status": "printing"
}

# Safety limits (realistic LPBF constraints)
LIMITS = {
    "laser_power": (100, 400),
    "scan_speed": (500, 2000)
}

action_log = []


# Helper function to clamp values
def clamp(value, min_val, max_val):
    return max(min_val, min(max_val, value))


# ✅ NEW: System health function
def update_health_status():
    if printer["laser_power"] < 120:
        printer["status"] = "low_energy"
    elif printer["laser_power"] > 380:
        printer["status"] = "overheating"
    else:
        printer["status"] = "stable"


def execute_action(action_data):
    print("\n----- CONTROL AGENT -----")
    print("Received action:", action_data)

    action = action_data.get("action")
    value = action_data.get("value", 0)

    result_msg = "No action taken"

    # Laser power adjustments
    if action in ["adjust_laser_power", "reduce_laser_power"]:
        new_power = printer["laser_power"] * (1 + value / 100)
        printer["laser_power"] = round(
            clamp(new_power, *LIMITS["laser_power"]), 1
        )
        result_msg = f"Laser power {value:+}% → {printer['laser_power']}W"

    elif action == "increase_laser_power":
        new_power = printer["laser_power"] * (1 + abs(value) / 100)
        printer["laser_power"] = round(
            clamp(new_power, *LIMITS["laser_power"]), 1
        )
        result_msg = f"Laser power increased → {printer['laser_power']}W"

    # Scan speed adjustments
    elif action == "adjust_scan_speed":
        new_speed = printer["scan_speed"] * (1 + value / 100)
        printer["scan_speed"] = round(
            clamp(new_speed, *LIMITS["scan_speed"]), 1
        )
        result_msg = f"Scan speed {value:+}% → {printer['scan_speed']} mm/s"

    # Pause print
    elif action == "pause_print":
        printer["status"] = "paused"
        result_msg = "Print paused (Recoater issue)"

    # No action
    elif action == "no_action":
        result_msg = "System stable"

    # Unsupported action
    else:
        result_msg = f"Action '{action}' not implemented"

    # ✅ NEW: Update system health (only if not paused)
    if printer["status"] != "paused":
        update_health_status()

    # Log entry
    log_entry = {
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "action": action,
        "value": value,
        "result": result_msg,
        "health_status": printer["status"],   # ✅ NEW
        "printer_state": printer.copy()
    }

    action_log.insert(0, log_entry)

    if len(action_log) > 20:
        action_log.pop()

    print("Updated Printer State:", printer)
    print("System Health:", printer["status"])  # ✅ NEW
    print("Result:", result_msg)

    return {
        "status": "success",
        "message": result_msg,
        "health": printer["status"],  # ✅ NEW
        "printer": printer
    }


def get_state():
    return {
        "printer": printer,
        "log": action_log
    }