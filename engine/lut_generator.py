import json
import math
from pathlib import Path


# ==========================================
# DIRECTORY CONFIGURATION
# ==========================================

ROOT_DIR = Path(__file__).resolve().parent.parent

LUT_DIR = ROOT_DIR / "luts"

BUILTIN_DIR = LUT_DIR / "builtin"

CUSTOM_DIR = LUT_DIR / "custom"

LUT_SIZE = 33

BUILTIN_DIR.mkdir(parents=True, exist_ok=True)

CUSTOM_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def clamp(value, minimum=0.0, maximum=1.0):

    return max(minimum, min(maximum, value))


def clamp_rgb(r, g, b):

    return (
        clamp(r),
        clamp(g),
        clamp(b)
    )


def luminance(r, g, b):

    return (
        0.2126 * r +
        0.7152 * g +
        0.0722 * b
    )


def mix(original, target, amount):

    return original + (target - original) * amount


def smoothstep(edge0, edge1, value):

    t = clamp(
        (value - edge0) / (edge1 - edge0)
    )

    return t * t * (3.0 - 2.0 * t)


# ==========================================
# COLOR ADJUSTMENT FUNCTIONS
# ==========================================

def adjust_brightness(r, g, b, amount):

    return clamp_rgb(
        r + amount,
        g + amount,
        b + amount
    )


def adjust_contrast(r, g, b, amount):

    return clamp_rgb(
        (r - 0.5) * amount + 0.5,
        (g - 0.5) * amount + 0.5,
        (b - 0.5) * amount + 0.5
    )


def adjust_saturation(r, g, b, amount):

    gray = luminance(r, g, b)

    return clamp_rgb(
        gray + (r - gray) * amount,
        gray + (g - gray) * amount,
        gray + (b - gray) * amount
    )


def adjust_gamma(r, g, b, gamma):

    gamma = max(0.01, gamma)

    inverse = 1.0 / gamma

    return clamp_rgb(
        math.pow(clamp(r), inverse),
        math.pow(clamp(g), inverse),
        math.pow(clamp(b), inverse)
    )


def lift_blacks(r, g, b, amount):

    return clamp_rgb(
        mix(r, 1.0, amount),
        mix(g, 1.0, amount),
        mix(b, 1.0, amount)
    )


def compress_highlights(r, g, b, amount):

    def compress(value):

        weight = smoothstep(
            0.5,
            1.0,
            value
        )

        return value - amount * weight

    return clamp_rgb(
        compress(r),
        compress(g),
        compress(b)
    )


# ==========================================
# SPLIT TONING
# ==========================================

