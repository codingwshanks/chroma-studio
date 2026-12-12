
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const {
    generateGrade,
    getAIStatus,
    getAIOptions
} = require("../controllers/aiController");


// ==========================================
// AI GENERATION RATE LIMITER
// ==========================================

const aiGenerationLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        success: false,

        message:
            "Too many AI requests. Please try again in 15 minutes."

    }

});


// ==========================================
// AI STATUS RATE LIMITER
// ==========================================

const aiStatusLimiter = rateLimit({

    windowMs: 60 * 1000,

    limit: 10,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    message: {

        success: false,

        message: "Too many status requests."

    }

});


// ==========================================
// AI ROUTES
// ==========================================

router.get(
    "/status",
    aiStatusLimiter,
    getAIStatus
);

router.get(
    "/options",
    
    getAIOptions
);

router.post(
    "/generate",
    aiGenerationLimiter,
    generateGrade
);


// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
