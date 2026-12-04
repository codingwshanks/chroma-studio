const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { randomUUID } = require("crypto");
const readline = require("readline");

const {
    resolveLutPath,
    isValidLutId
} = require("./lutController");


// ==========================================
// PROJECT CONFIGURATION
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

const gradeScript = path.join(
    rootDir,
    "engine",
    "grade.py"
);

const outputDir = path.join(
    rootDir,
    "outputs"
);

const cancelDir = path.join(
    rootDir,
    "temp"
);

fs.mkdirSync(outputDir, {
    recursive: true
});

fs.mkdirSync(cancelDir, {
    recursive: true
});


// ==========================================
// EXPORT JOB MANAGEMENT
// ==========================================

const jobs = new Map();

let activeJobId = null;

const JOB_EXPIRY = 30 * 60 * 1000;

const MAX_VIDEO_DURATION = 60;

const UUID_PATTERN =
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

const TERMINAL_STATUSES = [
    "completed",
    "failed",
    "cancelled"
];


// ==========================================
// ALLOWED SETTINGS
// ==========================================

const allowedPresets = [
    "auto",
    "cinematic",
    "warm",
    "cool",
    "vibrant",
    "moody",
    "vintage",
    "bw",
    "soft"
];

const allowedResolutions = [
    "480",
    "720",
    "1080",
    "original"
];

const allowedQualities = [
    "low",
    "balanced",
    "high"
];

const allowedEncoders = [
    "auto",
    "cpu",
    "gpu"
];

const adjustmentRanges = {

    brightness: [-100, 100],

    contrast: [-100, 100],

    saturation: [-100, 100],

    exposure: [-100, 100],

    temperature: [-100, 100],

    highlights: [-100, 100],

    shadows: [-100, 100],

    tint: [-100, 100],

    sharpness: [0, 100],

    fade: [0, 100],

    vignette: [0, 100],

    grain: [0, 100]
};


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function removeFile(filePath) {

    if (!filePath) return;

    try {

        fs.unlinkSync(filePath);

    } catch (error) {

        if (error.code !== "ENOENT") {

            console.error(
                "File cleanup error:",
                error.message
            );
        }
    }
}


function getElapsedTime(job) {

    return Number(

        (
            (Date.now() - job.createdAt)
            / 1000
        ).toFixed(2)
    );
}


function createJob(jobId, settings) {

    const job = {

        id: jobId,

        status: "processing",

        stage: "validating",

        percentage: 0,

        elapsed: 0,

        remaining: null,

        speed: null,

        encoder: null,

        message: "Validating video...",

        settings,

        cancelRequested: false,

        cancelFile: path.join(
            cancelDir,
            `${jobId}.cancel`
        ),

        createdAt: Date.now(),

        updatedAt: Date.now(),

        completedAt: null,

        result: null,

        error: null
    };

    jobs.set(jobId, job);

    return job;
}


function updateJob(jobId, updates) {

    const job = jobs.get(jobId);

    if (!job) return;

    Object.assign(job, updates, {

        updatedAt: Date.now()
    });
}


function createCancellationError() {

    const error = new Error(
        "Video export cancelled."
    );

    error.cancelled = true;

    return error;
}


function checkCancellation(job) {

    if (job.cancelRequested) {

        throw createCancellationError();
    }
}


function getStageMessage(stage) {

    const messages = {

        validating:
            "Validating uploaded video...",

        analyzing:
            "Analyzing video colors and lighting...",

        preparing:
            "Preparing grading filters and LUT...",

        rendering:
            "Rendering your video...",

        cpu_fallback:
            "GPU unavailable. Switching to CPU...",

        finalizing:
            "Finalizing video export...",

        completed:
            "Video exported successfully!",

        cancelling:
            "Cancelling export...",

        cancelled:
            "Video export cancelled.",

        failed:
            "Video export failed."
    };

    return messages[stage] ||
        "Processing video...";
}


// ==========================================
// AUTOMATIC JOB CLEANUP
// ==========================================

const cleanupTimer = setInterval(() => {

    const now = Date.now();

    for (const [jobId, job] of jobs) {

        const finished =
            TERMINAL_STATUSES.includes(job.status);

        if (

            finished &&

            job.completedAt &&

            now - job.completedAt > JOB_EXPIRY

        ) {

            removeFile(job.cancelFile);

            jobs.delete(jobId);
        }
    }

}, 60 * 1000);

