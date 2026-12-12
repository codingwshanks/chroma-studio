require("dotenv").config();

const express = require("express");
const path = require("path");
const cors = require("cors");
const multer = require("multer");

const videoRoutes = require("./routes/videoRoutes");
const lutRoutes = require("./routes/lutRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();

const PORT = process.env.PORT || 5000;


// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors());

app.use(express.json());

app.use(express.urlencoded({
    extended: true
}));


// ==========================================
// SERVE FRONTEND
// ==========================================

app.use(express.static(
    path.join(__dirname, "public")
));


// ==========================================
// SERVE GRADED VIDEOS
// ==========================================

app.use("/outputs", express.static(
    path.join(__dirname, "outputs")
));


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {

    res.json({

        success: true,

        message: "Auto Color Grader API is running!"
    });
});


// ==========================================
// VIDEO GRADING ROUTES
// ==========================================

app.use("/api/video", videoRoutes);

app.use("/api/ai", aiRoutes);
// ==========================================
// PROFESSIONAL LUT STUDIO ROUTES
// ==========================================

app.use("/api/luts", lutRoutes);


// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {

    if (res.headersSent) {

        return next(err);
    }

    if (err instanceof multer.MulterError) {

        const isLutRequest =
            req.originalUrl.startsWith("/api/luts");

        return res.status(400).json({

            success: false,

            message: err.code === "LIMIT_FILE_SIZE"

                ? isLutRequest

                    ? "LUT file exceeds the allowed size."

                    : "Video size must not exceed 100 MB."

                : err.message
        });
    }

    console.error(err.message);

    res.status(400).json({

        success: false,

        message:
            err.message || "Something went wrong."
    });
});


// ==========================================
// START SERVER
// ==========================================

const server = app.listen(PORT, () => {

    console.log("========================================");

    console.log("Auto Color Grader Server Running");

    console.log(`Website: http://localhost:${PORT}`);

    console.log(`Video API: http://localhost:${PORT}/api/video`);

    console.log(`LUT API: http://localhost:${PORT}/api/luts`);

    console.log("Professional Export Engine: Enabled");

    console.log("Professional LUT Library: Enabled");

    console.log("========================================");
});


// ==========================================
// SERVER TIMEOUT
// ==========================================

server.requestTimeout = 600000;