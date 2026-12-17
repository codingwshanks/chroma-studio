import os
import sys
import json
import time
import queue
import math
import shutil
import tempfile
import threading
import subprocess

from pathlib import Path

from analyze import analyze_video
from presets import get_grade_settings

from adjustments import (
    apply_manual_adjustments,
    build_advanced_filters
)

from lut_validator import validate_lut_file


# ==========================================
# DIRECTORY CONFIGURATION
# ==========================================

ROOT_DIR = Path(__file__).resolve().parent.parent

LUT_DIR = ROOT_DIR / "luts"

BUILTIN_LUT_DIR = LUT_DIR / "builtin"

CUSTOM_LUT_DIR = LUT_DIR / "custom"

TEMP_DIR = ROOT_DIR / "temp"

TEMP_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# EXPORT CONFIGURATION
# ==========================================

RESOLUTIONS = {
    "480": (854, 480),
    "720": (1280, 720),
    "1080": (1920, 1080),
    "original": None
}

QUALITY_SETTINGS = {

    "low": {
        "crf": 28,
        "preset": "ultrafast",
        "gpu_quality": 28,
        "audio_bitrate": "96k"
    },

    "balanced": {
        "crf": 23,
        "preset": "ultrafast",
        "gpu_quality": 23,
        "audio_bitrate": "128k"
    },

    "high": {
        "crf": 18,
        "preset": "fast",
        "gpu_quality": 18,
        "audio_bitrate": "192k"
    }
}

ALLOWED_ENCODERS = [
    "auto",
    "cpu",
    "gpu"
]

RENDER_TIMEOUT = 300

# Resource-constrained server configuration
FAST_RENDER_MODE = (
    os.getenv(
        "RENDER_MODE",
        "fast" if os.getenv("NODE_ENV") == "production"
        else "standard"
    ).strip().lower() == "fast"
)

RENDER_THREADS = 1

# ==========================================
# CUSTOM EXCEPTIONS
# ==========================================

class ExportCancelled(Exception):
    pass


class RenderTimeout(Exception):
    pass


class RenderFailed(Exception):
    pass


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def log(message):

    print(
        message,
        file=sys.stderr,
        flush=True
    )


def remove_file(file_path):

    if file_path and os.path.isfile(file_path):

        try:

            os.remove(file_path)

        except OSError:

            pass


def check_cancellation(cancel_file):

    if cancel_file and os.path.exists(cancel_file):

        raise ExportCancelled(
            "Video export cancelled."
        )


def clamp(value, minimum=0.0, maximum=1.0):

    return max(
        minimum,
        min(maximum, value)
    )


# ==========================================
# REAL-TIME PROGRESS REPORTING
# ==========================================

def report_progress(
    percentage,
    stage,
    elapsed=0,
    remaining=None,
    speed=None,
    encoder=None
):

    progress_data = {

        "percentage": round(
            max(0, min(100, percentage)),
            2
        ),

        "stage": stage,

        "elapsed": round(elapsed, 2),

        "remaining": (
            round(remaining, 2)
            if remaining is not None
            else None
        ),

        "speed": speed,

        "encoder": encoder
    }

    print(
        "PROGRESS:" + json.dumps(progress_data),
        file=sys.stderr,
        flush=True
    )


# ==========================================
# LUT CONFIGURATION VALIDATION
# ==========================================

def validate_lut_configuration(
    lut_path,
    lut_intensity
):

    try:

        lut_intensity = float(lut_intensity)

    except (ValueError, TypeError):

        raise ValueError(
            "Invalid LUT intensity."
        )

    if (
        not math.isfinite(lut_intensity)
        or not 0 <= lut_intensity <= 100
    ):

        raise ValueError(
            "LUT intensity must be between 0 and 100."
        )

    if not lut_path:

        return None, lut_intensity

    lut_path = Path(lut_path).resolve()

    allowed_directories = [

        BUILTIN_LUT_DIR.resolve(),

        CUSTOM_LUT_DIR.resolve(),

        TEMP_DIR.resolve()
    ]

    if lut_path.parent not in allowed_directories:

        raise ValueError(
            "Invalid LUT file location."
        )

    if lut_path.suffix.lower() != ".cube":

        raise ValueError(
            "Only .cube LUT files are supported."
        )

    if not lut_path.is_file():

        raise ValueError(
            "Selected LUT file was not found."
        )

    return lut_path, lut_intensity