cleanupTimer.unref();


// ==========================================
// VALIDATE MANUAL ADJUSTMENTS
// ==========================================

function validateManualAdjustments(rawValue) {

    const rawManual = JSON.parse(
        rawValue || "{}"
    );

    if (

        !rawManual ||

        typeof rawManual !== "object" ||

        Array.isArray(rawManual)

    ) {

        throw new Error(
            "Invalid manual adjustments."
        );
    }

    const manual = {};

    for (
        const [key, range]
        of Object.entries(adjustmentRanges)
    ) {

        const value = Number(
            rawManual[key] ?? 0
        );

        const [minimum, maximum] = range;

        if (

            !Number.isFinite(value) ||

            value < minimum ||

            value > maximum

        ) {

            throw new Error(
                `Invalid value for ${key}.`
            );
        }

        manual[key] = value;
    }

    return manual;
}


// ==========================================
// VALIDATE LUT SETTINGS
// ==========================================

function validateLutSettings(body) {

    const rawId = body.lutId ?? "";

    const rawIntensity =
        body.lutIntensity ?? 100;

    if (typeof rawId !== "string") {

        throw new Error(
            "Invalid LUT ID."
        );
    }

    if (

        typeof rawIntensity !== "string" &&

        typeof rawIntensity !== "number"

    ) {

        throw new Error(
            "Invalid LUT intensity."
        );
    }

    if (
        String(rawIntensity).trim() === ""
    ) {

        throw new Error(
            "LUT intensity cannot be empty."
        );
    }

    const lutId = rawId.trim();

    const lutIntensity = Number(
        rawIntensity
    );

    if (

        !Number.isFinite(lutIntensity) ||

        lutIntensity < 0 ||

        lutIntensity > 100

    ) {

        throw new Error(
            "LUT intensity must be between 0 and 100."
        );
    }

    // No LUT selected.

    if (!lutId || lutId === "none") {

        return {

            enabled: false,

            id: null,

            name: null,

            type: null,

            intensity: 0,

            cubeSize: null,

            filePath: null
        };
    }

    // Validate LUT ID.

    if (!isValidLutId(lutId)) {

        throw new Error(
            "Invalid LUT ID."
        );
    }

    // Resolve LUT through the existing library.
    // Never accept a file path from the frontend.

    const lut = resolveLutPath(lutId);

    if (!lut) {

        throw new Error(
            "Selected LUT was not found."
        );
    }

    // Reject unsupported partial-intensity
    // configurations before rendering.

    if (
        lutIntensity > 0 &&
        lutIntensity < 100
    ) {

        const standardDomain =

            Array.isArray(lut.domainMin) &&

            Array.isArray(lut.domainMax) &&

            lut.domainMin.length === 3 &&

            lut.domainMax.length === 3 &&

            lut.domainMin.every(
                value => value === 0
            ) &&

            lut.domainMax.every(
                value => value === 1
            );

        if (!standardDomain) {

            throw new Error(
                "This LUT requires 100% intensity " +
                "because it uses a non-standard domain."
            );
        }

        const warnings = lut.warnings || [];

        const unsupportedRange = warnings.some(

            warning =>

                warning.includes(
                    "negative RGB output"
                ) ||

                warning.includes(
                    "above 1.0"
                )
        );

        if (unsupportedRange) {

            throw new Error(
                "This LUT contains out-of-range RGB " +
                "values. Please use 100% intensity."
            );
        }
    }

    return {

        enabled: lutIntensity > 0,

        id: lut.id,

        name: lut.name,

        type: lut.type,

        intensity: lutIntensity,

        cubeSize: lut.cubeSize,

        filePath: lut.filePath
    };
}


// ==========================================
// CREATE TEMPORARY LUT SNAPSHOT
// ==========================================

