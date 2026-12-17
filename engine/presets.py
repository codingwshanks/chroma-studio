
# ==========================================
# CHROMA STUDIO — COLOR GRADING PRESETS
# ==========================================

PRESETS = {

    "auto": {
        "brightness": 0,
        "contrast": 1,
        "saturation": 1,
        "gamma": 1
    },

    "cinematic": {
        "brightness": -0.025,
        "contrast": 1.22,
        "saturation": 0.85,
        "gamma": 0.95,
        "rs": -0.06,
        "gs": 0.035,
        "bs": 0.08,
        "rm": -0.015,
        "bm": 0.025,
        "rh": 0.08,
        "gh": 0.025,
        "bh": -0.06
    },

    "warm": {
        "brightness": 0.025,
        "contrast": 1.08,
        "saturation": 1.18,
        "gamma": 1.04,
        "rs": 0.025,
        "bs": -0.025,
        "rm": 0.08,
        "gm": 0.025,
        "bm": -0.08,
        "rh": 0.07,
        "bh": -0.05
    },

    "cool": {
        "brightness": -0.005,
        "contrast": 1.12,
        "saturation": 0.95,
        "gamma": 0.98,
        "rs": -0.035,
        "bs": 0.07,
        "rm": -0.08,
        "gm": 0.015,
        "bm": 0.10,
        "rh": -0.025,
        "bh": 0.06
    },

    "vibrant": {
        "brightness": 0.025,
        "contrast": 1.18,
        "saturation": 1.55,
        "gamma": 1.05
    },

    "moody": {
        "brightness": -0.065,
        "contrast": 1.30,
        "saturation": 0.72,
        "gamma": 0.85,
        "rs": -0.045,
        "gs": 0.035,
        "bs": 0.055,
        "rm": -0.025,
        "bm": 0.035
    },

    "vintage": {
        "brightness": 0.035,
        "contrast": 0.82,
        "saturation": 0.65,
        "gamma": 1.10,
        "rs": 0.035,
        "gs": 0.015,
        "bs": -0.025,
        "rm": 0.075,
        "gm": 0.035,
        "bm": -0.075,
        "rh": 0.05,
        "bh": -0.045
    },

    "bw": {
        "brightness": 0,
        "contrast": 1.25,
        "saturation": 0,
        "gamma": 1
    },

    "soft": {
        "brightness": 0.045,
        "contrast": 0.85,
        "saturation": 0.85,
        "gamma": 1.12,
        "rm": 0.025,
        "bm": 0.015,
        "rh": 0.035,
        "bh": 0.025
    }
}


COLOR_KEYS = [
    "rs", "gs", "bs",
    "rm", "gm", "bm",
    "rh", "gh", "bh"
]


def clamp(value, minimum, maximum):

    return max(minimum, min(maximum, value))


def interpolate(neutral, target, strength):

    return neutral + (target - neutral) * strength


# ==========================================
# CALCULATE FINAL PRESET SETTINGS
# ==========================================

def get_grade_settings(auto, preset, intensity):

    if preset not in PRESETS:

        raise ValueError("Invalid grading preset.")

    strength = clamp(
        float(intensity), 0, 100
    ) / 100.0

    style = PRESETS[preset]

    # ======================================
    # AUTOMATIC COLOR CORRECTION
    # ======================================

    if preset == "auto":

        brightness = auto.get("brightness", 0)
        contrast = auto.get("contrast", 1)
        saturation = auto.get("saturation", 1)
        gamma = auto.get("gamma", 1)

    # ======================================
    # CREATIVE COLOR GRADING
    # ======================================

    else:

        brightness = style.get("brightness", 0)
        contrast = style.get("contrast", 1)
        saturation = style.get("saturation", 1)
        gamma = style.get("gamma", 1)

    # ======================================
    # APPLY PRESET INTENSITY
    # ======================================

    settings = {

        "brightness": clamp(
            interpolate(0, brightness, strength),
            -0.15,
            0.15
        ),

        "contrast": clamp(
            interpolate(1, contrast, strength),
            0.65,
            1.50
        ),

        "saturation": clamp(
            interpolate(1, saturation, strength),
            0,
            2
        ),

        "gamma": clamp(
            interpolate(1, gamma, strength),
            0.65,
            1.40
        )
    }

    # ======================================
    # SHADOWS, MIDTONES AND HIGHLIGHTS
    # ======================================

    for key in COLOR_KEYS:

        target = style.get(key, 0)

        if preset == "auto" and key.endswith(("s", "m")):

            channel = {
                "r": "red",
                "g": "green",
                "b": "blue"
            }[key[0]]

            target = auto.get(channel, 0)

        settings[key] = clamp(
            interpolate(0, target, strength),
            -0.15,
            0.15
        )

    # ======================================
    # RETURN FINAL SETTINGS
    # ======================================

    return {
        key: round(value, 4)
        for key, value in settings.items()
    }