# ==========================================
# READ CUBE RGB DATA
# ==========================================

def read_cube_points(
    lut_path,
    cancel_file=None
):

    points = []

    with open(
        lut_path,
        "r",
        encoding="utf-8-sig"
    ) as file:

        for line_number, raw_line in enumerate(file):

            if line_number % 4096 == 0:

                check_cancellation(cancel_file)

            line = raw_line.strip()

            if not line or line.startswith("#"):

                continue

            keyword = line.split()[0].upper()

            if keyword in {

                "TITLE",

                "LUT_3D_SIZE",

                "DOMAIN_MIN",

                "DOMAIN_MAX"
            }:

                continue

            line = line.split("#", 1)[0].strip()

            if not line:

                continue

            values = line.split()

            if len(values) != 3:

                raise ValueError(
                    "Invalid RGB data in LUT."
                )

            points.append(
                tuple(float(value) for value in values)
            )

    return points


# ==========================================
# CREATE INTENSITY-ADJUSTED LUT
# ==========================================

def create_blended_lut(
    source_path,
    destination_path,
    validation,
    intensity,
    cancel_file=None
):

    cube_size = validation["cubeSize"]

    domain_min = validation["domainMin"]

    domain_max = validation["domainMax"]

    # Intermediate intensities use a blend
    # between an identity LUT and the selected LUT.
    #
    # This implementation requires a standard
    # 0-1 input domain and 0-1 output values.

    if (
        domain_min != [0.0, 0.0, 0.0]
        or domain_max != [1.0, 1.0, 1.0]
    ):

        raise ValueError(
            "Partial LUT intensity requires "
            "a standard 0-1 input domain. "
            "Use 100% intensity for this LUT."
        )

    if (
        validation["minimumValue"] < 0.0
        or validation["maximumValue"] > 1.0
    ):

        raise ValueError(
            "Partial LUT intensity requires "
            "RGB output values between 0 and 1. "
            "Use 100% intensity for this LUT."
        )

    points = read_cube_points(
        source_path,
        cancel_file
    )

    expected_points = cube_size ** 3

    if len(points) != expected_points:

        raise ValueError(
            "Incorrect LUT RGB point count."
        )

    strength = intensity / 100.0

    denominator = cube_size - 1

    index = 0

    with open(
        destination_path,
        "w",
        encoding="ascii",
        newline="\n"
    ) as file:

        file.write(
            'TITLE "Intensity Adjusted LUT"\n'
        )

        file.write(
            f"LUT_3D_SIZE {cube_size}\n"
        )

        file.write(
            "DOMAIN_MIN 0.0 0.0 0.0\n"
        )

        file.write(
            "DOMAIN_MAX 1.0 1.0 1.0\n"
        )

        # CUBE format:
        # Red changes fastest.
        # Blue changes slowest.

        for blue_index in range(cube_size):

            check_cancellation(cancel_file)

            blue = blue_index / denominator

            for green_index in range(cube_size):

                green = green_index / denominator

                for red_index in range(cube_size):

                    red = red_index / denominator

                    lut_red, lut_green, lut_blue = (
                        points[index]
                    )

                    blended_red = (

                        red * (1.0 - strength)

                        + lut_red * strength
                    )

                    blended_green = (

                        green * (1.0 - strength)

                        + lut_green * strength
                    )

                    blended_blue = (

                        blue * (1.0 - strength)

                        + lut_blue * strength
                    )

                    file.write(

                        f"{clamp(blended_red):.8f} "

                        f"{clamp(blended_green):.8f} "

                        f"{clamp(blended_blue):.8f}\n"
                    )

                    index += 1

    log(
        f"Intensity-adjusted LUT created: "
        f"{intensity}%"
    )


# ==========================================
# PREPARE LUT FOR VIDEO RENDERING
# ==========================================

