const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { randomUUID } = require("crypto");


// ==========================================
// DIRECTORY CONFIGURATION
// ==========================================

const rootDir = path.resolve(__dirname, "..");

const lutDir = path.join(rootDir, "luts");

const builtinDir = path.join(lutDir, "builtin");

const customDir = path.join(lutDir, "custom");

const builtinManifest = path.join(
    builtinDir,
    "library.json"
);

const customManifest = path.join(
    customDir,
    "library.json"
);

const pythonPath = process.env.PYTHON_PATH ||
    path.join(
        rootDir,
        ".venv",
        "Scripts",
        "python.exe"
    );

const validatorScript = path.join(
    rootDir,
    "engine",
    "lut_validator.py"
);

fs.mkdirSync(builtinDir, { recursive: true });

fs.mkdirSync(customDir, { recursive: true });


// ==========================================
// CONFIGURATION
// ==========================================

const MAX_LUT_SIZE = 10 * 1024 * 1024;

const MAX_CUSTOM_LUTS = 50;

const VALIDATION_TIMEOUT = 30000;

const LUT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;

const LUT_FILENAME_PATTERN =
    /^[a-zA-Z0-9_-]{1,100}\.cube$/i;


// ==========================================
// VALIDATION HELPERS
// ==========================================

function isValidLutId(id) {

    return (
        typeof id === "string" &&
        LUT_ID_PATTERN.test(id)
    );
}


function isValidFilename(filename) {

    return (
        typeof filename === "string" &&
        LUT_FILENAME_PATTERN.test(filename)
    );
}


function sanitizeText(value, maxLength = 100) {

    if (typeof value !== "string") {

        return "";
    }

    return value

        .replace(/[\x00-\x1F\x7F]/g, "")

        .replace(/[<>]/g, "")

        .trim()

        .slice(0, maxLength);
}