function createLutSnapshot(jobId, lut) {

    if (!lut.enabled || !lut.filePath) {

        return null;
    }

    const snapshotPath = path.join(

        cancelDir,

        `${jobId}_selected_${randomUUID()}.cube`
    );

    try {

        fs.copyFileSync(

            lut.filePath,

            snapshotPath,

            fs.constants.COPYFILE_EXCL
        );

        console.log(
            "LUT snapshot created:",
            path.basename(snapshotPath)
        );

        return snapshotPath;

    } catch (error) {

        console.error(
            "LUT snapshot error:",
            error.message
        );

        throw new Error(
            "Unable to prepare selected LUT."
        );
    }
}


// ==========================================
// VALIDATE VIDEO USING FFPROBE
// ==========================================

function getVideoMetadata(inputPath) {

    return new Promise((resolve, reject) => {

        execFile(

            "ffprobe",

            [

                "-v", "error",

                "-show_format",

                "-show_streams",

                "-of", "json",

                inputPath
            ],

            {

                timeout: 15000,

                maxBuffer: 5 * 1024 * 1024,

                windowsHide: true
            },

            (error, stdout) => {

                if (error) {

                    return reject(

                        new Error(
                            "Unable to read video file."
                        )
                    );
                }

                try {

                    const metadata =
                        JSON.parse(stdout);

                    const videoStream =
                        metadata.streams.find(

                            stream =>

                                stream.codec_type ===
                                    "video" &&

                                !stream.disposition
                                    ?.attached_pic
                        );

                    if (!videoStream) {

                        throw new Error(
                            "Invalid video file."
                        );
                    }

                    const duration = Number(
                        metadata.format.duration
                    );

                    if (

                        !Number.isFinite(duration) ||

                        duration <= 0

                    ) {

                        throw new Error(
                            "Invalid video duration."
                        );
                    }

                    if (
                        duration > MAX_VIDEO_DURATION
                    ) {

                        throw new Error(

                            `Video must be ${
                                MAX_VIDEO_DURATION
                            } seconds or shorter.`
                        );
                    }

                    let width = videoStream.width;

                    let height = videoStream.height;

                    // Handle rotated mobile videos.

                    const rotationData =
                        videoStream.side_data_list
                            ?.find(

                                item =>
                                    item.rotation !==
                                    undefined
                            );

                    const rotation = Number(

                        rotationData?.rotation ??

                        videoStream.tags?.rotate ??

                        0
                    );

                    if (
                        Math.abs(rotation) % 180 === 90
                    ) {

                        [width, height] =
                            [height, width];
                    }

                    resolve({

                        duration,

                        width,

                        height,

                        videoStream
                    });

                } catch (error) {

                    reject(error);
                }
            }
        );
    });
}


// ==========================================
// HANDLE PYTHON PROGRESS MESSAGES
// ==========================================

function handleProgressLine(jobId, line) {

    const job = jobs.get(jobId);

    if (!job) return;

    if (!line.startsWith("PROGRESS:")) {

        console.log(line);

        return;
    }

    if (

        job.cancelRequested ||

        TERMINAL_STATUSES.includes(job.status)

    ) {

        return;
    }

    try {

        const progress = JSON.parse(

            line.slice("PROGRESS:".length)
        );

        if (

            progress.stage === "failed" ||

            progress.stage === "cancelled"

        ) {

            return;
        }

        const updates = {

            stage: progress.stage,

            percentage: Math.max(

                0,

                Math.min(

                    100,

                    Number(progress.percentage) || 0
                )
            ),

            elapsed: getElapsedTime(job),

            remaining:
                progress.remaining ?? null,

            speed:
                progress.speed ?? null,

            encoder:
                progress.encoder || job.encoder,

            message:
                getStageMessage(progress.stage)
        };

        // Wait for Node.js to validate completion.

        if (progress.stage === "completed") {

            updates.stage = "finalizing";

            updates.percentage = 99;

            updates.message =
                "Validating final export...";
        }

        updateJob(jobId, updates);

        console.log(

            `[${jobId.slice(0, 8)}]`,

            `${updates.percentage}%`,

            updates.stage,

            updates.encoder || ""
        );

    } catch (error) {

        console.error(

            "Unable to parse progress:",

            error.message
        );
    }
}


// ==========================================
// EXECUTE PYTHON GRADING ENGINE
// ==========================================

