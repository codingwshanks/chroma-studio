
import os
import sys
import json
import time

# ==========================================
# ANALYSIS CONFIGURATION
# ==========================================

ANALYSIS_MODE = os.getenv(
    "ANALYSIS_MODE",
    "fast" if os.getenv("NODE_ENV") == "production"
    else "standard"
).strip().lower()

if ANALYSIS_MODE not in ("fast", "standard"):
    ANALYSIS_MODE = "standard"

FAST_MODE = ANALYSIS_MODE == "fast"

if FAST_MODE:
    os.environ.setdefault(
        "OPENCV_FFMPEG_THREADS", "1"
    )
    os.environ.setdefault("OMP_NUM_THREADS", "1")
    os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import cv2
import numpy as np

if FAST_MODE:
    cv2.setNumThreads(1)

SAMPLE_COUNT = 5 if FAST_MODE else 20

ANALYSIS_WIDTH = 160 if FAST_MODE else 320
ANALYSIS_HEIGHT = 90 if FAST_MODE else 180


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def clamp(value, minimum, maximum):

    return float(
        max(minimum, min(maximum, value))
    )


def open_video(video_path):

    cap = None

    # Limit decoder threads where supported
    if FAST_MODE and hasattr(cv2, "CAP_PROP_N_THREADS"):

        try:

            cap = cv2.VideoCapture(
                video_path,
                cv2.CAP_FFMPEG,
                [
                    cv2.CAP_PROP_N_THREADS,
                    1
                ]
            )

            if cap.isOpened():
                return cap

            cap.release()

        except cv2.error:

            if cap is not None:
                cap.release()

    # Compatible fallback
    return cv2.VideoCapture(video_path)


# ==========================================
# VIDEO ANALYSIS ENGINE
# ==========================================