def prepare_lut(
    lut_path,
    lut_intensity,
    lut_name=None,
    lut_id=None,
    cancel_file=None
):

    lut_path, lut_intensity = (
        validate_lut_configuration(
            lut_path,
            lut_intensity
        )
    )

    lut_info = {

        "enabled": False,

        "id": lut_id or None,

        "name": lut_name or None,

        "intensity": lut_intensity,

        "cubeSize": None,

        "interpolation": "tetrahedral",

        "warnings": []
    }

    if lut_path is None:

        lut_info["intensity"] = 0

        return None, None, lut_info

    lut_info["name"] = (

        lut_name or lut_path.stem
    )

    if lut_intensity == 0:

        log(
            "LUT intensity is 0%. "
            "Skipping LUT processing."
        )

        return None, None, lut_info

    check_cancellation(cancel_file)

    # Use a unique temporary folder for each export.

    workspace = Path(

        tempfile.mkdtemp(

            prefix="lut_",

            dir=str(TEMP_DIR)
        )
    )

    try:

        snapshot_path = workspace / "source.cube"

        # Snapshot the selected LUT so that rendering
        # does not depend on the original library file.

        shutil.copyfile(
            lut_path,
            snapshot_path
        )

        check_cancellation(cancel_file)

        validation = validate_lut_file(
            snapshot_path
        )

        if (
            not validation.get("success")
            or not validation.get("valid")
        ):

            raise ValueError(
                "Selected LUT failed validation."
            )

        lut_info.update({

            "enabled": True,

            "name": (
                lut_name
                or validation.get("title")
                or lut_path.stem
            ),

            "cubeSize": validation["cubeSize"],

            "points": validation["points"],

            "domainMin": validation["domainMin"],

            "domainMax": validation["domainMax"],

            "warnings": validation.get(
                "warnings",
                []
            )
        })

        if lut_intensity == 100:

            prepared_path = snapshot_path

        else:

            prepared_path = (
                workspace / "blended.cube"
            )

            create_blended_lut(

                snapshot_path,

                prepared_path,

                validation,

                lut_intensity,

                cancel_file
            )

        check_cancellation(cancel_file)

        # Use a relative path to avoid Windows
        # drive-letter and FFmpeg escaping problems.

        relative_path = prepared_path.relative_to(
            ROOT_DIR
        ).as_posix()

        lut_filter = (

            f"lut3d=file={relative_path}:"

            "interp=tetrahedral"
        )

        log(
            f"LUT: {lut_info['name']}"
        )

        log(
            f"LUT intensity: {lut_intensity}%"
        )

        log(
            f"LUT cube size: "
            f"{validation['cubeSize']}"
        )

        log(
            f"LUT filter: {lut_filter}"
        )

        return lut_filter, workspace, lut_info

    except Exception:

        shutil.rmtree(
            workspace,
            ignore_errors=True
        )

        raise


# ==========================================
# VIDEO METADATA
# ==========================================

def get_video_metadata(video_path):

    command = [

        "ffprobe",

        "-v", "error",

        "-show_streams",

        "-show_format",

        "-of", "json",

        str(video_path)
    ]

    process = subprocess.run(

        command,

        capture_output=True,

        text=True,

        timeout=15
    )

    if process.returncode != 0:

        raise RuntimeError(
            "Unable to read video metadata."
        )

    metadata = json.loads(process.stdout)

    video_stream = next(

        (
            stream
            for stream in metadata["streams"]

            if stream.get("codec_type") == "video"

            and not stream.get(
                "disposition", {}
            ).get("attached_pic", 0)
        ),

        None
    )

    if video_stream is None:

        raise RuntimeError(
            "No valid video stream found."
        )

    duration = float(
        metadata["format"].get("duration", 0)
    )

    if not math.isfinite(duration) or duration <= 0:

        raise RuntimeError(
            "Invalid video duration."
        )

    width = int(video_stream["width"])

    height = int(video_stream["height"])

    rotation = 0

    for side_data in video_stream.get(
        "side_data_list", []
    ):

        if "rotation" in side_data:

            rotation = float(
                side_data["rotation"]
            )

            break

    else:

        rotation = float(
            video_stream.get(
                "tags", {}
            ).get("rotate", 0)
        )

    # Handle portrait mobile videos.

    if abs(rotation) % 180 == 90:

        width, height = height, width

    return {

        "width": width,

        "height": height,

        "duration": duration,

        "rotation": rotation,

        "stream_index": video_stream["index"]
    }


# ==========================================
# OUTPUT RESOLUTION
# ==========================================