function executeGradingEngine({

    job,

    inputPath,

    outputPath,

    preset,

    intensity,

    manual,

    resolution,

    quality,

    encoder,

    lut,

    lutSnapshotPath

}) {

    return new Promise((resolve, reject) => {

        const pythonArguments = [

            gradeScript,

            inputPath,

            outputPath,

            preset,

            String(intensity),

            JSON.stringify(manual),

            resolution,

            quality,

            encoder,

            job.cancelFile,

            // Professional LUT arguments.

            lutSnapshotPath || "",

            String(lut.intensity),

            lut.name || "",

            lut.id || ""
        ];

        const pythonProcess = execFile(

            pythonPath,

            pythonArguments,

            {

                cwd: rootDir,

                timeout: 360000,

                maxBuffer: 5 * 1024 * 1024,

                windowsHide: true,

                encoding: "utf8"
            },

            (error, stdout, stderr) => {

                let result = null;

                try {

                    result = JSON.parse(stdout);

                } catch {

                    // Handle invalid response below.
                }

                if (

                    job.cancelRequested ||

                    result?.cancelled

                ) {

                    return reject(

                        createCancellationError()
                    );
                }

                if (error) {

                    console.error(
                        "========== GRADING ERROR =========="
                    );

                    console.error(
                        "Error:",
                        error.message
                    );

                    console.error(
                        "Exit code:",
                        error.code
                    );

                    console.error(
                        "Python output:",
                        stdout
                    );

                    console.error(
                        "FFmpeg output:",
                        stderr
                    );

                    console.error(
                        "==================================="
                    );

                    return reject(

                        new Error(

                            result?.message ||

                            error.message ||

                            "Video grading failed."
                        )
                    );
                }

                if (!result) {

                    return reject(

                        new Error(
                            "Invalid grading response."
                        )
                    );
                }

                if (!result.success) {

                    return reject(

                        new Error(

                            result.message ||

                            "Video grading failed."
                        )
                    );
                }

                resolve(result);
            }
        );

        // Read complete progress lines.

        if (pythonProcess.stderr) {

            const progressReader =
                readline.createInterface({

                    input: pythonProcess.stderr,

                    crlfDelay: Infinity
                });

            progressReader.on(

                "line",

                line => {

                    handleProgressLine(

                        job.id,

                        line
                    );
                }
            );

            pythonProcess.on("close", () => {

                progressReader.close();
            });
        }
    });
}


// ==========================================
// UPLOAD AND COLOR GRADE VIDEO
// ==========================================