def analyze_video(video_path):

    start_time = time.perf_counter()

    cap = open_video(video_path)

    if not cap.isOpened():

        cap.release()

        raise Exception(
            "Unable to open video."
        )

    brightness_values = []
    contrast_values = []
    saturation_values = []

    red_values = []
    green_values = []
    blue_values = []

    shadow_values = []
    highlight_values = []

    try:

        total_frames = int(
            cap.get(cv2.CAP_PROP_FRAME_COUNT)
        )

        if total_frames <= 0:

            raise Exception(
                "No video frames found."
            )

        sample_count = min(
            SAMPLE_COUNT,
            total_frames
        )

        # Avoid seeking to the very last frame
        # in fast mode.
        if FAST_MODE:

            last_position = int(
                (total_frames - 1) * 0.90
            )

        else:

            last_position = total_frames - 1

        frame_positions = np.unique(
            np.linspace(
                0,
                last_position,
                sample_count,
                dtype=int
            )
        )

        for position in frame_positions:

            position = int(position)

            # Avoid unnecessary initial seek
            if position != 0:

                cap.set(
                    cv2.CAP_PROP_POS_FRAMES,
                    position
                )

            success, frame = cap.read()

            if not success or frame is None:
                continue

            # Smaller frames reduce analysis cost
            frame = cv2.resize(
                frame,
                (
                    ANALYSIS_WIDTH,
                    ANALYSIS_HEIGHT
                ),
                interpolation=cv2.INTER_AREA
            )

            gray = cv2.cvtColor(
                frame,
                cv2.COLOR_BGR2GRAY
            )

            hsv = cv2.cvtColor(
                frame,
                cv2.COLOR_BGR2HSV
            )

            # Brightness and contrast
            mean, std = cv2.meanStdDev(gray)

            brightness_values.append(
                float(mean[0, 0])
            )

            contrast_values.append(
                float(std[0, 0])
            )

            # Saturation
            saturation_values.append(
                float(cv2.mean(hsv)[1])
            )

            # Calculate channel means without
            # creating three separate arrays
            blue, green, red, _ = cv2.mean(frame)

            red_values.append(red)
            green_values.append(green)
            blue_values.append(blue)

            # Shadow and highlight percentages
            pixel_count = gray.size

            shadow_count = cv2.countNonZero(
                cv2.compare(
                    gray,
                    50,
                    cv2.CMP_LT
                )
            )

            highlight_count = cv2.countNonZero(
                cv2.compare(
                    gray,
                    220,
                    cv2.CMP_GT
                )
            )

            shadow_values.append(
                shadow_count / pixel_count * 100
            )

            highlight_values.append(
                highlight_count / pixel_count * 100
            )

    finally:

        cap.release()

    if not brightness_values:

        raise Exception(
            "Unable to analyze video frames."
        )

    # ==========================================
    # AGGREGATE FRAME ANALYSIS
    # ==========================================

    brightness = float(
        np.mean(brightness_values)
    )

    contrast = float(
        np.mean(contrast_values)
    )

    saturation = float(
        np.mean(saturation_values)
    )

    red = float(np.mean(red_values))
    green = float(np.mean(green_values))
    blue = float(np.mean(blue_values))

    shadows = float(
        np.mean(shadow_values)
    )

    highlights = float(
        np.mean(highlight_values)
    )

    # ==========================================
    # AUTOMATIC COLOR CORRECTION
    # ==========================================

    brightness_adjustment = clamp(
        (120 - brightness) / 255 * 0.4,
        -0.08,
        0.08
    )

    contrast_adjustment = clamp(
        1 + (55 - contrast) / 150,
        0.90,
        1.20
    )

    saturation_adjustment = clamp(
        1 + (95 - saturation) / 250,
        0.85,
        1.25
    )

    gamma_adjustment = clamp(
        1 + (120 - brightness) / 300,
        0.90,
        1.15
    )

    # Protect bright areas
    if highlights > 15:

        brightness_adjustment = min(
            brightness_adjustment,
            0
        )

    # ==========================================
    # COLOR BALANCE
    # ==========================================

    average_color = (
        red + green + blue
    ) / 3

    red_adjustment = clamp(
        (average_color - red) / 255 * 0.3,
        -0.03,
        0.03
    )

    green_adjustment = clamp(
        (average_color - green) / 255 * 0.3,
        -0.03,
        0.03
    )

    blue_adjustment = clamp(
        (average_color - blue) / 255 * 0.3,
        -0.03,
        0.03
    )

    processing_time = round(
        time.perf_counter() - start_time,
        3
    )

    # Send diagnostics to stderr so that
    # stdout remains valid JSON.
    print(
        f"[Analysis] Mode: {ANALYSIS_MODE} | "
        f"Frames: {len(brightness_values)} | "
        f"Time: {processing_time}s",
        file=sys.stderr,
        flush=True
    )

    # ==========================================
    # RETURN ANALYSIS RESULT
    # ==========================================

    return {

        "success": True,

        "frames_analyzed": len(
            brightness_values
        ),

        "analysis_mode": ANALYSIS_MODE,

        "processing_time": processing_time,

        "analysis": {

            "brightness": round(brightness, 2),

            "contrast": round(contrast, 2),

            "saturation": round(saturation, 2),

            "shadows": round(shadows, 2),

            "highlights": round(highlights, 2),

            "color_balance": {

                "red": round(red, 2),

                "green": round(green, 2),

                "blue": round(blue, 2)

            }

        },

        "adjustments": {

            "brightness": round(
                brightness_adjustment, 4
            ),

            "contrast": round(
                contrast_adjustment, 4
            ),

            "saturation": round(
                saturation_adjustment, 4
            ),

            "gamma": round(
                gamma_adjustment, 4
            ),

            "red": round(
                red_adjustment, 4
            ),

            "green": round(
                green_adjustment, 4
            ),

            "blue": round(
                blue_adjustment, 4
            )

        }

    }


# ==========================================
# COMMAND LINE EXECUTION
# ==========================================

if __name__ == "__main__":

    try:

        if len(sys.argv) < 2:

            raise Exception(
                "Video path is required."
            )

        video_path = sys.argv[1]

        result = analyze_video(video_path)

        print(
            json.dumps(
                result,
                indent=4,
                allow_nan=False
            )
        )

    except Exception as error:

        print(
            json.dumps({

                "success": False,

                "message": str(error)

            })
        )

        sys.exit(1)