def build_scale_filter(resolution, metadata):

    if resolution == "original":

        return (

            "scale="

            "w='trunc(iw/2)*2':"

            "h='trunc(ih/2)*2'"
        )

    target_width, target_height = (
        RESOLUTIONS[resolution]
    )

    # Support portrait videos.

    if metadata["height"] > metadata["width"]:

        target_width, target_height = (

            target_height,

            target_width
        )

    # Preserve aspect ratio.
    # Prevent upscaling.

    return (

        f"scale=w='min(iw,{target_width})':"

        f"h='min(ih,{target_height})':"

        "force_original_aspect_ratio=decrease:"

        "force_divisible_by=2"
    )


# ==========================================
# HARDWARE ENCODER DETECTION
# ==========================================

def detect_gpu_encoder():

    log("Checking Intel Quick Sync encoder...")

    command = [

        "ffmpeg",

        "-hide_banner",

        "-loglevel", "error",

        "-nostdin",

        "-f", "lavfi",

        "-i", "testsrc2=size=320x240:rate=15",

        "-frames:v", "5",

        "-vf", "format=nv12",

        "-c:v", "h264_qsv",

        "-global_quality", "23",

        "-an",

        "-f", "null",

        "-"
    ]

    try:

        process = subprocess.run(

            command,

            capture_output=True,

            text=True,

            timeout=15
        )

        if process.returncode == 0:

            log("Intel Quick Sync is available.")

            return "h264_qsv"

    except (
        OSError,
        subprocess.TimeoutExpired
    ):

        pass

    log("GPU encoder unavailable.")

    return None


# ==========================================
# ENCODER SELECTION
# ==========================================

def select_encoder(encoder_mode):

    if encoder_mode == "cpu":

        return "libx264"

    if encoder_mode == "gpu":

        gpu_encoder = detect_gpu_encoder()

        if gpu_encoder:

            return gpu_encoder

        log("Falling back to CPU encoding.")

        return "libx264"

    # Automatic mode:
    # CPU preferred based on local benchmark.

    return "libx264"


# ==========================================
# BUILD COLOR GRADING FILTERS
# ==========================================

def build_color_filters(
    settings,
    intensity,
    manual,
    resolution,
    metadata,
    lut_filter=None
):

    has_manual = any(

        value != 0

        for value in manual.values()
    )

    filters = [

        build_scale_filter(
            resolution,
            metadata
        )
    ]

    # ======================================
    # BASIC COLOR ADJUSTMENTS
    # ======================================

    needs_basic_adjustments = (
        abs(settings["brightness"]) > 0.0001
        or abs(settings["contrast"] - 1) > 0.0001
        or abs(settings["saturation"] - 1) > 0.0001
        or abs(settings["gamma"] - 1) > 0.0001
    )

    if needs_basic_adjustments:
        filters.append(

            f"eq=brightness={settings['brightness']}:"

            f"contrast={settings['contrast']}:"

            f"saturation={settings['saturation']}:"

            f"gamma={settings['gamma']}"
        )

    # ======================================
    # TEMPERATURE AND COLOR BALANCE
    # ======================================

    color_keys = [

        "rs", "gs", "bs",

        "rm", "gm", "bm",

        "rh", "gh", "bh"
    ]

    needs_color_balance = any(

        abs(settings[key]) > 0.001

        for key in color_keys
    )

    if (

        settings["saturation"] > 0

        and needs_color_balance

        and (intensity > 0 or has_manual)
    ):

        color_balance = ":".join(

            f"{key}={settings[key]}"

            for key in color_keys
        )

        filters.append(

            f"colorbalance={color_balance}:pl=0"
        )

    # ======================================
    # ADVANCED MANUAL ADJUSTMENTS
    # ======================================

    advanced_filters = build_advanced_filters(
        settings
    )

    filters.extend(advanced_filters)

    # ======================================
    # PROFESSIONAL LUT PROCESSING
    # ======================================

    if lut_filter:

        # Use a high-precision RGB pixel format
        # before applying the LUT.

        filters.append("format=gbrp16le")

        filters.append(lut_filter)

    # ======================================
    # PRESERVE MONOCHROME OUTPUT
    # ======================================

    if settings["saturation"] == 0:

        filters.append("hue=s=0")

    return filters, advanced_filters


# ==========================================
# BUILD FFMPEG COMMAND
# ==========================================