exports.uploadVideo = async (req, res) => {

    if (!req.file) {

        return res.status(400).json({

            success: false,

            message: "Please upload a video."
        });
    }

    const inputPath = path.resolve(
        req.file.path
    );

    const body = req.body || {};

    const preset =
        body.preset ?? "auto";

    const intensity = Number(
        body.intensity ?? 100
    );

    const resolution = String(

        body.resolution ?? "720"

    ).toLowerCase();

    const quality = String(

        body.quality ?? "balanced"

    ).toLowerCase();

    const encoder = String(

        body.encoder ?? "auto"

    ).toLowerCase();

    const jobId =
        body.jobId || randomUUID();

    let manual = {};

    let lut = null;

    let lutSnapshotPath = null;


    // ======================================
    // VALIDATE JOB ID
    // ======================================

    if (

        typeof jobId !== "string" ||

        !UUID_PATTERN.test(jobId)

    ) {

        removeFile(inputPath);

        return res.status(400).json({

            success: false,

            message: "Invalid export job ID."
        });
    }

    const outputFilename =
        `${jobId}_graded.mp4`;

    const outputPath = path.join(

        outputDir,

        outputFilename
    );

    if (

        jobs.has(jobId) ||

        fs.existsSync(outputPath)

    ) {

        removeFile(inputPath);

        return res.status(409).json({

            success: false,

            message: "Export job already exists."
        });
    }


    // ======================================
    // VALIDATE MANUAL ADJUSTMENTS
    // ======================================

    try {

        manual = validateManualAdjustments(
            body.manual
        );

    } catch (error) {

        removeFile(inputPath);

        return res.status(400).json({

            success: false,

            message: error.message
        });
    }


    // ======================================
    // VALIDATE GRADING SETTINGS
    // ======================================

    if (

        !allowedPresets.includes(preset) ||

        !Number.isFinite(intensity) ||

        intensity < 0 ||

        intensity > 100

    ) {

        removeFile(inputPath);

        return res.status(400).json({

            success: false,

            message: "Invalid grading settings."
        });
    }


    // ======================================
    // VALIDATE EXPORT SETTINGS
    // ======================================

    if (

        !allowedResolutions.includes(resolution) ||

        !allowedQualities.includes(quality) ||

        !allowedEncoders.includes(encoder)

    ) {

        removeFile(inputPath);

        return res.status(400).json({

            success: false,

            message: "Invalid export settings."
        });
    }


    // ======================================
    // PREVENT SIMULTANEOUS PROCESSING
    // ======================================

    if (activeJobId !== null) {

        removeFile(inputPath);

        return res.status(429).json({

            success: false,

            message:

                "Another video is processing. " +

                "Please try again."
        });
    }


    // ======================================
    // VALIDATE PROFESSIONAL LUT
    // ======================================

    try {

        lut = validateLutSettings(body);

    } catch (error) {

        removeFile(inputPath);

        return res.status(400).json({

            success: false,

            message: error.message
        });
    }


    // ======================================
    // CREATE EXPORT JOB
    // ======================================

    const job = createJob(jobId, {

        preset,

        intensity,

        manual,

        resolution,

        quality,

        encoder,

        lutId: lut.id,

        lutName: lut.name,

        lutIntensity: lut.intensity,

        lutEnabled: lut.enabled,

        lutType: lut.type,

        lutCubeSize: lut.cubeSize
    });

    activeJobId = jobId;

    removeFile(job.cancelFile);

    res.setHeader(

        "X-Job-Id",

        jobId
    );


    // ======================================
    // START PROCESSING
    // ======================================

    try {

        // Snapshot before the first asynchronous
        // operation so deleting a library LUT
        // cannot interrupt this export.

        lutSnapshotPath = createLutSnapshot(

            jobId,

            lut
        );

        checkCancellation(job);

        const metadata = await getVideoMetadata(

            inputPath
        );

        checkCancellation(job);

        console.log(
            "===================================="
        );

        console.log("Starting color grading...");

        console.log("Job ID:", jobId);

        console.log("Preset:", preset);

        console.log("Intensity:", intensity + "%");

        console.log("Resolution:", resolution);

        console.log("Quality:", quality);

        console.log("Encoder:", encoder);

        console.log("Manual adjustments:", manual);

        console.log(
            "LUT enabled:",
            lut.enabled
        );

        console.log(
            "LUT ID:",
            lut.id || "None"
        );

        console.log(
            "LUT name:",
            lut.name || "None"
        );

        console.log(
            "LUT intensity:",
            lut.intensity + "%"
        );

        console.log(
            "===================================="
        );

        updateJob(jobId, {

            stage: "analyzing",

            percentage: 2,

            message:
                "Analyzing video colors..."
        });


        // ==================================
        // EXECUTE PYTHON ENGINE
        // ==================================

        const gradingResult =
            await executeGradingEngine({

                job,

                inputPath,

                outputPath,

                preset,

                intensity,

                manual,

                resolution,

                quality,

                encoder,

                lut,

                lutSnapshotPath
            });

        checkCancellation(job);


        // ==================================
        // VALIDATE OUTPUT
        // ==================================

        if (!fs.existsSync(outputPath)) {

            throw new Error(

                "Output video was not created."
            );
        }

        const outputStats = fs.statSync(

            outputPath
        );

        if (

            !outputStats.isFile() ||

            outputStats.size === 0

        ) {

            throw new Error(

                "Output video is empty or invalid."
            );
        }


        // ==================================
        // BUILD LUT EXPORT METADATA
        // ==================================

        const lutSettings = {

            enabled: lut.enabled,

            id: lut.id,

            name: lut.name,

            intensity: lut.intensity,

            cubeSize: lut.cubeSize,

            interpolation: "tetrahedral",

            warnings: [],

            ...(
                gradingResult.lut_settings || {}
            ),

            // Preserve selected library metadata,
            // including when intensity is zero.

            id: lut.id,

            name: lut.name,

            type: lut.type,

            cubeSize:

                gradingResult.lut_settings
                    ?.cubeSize ??

                lut.cubeSize
        };


        // ==================================
        // BUILD FINAL RESPONSE
        // ==================================

        const response = {

            success: true,

            jobId,

            message:
                "Video color graded successfully!",

            originalVideo: {

                filename:
                    req.file.originalname,

                size:
                    req.file.size,

                duration:
                    metadata.duration.toFixed(2),

                width:
                    metadata.width,

                height:
                    metadata.height
            },

            gradedVideo: {

                filename:
                    outputFilename,

                url:
                    `/outputs/${outputFilename}`,

                downloadUrl:
                    `/api/video/download/${outputFilename}`,

                size:
                    outputStats.size,

                width:
                    gradingResult.output_metadata
                        ?.width ?? null,

                height:
                    gradingResult.output_metadata
                        ?.height ?? null,

                duration:
                    gradingResult.output_metadata
                        ?.duration ?? null
            },

            preset:
                gradingResult.preset,

            intensity:
                gradingResult.intensity,

            analysis:
                gradingResult.analysis,

            adjustments:
                gradingResult.adjustments,

            manual:
                gradingResult.manual || manual,

            advanced_filters:
                gradingResult.advanced_filters || [],

            // Professional LUT information.

            lut_settings: lutSettings,

            export_settings: {

                ...(
                    gradingResult.export_settings || {}
                ),

                lut_enabled:
                    lutSettings.enabled,

                lut_id:
                    lutSettings.id,

                lut_name:
                    lutSettings.name,

                lut_type:
                    lutSettings.type,

                lut_intensity:
                    lutSettings.intensity,

                lut_cube_size:
                    lutSettings.cubeSize
            },

            output_metadata:
                gradingResult.output_metadata || {}
        };


        // ==================================
        // MARK JOB AS COMPLETED
        // ==================================

        updateJob(jobId, {

            status: "completed",

            stage: "completed",

            percentage: 100,

            elapsed: getElapsedTime(job),

            remaining: 0,

            encoder:
                gradingResult.export_settings
                    ?.encoder || job.encoder,

            message:
                "Video exported successfully!",

            completedAt:
                Date.now(),

            result:
                response
        });

        console.log(

            `Export completed: ${jobId}`
        );

        console.log(

            "LUT applied:",

            lutSettings.enabled
                ? lutSettings.name
                : "None"
        );

        if (!res.destroyed) {

            return res.json(response);
        }

    } catch (error) {

        console.error(

            "Export error:",

            error.message
        );

        removeFile(outputPath);

        const cancelled =

            job.cancelRequested ||

            error.cancelled === true;

        const message = cancelled

            ? "Video export cancelled."

            : error.message;

        updateJob(jobId, {

            status: cancelled

                ? "cancelled"

                : "failed",

            stage: cancelled

                ? "cancelled"

                : "failed",

            remaining: null,

            elapsed: getElapsedTime(job),

            message,

            error: message,

            completedAt: Date.now()
        });

        if (!res.destroyed) {

            return res.status(

                cancelled ? 409 : 400

            ).json({

                success: false,

                jobId,

                cancelled,

                message
            });
        }

    } finally {

        // Remove temporary uploaded video.

        removeFile(inputPath);

        // Remove cancellation marker.

        removeFile(job.cancelFile);

        // Remove temporary LUT snapshot.

        if (lutSnapshotPath) {

            removeFile(lutSnapshotPath);

            console.log(
                "Temporary LUT snapshot cleaned up."
            );
        }

        // Allow next export.

        if (activeJobId === jobId) {

            activeJobId = null;
        }
    }
};


