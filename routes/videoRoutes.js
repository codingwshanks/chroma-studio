
const express = require("express");

const router = express.Router();

const upload = require("../middleware/upload");

const {
    uploadVideo,
    downloadVideo,
    getProgress,
    cancelExport,
    getExportOptions
} = require("../controllers/videoController");


// ==========================================
// UPLOAD AND COLOR GRADE VIDEO
// ==========================================

router.post(
    "/upload",
    upload.single("video"),
    uploadVideo
);


// ==========================================
// GET EXPORT OPTIONS
// ==========================================

router.get(
    "/options",
    getExportOptions
);


// ==========================================
// GET REAL-TIME EXPORT PROGRESS
// ==========================================

router.get(
    "/progress/:jobId",
    getProgress
);


// ==========================================
// CANCEL VIDEO EXPORT
// ==========================================

router.post(
    "/cancel/:jobId",
    cancelExport
);


// ==========================================
// DOWNLOAD GRADED VIDEO
// ==========================================

router.get(
    "/download/:filename",
    downloadVideo
);


module.exports = router;
