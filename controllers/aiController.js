
const {
    generateAIGrade,
    checkAIConnection,
    ALLOWED_PRESETS,
    ADJUSTMENT_LIMITS
} = require("../services/aiService");


// ==========================================
// CHROMA STUDIO — AI CONTROLLER
// ==========================================


// ==========================================
// GENERATE AI COLOR GRADE
// POST /api/ai/generate
// ==========================================

exports.generateGrade = async (req, res) => {

    try {

        const { prompt, videoAnalysis } = req.body || {};

        // Validate prompt.

        if (
            typeof prompt !== "string" ||
            prompt.trim().length < 5
        ) {

            return res.status(400).json({

                success: false,

                message:
                    "Please enter a grading prompt of at least 5 characters."

            });

        }

        if (prompt.trim().length > 1000) {

            return res.status(400).json({

                success: false,

                message:
                    "Your prompt cannot exceed 1000 characters."

            });

        }

        // Validate optional video analysis.

        if (
            videoAnalysis !== undefined &&
            videoAnalysis !== null &&
            (
                typeof videoAnalysis !== "object" ||
                Array.isArray(videoAnalysis)
            )
        ) {

            return res.status(400).json({

                success: false,

                message: "Invalid video analysis data."

            });

        }

        // Generate grade using Groq.

        const result = await generateAIGrade(

            prompt.trim(),

            videoAnalysis || null

        );

        return res.status(200).json(result);

    } catch (error) {

        console.error(
            "[AI Controller]",
            error.message
        );

        let statusCode = 502;

        let message =
            "Unable to generate AI color grade.";

        if (
            error.message.includes("usage limit")
        ) {

            statusCode = 429;

            message =
                "AI usage limit reached. Please try again later.";

        } else if (
            error.message.includes("timed out")
        ) {

            statusCode = 504;

            message =
                "AI request timed out. Please try again.";

        } else if (
            error.message.includes("API key") ||
            error.message.includes("GROQ_API_KEY") ||
            error.message.includes("unavailable")
        ) {

            statusCode = 503;

            message =
                "AI grading service is currently unavailable.";

        }

        return res.status(statusCode).json({

            success: false,

            message

        });

    }

};


// ==========================================
// CHECK AI SERVICE STATUS
// GET /api/ai/status
// ==========================================

exports.getAIStatus = async (req, res) => {

    try {

        const result = await checkAIConnection();

        res.set("Cache-Control", "no-store");

        return res.status(
            result.success ? 200 : 503
        ).json({

            success: result.success,

            provider: result.provider,

            model: result.model || null,

            available: result.success,

            message: result.success
                ? "AI grading service is online."
                : "AI grading service is unavailable."

        });

    } catch (error) {

        return res.status(503).json({

            success: false,

            available: false,

            message: "Unable to check AI service status."

        });

    }

};


// ==========================================
// GET SUPPORTED AI GRADING OPTIONS
// GET /api/ai/options
// ==========================================

exports.getAIOptions = (req, res) => {

    return res.json({

        success: true,

        provider: "Groq",

        model:
            process.env.GROQ_MODEL ||
            "openai/gpt-oss-20b",

        promptLimits: {

            minLength: 5,

            maxLength: 1000

        },

        presets: ALLOWED_PRESETS,

        adjustments: ADJUSTMENT_LIMITS,

        intensity: {

            min: 0,

            max: 100,

            default: 100,

            step: 1

        },

        suggestions: [

            "Make my video look cinematic and dramatic.",

            "Create a teal and orange cinematic look.",

            "Give my video a warm golden hour appearance.",

            "Create a dark and moody film look.",

            "Make the colors vibrant and suitable for Instagram.",

            "Create a vintage film look with subtle grain.",

            "Give my video a soft pastel aesthetic.",

            "Create a dramatic black and white look.",

            "Improve the exposure while keeping natural skin tones.",

            "Create a luxury commercial color grade."

        ]

    });

};