function removeFile(filePath) {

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


// ==========================================
// READ JSON MANIFEST
// ==========================================

function readManifest(manifestPath) {

    if (!fs.existsSync(manifestPath)) {

        return {

            version: "1.0.0",

            totalLuts: 0,

            luts: []
        };
    }

    const content = fs.readFileSync(
        manifestPath,
        "utf8"
    );

    const manifest = JSON.parse(content);

    if (
        !manifest ||
        !Array.isArray(manifest.luts)
    ) {

        throw new Error(
            "Invalid LUT library manifest."
        );
    }

    return manifest;
}


// ==========================================
// SAVE CUSTOM MANIFEST
// ==========================================

function saveCustomManifest(luts) {

    const manifest = {

        version: "1.0.0",

        totalLuts: luts.length,

        updatedAt: new Date().toISOString(),

        luts
    };

    const temporaryPath = path.join(

        customDir,

        `library-${randomUUID()}.tmp`
    );

    try {

        fs.writeFileSync(

            temporaryPath,

            JSON.stringify(
                manifest,
                null,
                4
            ),

            "utf8"
        );

        fs.renameSync(

            temporaryPath,

            customManifest
        );

    } finally {

        removeFile(temporaryPath);
    }

    return manifest;
}


// ==========================================
// SAFE LUT FILE PATH
// ==========================================

function getSafeLutPath(directory, filename) {

    if (!isValidFilename(filename)) {

        throw new Error(
            "Invalid LUT filename."
        );
    }

    const basePath = path.resolve(directory);

    const filePath = path.resolve(

        directory,

        filename
    );

    if (
        path.dirname(filePath) !== basePath
    ) {

        throw new Error(
            "Invalid LUT file path."
        );
    }

    return filePath;
}


// ==========================================
// NORMALIZE LUT INFORMATION
// ==========================================

function normalizeLut(lut, type) {

    if (
        !lut ||
        !isValidLutId(lut.id) ||
        !isValidFilename(lut.filename)
    ) {

        return null;
    }

    const directory =

        type === "builtin"

            ? builtinDir

            : customDir;

    const filePath = getSafeLutPath(

        directory,

        lut.filename
    );

    if (!fs.existsSync(filePath)) {

        return null;
    }

    const stats = fs.lstatSync(filePath);

    if (
        !stats.isFile() ||
        stats.isSymbolicLink()
    ) {

        return null;
    }

    const size = Number(lut.cubeSize);

    const cubeSize =

        Number.isInteger(size) &&
        size >= 2 &&
        size <= 65

            ? size

            : null;

    return {

        id: lut.id,

        name: lut.name || lut.id,

        filename: lut.filename,

        originalFilename:
            lut.originalFilename || lut.filename,

        category:
            lut.category || "Custom",

        description:
            lut.description ||
            "Custom color grading LUT.",

        type,

        cubeSize,

        points:

            cubeSize

                ? cubeSize ** 3

                : null,

        fileSize: stats.size,

        domainMin:
            lut.domainMin || [0, 0, 0],

        domainMax:
            lut.domainMax || [1, 1, 1],

        warnings:

            Array.isArray(lut.warnings)

                ? lut.warnings

                : [],

        fileUrl:
            `/api/luts/file/${encodeURIComponent(lut.id)}`,

        createdAt:
            lut.createdAt ||
            stats.birthtime.toISOString(),

        deletable: type === "custom"
    };
}


// ==========================================
// GET BUILT-IN LUT LIBRARY
// ==========================================

function getBuiltinLibrary() {

    const manifest = readManifest(
        builtinManifest
    );

    return manifest.luts

        .map(lut =>
            normalizeLut(lut, "builtin")
        )

        .filter(Boolean);
}


// ==========================================
// GET CUSTOM LUT LIBRARY
// ==========================================

function getCustomLibrary() {

    const manifest = readManifest(
        customManifest
    );

    return manifest.luts

        .map(lut =>
            normalizeLut(lut, "custom")
        )

        .filter(Boolean);
}


// ==========================================
// GET COMPLETE LUT LIBRARY
// ==========================================

function getCompleteLibrary() {

    const builtin = getBuiltinLibrary();

    const custom = getCustomLibrary();

    const uniqueLuts = new Map();

    [...builtin, ...custom].forEach(lut => {

        if (!uniqueLuts.has(lut.id)) {

            uniqueLuts.set(lut.id, lut);
        }
    });

    return Array.from(
        uniqueLuts.values()
    );
}


// ==========================================
// FIND LUT BY ID
// ==========================================

function findLutById(id) {

    if (!isValidLutId(id)) {

        return null;
    }

    const library = getCompleteLibrary();

    return library.find(

        lut => lut.id === id

    ) || null;
}


// ==========================================
// RESOLVE LUT FOR GRADING ENGINE
// ==========================================

function resolveLutPath(id) {

    const lut = findLutById(id);

    if (!lut) {

        return null;
    }

    const directory =

        lut.type === "builtin"

            ? builtinDir

            : customDir;

    const filePath = getSafeLutPath(

        directory,

        lut.filename
    );

    if (!fs.existsSync(filePath)) {

        return null;
    }

    const stats = fs.lstatSync(filePath);

    if (
        !stats.isFile() ||
        stats.isSymbolicLink()
    ) {

        return null;
    }

    return {

        ...lut,

        filePath
    };
}


// ==========================================
// PYTHON LUT VALIDATION
// ==========================================

function validateLutBuffer(buffer) {

    return new Promise((resolve, reject) => {

        if (
            !Buffer.isBuffer(buffer) ||
            buffer.length === 0
        ) {

            return reject(
                new Error("LUT file is empty.")
            );
        }

        if (buffer.length > MAX_LUT_SIZE) {

            return reject(
                new Error(
                    "LUT file exceeds the 10 MB limit."
                )
            );
        }

        if (!fs.existsSync(validatorScript)) {

            return reject(
                new Error(
                    "Python LUT validator was not found."
                )
            );
        }

        const child = spawn(

            pythonPath,

            [
                validatorScript,
                "--stdin"
            ],

            {
                cwd: rootDir,

                windowsHide: true,

                shell: false,

                stdio: [
                    "pipe",
                    "pipe",
                    "pipe"
                ]
            }
        );

        let stdout = "";

        let stderr = "";

        let settled = false;

        let timedOut = false;

        const MAX_OUTPUT = 1024 * 1024;


        function finish(error, result) {

            if (settled) return;

            settled = true;

            clearTimeout(timeout);

            if (error) {

                reject(error);

            } else {

                resolve(result);
            }
        }


        const timeout = setTimeout(() => {

            timedOut = true;

            child.kill();

            finish(
                new Error(
                    "LUT validation timed out."
                )
            );

        }, VALIDATION_TIMEOUT);


        child.stdout.setEncoding("utf8");

        child.stderr.setEncoding("utf8");


        child.stdout.on("data", chunk => {

            stdout += chunk;

            if (stdout.length > MAX_OUTPUT) {

                child.kill();

                finish(
                    new Error(
                        "Validator output exceeded limit."
                    )
                );
            }
        });


        child.stderr.on("data", chunk => {

            if (stderr.length < MAX_OUTPUT) {

                stderr += chunk;
            }
        });


        child.on("error", error => {

            finish(
                new Error(
                    `Unable to start LUT validator: ${error.message}`
                )
            );
        });


        child.stdin.on("error", error => {

            if (error.code !== "EPIPE") {

                child.kill();

                finish(error);
            }
        });


        child.on("close", code => {

            if (settled || timedOut) return;

            let result;

            try {

                result = JSON.parse(
                    stdout.trim()
                );

            } catch (error) {

                console.error(
                    "Validator stderr:",
                    stderr
                );

                return finish(
                    new Error(
                        "Invalid response from LUT validator."
                    )
                );
            }

            if (
                result.success === false ||
                result.valid === false
            ) {

                return finish(null, result);
            }

            if (
                code !== 0 ||
                result.success !== true ||
                result.valid !== true
            ) {

                return finish(
                    new Error(
                        "LUT validation failed unexpectedly."
                    )
                );
            }

            finish(null, result);
        });


        // Send the uploaded file directly to Python.

        child.stdin.end(buffer);
    });
}


// ==========================================
// API - GET ALL LUTS
// ==========================================

exports.getAllLuts = (req, res) => {

    try {

        const library = getCompleteLibrary();

        const builtin = library.filter(
            lut => lut.type === "builtin"
        );

        const custom = library.filter(
            lut => lut.type === "custom"
        );

        const categories = [

            ...new Set(
                library.map(
                    lut => lut.category
                )
            )
        ];

        return res.json({

            success: true,

            message:
                "LUT library loaded successfully.",

            totalLuts: library.length,

            builtinCount: builtin.length,

            customCount: custom.length,

            categories,

            luts: library
        });

    } catch (error) {

        console.error(
            "LUT library error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to load LUT library."
        });
    }
};


