
# ==========================================
# CHROMA STUDIO — MANUAL COLOR ADJUSTMENTS
# ==========================================


def clamp(value, minimum, maximum):

    return max(minimum, min(maximum, value))


# ==========================================
# APPLY MANUAL COLOR ADJUSTMENTS
# ==========================================

def apply_manual_adjustments(settings, manual):

    settings = settings.copy()

    manual = manual or {}

    # ======================================
    # BASIC COLOR ADJUSTMENTS
    # ======================================

    brightness = manual.get("brightness", 0) / 100

    contrast = manual.get("contrast", 0) / 100

    saturation = manual.get("saturation", 0) / 100

    exposure = manual.get("exposure", 0) / 100

    temperature = manual.get("temperature", 0) / 100

    # ======================================
    # ADVANCED COLOR ADJUSTMENTS
    # ======================================

    highlights = manual.get("highlights", 0) / 100

    shadows = manual.get("shadows", 0) / 100

    tint = manual.get("tint", 0) / 100

    sharpness = manual.get("sharpness", 0) / 100

    fade = manual.get("fade", 0) / 100

    vignette = manual.get("vignette", 0) / 100

    grain = manual.get("grain", 0) / 100

    # ======================================
    # 1. BRIGHTNESS
    # ======================================

    settings["brightness"] = clamp(

        settings["brightness"] + brightness * 0.25,

        -0.40,

        0.40

    )

    # ======================================
    # 2. CONTRAST
    # ======================================

    settings["contrast"] = clamp(

        settings["contrast"] * (1 + contrast * 0.75),

        0.25,

        2.50

    )

    # ======================================
    # 3. SATURATION
    # ======================================

    settings["saturation"] = clamp(

        settings["saturation"] * (1 + saturation),

        0,

        3

    )

    # ======================================
    # 4. EXPOSURE
    # ======================================

    # Adjust overall brightness.

    settings["brightness"] = clamp(

        settings["brightness"] + exposure * 0.20,

        -0.40,

        0.40

    )

    # Adjust midtone brightness.

    settings["gamma"] = clamp(

        settings["gamma"] * (1 + exposure * 0.25),

        0.40,

        2.00

    )

    # ======================================
    # 5. COLOR TEMPERATURE
    # ======================================

    # Positive values produce warmer tones.
    # Negative values produce cooler tones.

    for key in ["rm", "rh"]:

        settings[key] = clamp(

            settings[key] + temperature * 0.15,

            -0.30,

            0.30

        )

    for key in ["bm", "bh"]:

        settings[key] = clamp(

            settings[key] - temperature * 0.15,

            -0.30,

            0.30

        )

    # ======================================
    # 6. TINT
    # ======================================

    # Green to magenta color adjustment.

    for key in ["gs", "gm", "gh"]:

        settings[key] = clamp(

            settings[key] - tint * 0.10,

            -0.30,

            0.30

        )

    for key in [

        "rs", "rm", "rh",

        "bs", "bm", "bh"

    ]:

        settings[key] = clamp(

            settings[key] + tint * 0.05,

            -0.30,

            0.30

        )

    # ======================================
    # 7. HIGHLIGHTS
    # ======================================

    settings["highlights"] = clamp(

        highlights,

        -1,

        1

    )

    # ======================================
    # 8. SHADOWS
    # ======================================

    settings["shadows"] = clamp(

        shadows,

        -1,

        1

    )

    # ======================================
    # 9. SHARPNESS
    # ======================================

    settings["sharpness"] = clamp(

        sharpness * 1.5,

        0,

        1.5

    )

    # ======================================
    # 10. FADE
    # ======================================

    settings["fade"] = clamp(

        fade,

        0,

        1

    )

    # ======================================
    # 11. VIGNETTE
    # ======================================

    settings["vignette"] = clamp(

        vignette,

        0,

        1

    )

    # ======================================
    # 12. FILM GRAIN
    # ======================================

    settings["grain"] = clamp(

        grain * 20,

        0,

        20

    )

    # ======================================
    # RETURN FINAL GRADING SETTINGS
    # ======================================

    return {

        key: round(value, 4)

        for key, value in settings.items()

    }


# ==========================================
# ADVANCED FFMPEG FILTER BUILDER
# ==========================================

def build_advanced_filters(settings):

    filters = []

    highlights = settings.get("highlights", 0)

    shadows = settings.get("shadows", 0)

    sharpness = settings.get("sharpness", 0)

    fade = settings.get("fade", 0)

    vignette = settings.get("vignette", 0)

    grain = settings.get("grain", 0)

    # ======================================
    # HIGHLIGHTS AND SHADOWS
    # ======================================

    if highlights != 0 or shadows != 0:

        shadow_point = clamp(

            0.25 + shadows * 0.15,

            0.10,

            0.40

        )

        highlight_point = clamp(

            0.75 + highlights * 0.15,

            0.60,

            0.90

        )

        filters.append(

            f"curves=master='"

            f"0/0 "

            f"0.25/{shadow_point:.4f} "

            f"0.5/0.5 "

            f"0.75/{highlight_point:.4f} "

            f"1/1'"

        )

    # ======================================
    # FADE / LIFTED BLACKS
    # ======================================

    if fade > 0:

        black_point = fade * 0.15

        white_point = 1 - fade * 0.08

        filters.append(

            f"curves=master='"

            f"0/{black_point:.4f} "

            f"1/{white_point:.4f}'"

        )

    # ======================================
    # SHARPNESS
    # ======================================

    if sharpness > 0:

        filters.append(

            f"unsharp=5:5:{sharpness:.4f}:5:5:0"

        )

    # ======================================
    # VIGNETTE
    # ======================================

    if vignette > 0:

        angle = vignette * 0.8

        filters.append(

            f"vignette=angle={angle:.4f}"

        )

    # ======================================
    # FILM GRAIN
    # ======================================

    if grain > 0:

        strength = round(grain)

        if strength > 0:

            filters.append(

                f"noise=alls={strength}:allf=t+u"

            )

    # ======================================
    # RETURN FFMPEG FILTERS
    # ======================================

    return filters


# ==========================================
# END OF MANUAL COLOR ADJUSTMENT ENGINE
# ==========================================
