import sys
import json
import math
import re
from pathlib import Path


# ==========================================
# VALIDATION CONFIGURATION
# ==========================================

MAX_FILE_SIZE = 10 * 1024 * 1024

MIN_CUBE_SIZE = 2

MAX_CUBE_SIZE = 65

MAX_LINE_LENGTH = 4096

NUMBER_PATTERN = re.compile(
    r"^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)"
    r"(?:[eE][+-]?[0-9]+)?$"
)


# ==========================================
# CUSTOM VALIDATION ERROR
# ==========================================

class LutValidationError(Exception):

    pass


# ==========================================
# PARSE RGB VALUES
# ==========================================

def parse_rgb(values, line_number):

    if len(values) != 3:

        raise LutValidationError(
            f"Line {line_number}: "
            "Expected exactly three RGB values."
        )

    rgb = []

    for value in values:

        if not NUMBER_PATTERN.fullmatch(value):

            raise LutValidationError(
                f"Line {line_number}: "
                "Invalid numeric value."
            )

        number = float(value)

        if not math.isfinite(number):

            raise LutValidationError(
                f"Line {line_number}: "
                "Non-finite values are not allowed."
            )

        rgb.append(number)

    return rgb


# ==========================================
# VALIDATE CUBE CONTENT
# ==========================================

def validate_cube_content(content):

    if not content.strip():

        raise LutValidationError(
            "LUT file is empty."
        )

    title = None

    cube_size = None

    domain_min = [0.0, 0.0, 0.0]

    domain_max = [1.0, 1.0, 1.0]

    point_count = 0

    minimum_value = math.inf

    maximum_value = -math.inf

    data_started = False

    seen_headers = set()

    warnings = []

    # Process file line by line.

    for line_number, raw_line in enumerate(
        content.splitlines(),
        start=1
    ):

        if len(raw_line) > MAX_LINE_LENGTH:

            raise LutValidationError(
                f"Line {line_number}: "
                "Line is too long."
            )

        line = raw_line.strip()

        # Ignore blank lines and comments.

        if not line or line.startswith("#"):

            continue

        # Remove inline comments, except
        # inside quoted TITLE values.

        if not line.startswith("TITLE"):

            line = line.split("#", 1)[0].strip()

        if not line:

            continue

        parts = line.split()

        keyword = parts[0].upper()

        # ==================================
        # REJECT UNSUPPORTED LUT TYPES
        # ==================================

        if keyword == "LUT_1D_SIZE":

            raise LutValidationError(
                "1D LUTs and combined 1D/3D "
                "LUTs are not supported. "
                "Please upload a pure 3D LUT."
            )

        # ==================================
        # HEADER VALIDATION
        # ==================================

        if keyword in {

            "TITLE",
            "LUT_3D_SIZE",
            "DOMAIN_MIN",
            "DOMAIN_MAX"

        }:

            if data_started:

                raise LutValidationError(
                    f"Line {line_number}: "
                    "Headers must appear before RGB data."
                )

            if keyword in seen_headers:

                raise LutValidationError(
                    f"Line {line_number}: "
                    f"Duplicate {keyword} header."
                )

            seen_headers.add(keyword)

            # ==============================
            # TITLE
            # ==============================

            if keyword == "TITLE":

                match = re.fullmatch(
                    r'TITLE\s+"([^"]*)"\s*(?:#.*)?',
                    line,
                    flags=re.IGNORECASE
                )

                if not match:

                    raise LutValidationError(
                        f"Line {line_number}: "
                        "Invalid TITLE format."
                    )

                title = match.group(1).strip()

                if len(title) > 200:

                    raise LutValidationError(
                        "LUT title is too long."
                    )

                continue

            # ==============================
            # CUBE SIZE
            # ==============================

            if keyword == "LUT_3D_SIZE":

                if (
                    len(parts) != 2
                    or not re.fullmatch(
                        r"[0-9]{1,3}",
                        parts[1]
                    )
                ):

                    raise LutValidationError(
                        "Invalid LUT_3D_SIZE value."
                    )

                cube_size = int(parts[1])

                if not (
                    MIN_CUBE_SIZE
                    <= cube_size
                    <= MAX_CUBE_SIZE
                ):

                    raise LutValidationError(
                        f"Cube size must be between "
                        f"{MIN_CUBE_SIZE} and "
                        f"{MAX_CUBE_SIZE}."
                    )

                continue

            # ==============================
            # DOMAIN MINIMUM
            # ==============================

            if keyword == "DOMAIN_MIN":

                domain_min = parse_rgb(
                    parts[1:],
                    line_number
                )

                continue

            # ==============================
            # DOMAIN MAXIMUM
            # ==============================

            if keyword == "DOMAIN_MAX":

                domain_max = parse_rgb(
                    parts[1:],
                    line_number
                )

                continue

        # ==================================
        # RGB DATA VALIDATION
        # ==================================

        if cube_size is None:

            raise LutValidationError(
                f"Line {line_number}: "
                "LUT_3D_SIZE must be defined "
                "before RGB data."
            )

        data_started = True

        rgb = parse_rgb(
            parts,
            line_number
        )

        point_count += 1

        minimum_value = min(
            minimum_value,
            *rgb
        )

        maximum_value = max(
            maximum_value,
            *rgb
        )

        expected_points = cube_size ** 3

        if point_count > expected_points:

            raise LutValidationError(
                "LUT contains more RGB points "
                "than its declared cube size."
            )

    # ======================================
    # FINAL CUBE SIZE VALIDATION
    # ======================================

    if cube_size is None:

        raise LutValidationError(
            "Missing LUT_3D_SIZE header."
        )

    # ======================================
    # DOMAIN VALIDATION
    # ======================================

    for index in range(3):

        if domain_min[index] >= domain_max[index]:

            raise LutValidationError(
                "DOMAIN_MIN must be smaller "
                "than DOMAIN_MAX for every channel."
            )

        if not math.isfinite(
            domain_max[index] - domain_min[index]
        ):

            raise LutValidationError(
                "Invalid LUT domain range."
            )

    # ======================================
    # POINT COUNT VALIDATION
    # ======================================

    expected_points = cube_size ** 3

    if point_count != expected_points:

        raise LutValidationError(
            f"Incorrect RGB point count. "
            f"Expected {expected_points}, "
            f"found {point_count}."
        )

    # ======================================
    # COLOR RANGE WARNINGS
    # ======================================

    if minimum_value < 0.0:

        warnings.append(
            "LUT contains negative RGB output values."
        )

    if maximum_value > 1.0:

        warnings.append(
            "LUT contains RGB output values above 1.0."
        )

    if (
        domain_min != [0.0, 0.0, 0.0]
        or domain_max != [1.0, 1.0, 1.0]
    ):

        warnings.append(
            "LUT uses a non-standard input domain."
        )

    # ======================================
    # RETURN VALIDATION RESULT
    # ======================================

    return {

        "success": True,

        "valid": True,

        "title": title or "Untitled LUT",

        "format": "cube",

        "type": "3D",

        "cubeSize": cube_size,

        "points": point_count,

        "expectedPoints": expected_points,

        "domainMin": domain_min,

        "domainMax": domain_max,

        "minimumValue": minimum_value,

        "maximumValue": maximum_value,

        "warnings": warnings

    }