// ==========================================
// API - GET BUILT-IN LUTS
// ==========================================

exports.getBuiltinLuts = (req, res) => {

    try {

        const luts = getBuiltinLibrary();

        return res.json({

            success: true,

            totalLuts: luts.length,

            luts
        });

    } catch (error) {

        console.error(
            "Built-in LUT error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to load built-in LUTs."
        });
    }
};


// ==========================================
// API - GET CUSTOM LUTS
// ==========================================

exports.getCustomLuts = (req, res) => {

    try {

        const luts = getCustomLibrary();

        return res.json({

            success: true,

            totalLuts: luts.length,

            luts
        });

    } catch (error) {

        console.error(
            "Custom LUT error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to load custom LUTs."
        });
    }
};


// ==========================================
// API - GET INDIVIDUAL LUT
// ==========================================

exports.getLutById = (req, res) => {

    try {

        const { id } = req.params;

        if (!isValidLutId(id)) {

            return res.status(400).json({

                success: false,

                message: "Invalid LUT ID."
            });
        }

        const lut = findLutById(id);

        if (!lut) {

            return res.status(404).json({

                success: false,

                message: "LUT not found."
            });
        }

        return res.json({

            success: true,

            lut
        });

    } catch (error) {

        console.error(
            "Get LUT error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to retrieve LUT."
        });
    }
};


// ==========================================
// API - SERVE LUT FILE
// ==========================================

exports.getLutFile = (req, res) => {

    try {

        const { id } = req.params;

        if (!isValidLutId(id)) {

            return res.status(400).json({

                success: false,

                message: "Invalid LUT ID."
            });
        }

        const lut = resolveLutPath(id);

        if (!lut) {

            return res.status(404).json({

                success: false,

                message: "LUT file not found."
            });
        }

        res.setHeader(

            "Content-Type",

            "text/plain; charset=utf-8"
        );

        res.setHeader(

            "X-Content-Type-Options",

            "nosniff"
        );

        res.setHeader(

            "Cache-Control",

            "no-cache"
        );

        return res.sendFile(

            lut.filePath,

            error => {

                if (!error) return;

                console.error(
                    "LUT file error:",
                    error
                );

                if (!res.headersSent) {

                    return res.status(500).json({

                        success: false,

                        message:
                            "Unable to serve LUT file."
                    });
                }

                res.end();
            }
        );

    } catch (error) {

        console.error(
            "Serve LUT error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to serve LUT file."
        });
    }
};