def build_ffmpeg_command(
    input_path,
    output_path,
    filters,
    encoder,
    quality,
    metadata
):

    quality_config = QUALITY_SETTINGS[quality]

    final_filters = filters.copy()

    # GPU and CPU pixel formats.

    if encoder == "h264_qsv":

        final_filters.append("format=nv12")

    else:

        final_filters.append("format=yuv420p")

    color_filter = ",".join(final_filters)

    command = [

        "ffmpeg",

        "-y",

        "-nostdin",

        "-hide_banner",

        "-loglevel", "error",

        "-nostats",

        "-progress", "pipe:1",

        "-stats_period", "0.5",

        "-i", str(input_path),

        "-map", f"0:{metadata['stream_index']}",

        "-map", "0:a:0?",

        "-vf", color_filter
    ]

    # ======================================
    # INTEL QUICK SYNC GPU ENCODING
    # ======================================

    if encoder == "h264_qsv":

        command.extend([

            "-c:v", "h264_qsv",

            "-preset", "veryfast",

            "-global_quality",

            str(quality_config["gpu_quality"]),

            "-pix_fmt", "nv12"
        ])

    # ======================================
    # CPU ENCODING
    # ======================================

    else:

        command.extend([

            "-c:v", "libx264",

            "-preset",

            quality_config["preset"],

            "-crf",

            str(quality_config["crf"]),

            "-pix_fmt", "yuv420p"
        ])

    # ======================================
    # AUDIO AND OUTPUT CONFIGURATION
    # ======================================

    command.extend([

        "-c:a", "aac",

        "-b:a",

        quality_config["audio_bitrate"],

        "-movflags", "+faststart",

        str(output_path)
    ])
    
        # ======================================
    # RESOURCE-CONSTRAINED SERVER OPTIMIZATION
    # ======================================

    if FAST_RENDER_MODE:

        # Limit input video decoder threads
        input_index = command.index("-i")

        command[input_index:input_index] = [
            "-threads:v", str(RENDER_THREADS),
            "-filter_threads", str(RENDER_THREADS)
        ]

        # Limit CPU encoder threads
        if encoder == "libx264":

            command[-1:-1] = [
                "-threads:v", str(RENDER_THREADS)
            ]

        log(
            "Fast rendering mode enabled: "
            f"{RENDER_THREADS} thread(s)"
        )

    else:

        log("Standard rendering mode enabled.")

    log(f"Encoder: {encoder}")

    log(f"Filters: {color_filter}")

    return command


# ==========================================
# SUBPROCESS STREAM READERS
# ==========================================

def read_progress_stream(stream, output_queue):

    try:

        for line in iter(stream.readline, ""):

            output_queue.put(line.strip())

    finally:

        stream.close()

        output_queue.put(None)


def read_error_stream(stream, errors):

    try:

        for line in iter(stream.readline, ""):

            line = line.strip()

            if line:

                errors.append(line)

                log(line)

                if len(errors) > 100:

                    del errors[0]

    finally:

        stream.close()


# ==========================================
# STOP FFMPEG SAFELY
# ==========================================

def stop_process(process):

    if process.poll() is not None:

        return

    process.terminate()

    try:

        process.wait(timeout=5)

    except subprocess.TimeoutExpired:

        process.kill()

        process.wait()


# ==========================================
# REAL-TIME FFMPEG RENDERING
# ==========================================