def split_toning(
    r,
    g,
    b,
    shadow_color,
    highlight_color,
    shadow_strength=1.0,
    highlight_strength=1.0
):

    light = luminance(r, g, b)

    shadow_weight = (
        1.0 - smoothstep(0.0, 0.65, light)
    ) * shadow_strength

    highlight_weight = smoothstep(
        0.35,
        1.0,
        light
    ) * highlight_strength

    r += (
        shadow_color[0] * shadow_weight +
        highlight_color[0] * highlight_weight
    )

    g += (
        shadow_color[1] * shadow_weight +
        highlight_color[1] * highlight_weight
    )

    b += (
        shadow_color[2] * shadow_weight +
        highlight_color[2] * highlight_weight
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 1 - TEAL AND ORANGE
# ==========================================

def teal_orange(r, g, b):

    r, g, b = adjust_contrast(
        r, g, b, 1.12
    )

    r, g, b = adjust_saturation(
        r, g, b, 1.08
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            -0.045,
            0.035,
            0.055
        ),

        highlight_color=(
            0.065,
            0.025,
            -0.035
        )
    )

    r, g, b = compress_highlights(
        r, g, b, 0.025
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 2 - VINTAGE FILM
# ==========================================

def vintage_film(r, g, b):

    r, g, b = adjust_saturation(
        r, g, b, 0.72
    )

    r, g, b = adjust_contrast(
        r, g, b, 0.88
    )

    r, g, b = lift_blacks(
        r, g, b, 0.045
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            0.025,
            0.015,
            -0.015
        ),

        highlight_color=(
            0.055,
            0.025,
            -0.045
        )
    )

    r, g, b = compress_highlights(
        r, g, b, 0.045
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 3 - DARK CINEMATIC
# ==========================================

def dark_cinematic(r, g, b):

    r, g, b = adjust_brightness(
        r, g, b, -0.035
    )

    r, g, b = adjust_contrast(
        r, g, b, 1.22
    )

    r, g, b = adjust_saturation(
        r, g, b, 0.82
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            -0.035,
            0.005,
            0.055
        ),

        highlight_color=(
            0.025,
            0.010,
            -0.015
        )
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 4 - SOFT PASTEL
# ==========================================

def soft_pastel(r, g, b):

    r, g, b = adjust_gamma(
        r, g, b, 1.12
    )

    r, g, b = adjust_contrast(
        r, g, b, 0.86
    )

    r, g, b = adjust_saturation(
        r, g, b, 0.78
    )

    r, g, b = lift_blacks(
        r, g, b, 0.035
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            0.015,
            0.005,
            0.025
        ),

        highlight_color=(
            0.035,
            0.020,
            0.015
        )
    )

    r, g, b = compress_highlights(
        r, g, b, 0.035
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 5 - GOLDEN HOUR
# ==========================================

def golden_hour(r, g, b):

    r, g, b = adjust_gamma(
        r, g, b, 1.06
    )

    r, g, b = adjust_saturation(
        r, g, b, 1.10
    )

    r, g, b = adjust_contrast(
        r, g, b, 1.04
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            0.025,
            0.005,
            -0.025
        ),

        highlight_color=(
            0.080,
            0.035,
            -0.055
        )
    )

    r, g, b = compress_highlights(
        r, g, b, 0.025
    )

    return clamp_rgb(r, g, b)


# ==========================================
# LUT 6 - MATTE FILM
# ==========================================

def matte_film(r, g, b):

    r, g, b = adjust_contrast(
        r, g, b, 0.90
    )

    r, g, b = adjust_saturation(
        r, g, b, 0.86
    )

    r, g, b = lift_blacks(
        r, g, b, 0.075
    )

    r, g, b = split_toning(
        r,
        g,
        b,

        shadow_color=(
            -0.015,
            0.015,
            0.020
        ),

        highlight_color=(
            0.025,
            0.010,
            -0.020
        )
    )

    r, g, b = compress_highlights(
        r, g, b, 0.055
    )

    return clamp_rgb(r, g, b)


# ==========================================
# BUILT-IN LUT LIBRARY
# ==========================================

BUILTIN_LUTS = [

    {
        "id": "teal-orange",
        "name": "Teal & Orange",
        "filename": "teal-orange.cube",
        "category": "Cinematic",
        "description": (
            "Cool teal shadows with warm orange highlights."
        ),
        "function": teal_orange
    },

    {
        "id": "vintage-film",
        "name": "Vintage Film",
        "filename": "vintage-film.cube",
        "category": "Vintage",
        "description": (
            "Warm faded colors inspired by retro film."
        ),
        "function": vintage_film
    },

    {
        "id": "dark-cinematic",
        "name": "Dark Cinematic",
        "filename": "dark-cinematic.cube",
        "category": "Cinematic",
        "description": (
            "Deep shadows, strong contrast and cool tones."
        ),
        "function": dark_cinematic
    },

    {
        "id": "soft-pastel",
        "name": "Soft Pastel",
        "filename": "soft-pastel.cube",
        "category": "Soft",
        "description": (
            "Soft contrast with delicate pastel colors."
        ),
        "function": soft_pastel
    },

    {
        "id": "golden-hour",
        "name": "Golden Hour",
        "filename": "golden-hour.cube",
        "category": "Warm",
        "description": (
            "Warm sunlight-inspired golden highlights."
        ),
        "function": golden_hour
    },

    {
        "id": "matte-film",
        "name": "Matte Film",
        "filename": "matte-film.cube",
        "category": "Film",
        "description": (
            "Lifted blacks with muted cinematic colors."
        ),
        "function": matte_film
    }

]


# ==========================================
# GENERATE CUBE FILE
# ==========================================