// ==========================================
// GET REAL-TIME EXPORT PROGRESS
// ==========================================

exports.getProgress = (req, res) => {

    const { jobId } = req.params;

    res.setHeader(

        "Cache-Control",

        "no-store"
    );

    if (!UUID_PATTERN.test(jobId)) {

        return res.status(400).json({

            success: false,

            message: "Invalid job ID."
        });
    }

    const job = jobs.get(jobId);

    if (!job) {

        return res.status(404).json({

            success: false,

            message: "Export job not found."
        });
    }

    const finished =
        TERMINAL_STATUSES.includes(job.status);

    const elapsed = finished

        ? job.elapsed

        : getElapsedTime(job);

    return res.json({

        success: true,

        jobId: job.id,

        status: job.status,

        stage: job.stage,

        percentage: job.percentage,

        elapsed,

        remaining: job.remaining,

        speed: job.speed,

        encoder: job.encoder,

        message: job.message,

        cancelRequested:
            job.cancelRequested,

        settings: job.settings,

        result: job.result,

        error: job.error
    });
};


// ==========================================
// CANCEL VIDEO EXPORT
// ==========================================

exports.cancelExport = (req, res) => {

    const { jobId } = req.params;

    if (!UUID_PATTERN.test(jobId)) {

        return res.status(400).json({

            success: false,

            message: "Invalid job ID."
        });
    }

    const job = jobs.get(jobId);

    if (!job) {

        return res.status(404).json({

            success: false,

            message: "Export job not found."
        });
    }

    if (
        TERMINAL_STATUSES.includes(job.status)
    ) {

        return res.status(409).json({

            success: false,

            message:
                "This export has already finished."
        });
    }

    if (job.cancelRequested) {

        return res.json({

            success: true,

            jobId,

            status: "cancelling",

            message:
                "Cancellation already requested."
        });
    }

    try {

        // Python detects this file and stops FFmpeg.

        fs.writeFileSync(

            job.cancelFile,

            "cancel"
        );

        updateJob(jobId, {

            status: "cancelling",

            stage: "cancelling",

            cancelRequested: true,

            remaining: null,

            message:
                "Cancelling video export..."
        });

        console.log(

            `Cancellation requested: ${jobId}`
        );

        return res.json({

            success: true,

            jobId,

            status: "cancelling",

            message:
                "Cancellation requested."
        });

    } catch (error) {

        console.error(
            "Cancellation error:",
            error.message
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to cancel video export."
        });
    }
};


