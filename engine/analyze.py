
import cv2
import numpy as np
import sys
import json


def clamp(value, minimum, maximum):
    return float(np.clip(value, minimum, maximum))


def analyze_video(video_path):

    cap = cv2.VideoCapture(video_path)

    if not cap.isOpened():
        raise Exception("Unable to open video.")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if total_frames <= 0:
        cap.release()
        raise Exception("No video frames found.")

    # Sample frames throughout the video
    sample_count = min(20, total_frames)

    frame_positions = np.linspace(
        0,
        total_frames - 1,
        sample_count,
        dtype=int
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

        for position in frame_positions:

            cap.set(cv2.CAP_PROP_POS_FRAMES, int(position))

            success, frame = cap.read()

            if not success:
                continue

            # Resize for faster analysis
            frame = cv2.resize(frame, (320, 180))

            gray = cv2.cvtColor(
                frame,
                cv2.COLOR_BGR2GRAY
            )

            hsv = cv2.cvtColor(
                frame,
                cv2.COLOR_BGR2HSV
            )

            # Brightness and contrast
            brightness_values.append(np.mean(gray))
            contrast_values.append(np.std(gray))

            # Saturation
            saturation_values.append(
                np.mean(hsv[:, :, 1])
            )

            # Color channel analysis
            blue, green, red = cv2.split(frame)

            red_values.append(np.mean(red))
            green_values.append(np.mean(green))
            blue_values.append(np.mean(blue))

            # Shadow and highlight detection
            shadow_values.append(
                np.mean(gray < 50) * 100
            )

            highlight_values.append(
                np.mean(gray > 220) * 100
            )

    finally:
        cap.release()

    if not brightness_values:
        raise Exception("Unable to analyze video frames.")

    brightness = float(np.mean(brightness_values))
    contrast = float(np.mean(contrast_values))
    saturation = float(np.mean(saturation_values))

    red = float(np.mean(red_values))
    green = float(np.mean(green_values))
    blue = float(np.mean(blue_values))

    shadows = float(np.mean(shadow_values))
    highlights = float(np.mean(highlight_values))

    # Automatic brightness correction
    brightness_adjustment = clamp(
        (120 - brightness) / 255 * 0.4,
        -0.08,
        0.08
    )

    # Automatic contrast correction
    contrast_adjustment = clamp(
        1 + (55 - contrast) / 150,
        0.90,
        1.20
    )

    # Automatic saturation correction
    saturation_adjustment = clamp(
        1 + (95 - saturation) / 250,
        0.85,
        1.25
    )

    # Automatic gamma correction
    gamma_adjustment = clamp(
        1 + (120 - brightness) / 300,
        0.90,
        1.15
    )

    # Avoid excessive highlight enhancement
    if highlights > 15:
        brightness_adjustment = min(
            brightness_adjustment,
            0
        )

    # Gentle color balance correction
    average_color = (red + green + blue) / 3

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

    return {
        "success": True,

        "frames_analyzed": len(brightness_values),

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
            "brightness": round(brightness_adjustment, 4),
            "contrast": round(contrast_adjustment, 4),
            "saturation": round(saturation_adjustment, 4),
            "gamma": round(gamma_adjustment, 4),
            "red": round(red_adjustment, 4),
            "green": round(green_adjustment, 4),
            "blue": round(blue_adjustment, 4)
        }
    }


if __name__ == "__main__":

    try:

        if len(sys.argv) < 2:
            raise Exception("Video path is required.")

        video_path = sys.argv[1]

        result = analyze_video(video_path)

        print(json.dumps(result, indent=4))

    except Exception as error:

        print(json.dumps({
            "success": False,
            "message": str(error)
        }))

        sys.exit(1)