def render_video(
    command,
    duration,
    encoder,
    cancel_file=None,
    timeout=RENDER_TIMEOUT
):

    check_cancellation(cancel_file)

    start_time = time.monotonic()

    progress_queue = queue.Queue()

    errors = []

    progress_values = {}

    last_percentage = 10

    process = subprocess.Popen(

        command,

        cwd=str(ROOT_DIR),

        stdout=subprocess.PIPE,

        stderr=subprocess.PIPE,

        text=True,

        encoding="utf-8",

        errors="replace",

        bufsize=1
    )

    # Read stdout and stderr simultaneously.

    progress_thread = threading.Thread(

        target=read_progress_stream,

        args=(

            process.stdout,

            progress_queue
        ),

        daemon=True
    )

    error_thread = threading.Thread(

        target=read_error_stream,

        args=(

            process.stderr,

            errors
        ),

        daemon=True
    )

    progress_thread.start()

    error_thread.start()

    try:

        while True:

            elapsed = (

                time.monotonic() - start_time
            )

            # Check cancellation.

            check_cancellation(cancel_file)

            # Check rendering timeout.

            if elapsed > timeout:

                raise RenderTimeout(

                    "FFmpeg processing exceeded "

                    "the rendering time limit."
                )

            # Read FFmpeg progress.

            try:

                line = progress_queue.get(
                    timeout=0.25
                )

            except queue.Empty:

                if process.poll() is not None:

                    break

                continue

            if line is None:

                break

            if "=" not in line:

                continue

            key, value = line.split("=", 1)

            progress_values[key] = value

            # FFmpeg completes a progress block.

            if key != "progress":

                continue

            try:

                processed_time = float(

                    progress_values.get(
                        "out_time_us", 0
                    )

                ) / 1_000_000

                if not math.isfinite(processed_time):

                    processed_time = 0

            except (ValueError, TypeError):

                processed_time = 0

            processed_time = max(
                0,
                processed_time
            )

            # Rendering progress occupies 10-98%.

            render_fraction = min(

                processed_time / duration,

                1
            )

            percentage = (

                10 + render_fraction * 88
            )

            percentage = max(

                last_percentage,

                percentage
            )

            last_percentage = percentage

            # Calculate estimated remaining time.

            remaining = None

            speed_text = progress_values.get(
                "speed", ""
            )

            try:

                speed = float(

                    speed_text.rstrip("x").strip()
                )

                if math.isfinite(speed) and speed > 0:

                    remaining = max(

                        0,

                        (duration - processed_time)

                        / speed
                    )

            except (ValueError, TypeError):

                pass

            report_progress(

                percentage,

                "rendering",

                elapsed=elapsed,

                remaining=remaining,

                speed=speed_text or None,

                encoder=encoder
            )

            progress_values.clear()

        # Wait for FFmpeg to finish while
        # continuing to check cancellation.

        while process.poll() is None:

            check_cancellation(cancel_file)

            if time.monotonic() - start_time > timeout:

                raise RenderTimeout(
                    "FFmpeg rendering timed out."
                )

            try:

                process.wait(timeout=0.25)

            except subprocess.TimeoutExpired:

                continue

        error_thread.join(timeout=2)

        check_cancellation(cancel_file)

        if process.returncode != 0:

            raise RenderFailed(

                "\n".join(errors)

                or "FFmpeg rendering failed."
            )

    finally:

        stop_process(process)

        progress_thread.join(timeout=2)

        error_thread.join(timeout=2)


# ==========================================
# MAIN COLOR GRADING ENGINE
# ==========================================