// ==========================================
// API - UPLOAD CUSTOM LUT
// ==========================================

exports.uploadCustomLut = async (req, res) => {

    let savedFilePath = null;

    let committed = false;

    try {

        // Check uploaded file.

        if (!req.file) {

            return res.status(400).json({

                success: false,

                message:
                    "Please select a .cube LUT file."
            });
        }

        const extension = path.extname(

            req.file.originalname

        ).toLowerCase();

        if (extension !== ".cube") {

            return res.status(400).json({

                success: false,

                message:
                    "Only .cube files are supported."
            });
        }

        if (
            !Buffer.isBuffer(req.file.buffer) ||
            req.file.buffer.length === 0
        ) {

            return res.status(400).json({

                success: false,

                message: "LUT file is empty."
            });
        }

        if (
            req.file.buffer.length > MAX_LUT_SIZE
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "LUT file exceeds the 10 MB limit."
            });
        }

        // Check library capacity.

        const currentLibrary = readManifest(
            customManifest
        );

        if (
            currentLibrary.luts.length >=
            MAX_CUSTOM_LUTS
        ) {

            return res.status(409).json({

                success: false,

                message:
                    `Maximum ${MAX_CUSTOM_LUTS} custom LUTs allowed.`
            });
        }

        console.log(
            "========================================"
        );

        console.log(
            "Validating custom LUT:",
            req.file.originalname
        );

        // Execute Python validator.

        const validation = await validateLutBuffer(
            req.file.buffer
        );

        if (
            !validation.success ||
            !validation.valid
        ) {

            console.log(
                "LUT validation failed:",
                validation.message
            );

            return res.status(400).json({

                success: false,

                message:
                    validation.message ||
                    "Invalid LUT file.",

                validation
            });
        }

        // Read the latest manifest again after
        // asynchronous validation.

        const latestManifest = readManifest(
            customManifest
        );

        if (
            latestManifest.luts.length >=
            MAX_CUSTOM_LUTS
        ) {

            return res.status(409).json({

                success: false,

                message:
                    "Custom LUT library is full."
            });
        }

        // Generate safe unique ID and filename.

        const id = `custom-${randomUUID()}`;

        const filename = `${id}.cube`;

        const originalFilename = sanitizeText(

            path.basename(
                req.file.originalname
            ),

            200
        );

        const fallbackName = sanitizeText(

            path.parse(
                originalFilename
            ).name,

            100
        );

        const validatedTitle =

            validation.title === "Untitled LUT"

                ? ""

                : sanitizeText(
                    validation.title,
                    100
                );

        const name =

            sanitizeText(
                req.body?.name,
                100
            ) ||

            validatedTitle ||

            fallbackName ||

            "Custom LUT";

        const category =

            sanitizeText(
                req.body?.category,
                50
            ) ||

            "Custom";

        const description =

            sanitizeText(
                req.body?.description,
                500
            ) ||

            "User imported 3D color grading LUT.";

        const filePath = getSafeLutPath(

            customDir,

            filename
        );

        // Save only validated content.

        fs.writeFileSync(

            filePath,

            req.file.buffer,

            { flag: "wx" }
        );

        savedFilePath = filePath;

        // Create library metadata.

        const metadata = {

            id,

            name,

            filename,

            originalFilename,

            category,

            description,

            type: "custom",

            cubeSize:
                validation.cubeSize,

            points:
                validation.points,

            fileSize:
                req.file.buffer.length,

            domainMin:
                validation.domainMin,

            domainMax:
                validation.domainMax,

            minimumValue:
                validation.minimumValue,

            maximumValue:
                validation.maximumValue,

            warnings:
                validation.warnings || [],

            createdAt:
                new Date().toISOString()
        };

        const lut = normalizeLut(

            metadata,

            "custom"
        );

        if (!lut) {

            throw new Error(
                "Unable to register saved LUT."
            );
        }

        // Update custom library.

        latestManifest.luts.push(
            metadata
        );

        saveCustomManifest(
            latestManifest.luts
        );

        committed = true;

        console.log(
            "Custom LUT uploaded successfully."
        );

        console.log(
            "LUT ID:",
            id
        );

        console.log(
            "LUT Name:",
            name
        );

        console.log(
            "Cube Size:",
            validation.cubeSize
        );

        console.log(
            "RGB Points:",
            validation.points
        );

        console.log(
            "========================================"
        );

        return res.status(201).json({

            success: true,

            message:
                "Custom LUT uploaded successfully.",

            lut,

            validation
        });

    } catch (error) {

        // Roll back unregistered files.

        if (
            savedFilePath &&
            !committed
        ) {

            removeFile(savedFilePath);
        }

        console.error(
            "Custom LUT upload error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to upload custom LUT."
        });
    }
};