def generate_cube_file(
    output_path,
    title,
    transform,
    size=LUT_SIZE
):

    if size < 2 or size > 65:

        raise ValueError(
            "LUT size must be between 2 and 65."
        )

    output_path = Path(output_path)

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    temporary_path = output_path.with_suffix(
        ".cube.tmp"
    )

    total_points = size ** 3

    points_written = 0

    try:

        with open(
            temporary_path,
            "w",
            encoding="ascii"
        ) as file:

            # Standard CUBE header.

            file.write(
                f'TITLE "{title}"\n'
            )

            file.write(
                f"LUT_3D_SIZE {size}\n"
            )

            file.write(
                "DOMAIN_MIN 0.0 0.0 0.0\n"
            )

            file.write(
                "DOMAIN_MAX 1.0 1.0 1.0\n\n"
            )

            # CUBE ordering:
            # Red changes fastest.
            # Blue changes slowest.

            for blue_index in range(size):

                b = blue_index / (size - 1)

                for green_index in range(size):

                    g = green_index / (size - 1)

                    for red_index in range(size):

                        r = red_index / (size - 1)

                        new_r, new_g, new_b = transform(
                            r,
                            g,
                            b
                        )

                        new_r, new_g, new_b = clamp_rgb(
                            new_r,
                            new_g,
                            new_b
                        )

                        file.write(
                            f"{new_r:.6f} "
                            f"{new_g:.6f} "
                            f"{new_b:.6f}\n"
                        )

                        points_written += 1

        if points_written != total_points:

            raise RuntimeError(
                "Incorrect LUT point count."
            )

        temporary_path.replace(output_path)

    finally:

        if temporary_path.exists():

            temporary_path.unlink()

    return {

        "filename": output_path.name,

        "size": size,

        "points": points_written,

        "file_size": output_path.stat().st_size

    }


# ==========================================
# GENERATE COMPLETE LUT LIBRARY
# ==========================================

def generate_builtin_library():

    print("=" * 50)

    print("AUTO COLOR GRADER - LUT GENERATOR")

    print("=" * 50)

    print(f"LUT directory: {BUILTIN_DIR}")

    print(f"Cube size: {LUT_SIZE}")

    print(f"Points per LUT: {LUT_SIZE ** 3}")

    print()

    library = []

    for lut in BUILTIN_LUTS:

        print(
            f"Generating {lut['name']}..."
        )

        output_path = (
            BUILTIN_DIR / lut["filename"]
        )

        result = generate_cube_file(

            output_path=output_path,

            title=lut["name"],

            transform=lut["function"],

            size=LUT_SIZE

        )

        metadata = {

            "id": lut["id"],

            "name": lut["name"],

            "filename": lut["filename"],

            "category": lut["category"],

            "description": lut["description"],

            "type": "builtin",

            "cubeSize": LUT_SIZE,

            "points": result["points"],

            "fileSize": result["file_size"]

        }

        library.append(metadata)

        print(
            f"  Created: {result['filename']}"
        )

        print(
            f"  Points: {result['points']}"
        )

        print(
            f"  Size: "
            f"{result['file_size'] / 1024:.2f} KB"
        )

        print()

    # Generate LUT metadata for future API.

    manifest_path = (
        BUILTIN_DIR / "library.json"
    )

    temporary_manifest = (
        BUILTIN_DIR / "library.json.tmp"
    )

    manifest = {

        "version": "1.0.0",

        "cubeSize": LUT_SIZE,

        "totalLuts": len(library),

        "luts": library

    }

    with open(
        temporary_manifest,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            manifest,
            file,
            indent=4,
            ensure_ascii=False
        )

    temporary_manifest.replace(
        manifest_path
    )

    print("=" * 50)

    print(
        f"Successfully generated "
        f"{len(library)} built-in LUTs."
    )

    print(
        f"Library manifest: {manifest_path.name}"
    )

    print("=" * 50)

    return manifest


# ==========================================
# MAIN EXECUTION
# ==========================================

if __name__ == "__main__":

    try:

        generate_builtin_library()

    except Exception as error:

        print()

        print(
            f"LUT generation failed: {error}"
        )

        raise SystemExit(1)