def grade_video(
    input_path,
    output_path,
    preset="auto",
    intensity=100,
    manual=None,
    resolution="720",
    quality="balanced",
    encoder_mode="auto",
    cancel_file=None,
    lut_path=None,
    lut_intensity=100,
    lut_name=None,
    lut_id=None
):

    total_start = time.monotonic()

    input_path = os.path.abspath(input_path)

    output_path = os.path.abspath(output_path)

    if cancel_file:

        cancel_file = os.path.abspath(cancel_file)

    if not os.path.isfile(input_path):

        raise RuntimeError(
            "Input video not found."
        )

    if os.path.normcase(input_path) == os.path.normcase(
        output_path
    ):

        raise ValueError(
            "Input and output paths must be different."
        )

    # ======================================
    # VALIDATE EXPORT CONFIGURATION
    # ======================================

    if resolution not in RESOLUTIONS:

        raise ValueError(
            "Invalid export resolution."
        )

    if quality not in QUALITY_SETTINGS:

        raise ValueError(
            "Invalid export quality."
        )

    if encoder_mode not in ALLOWED_ENCODERS:

        raise ValueError(
            "Invalid encoder selection."
        )

    if not math.isfinite(intensity) or not 0 <= intensity <= 100:

        raise ValueError(
            "Invalid filter intensity."
        )

    manual = manual or {}

    if not isinstance(manual, dict):

        raise ValueError(
            "Invalid manual adjustments."
        )

    lut_path, lut_intensity = (
        validate_lut_configuration(
            lut_path,
            lut_intensity
        )
    )

    check_cancellation(cancel_file)

    lut_workspace = None

    try:

        # ==================================
        # STEP 1: VIDEO ANALYSIS
        # ==================================

        report_progress(
            2,
            "analyzing"
        )

        log("Analyzing video...")

        metadata = get_video_metadata(input_path)

        if preset == "auto" and intensity > 0:

            result = analyze_video(input_path)

        else:

            log(
                "Skipping automatic color analysis: "
                "not required for the selected grade."
            )

            result = {
                "success": True,
                "frames_analyzed": 0,
                "analysis": {
                    "skipped": True,
                    "reason": "Automatic analysis not required"
                },
                "adjustments": {
                    "brightness": 0,
                    "contrast": 1,
                    "saturation": 1,
                    "gamma": 1,
                    "red": 0,
                    "green": 0,
                    "blue": 0
                }
            }
        check_cancellation(cancel_file)

        settings = get_grade_settings(

            result["adjustments"],

            preset,

            intensity
        )
        settings = apply_manual_adjustments(
            settings,
            manual
        )

        # ======================================
        # COLOR GRADING DIAGNOSTICS
        # ======================================

        log("==========================================")
        log("FINAL COLOR GRADING SETTINGS")
        log("==========================================")

        log(f"Selected preset: {preset}")
        log(f"Preset intensity: {intensity}%")

        log(
            "Manual adjustments: "
            + json.dumps(manual, indent=2)
        )

        log(
            "Final grading values: "
            + json.dumps(settings, indent=2)
        )

        log(f"LUT path: {lut_path}")
        log(f"LUT intensity: {lut_intensity}%")
        log(f"Export resolution: {resolution}")
        log(f"Export quality: {quality}")

        log("==========================================")
        
        # ==================================
        # STEP 2: PREPARE PROFESSIONAL LUT
        # ==================================

        report_progress(

            5,

            "preparing",

            elapsed=(

                time.monotonic() - total_start
            )
        )

        lut_filter, lut_workspace, lut_info = (

            prepare_lut(

                lut_path,

                lut_intensity,

                lut_name,

                lut_id,

                cancel_file
            )
        )

        check_cancellation(cancel_file)

        report_progress(

            8,

            "preparing",

            elapsed=(

                time.monotonic() - total_start
            )
        )

        # ==================================
        # STEP 3: BUILD COLOR FILTERS
        # ==================================

        filters, advanced_filters = (

            build_color_filters(

                settings,

                intensity,

                manual,

                resolution,

                metadata,

                lut_filter
            )
        )

        # ==================================
        # STEP 4: SELECT ENCODER
        # ==================================

        encoder = select_encoder(encoder_mode)

        fallback_used = (

            encoder_mode == "gpu"

            and encoder == "libx264"
        )

        check_cancellation(cancel_file)

        output_directory = os.path.dirname(
            output_path
        )

        if output_directory:

            os.makedirs(

                output_directory,

                exist_ok=True
            )

        # ==================================
        # STEP 5: RENDER VIDEO
        # ==================================

        render_start = time.monotonic()

        report_progress(

            10,

            "rendering",

            elapsed=(

                time.monotonic() - total_start
            ),

            encoder=encoder
        )

        command = build_ffmpeg_command(

            input_path,

            output_path,

            filters,

            encoder,

            quality,

            metadata
        )

        try:

            render_video(

                command,

                metadata["duration"],

                encoder,

                cancel_file
            )

        # ==================================
        # GPU FAILURE: RETRY ON CPU
        # ==================================

        except RenderFailed:

            if encoder == "libx264":

                raise

            check_cancellation(cancel_file)

            log(

                "GPU rendering failed. "

                "Retrying with CPU encoding..."
            )

            remove_file(output_path)

            encoder = "libx264"

            fallback_used = True

            report_progress(

                10,

                "cpu_fallback",

                elapsed=(

                    time.monotonic() - total_start
                ),

                encoder=encoder
            )

            command = build_ffmpeg_command(

                input_path,

                output_path,

                filters,

                encoder,

                quality,

                metadata
            )

            remaining_timeout = (

                RENDER_TIMEOUT

                - (

                    time.monotonic() - render_start
                )
            )

            if remaining_timeout <= 0:

                raise RenderTimeout(
                    "Rendering time limit exceeded."
                )

            render_video(

                command,

                metadata["duration"],

                encoder,

                cancel_file,

                timeout=remaining_timeout
            )

        # ==================================
        # STEP 6: VALIDATE OUTPUT
        # ==================================

        check_cancellation(cancel_file)

        report_progress(

            99,

            "finalizing",

            elapsed=(

                time.monotonic() - total_start
            ),

            encoder=encoder
        )

        if not os.path.isfile(output_path):

            raise RuntimeError(
                "Output video was not created."
            )

        if os.path.getsize(output_path) == 0:

            raise RuntimeError(
                "Output video is empty."
            )

        output_metadata = get_video_metadata(
            output_path
        )

        check_cancellation(cancel_file)

        # ==================================
        # STEP 7: EXPORT COMPLETE
        # ==================================

        processing_time = round(

            time.monotonic() - total_start,

            2
        )

        report_progress(

            100,

            "completed",

            elapsed=processing_time,

            remaining=0,

            encoder=encoder
        )

        log("Rendering completed successfully!")

        return {

            "success": True,

            "message":
                "Video color graded successfully!",

            "preset": preset,

            "intensity": intensity,

            "output": output_path,

            "output_size": os.path.getsize(
                output_path
            ),

            "analysis": result["analysis"],

            "adjustments": settings,

            "manual": manual,

            "advanced_filters": advanced_filters,

            # ==============================
            # PROFESSIONAL LUT INFORMATION
            # ==============================

            "lut_settings": lut_info,

            # ==============================
            # EXPORT INFORMATION
            # ==============================

            "export_settings": {

                "resolution": resolution,

                "quality": quality,

                "encoder_mode": encoder_mode,

                "encoder": encoder,

                "hardware_acceleration": (

                    encoder == "h264_qsv"
                ),

                "fallback_used": fallback_used,

                "processing_time": processing_time,

                "lut_enabled": lut_info["enabled"],

                "lut_name": lut_info["name"],

                "lut_intensity": lut_info["intensity"]
            },

            "output_metadata": {

                "width": output_metadata["width"],

                "height": output_metadata["height"],

                "duration": round(

                    output_metadata["duration"],

                    2
                )
            }
        }

    except Exception:

        remove_file(output_path)

        raise

    finally:

        # ==================================
        # CLEAN UP TEMPORARY LUT FILES
        # ==================================

        if lut_workspace:

            shutil.rmtree(

                lut_workspace,

                ignore_errors=True
            )

            log("Temporary LUT files cleaned up.")