# ==========================================
# VALIDATE LUT BY FILE PATH
# ==========================================

def validate_lut_file(file_path):

    file_path = Path(file_path)

    if not file_path.exists():

        raise LutValidationError(
            "LUT file does not exist."
        )

    if not file_path.is_file():

        raise LutValidationError(
            "Invalid LUT file."
        )

    if file_path.suffix.lower() != ".cube":

        raise LutValidationError(
            "Only .cube files are supported."
        )

    with file_path.open("rb") as file:

        raw_content = file.read(
            MAX_FILE_SIZE + 1
        )

    return validate_lut_bytes(
        raw_content,
        file_path.name
    )


# ==========================================
# VALIDATE RAW LUT BYTES
# ==========================================

def validate_lut_bytes(
    raw_content,
    filename=None
):

    file_size = len(raw_content)

    if file_size == 0:

        raise LutValidationError(
            "LUT file is empty."
        )

    if file_size > MAX_FILE_SIZE:

        raise LutValidationError(
            "LUT file exceeds the 10 MB limit."
        )

    try:

        content = raw_content.decode(
            "utf-8-sig"
        )

    except UnicodeDecodeError:

        raise LutValidationError(
            "LUT file must contain valid text."
        )

    if "\x00" in content:

        raise LutValidationError(
            "Binary LUT content is not supported."
        )

    result = validate_cube_content(
        content
    )

    result["filename"] = filename

    result["fileSize"] = file_size

    return result


# ==========================================
# COMMAND LINE INTERFACE
# ==========================================

if __name__ == "__main__":

    try:

        if len(sys.argv) < 2:

            raise LutValidationError(
                "Please provide a LUT file path "
                "or use --stdin."
            )

        if sys.argv[1] == "--stdin":

            # Future Node.js upload integration.
            # Validate directly from memory.

            raw_content = sys.stdin.buffer.read(
                MAX_FILE_SIZE + 1
            )

            result = validate_lut_bytes(
                raw_content
            )

        else:

            result = validate_lut_file(
                sys.argv[1]
            )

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

                "valid": False,

                "message": str(error)

            }, indent=4)
        )

        raise SystemExit(1)