const express = require("express");

const router = express.Router();

const lutUpload = require("../middleware/lutUpload");

const {
    getAllLuts,
    getBuiltinLuts,
    getCustomLuts,
    getLutById,
    getLutFile,
    getLutStats,
    uploadCustomLut,
    deleteCustomLut
} = require("../controllers/lutController");


// ==========================================
// GET COMPLETE LUT LIBRARY
// ==========================================

router.get("/", getAllLuts);


// ==========================================
// GET BUILT-IN LUTS
// ==========================================

router.get("/builtin", getBuiltinLuts);


// ==========================================
// GET CUSTOM LUTS
// ==========================================

router.get("/custom", getCustomLuts);


// ==========================================
// GET LIBRARY STATISTICS
// ==========================================

router.get("/stats", getLutStats);


// ==========================================
// UPLOAD CUSTOM LUT
// ==========================================

router.post(
    "/upload",
    lutUpload.single("lut"),
    uploadCustomLut
);


// ==========================================
// DELETE CUSTOM LUT
// ==========================================

router.delete(
    "/custom/:id",
    deleteCustomLut
);


// ==========================================
// GET LUT FILE
// ==========================================

router.get("/file/:id", getLutFile);


// ==========================================
// GET INDIVIDUAL LUT DETAILS
// ==========================================

router.get("/:id", getLutById);


// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;