# ==========================================
# RECEIVE NODE.JS ARGUMENTS
# ==========================================

if __name__ == "__main__":

    try:

        if len(sys.argv) < 3:

            raise ValueError(

                "Input and output paths are required."
            )

        input_path = sys.argv[1]

        output_path = sys.argv[2]

        preset = (

            sys.argv[3]

            if len(sys.argv) > 3

            else "auto"
        )

        intensity = (

            float(sys.argv[4])

            if len(sys.argv) > 4

            else 100
        )

        manual = (

            json.loads(sys.argv[5])

            if len(sys.argv) > 5

            else {}
        )

        resolution = (

            sys.argv[6]

            if len(sys.argv) > 6

            else "720"
        )

        quality = (

            sys.argv[7]

            if len(sys.argv) > 7

            else "balanced"
        )

        encoder_mode = (

            sys.argv[8]

            if len(sys.argv) > 8

            else "auto"
        )

        cancel_file = (

            sys.argv[9]

            if len(sys.argv) > 9

            else None
        )

        # ==================================
        # NEW LUT ARGUMENTS
        # ==================================

        lut_path = (

            sys.argv[10]

            if len(sys.argv) > 10

            else None
        )

        lut_intensity = (

            float(sys.argv[11])

            if len(sys.argv) > 11

            else 100
        )

        lut_name = (

            sys.argv[12]

            if len(sys.argv) > 12

            else None
        )

        lut_id = (

            sys.argv[13]

            if len(sys.argv) > 13

            else None
        )

        if not isinstance(manual, dict):

            raise ValueError(
                "Invalid manual adjustments."
            )

        result = grade_video(

            input_path,

            output_path,

            preset,

            intensity,

            manual,

            resolution,

            quality,

            encoder_mode,

            cancel_file,

            lut_path,

            lut_intensity,

            lut_name,

            lut_id
        )

        print(

            json.dumps(

                result,

                indent=4,

                allow_nan=False
            ),

            flush=True
        )

    except ExportCancelled as error:

        report_progress(

            0,

            "cancelled"
        )

        print(json.dumps({

            "success": False,

            "cancelled": True,

            "message": str(error)
        }))

        sys.exit(2)

    except Exception as error:

        report_progress(

            0,

            "failed"
        )

        print(json.dumps({

            "success": False,

            "message": str(error)
        }))

        sys.exit(1)