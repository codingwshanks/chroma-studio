
PRESETS = {

    "auto": {
        "brightness": 0,
        "contrast": 1,
        "saturation": 1,
        "gamma": 1
    },

    "cinematic": {
        "brightness": -0.015,
        "contrast": 1.15,
        "saturation": 0.90,
        "gamma": 0.98,
        "rs": -0.04,
        "gs": 0.02,
        "bs": 0.05,
        "rh": 0.05,
        "bh": -0.04
    },

    "warm": {
        "brightness": 0.015,
        "contrast": 1.05,
        "saturation": 1.12,
        "gamma": 1.04,
        "rm": 0.05,
        "bm": -0.05,
        "rh": 0.04,
        "bh": -0.03
    },

    "cool": {
        "brightness": 0,
        "contrast": 1.08,
        "saturation": 0.95,
        "gamma": 1,
        "rm": -0.05,
        "bm": 0.07,
        "bs": 0.04
    },

    "vibrant": {
        "brightness": 0.02,
        "contrast": 1.12,
        "saturation": 1.40,
        "gamma": 1.05
    },

    "moody": {
        "brightness": -0.045,
        "contrast": 1.22,
        "saturation": 0.78,
        "gamma": 0.88,
        "rs": -0.025,
        "gs": 0.025,
        "bs": 0.035
    },

    "vintage": {
        "brightness": 0.025,
        "contrast": 0.85,
        "saturation": 0.70,
        "gamma": 1.08,
        "rm": 0.04,
        "gm": 0.015,
        "bm": -0.04
    },

    "bw": {
        "brightness": 0,
        "contrast": 1.18,
        "saturation": 0,
        "gamma": 1
    },

    "soft": {
        "brightness": 0.035,
        "contrast": 0.90,
        "saturation": 0.90,
        "gamma": 1.08,
        "rh": 0.025,
        "bh": 0.015
    }
}


def clamp(value, minimum, maximum):
    return max(minimum, min(maximum, value))


def get_grade_settings(auto, preset, intensity):

    if preset not in PRESETS:
        raise ValueError("Invalid grading preset.")

    strength = clamp(float(intensity), 0, 100) / 100

    style = PRESETS[preset]

    # Combine automatic corrections with selected preset
    brightness = auto["brightness"] + style.get("brightness", 0)

    contrast = auto["contrast"] * style.get("contrast", 1)

    saturation = auto["saturation"] * style.get("saturation", 1)

    gamma = auto["gamma"] * style.get("gamma", 1)

    settings = {
        "brightness": clamp(
            brightness * strength, -0.15, 0.15
        ),

        "contrast": clamp(
            1 + (contrast - 1) * strength, 0.65, 1.50
        ),

        "saturation": clamp(
            1 + (saturation - 1) * strength, 0, 2
        ),

        "gamma": clamp(
            1 + (gamma - 1) * strength, 0.65, 1.40
        )
    }

    # Shadows, midtones and highlights
    for key in [
        "rs", "gs", "bs",
        "rm", "gm", "bm",
        "rh", "gh", "bh"
    ]:

        base = 0

        if preset != "bw" and key.endswith(("s", "m")):

            channel = {
                "r": "red",
                "g": "green",
                "b": "blue"
            }[key[0]]

            base = auto.get(channel, 0)

        settings[key] = clamp(
            (base + style.get(key, 0)) * strength,
            -0.15,
            0.15
        )

    return {
        key: round(value, 4)
        for key, value in settings.items()
    }
