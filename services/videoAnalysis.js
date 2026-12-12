
const path = require("path");
const fs = require("fs");
const { execFile } = require("child_process");

// ==========================================
// CHROMA STUDIO — INTELLIGENT VIDEO ANALYSIS
// ==========================================

const rootDir = path.resolve(__dirname, "..");

const pythonPath =
    process.env.PYTHON_PATH ||
    path.join(
        rootDir,
        ".venv",
        "Scripts",
        "python.exe"
    );

const analysisScript = path.join(
    rootDir,
    "engine",
    "analyze.py"
);

const ANALYSIS_TIMEOUT = 60000;

const MAX_OUTPUT_BUFFER = 5 * 1024 * 1024;


// ==========================================
// VALIDATE NUMERICAL MEASUREMENTS
// ==========================================

function validateMeasurement(value, min, max, name) {

    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < min ||
        value > max
    ) {

        throw new Error(
            `Invalid video measurement: ${name}`
        );

    }

    return Number(value.toFixed(2));

}


// ==========================================
// INTERPRET VIDEO BRIGHTNESS
// ==========================================

function classifyBrightness(brightness) {

    if (brightness < 65) {
        return "very dark";
    }

    if (brightness < 100) {
        return "dark";
    }

    if (brightness <= 155) {
        return "balanced";
    }

    if (brightness <= 190) {
        return "bright";
    }

    return "very bright";

}


// ==========================================
// INTERPRET VIDEO CONTRAST
// ==========================================

function classifyContrast(contrast) {

    if (contrast < 30) {
        return "low contrast";
    }

    if (contrast < 65) {
        return "moderate contrast";
    }

    return "high contrast";

}


// ==========================================
// INTERPRET VIDEO SATURATION
// ==========================================

function classifySaturation(saturation) {

    if (saturation < 35) {
        return "low saturation";
    }

    if (saturation < 100) {
        return "moderate saturation";
    }

    if (saturation < 160) {
        return "high saturation";
    }

    return "very high saturation";

}


// ==========================================
// ESTIMATE OVERALL COLOR TENDENCY
// ==========================================

function classifyColorBalance(red, green, blue) {

    if (green > Math.max(red, blue) + 12) {

        return "green-dominant";

    }

    if (red - blue > 15) {

        return "warm color tendency";

    }

    if (blue - red > 15) {

        return "cool color tendency";

    }

    return "relatively neutral";

}


// ==========================================
// PREPARE ANALYSIS FOR AI
// ==========================================

function prepareAnalysis(result) {

    if (
        !result ||
        !result.success ||
        !result.analysis ||
        !result.analysis.color_balance
    ) {

        throw new Error(
            "Invalid Python analysis response."
        );

    }

    const source = result.analysis;

    const balance = source.color_balance;

    const brightness = validateMeasurement(
        source.brightness, 0, 255, "brightness"
    );

    const contrast = validateMeasurement(
        source.contrast, 0, 127.5, "contrast"
    );

    const saturation = validateMeasurement(
        source.saturation, 0, 255, "saturation"
    );

    const shadows = validateMeasurement(
        source.shadows, 0, 100, "shadows"
    );

    const highlights = validateMeasurement(
        source.highlights, 0, 100, "highlights"
    );

    const red = validateMeasurement(
        balance.red, 0, 255, "red"
    );

    const green = validateMeasurement(
        balance.green, 0, 255, "green"
    );

    const blue = validateMeasurement(
        balance.blue, 0, 255, "blue"
    );

    const framesAnalyzed = Number(
        result.frames_analyzed
    );

    if (
        !Number.isInteger(framesAnalyzed) ||
        framesAnalyzed < 1 ||
        framesAnalyzed > 20
    ) {

        throw new Error(
            "Invalid analyzed frame count."
        );

    }

    return {

        brightness,

        contrast,

        saturation,

        shadows,

        highlights,

        red,

        green,

        blue,

        framesAnalyzed,

        interpretation: {

            brightness:
                classifyBrightness(brightness),

            contrast:
                classifyContrast(contrast),

            saturation:
                classifySaturation(saturation),

            colorBalance:
                classifyColorBalance(
                    red,
                    green,
                    blue
                ),

            shadowCoverage:
                shadows > 40
                    ? "high shadow coverage"
                    : "normal shadow coverage",

            highlightCoverage:
                highlights > 15
                    ? "high highlight coverage"
                    : "normal highlight coverage"

        }

    };

}


// ==========================================
// EXECUTE PYTHON VIDEO ANALYSIS
// ==========================================

function analyzeVideoForAI(videoPath) {

    return new Promise((resolve, reject) => {

        if (
            typeof videoPath !== "string" ||
            !videoPath.trim()
        ) {

            return reject(
                new Error("Video path is required.")
            );

        }

        const absolutePath = path.resolve(videoPath);

        if (!fs.existsSync(absolutePath)) {

            return reject(
                new Error("Video file was not found.")
            );

        }

        if (!fs.existsSync(analysisScript)) {

            return reject(
                new Error("Python analysis script was not found.")
            );

        }

        const startedAt = Date.now();

        console.log(
            "[Video Analysis] Analyzing video frames..."
        );

        execFile(

            pythonPath,

            [
                analysisScript,
                absolutePath
            ],

            {
                cwd: rootDir,

                timeout: ANALYSIS_TIMEOUT,

                maxBuffer: MAX_OUTPUT_BUFFER,

                windowsHide: true,

                encoding: "utf8"
            },

            (error, stdout, stderr) => {

                if (error) {

                    console.error(
                        "[Video Analysis]",
                        error.message
                    );

                    if (error.killed) {

                        return reject(
                            new Error(
                                "Video analysis timed out."
                            )
                        );

                    }

                    return reject(
                        new Error(
                            "Unable to analyze the video."
                        )
                    );

                }

                try {

                    const result = JSON.parse(
                        stdout.trim()
                    );

                    const analysis =
                        prepareAnalysis(result);

                    const processingTime = Number(
                        (
                            (Date.now() - startedAt) /
                            1000
                        ).toFixed(2)
                    );

                    console.log(
                        `[Video Analysis] Completed in ${processingTime}s`
                    );

                    console.log(
                        `[Video Analysis] Frames analyzed: ${analysis.framesAnalyzed}`
                    );

                    resolve({

                        success: true,

                        processingTime,

                        analysis

                    });

                } catch (parseError) {

                    console.error(
                        "[Video Analysis]",
                        parseError.message
                    );

                    reject(
                        new Error(
                            "Unable to process video analysis results."
                        )
                    );

                }

            }

        );

    });

}


// ==========================================
// EXPORT SERVICE
// ==========================================

module.exports = {

    analyzeVideoForAI,

    prepareAnalysis

};
