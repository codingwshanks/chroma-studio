const multer = require("multer");
const path = require("path");


// ==========================================
// UPLOAD CONFIGURATION
// ==========================================

const MAX_LUT_SIZE = 10 * 1024 * 1024;


// ==========================================
// MEMORY STORAGE
// ==========================================

// Keep uploaded files in memory until
// their actual CUBE contents are validated.

const storage = multer.memoryStorage();


// ==========================================
// LUT FILE FILTER
// ==========================================

const fileFilter = (req, file, cb) => {

    const extension = path.extname(
        file.originalname
    ).toLowerCase();

    if (extension !== ".cube") {

        return cb(
            new Error(
                "Only .cube LUT files are supported."
            ),
            false
        );
    }

    cb(null, true);
};


// ==========================================
// MULTER CONFIGURATION
// ==========================================

const lutUpload = multer({

    storage,

    fileFilter,

    limits: {

        fileSize: MAX_LUT_SIZE,

        files: 1,

        fields: 3,

        fieldSize: 2048,

        parts: 4
    }
});


// ==========================================
// EXPORT MIDDLEWARE
// ==========================================

module.exports = lutUpload;