// ==========================================
// API - DELETE CUSTOM LUT
// ==========================================

exports.deleteCustomLut = (req, res) => {

    let originalPath = null;

    let temporaryPath = null;

    let committed = false;

    try {

        const { id } = req.params;

        if (!isValidLutId(id)) {

            return res.status(400).json({

                success: false,

                message: "Invalid LUT ID."
            });
        }

        // Protect built-in LUTs.

        const builtin = getBuiltinLibrary();

        const isBuiltin = builtin.some(

            lut => lut.id === id
        );

        if (isBuiltin) {

            return res.status(403).json({

                success: false,

                message:
                    "Built-in LUTs cannot be deleted."
            });
        }

        const manifest = readManifest(
            customManifest
        );

        const lut = manifest.luts.find(

            item => item.id === id
        );

        if (!lut) {

            return res.status(404).json({

                success: false,

                message:
                    "Custom LUT not found."
            });
        }

        const filePath = getSafeLutPath(

            customDir,

            lut.filename
        );

        // Temporarily move the file before
        // updating the library.

        if (fs.existsSync(filePath)) {

            const stats = fs.lstatSync(
                filePath
            );

            if (
                !stats.isFile() ||
                stats.isSymbolicLink()
            ) {

                throw new Error(
                    "Invalid stored LUT file."
                );
            }

            originalPath = filePath;

            temporaryPath = path.join(

                customDir,

                `deleted-${randomUUID()}.tmp`
            );

            fs.renameSync(

                originalPath,

                temporaryPath
            );
        }

        // Remove LUT metadata.

        const updatedLuts = manifest.luts.filter(

            item => item.id !== id
        );

        saveCustomManifest(
            updatedLuts
        );

        committed = true;

        // Permanently remove temporary file.

        if (temporaryPath) {

            removeFile(temporaryPath);
        }

        console.log(
            "Custom LUT deleted:",
            id
        );

        return res.json({

            success: true,

            message:
                "Custom LUT deleted successfully.",

            deletedId: id,

            totalCustomLuts:
                updatedLuts.length
        });

    } catch (error) {

        // Restore file if manifest update failed.

        if (
            !committed &&
            originalPath &&
            temporaryPath &&
            fs.existsSync(temporaryPath)
        ) {

            try {

                fs.renameSync(

                    temporaryPath,

                    originalPath
                );

            } catch (restoreError) {

                console.error(
                    "LUT restore error:",
                    restoreError
                );
            }
        }

        console.error(
            "Delete custom LUT error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to delete custom LUT."
        });
    }
};


// ==========================================
// API - LIBRARY STATISTICS
// ==========================================

exports.getLutStats = (req, res) => {

    try {

        const library = getCompleteLibrary();

        const totalFileSize = library.reduce(

            (total, lut) =>
                total + lut.fileSize,

            0
        );

        const totalPoints = library.reduce(

            (total, lut) =>
                total + (lut.points || 0),

            0
        );

        const categories = Object.create(null);

        library.forEach(lut => {

            const category = lut.category;

            categories[category] =

                (categories[category] || 0) + 1;
        });

        return res.json({

            success: true,

            statistics: {

                totalLuts: library.length,

                builtinLuts: library.filter(

                    lut => lut.type === "builtin"

                ).length,

                customLuts: library.filter(

                    lut => lut.type === "custom"

                ).length,

                totalFileSize,

                totalPoints,

                categories,

                maxCustomLuts:
                    MAX_CUSTOM_LUTS,

                maxUploadSize:
                    MAX_LUT_SIZE
            }
        });

    } catch (error) {

        console.error(
            "LUT statistics error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Unable to load LUT statistics."
        });
    }
};


// ==========================================
// EXPORT INTERNAL HELPERS
// ==========================================

exports.resolveLutPath = resolveLutPath;

exports.findLutById = findLutById;

exports.getCompleteLibrary = getCompleteLibrary;

exports.isValidLutId = isValidLutId;

exports.validateLutBuffer = validateLutBuffer;