// ==========================================
// GET EXPORT OPTIONS
// ==========================================

exports.getExportOptions = (req, res) => {

    return res.json({

        success: true,

        resolutions: [

            {

                value: "480",

                label: "480p - Standard"
            },

            {

                value: "720",

                label: "720p - HD"
            },

            {

                value: "1080",

                label: "1080p - Full HD"
            },

            {

                value: "original",

                label: "Original Resolution"
            }
        ],

        qualities: [

            {

                value: "low",

                label: "Low"
            },

            {

                value: "balanced",

                label: "Balanced"
            },

            {

                value: "high",

                label: "High"
            }
        ],

        encoders: [

            {

                value: "auto",

                label: "Automatic"
            },

            {

                value: "cpu",

                label: "CPU Encoding"
            },

            {

                value: "gpu",

                label: "Intel Quick Sync GPU"
            }
        ],

        defaults: {

            resolution: "720",

            quality: "balanced",

            encoder: "auto",

            lutId: "none",

            lutIntensity: 100
        },

        // Professional LUT Studio configuration.

        lutSupport: {

            enabled: true,

            formats: [".cube"],

            builtinSupported: true,

            customSupported: true,

            interpolation: "tetrahedral",

            libraryUrl: "/api/luts",

            uploadUrl: "/api/luts/upload",

            intensity: {

                minimum: 0,

                maximum: 100,

                default: 100,

                step: 1
            },

            partialIntensityRequiresStandardRange: true
        },

        maxDuration:
            MAX_VIDEO_DURATION,

        format: "MP4",

        codec: "H.264"
    });
};


// ==========================================
// DOWNLOAD GRADED VIDEO
// ==========================================

exports.downloadVideo = (req, res) => {

    const filename = req.params.filename;

    const validFilename =

        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}_graded\.mp4$/i;

    if (!validFilename.test(filename)) {

        return res.status(400).json({

            success: false,

            message: "Invalid filename."
        });
    }

    const filePath = path.join(

        outputDir,

        filename
    );

    if (!fs.existsSync(filePath)) {

        return res.status(404).json({

            success: false,

            message: "Video not found."
        });
    }

    const jobId = filename.replace(

        /_graded\.mp4$/i,

        ""
    );

    const job = jobs.get(jobId);

    if (job && job.status !== "completed") {

        return res.status(409).json({

            success: false,

            message:
                "Video export is not complete."
        });
    }

    res.download(

        filePath,

        "color-graded-video.mp4"
    );
};