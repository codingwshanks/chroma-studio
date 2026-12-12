// ==========================================
// DOM ELEMENTS
// ==========================================

const $ = (id) => document.getElementById(id);

const uploadForm = $("uploadForm");
const videoInput = $("videoInput");
const uploadBtn = $("uploadBtn");

const processing = $("processing");
const timer = $("timer");
const status = $("status");
const result = $("result");

const originalSection = $("originalSection");
const gradedSection = $("gradedSection");

const preview = $("preview");
const gradedPreview = $("gradedPreview");
const downloadBtn = $("downloadBtn");

const presetCards = document.querySelectorAll(".preset-card");

const intensitySlider = $("intensitySlider");
const intensityValue = $("intensityValue");

const adjustmentSliders = document.querySelectorAll(
    ".adjustment-slider"
);

const resetAdjustments = $("resetAdjustments");

const livePreview = $("livePreview");
const livePreviewSection = $("livePreviewSection");

const vignetteOverlay = $("vignetteOverlay");
const grainOverlay = $("grainOverlay");


// ==========================================
// PROFESSIONAL EXPORT ELEMENTS
// ==========================================

const exportResolution = $("exportResolution");
const exportQuality = $("exportQuality");
const exportEncoder = $("exportEncoder");

const exportProgress = $("exportProgress");
const cancelExportBtn = $("cancelExportBtn");
const exportSummary = $("exportSummary");


// ==========================================
// COMPARISON STUDIO ELEMENTS
// ==========================================

const comparisonStudio = $("comparisonStudio");
const comparisonViewport = $("comparisonViewport");
const comparisonEmpty = $("comparisonEmpty");
const comparisonPlayback = $("comparisonPlayback");

const comparisonModes = document.querySelectorAll(
    ".comparison-mode"
);

const splitDivider = $("splitDivider");
const splitSlider = $("splitSlider");
const splitControls = $("splitControls");
const splitValue = $("splitValue");

const comparisonTimeline = $("comparisonTimeline");

const currentTimeDisplay = $("currentTime");
const totalDuration = $("totalDuration");

const playPauseBtn = $("playPauseBtn");
const restartBtn = $("restartBtn");
const muteBtn = $("muteBtn");
const fullscreenBtn = $("fullscreenBtn");

const playIcon = $("playIcon");
const pauseIcon = $("pauseIcon");

const volumeIcon = $("volumeIcon");
const mutedIcon = $("mutedIcon");

const playbackSpeed = $("playbackSpeed");

const syncStatus = $("syncStatus");
const syncStatusText = $("syncStatusText");


// ==========================================
// APPLICATION STATE
// ==========================================

let selectedPreset = "auto";
let previewURL = null;

let timerInterval = null;
let startTime = null;
let isProcessing = false;

let activeExport = null;

let comparisonReady = false;
let comparisonMode = "side-by-side";

let comparisonDuration = 0;
let comparisonMuted = false;

let isComparisonPlaying = false;
let syncAnimationFrame = null;

let comparisonGeneration = 0;
let playRequest = 0;

let isScrubbing = false;
let resumeAfterScrub = false;


// ==========================================
// MANUAL ADJUSTMENTS
// ==========================================

const manualAdjustments = {
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    temperature: 0,
    tint: 0,
    highlights: 0,
    shadows: 0,
    sharpness: 0,
    fade: 0,
    vignette: 0,
    grain: 0
};


// ==========================================
// PREVIEW PRESETS
// ==========================================

const previewPresets = {
    auto: {
        brightness: 1.03,
        contrast: 1.05,
        saturation: 1.08,
        sepia: 0,
        hue: 0
    },

    cinematic: {
        brightness: 0.95,
        contrast: 1.18,
        saturation: 0.90,
        sepia: 0.10,
        hue: -8
    },

    warm: {
        brightness: 1.04,
        contrast: 1.05,
        saturation: 1.15,
        sepia: 0.25,
        hue: -10
    },

    cool: {
        brightness: 1,
        contrast: 1.08,
        saturation: 0.95,
        sepia: 0.12,
        hue: 165
    },

    vibrant: {
        brightness: 1.05,
        contrast: 1.12,
        saturation: 1.40,
        sepia: 0,
        hue: 0
    },

    moody: {
        brightness: 0.82,
        contrast: 1.25,
        saturation: 0.75,
        sepia: 0.08,
        hue: -5
    },

    vintage: {
        brightness: 1.05,
        contrast: 0.85,
        saturation: 0.70,
        sepia: 0.35,
        hue: -8
    },

    bw: {
        brightness: 1,
        contrast: 1.18,
        saturation: 0,
        sepia: 0,
        hue: 0
    },

    soft: {
        brightness: 1.12,
        contrast: 0.90,
        saturation: 0.90,
        sepia: 0.05,
        hue: 0
    }
};


// ==========================================
// EXPORT STAGE LABELS
// ==========================================

const stageLabels = {
    validating: "Validating video...",
    analyzing: "Analyzing colors...",
    preparing: "Preparing filters...",
    rendering: "Rendering video...",
    cpu_fallback: "Switching to CPU...",
    finalizing: "Finalizing video...",
    cancelling: "Cancelling export...",
    completed: "Export complete",
    cancelled: "Export cancelled",
    failed: "Export failed"
};


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function interpolate(original, target, intensity) {
    return original + (target - original) * intensity;
}

function formatSize(bytes) {

    bytes = Number(bytes);

    if (!Number.isFinite(bytes)) {
        return "Unknown";
    }

    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(2)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(seconds) {

    if (!Number.isFinite(seconds)) {
        return "0:00";
    }

    seconds = Math.max(0, Math.floor(seconds));

    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function durationLabel(value) {

    if (
        value == null ||
        !Number.isFinite(Number(value))
    ) {
        return "Calculating...";
    }

    const seconds = Math.max(
        0,
        Math.ceil(Number(value))
    );

    if (seconds >= 60) {
        return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    }

    return `${seconds}s`;
}

function encoderLabel(value) {

    if (value === "h264_qsv") {
        return "GPU - Intel Quick Sync";
    }

    if (value === "libx264") {
        return "CPU - libx264";
    }

    return value || "Preparing...";
}

function showElement(element) {
    element.hidden = false;
    element.style.display = "";
}

function hideElement(element) {
    element.hidden = true;
    element.style.display = "none";
}

function showStatus(message, type = "normal") {

    status.textContent = message;

    if (type === "success") {
        status.style.color = "#4ade80";

    } else if (type === "error") {
        status.style.color = "#f87171";

    } else if (type === "warning") {
        status.style.color = "#fbbf24";

    } else {
        status.style.color = "#a78bfa";
    }
}


// ==========================================
// LIVE COLOR GRADING PREVIEW
// ==========================================

function updateLivePreview() {

    const preset =
        previewPresets[selectedPreset] ||
        previewPresets.auto;

    const intensity =
        Number(intensitySlider.value) / 100;

    let brightness = interpolate(
        1, preset.brightness, intensity
    );

    let contrast = interpolate(
        1, preset.contrast, intensity
    );

    let saturation = interpolate(
        1, preset.saturation, intensity
    );

    let sepia = preset.sepia * intensity;
    let hue = preset.hue * intensity;


    // Basic adjustments

    brightness += manualAdjustments.brightness / 200;
    brightness += manualAdjustments.exposure / 300;

    contrast *= 1 + manualAdjustments.contrast / 150;

    saturation *= 1 + manualAdjustments.saturation / 100;


    // Temperature

    const temperature = manualAdjustments.temperature;

    if (temperature > 0) {

        sepia += temperature / 200;
        hue -= temperature / 10;

    } else if (temperature < 0) {

        sepia += Math.abs(temperature) / 500;
        hue += Math.abs(temperature) * 1.65;
    }


    // Tint

    hue -= manualAdjustments.tint / 4;


    // Highlights and shadows

    const highlights =
        manualAdjustments.highlights / 100;

    const shadows =
        manualAdjustments.shadows / 100;

    brightness += highlights * 0.12;
    brightness += shadows * 0.10;

    contrast += highlights * 0.10;
    contrast -= shadows * 0.15;


    // Sharpness approximation

    contrast += manualAdjustments.sharpness / 1000;


    // Fade

    const fade = manualAdjustments.fade / 100;

    contrast *= 1 - fade * 0.30;
    brightness += fade * 0.08;


    // Clamp values

    brightness = clamp(brightness, 0.20, 2.50);
    contrast = clamp(contrast, 0.25, 3);
    saturation = clamp(saturation, 0, 3);
    sepia = clamp(sepia, 0, 1);


    // Preserve monochrome

    if (
        selectedPreset === "bw" &&
        intensity === 1
    ) {
        saturation = 0;
        sepia = 0;
        hue = 0;
    }


    // Apply CSS preview filters

    livePreview.style.filter = `
        brightness(${brightness})
        contrast(${contrast})
        sepia(${sepia})
        hue-rotate(${hue}deg)
        saturate(${saturation})
    `;


    // Vignette

    vignetteOverlay.style.opacity =
        manualAdjustments.vignette / 100;


    // Film grain

    const grain = manualAdjustments.grain / 100;

    grainOverlay.style.opacity = grain * 0.40;

    grainOverlay.classList.toggle(
        "grain-active",
        grain > 0 && !livePreview.paused
    );
}


// ==========================================
// PRESET SELECTION
// ==========================================

presetCards.forEach(card => {

    card.addEventListener("click", () => {

        if (isProcessing) return;

        presetCards.forEach(item => {
            item.classList.remove("active");
        });

        card.classList.add("active");

        selectedPreset = card.dataset.preset;

        updateLivePreview();
    });
});


// ==========================================
// FILTER INTENSITY
// ==========================================

intensitySlider.addEventListener("input", () => {

    intensityValue.textContent =
        `${intensitySlider.value}%`;

    updateLivePreview();
});


// ==========================================
// MANUAL ADJUSTMENT SLIDERS
// ==========================================

adjustmentSliders.forEach(slider => {

    slider.addEventListener("input", () => {

        const key = slider.id;
        const value = Number(slider.value);

        if (
            !Object.prototype.hasOwnProperty.call(
                manualAdjustments,
                key
            )
        ) {
            return;
        }

        manualAdjustments[key] = value;

        const valueDisplay = $(`${key}Value`);

        if (valueDisplay) {
            valueDisplay.textContent =
                value > 0 ? `+${value}` : value;
        }

        updateLivePreview();
    });
});


// ==========================================
// RESET MANUAL ADJUSTMENTS
// ==========================================

resetAdjustments.addEventListener("click", () => {

    resetCompleteGrade();

});


// ==========================================
// LIVE PREVIEW EVENTS
// ==========================================

livePreview.addEventListener("play", () => {

    pauseComparison();
    preview.pause();

    updateLivePreview();
});

livePreview.addEventListener("pause", () => {

    grainOverlay.classList.remove("grain-active");
});

livePreview.addEventListener("ended", () => {

    grainOverlay.classList.remove("grain-active");
});


// ==========================================
// EXPORT SETTINGS DESCRIPTIONS
// ==========================================

function updateExportDescriptions() {

    const qualityDescriptions = {

        low: "Smaller file size with more compression.",

        balanced: "Balance between quality and file size.",

        high: "Higher quality; rendering may take longer."
    };

    const encoderDescriptions = {

        auto: "CPU preferred based on our benchmark.",

        cpu: "Software encoding using libx264.",

        gpu: "Intel Quick Sync; falls back to CPU if needed."
    };

    $("qualityDescription").textContent =
        qualityDescriptions[exportQuality.value];

    $("encoderDescription").textContent =
        encoderDescriptions[exportEncoder.value];
}

exportQuality.addEventListener(
    "change",
    updateExportDescriptions
);

exportEncoder.addEventListener(
    "change",
    updateExportDescriptions
);


// ==========================================
// RESET EXPORT PROGRESS
// ==========================================

function resetExportProgress() {

    exportProgress.value = 0;

    $("progressPercent").textContent = "0%";

    $("exportStage").textContent =
        "Uploading video...";

    $("exportMessage").textContent =
        "Waiting for the server to receive your video.";

    $("remainingTime").textContent =
        "Calculating...";

    $("renderEncoder").textContent =
        "Preparing...";

    $("renderSpeed").textContent = "--";

    cancelExportBtn.disabled = true;

    cancelExportBtn.textContent = "Cancel Export";
}


// ==========================================
// STOP EXPORT PROGRESS POLLING
// ==========================================

function stopExportPolling(job) {

    if (!job) return;

    job.stopped = true;

    clearTimeout(job.pollTimer);

    if (job.pollAbort) {
        job.pollAbort.abort();
    }

    cancelExportBtn.disabled = true;
}


// ==========================================
// REAL-TIME EXPORT PROGRESS
// ==========================================

async function pollExport(job) {

    if (
        activeExport !== job ||
        job.stopped
    ) {
        return;
    }

    const controller = new AbortController();

    job.pollAbort = controller;

    const timeout = setTimeout(
        () => controller.abort(),
        5000
    );

    try {

        const response = await fetch(
            `/api/video/progress/${job.id}`,
            {
                cache: "no-store",
                signal: controller.signal
            }
        );


        // Server may still be receiving the upload.

        if (response.status === 404) {
            return;
        }

        if (!response.ok) {
            throw new Error(
                `Progress HTTP ${response.status}`
            );
        }

        const data = await response.json();

        if (
            activeExport !== job ||
            job.stopped
        ) {
            return;
        }

        if (!data.success) {
            throw new Error(
                data.message || "Progress unavailable."
            );
        }


        // Check terminal job states.

        const terminal = [
            "completed",
            "cancelled",
            "failed"
        ].includes(data.status);

        const cancelling =
            job.cancelPending ||
            data.cancelRequested ||
            data.status === "cancelling";


        // Update actual FFmpeg progress.

        const percentage = clamp(
            Number(data.percentage) || 0,
            0,
            100
        );

        exportProgress.value = percentage;

        $("progressPercent").textContent =
            `${Math.floor(percentage)}%`;


        // Update rendering stage.

        const stage =
            cancelling && !terminal
                ? "cancelling"
                : data.stage;

        $("exportStage").textContent =
            stageLabels[stage] ||
            "Processing video...";


        // Update status message.

        $("exportMessage").textContent =
            cancelling && !terminal

                ? "Waiting for the engine to stop safely."

                : data.message ||
                  "Processing your export.";


        // Estimated remaining time.

        $("remainingTime").textContent =
            cancelling
                ? "--"
                : durationLabel(data.remaining);


        // Actual encoder and rendering speed.

        $("renderEncoder").textContent =
            encoderLabel(data.encoder);

        $("renderSpeed").textContent =
            data.speed || "--";


        // Enable cancellation when job exists.

        cancelExportBtn.disabled =
            terminal || cancelling;

        if (terminal) {
            stopExportPolling(job);
        }

    } catch (error) {

        if (
            activeExport === job &&
            !job.stopped
        ) {

            $("exportMessage").textContent =
                "Progress connection interrupted; retrying...";

            console.warn(
                "Progress polling:",
                error
            );
        }

    } finally {

        clearTimeout(timeout);

        if (
            activeExport === job &&
            !job.stopped
        ) {

            job.pollTimer = setTimeout(
                () => pollExport(job),
                700
            );
        }
    }
}


// ==========================================
// CANCEL EXPORT
// ==========================================

cancelExportBtn.addEventListener(
    "click",
    async () => {

        const job = activeExport;

        if (
            !job ||
            job.stopped ||
            job.cancelPending
        ) {
            return;
        }

        job.cancelPending = true;

        cancelExportBtn.disabled = true;

        cancelExportBtn.textContent =
            "Cancelling...";

        try {

            const response = await fetch(
                `/api/video/cancel/${job.id}`,
                {
                    method: "POST"
                }
            );

            const data = await response.json();

            if (
                !response.ok ||
                !data.success
            ) {

                throw new Error(
                    data.message ||
                    "Cancellation failed."
                );
            }

            if (
                activeExport === job &&
                !job.stopped
            ) {

                $("exportStage").textContent =
                    "Cancelling export...";

                $("exportMessage").textContent =
                    "Waiting for the engine to stop safely.";

                $("remainingTime").textContent =
                    "--";
            }

        } catch (error) {

            if (
                activeExport === job &&
                !job.stopped
            ) {

                job.cancelPending = false;

                cancelExportBtn.textContent =
                    "Cancel Export";

                showStatus(
                    error.message,
                    "error"
                );
            }
        }
    }
);


// ==========================================
// EXPORT COMPLETION SUMMARY
// ==========================================

function showExportSummary(data, elapsed) {

    const settings =
        data.export_settings || {};

    const metadata =
        data.output_metadata ||
        data.gradedVideo;


    // Actual output resolution.

    $("summaryResolution").textContent =
        metadata.width && metadata.height

            ? `${metadata.width} × ${metadata.height}`

            : "Unknown";


    // Export quality.

    const quality =
        settings.quality ||
        exportQuality.value;

    $("summaryQuality").textContent =
        quality.charAt(0).toUpperCase() +
        quality.slice(1);


    // Output file size.

    $("summarySize").textContent =
        formatSize(data.gradedVideo.size);


    // Processing time.

    $("summaryTime").textContent =
        durationLabel(
            settings.processing_time ?? elapsed
        );


    // Actual encoding engine.

    $("summaryEncoder").textContent =
        encoderLabel(settings.encoder) +
        (
            settings.fallback_used
                ? " (fallback)"
                : ""
        );

    showLutExportSummary(data);

    showElement(exportSummary);
}


// ==========================================
// COMPARISON STATUS
// ==========================================

function setSyncStatus(message, state = "") {

    syncStatus.classList.remove(
        "synced",
        "syncing",
        "sync-error"
    );

    if (state) {
        syncStatus.classList.add(state);
    }

    syncStatusText.textContent = message;
}


// ==========================================
// COMPARISON CONTROLS
// ==========================================

function setComparisonControls(enabled) {

    comparisonModes.forEach(button => {
        button.disabled = !enabled;
    });

    playPauseBtn.disabled = !enabled;
    restartBtn.disabled = !enabled;
    muteBtn.disabled = !enabled;

    fullscreenBtn.disabled =
        !enabled ||
        !document.fullscreenEnabled;

    playbackSpeed.disabled = !enabled;

    comparisonTimeline.disabled = !enabled;

    splitSlider.disabled =
        !enabled ||
        comparisonMode !== "split";
}


// ==========================================
// COMPARISON VIEW MODES
// ==========================================

function setComparisonMode(mode) {

    const allowedModes = [
        "side-by-side",
        "split",
        "original",
        "graded"
    ];

    if (!allowedModes.includes(mode)) {
        return;
    }

    comparisonMode = mode;

    comparisonViewport.classList.remove(
        "mode-side-by-side",
        "mode-split",
        "mode-original",
        "mode-graded"
    );

    comparisonViewport.classList.add(
        `mode-${mode}`
    );

    comparisonModes.forEach(button => {

        const active =
            button.dataset.mode === mode;

        button.classList.toggle(
            "active",
            active
        );

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });

    if (
        mode === "split" &&
        comparisonReady
    ) {

        showElement(splitDivider);
        showElement(splitSlider);
        showElement(splitControls);

        splitSlider.disabled = false;

    } else {

        hideElement(splitDivider);
        hideElement(splitSlider);
        hideElement(splitControls);

        splitSlider.disabled = true;
    }

    updateComparisonAudio();
}

comparisonModes.forEach(button => {

    button.addEventListener("click", () => {

        if (!comparisonReady) return;

        setComparisonMode(
            button.dataset.mode
        );
    });
});


// ==========================================
// INTERACTIVE SPLIT SLIDER
// ==========================================

function updateSplitPosition() {

    const position = clamp(
        Number(splitSlider.value),
        0,
        100
    );

    comparisonViewport.style.setProperty(
        "--split-position",
        `${position}%`
    );

    splitValue.textContent =
        `${Math.round(position)}% / ${Math.round(100 - position)}%`;
}

splitSlider.addEventListener(
    "input",
    updateSplitPosition
);


// ==========================================
// COMPARISON AUDIO
// ==========================================

function updateComparisonAudio() {

    if (!comparisonReady) {

        preview.muted = false;
        gradedPreview.muted = true;

        return;
    }


    // Only one audio track plays.

    if (comparisonMode === "graded") {

        preview.muted = true;
        gradedPreview.muted = comparisonMuted;

    } else {

        gradedPreview.muted = true;
        preview.muted = comparisonMuted;
    }

    if (comparisonMuted) {

        hideElement(volumeIcon);
        showElement(mutedIcon);

        muteBtn.title = "Unmute audio";

        muteBtn.setAttribute(
            "aria-label",
            "Unmute audio"
        );

    } else {

        showElement(volumeIcon);
        hideElement(mutedIcon);

        muteBtn.title = "Mute audio";

        muteBtn.setAttribute(
            "aria-label",
            "Mute audio"
        );
    }
}

muteBtn.addEventListener("click", () => {

    if (!comparisonReady) return;

    comparisonMuted = !comparisonMuted;

    updateComparisonAudio();
});


// ==========================================
// SHARED VIDEO TIMELINE
// ==========================================

function updateTimeline(
    time = preview.currentTime
) {

    if (!comparisonReady) return;

    const safeTime = clamp(
        Number.isFinite(time) ? time : 0,
        0,
        comparisonDuration
    );

    comparisonTimeline.value = safeTime;

    currentTimeDisplay.textContent =
        formatTime(safeTime);

    totalDuration.textContent =
        formatTime(comparisonDuration);

    const progress =
        comparisonDuration > 0

            ? safeTime / comparisonDuration * 100

            : 0;

    comparisonTimeline.style.setProperty(
        "--timeline-progress",
        `${progress}%`
    );
}

function seekBoth(time) {

    if (!comparisonReady) return;

    const safeTime = clamp(
        Number(time) || 0,
        0,
        comparisonDuration
    );

    preview.currentTime = safeTime;
    gradedPreview.currentTime = safeTime;

    updateTimeline(safeTime);
}


// ==========================================
// PLAY / PAUSE ICONS
// ==========================================

function updatePlayButton(playing) {

    if (playing) {

        hideElement(playIcon);
        showElement(pauseIcon);

        playPauseBtn.title =
            "Pause both videos";

        playPauseBtn.setAttribute(
            "aria-label",
            "Pause both videos"
        );

    } else {

        showElement(playIcon);
        hideElement(pauseIcon);

        playPauseBtn.title =
            "Play both videos";

        playPauseBtn.setAttribute(
            "aria-label",
            "Play both videos"
        );
    }
}


// ==========================================
// SYNCHRONIZATION ENGINE
// ==========================================

function stopSyncLoop() {

    if (syncAnimationFrame !== null) {

        cancelAnimationFrame(
            syncAnimationFrame
        );

        syncAnimationFrame = null;
    }
}

function syncVideos() {

    syncAnimationFrame = null;

    if (
        !comparisonReady ||
        !isComparisonPlaying
    ) {
        return;
    }

    if (
        preview.ended ||
        gradedPreview.ended ||
        preview.currentTime >= comparisonDuration
    ) {

        pauseComparison();

        seekBoth(comparisonDuration);

        return;
    }


    // Original video is the master clock.

    const difference =
        gradedPreview.currentTime -
        preview.currentTime;


    // Correct noticeable playback drift.

    if (
        Math.abs(difference) > 0.12 &&
        !preview.seeking &&
        !gradedPreview.seeking
    ) {

        gradedPreview.currentTime = clamp(
            preview.currentTime,
            0,
            comparisonDuration
        );

        setSyncStatus(
            "Synchronizing videos...",
            "syncing"
        );

    } else if (
        preview.readyState >= 3 &&
        gradedPreview.readyState >= 3 &&
        !preview.seeking &&
        !gradedPreview.seeking
    ) {

        setSyncStatus(
            "Videos synchronized",
            "synced"
        );

    } else {

        setSyncStatus(
            "Buffering videos...",
            "syncing"
        );
    }

    if (!isScrubbing) {
        updateTimeline();
    }

    syncAnimationFrame =
        requestAnimationFrame(syncVideos);
}


// ==========================================
// PLAY BOTH VIDEOS
// ==========================================

async function playComparison() {

    if (
        !comparisonReady ||
        isProcessing ||
        isComparisonPlaying
    ) {
        return;
    }

    const request = ++playRequest;

    const generation =
        comparisonGeneration;

    livePreview.pause();

    if (
        preview.currentTime >=
        comparisonDuration - 0.05
    ) {
        seekBoth(0);
    }

    gradedPreview.currentTime =
        preview.currentTime;

    preview.playbackRate =
        Number(playbackSpeed.value);

    gradedPreview.playbackRate =
        Number(playbackSpeed.value);

    updateComparisonAudio();

    isComparisonPlaying = true;

    updatePlayButton(true);

    setSyncStatus(
        "Starting playback...",
        "syncing"
    );

    try {

        await Promise.all([
            preview.play(),
            gradedPreview.play()
        ]);

        if (
            request !== playRequest ||
            generation !== comparisonGeneration ||
            !isComparisonPlaying
        ) {
            return;
        }

        stopSyncLoop();

        syncVideos();

    } catch (error) {

        if (
            request !== playRequest ||
            generation !== comparisonGeneration
        ) {
            return;
        }

        pauseComparison();

        setSyncStatus(
            "Unable to play both videos",
            "sync-error"
        );

        console.error(
            "Comparison playback error:",
            error
        );
    }
}


// ==========================================
// PAUSE BOTH VIDEOS
// ==========================================

function pauseComparison() {

    playRequest++;

    isComparisonPlaying = false;

    stopSyncLoop();

    preview.pause();
    gradedPreview.pause();

    updatePlayButton(false);

    if (comparisonReady) {

        updateTimeline();

        setSyncStatus(
            "Playback paused"
        );
    }
}


// ==========================================
// PLAY / PAUSE BUTTON
// ==========================================

playPauseBtn.addEventListener("click", () => {

    if (!comparisonReady) return;

    if (isComparisonPlaying) {

        pauseComparison();

    } else {

        playComparison();
    }
});


// ==========================================
// RESTART BUTTON
// ==========================================

restartBtn.addEventListener("click", () => {

    if (!comparisonReady) return;

    seekBoth(0);
});


// ==========================================
// TIMELINE SEEKING
// ==========================================

comparisonTimeline.addEventListener(
    "pointerdown",
    () => {

        if (!comparisonReady) return;

        isScrubbing = true;

        resumeAfterScrub =
            isComparisonPlaying;

        pauseComparison();
    }
);

comparisonTimeline.addEventListener(
    "input",
    () => {

        seekBoth(
            Number(comparisonTimeline.value)
        );
    }
);

function finishScrubbing() {

    if (!isScrubbing) return;

    isScrubbing = false;

    const shouldResume =
        resumeAfterScrub;

    resumeAfterScrub = false;

    if (
        shouldResume &&
        comparisonReady
    ) {
        playComparison();
    }
}

window.addEventListener(
    "pointerup",
    finishScrubbing
);

window.addEventListener(
    "pointercancel",
    finishScrubbing
);


// ==========================================
// PLAYBACK SPEED
// ==========================================

playbackSpeed.addEventListener(
    "change",
    () => {

        const speed =
            Number(playbackSpeed.value);

        preview.playbackRate = speed;

        gradedPreview.playbackRate = speed;
    }
);


// ==========================================
// VIDEO PLAYBACK EVENTS
// ==========================================

[preview, gradedPreview].forEach(video => {

    video.addEventListener("ended", () => {

        if (!comparisonReady) return;

        pauseComparison();

        seekBoth(comparisonDuration);
    });

    video.addEventListener("waiting", () => {

        if (
            comparisonReady &&
            isComparisonPlaying
        ) {

            setSyncStatus(
                "Buffering videos...",
                "syncing"
            );
        }
    });

    video.addEventListener("error", () => {

        if (!comparisonReady) return;

        pauseComparison();

        setSyncStatus(
            "Video playback error",
            "sync-error"
        );
    });
});


// ==========================================
// FULLSCREEN COMPARISON
// ==========================================

fullscreenBtn.addEventListener(
    "click",
    async () => {

        if (!comparisonReady) return;

        try {

            if (
                document.fullscreenElement ===
                comparisonStudio
            ) {

                await document.exitFullscreen();

            } else {

                await comparisonStudio.requestFullscreen();
            }

        } catch (error) {

            console.error(
                "Fullscreen error:",
                error
            );

            setSyncStatus(
                "Fullscreen is unavailable",
                "sync-error"
            );
        }
    }
);

document.addEventListener(
    "fullscreenchange",
    () => {

        const active =
            document.fullscreenElement ===
            comparisonStudio;

        const label = active

            ? "Exit fullscreen"

            : "Fullscreen comparison";

        fullscreenBtn.title = label;

        fullscreenBtn.setAttribute(
            "aria-label",
            label
        );
    }
);


// ==========================================
// WAIT FOR VIDEO METADATA
// ==========================================

function waitForMetadata(video) {

    return new Promise((resolve, reject) => {

        if (
            video.readyState >= 1 &&
            Number.isFinite(video.duration) &&
            video.duration > 0
        ) {

            resolve();

            return;
        }

        if (video.error) {

            reject(
                new Error(
                    "Browser could not load the video."
                )
            );

            return;
        }

        let timeout;

        function cleanup() {

            clearTimeout(timeout);

            video.removeEventListener(
                "loadedmetadata",
                onLoaded
            );

            video.removeEventListener(
                "error",
                onError
            );
        }

        function onLoaded() {

            cleanup();

            if (
                Number.isFinite(video.duration) &&
                video.duration > 0
            ) {

                resolve();

            } else {

                reject(
                    new Error(
                        "Invalid video duration."
                    )
                );
            }
        }

        function onError() {

            cleanup();

            reject(
                new Error(
                    "Browser could not load the video."
                )
            );
        }

        video.addEventListener(
            "loadedmetadata",
            onLoaded
        );

        video.addEventListener(
            "error",
            onError
        );

        timeout = setTimeout(() => {

            cleanup();

            reject(
                new Error(
                    "Video loading timed out."
                )
            );

        }, 15000);
    });
}


// ==========================================
// INITIALIZE COMPARISON STUDIO
// ==========================================

async function initializeComparison() {

    const generation =
        comparisonGeneration;

    pauseComparison();

    setSyncStatus(
        "Loading comparison videos...",
        "syncing"
    );

    try {

        await Promise.all([

            waitForMetadata(preview),

            waitForMetadata(gradedPreview)
        ]);

        if (
            generation !== comparisonGeneration
        ) {
            return;
        }

        comparisonDuration = Math.min(
            preview.duration,
            gradedPreview.duration
        );

        if (
            !Number.isFinite(comparisonDuration) ||
            comparisonDuration <= 0
        ) {

            throw new Error(
                "Invalid comparison duration."
            );
        }

        comparisonReady = true;


        // Replace native video controls.

        preview.controls = false;

        gradedPreview.controls = false;


        // Reset playback settings.

        comparisonMuted = false;

        playbackSpeed.value = "1";

        preview.playbackRate = 1;

        gradedPreview.playbackRate = 1;

        comparisonTimeline.max =
            comparisonDuration;

        comparisonTimeline.value = 0;

        splitSlider.value = 50;

        updateSplitPosition();


        // Display comparison studio.

        hideElement(comparisonEmpty);

        showElement(originalSection);

        showElement(gradedSection);

        showElement(comparisonPlayback);

        setComparisonControls(true);

        setComparisonMode("side-by-side");

        seekBoth(0);

        updateComparisonAudio();

        updatePlayButton(false);

        setSyncStatus(
            "Ready for synchronized playback",
            "synced"
        );

        console.log(
            "Comparison Studio initialized."
        );

    } catch (error) {

        if (
            generation !== comparisonGeneration
        ) {
            return;
        }

        comparisonReady = false;

        setComparisonControls(false);

        preview.controls = true;

        gradedPreview.controls = true;

        gradedPreview.muted = true;

        showElement(comparisonPlayback);

        setSyncStatus(
            error.message,
            "sync-error"
        );

        console.error(
            "Comparison initialization error:",
            error
        );
    }
}


// ==========================================
// RESET COMPARISON STUDIO
// ==========================================

function resetComparison() {

    comparisonGeneration++;

    pauseComparison();

    comparisonReady = false;

    comparisonDuration = 0;

    comparisonMuted = false;

    isScrubbing = false;

    resumeAfterScrub = false;

    preview.controls = true;

    gradedPreview.controls = true;

    preview.muted = false;

    gradedPreview.muted = true;

    preview.playbackRate = 1;

    gradedPreview.playbackRate = 1;

    playbackSpeed.value = "1";

    comparisonTimeline.value = 0;

    comparisonTimeline.max = 100;

    comparisonTimeline.style.setProperty(
        "--timeline-progress",
        "0%"
    );

    currentTimeDisplay.textContent =
        "0:00";

    totalDuration.textContent =
        "0:00";

    splitSlider.value = 50;

    updateSplitPosition();

    setComparisonMode("side-by-side");

    setComparisonControls(false);

    hideElement(comparisonPlayback);

    hideElement(splitDivider);

    hideElement(splitSlider);

    hideElement(splitControls);

    showElement(comparisonEmpty);

    updatePlayButton(false);

    setSyncStatus(
        "Waiting for videos"
    );
}


// ==========================================
// VIDEO FILE SELECTION
// ==========================================

videoInput.addEventListener("change", () => {

    if (isProcessing) return;

    const file = videoInput.files[0];

    resetComparison();

    preview.pause();

    livePreview.pause();

    gradedPreview.pause();

    preview.removeAttribute("src");

    livePreview.removeAttribute("src");

    gradedPreview.removeAttribute("src");

    preview.load();

    livePreview.load();

    gradedPreview.load();

    if (previewURL) {

        URL.revokeObjectURL(previewURL);

        previewURL = null;
    }

    hideElement(originalSection);

    hideElement(gradedSection);

    hideElement(downloadBtn);

    hideElement(livePreviewSection);

    hideElement(exportSummary);

    downloadBtn.removeAttribute("href");

    result.textContent = "";

    resetExportProgress();

    showStatus("");

    if (!file) return;


    // Validate video file.

    if (
        file.type &&
        !file.type.startsWith("video/")
    ) {

        showStatus(
            "Please select a valid video file.",
            "error"
        );

        videoInput.value = "";

        return;
    }


    // Generate local video preview.

    previewURL =
        URL.createObjectURL(file);

    preview.src = previewURL;

    livePreview.src = previewURL;

    preview.load();

    livePreview.load();

    hideElement(comparisonEmpty);

    showElement(originalSection);

    showElement(livePreviewSection);

    updateLivePreview();

    showStatus(
        `Video selected: ${file.name} (${formatSize(file.size)})`,
        "success"
    );
});


// ==========================================
// PROCESSING TIMER
// ==========================================

function startTimer() {

    clearInterval(timerInterval);

    startTime = Date.now();

    timer.textContent =
        "Elapsed time: 0s";

    timerInterval = setInterval(() => {

        const elapsed = Math.floor(
            (Date.now() - startTime) / 1000
        );

        const minutes =
            Math.floor(elapsed / 60);

        const seconds = elapsed % 60;

        timer.textContent = minutes > 0

            ? `Elapsed time: ${minutes}m ${seconds}s`

            : `Elapsed time: ${seconds}s`;

    }, 1000);
}

function stopTimer() {

    clearInterval(timerInterval);

    timerInterval = null;
}


// ==========================================
// PROCESSING STATE
// ==========================================

function setProcessingState(active) {

    isProcessing = active;

    updateLutControls();

    uploadBtn.disabled = active;

    videoInput.disabled = active;

    intensitySlider.disabled = active;

    resetAdjustments.disabled = active;


    // Lock export settings.

    exportResolution.disabled = active;

    exportQuality.disabled = active;

    exportEncoder.disabled = active;


    // Lock presets.

    presetCards.forEach(card => {

        card.disabled = active;
    });


    // Lock manual adjustment sliders.

    adjustmentSliders.forEach(slider => {

        slider.disabled = active;
    });

    if (active) {

        uploadBtn.textContent =
            "Processing Video...";

        showElement(processing);

        setComparisonControls(false);

        startTimer();

    } else {

        uploadBtn.textContent =
            "Export Color Graded Video";

        cancelExportBtn.disabled = true;

        cancelExportBtn.textContent =
            "Cancel Export";

        hideElement(processing);

        stopTimer();

        setComparisonControls(
            comparisonReady
        );
    }
}


// ==========================================
// UPLOAD AND EXPORT VIDEO
// ==========================================

uploadForm.addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();

if (
    isProcessing ||
    isLutUploading ||
    isLutDeleting
) {
    return;
}

        const file = videoInput.files[0];

        if (!file) {

            showStatus(
                "Please select a video first.",
                "error"
            );

            return;
        }


        // Reset previous comparison.

        resetComparison();

        preview.pause();

        livePreview.pause();

        gradedPreview.pause();

        gradedPreview.removeAttribute("src");

        gradedPreview.load();

        hideElement(comparisonEmpty);

        hideElement(gradedSection);

        hideElement(downloadBtn);

        hideElement(exportSummary);

        downloadBtn.removeAttribute("href");

        result.textContent = "";


        // Generate unique export job ID.

        const job = {

            id: crypto.randomUUID(),

            stopped: false,

            cancelPending: false,

            pollTimer: null,

            pollAbort: null
        };

        activeExport = job;


        // Prepare upload data.

        const formData = new FormData();

        formData.append(
            "jobId",
            job.id
        );

        formData.append(
            "resolution",
            exportResolution.value
        );

        formData.append(
            "quality",
            exportQuality.value
        );

        formData.append(
            "encoder",
            exportEncoder.value
        );

        formData.append(
            "video",
            file
        );

        formData.append(
            "preset",
            selectedPreset
        );

        formData.append(
            "intensity",
            intensitySlider.value
        );

        formData.append(
    "manual",
    JSON.stringify(manualAdjustments)
);

// Phase 11 - Professional LUT settings

appendLutExportSettings(formData);


        // Start export progress.

        resetExportProgress();

switchWorkspace("export");

setProcessingState(true);

        pollExport(job);

        showStatus(
            "Uploading and color grading your video..."
        );

        try {

            console.log(
                "Professional Export Settings:",
                {
                    jobId: job.id,

                    preset: selectedPreset,

                    intensity: intensitySlider.value,

                    resolution: exportResolution.value,

                    quality: exportQuality.value,

                    encoder: exportEncoder.value,

                    manual: {
                        ...manualAdjustments
                    }
                }
            );


            // Send request to Node.js backend.

            const response = await fetch(
                "/api/video/upload",
                {
                    method: "POST",
                    body: formData
                }
            );


            // Parse server response.

            let data;

            try {

                data = await response.json();

            } catch {

                throw new Error(
                    `Invalid server response (${response.status}).`
                );
            }


            // Stop polling.

            stopExportPolling(job);


            // Handle cancelled exports.

            if (
                data.cancelled ||
                (
                    response.status === 409 &&
                    job.cancelPending &&
                    /cancel/i.test(data.message || "")
                )
            ) {

                showStatus(
                    "Export cancelled. You can export again.",
                    "warning"
                );

                return;
            }


            // Handle export errors.

            if (
                !response.ok ||
                !data.success
            ) {

                throw new Error(
                    data.message ||
                    "Video grading failed."
                );
            }


            // Mark export as complete.

            exportProgress.value = 100;

            $("progressPercent").textContent =
                "100%";

            $("exportStage").textContent =
                "Export complete";

            $("remainingTime").textContent =
                "0s";


            // Display exported video.

            gradedPreview.src =
                `${data.gradedVideo.url}?t=${Date.now()}`;

            gradedPreview.load();

            showElement(originalSection);

            showElement(gradedSection);


            // Download functionality.

            downloadBtn.href =
                data.gradedVideo.downloadUrl;

            downloadBtn.download =
                "color-graded-video.mp4";

            showElement(downloadBtn);


            // Calculate total elapsed time.

            const elapsed = Math.floor(
                (Date.now() - startTime) / 1000
            );

            showStatus(
                `Video graded successfully in ${elapsed} seconds!`,
                "success"
            );


            // Display professional export summary.

            showExportSummary(
                data,
                elapsed
            );


            // Detailed export information.

            result.textContent = JSON.stringify(

                {
                    jobId: data.jobId,

                    preset: data.preset,

                    intensity: `${data.intensity}%`,

                    processingTime: `${elapsed}s`,

                    exportSettings:
    data.export_settings,

lutSettings:
    data.lut ||
    data.lut_settings ||
    data.lut_metadata ||
    data.export_settings?.lut ||
    null,

                    outputMetadata:
                        data.output_metadata,

                    originalVideo: {

                        filename:
                            data.originalVideo.filename,

                        size: formatSize(
                            data.originalVideo.size
                        ),

                        duration:
                            `${data.originalVideo.duration}s`,

                        resolution:
                            `${data.originalVideo.width} x ${data.originalVideo.height}`
                    },

                    gradedVideo: {

                        filename:
                            data.gradedVideo.filename,

                        size: formatSize(
                            data.gradedVideo.size
                        ),

                        resolution:
                            data.gradedVideo.width &&
                            data.gradedVideo.height

                                ? `${data.gradedVideo.width} x ${data.gradedVideo.height}`

                                : "Unknown"
                    },

                    manualAdjustments:
                        data.manual ||
                        manualAdjustments,

                    analysis:
                        data.analysis,

                    appliedAdjustments:
                        data.adjustments,

                    advancedFilters:
                        data.advanced_filters || []
                },

                null,

                4
            );


            // Stop export timer.

            stopTimer();

            hideElement(processing);


            // Initialize comparison studio.

            switchWorkspace("comparison");

await initializeComparison();


            // Scroll to comparison studio.

            comparisonStudio.scrollIntoView({

                behavior: "smooth",

                block: "start"
            });

            console.log(
                "Grading completed:",
                data
            );

        } catch (error) {

            console.error(
                "Export error:",
                error
            );

            showStatus(
                error.message ||
                "Something went wrong.",
                "error"
            );

        } finally {

            stopExportPolling(job);

            activeExport = null;

            setProcessingState(false);
        }
    }
);


// ==========================================
// CLEANUP
// ==========================================

window.addEventListener(
    "beforeunload",
    () => {

        stopExportPolling(activeExport);

        stopSyncLoop();

        stopTimer();

        if (previewURL) {

            URL.revokeObjectURL(previewURL);
        }
    }
);


// ==========================================
// INITIAL APPLICATION STATE
// ==========================================

hideElement(processing);

hideElement(originalSection);

hideElement(gradedSection);

hideElement(downloadBtn);

hideElement(livePreviewSection);

hideElement(exportSummary);

resetComparison();

updateLivePreview();

updateExportDescriptions();

resetExportProgress();

console.log(
    "Auto Color Grader initialized."
);

console.log(
    "All 12 manual adjustments are ready."
);

console.log(
    "Professional Comparison Studio is ready."
);

console.log(
    "Phase 10 Professional Export Engine is ready."
);

console.log(
    "Real-time rendering progress is enabled."
);

console.log(
    "CPU and GPU export options are available."
);

// ==========================================
// PHASE 11 - PROFESSIONAL LUT STUDIO
// ==========================================

const lutStudio = $("lutStudio") ||
    document.querySelector(".lut-studio");

const lutUI = {
    grid: $("lutGrid") ||
        document.querySelector(".lut-grid"),

    search: $("lutSearch"),

    category: $("lutCategoryFilter") ||
        $("lutCategory") ||
        document.querySelector(".lut-category-filter"),

    refresh: $("refreshLutsBtn") ||
        $("lutRefreshBtn") ||
        document.querySelector(".lut-refresh-btn"),

    loading: $("lutLoading") ||
        document.querySelector(".lut-loading"),

    empty: $("lutEmptyState") ||
        document.querySelector(".lut-empty-state"),

    error: $("lutLibraryError") ||
        document.querySelector(".lut-library-error"),

    total: $("totalLuts") || $("lutTotalCount"),

    builtin: $("builtinLuts") || $("lutBuiltinCount"),

    custom: $("customLuts") || $("lutCustomCount"),

    selectedPanel: $("selectedLutPanel") ||
        document.querySelector(".selected-lut-panel"),

    selectedName: $("selectedLutName"),

    selectedDescription: $("selectedLutDescription"),

    selectedCategory: $("selectedLutCategory"),

    selectedType: $("selectedLutType"),

    selectedSize: $("selectedLutSize"),

    selectedPoints: $("selectedLutPoints"),

    selectedFileSize: $("selectedLutFileSize"),

    warnings: $("selectedLutWarnings") ||
        document.querySelector(".lut-warnings"),

    clear: $("clearLutBtn") ||
        document.querySelector(".lut-clear-btn"),

    intensity: $("lutIntensitySlider"),

    intensityValue: $("lutIntensityValue"),

    intensityHelp: $("lutIntensityHelp"),

    resetIntensity: $("resetLutIntensity") ||
        document.querySelector(".lut-reset-btn"),

    dropzone: $("lutDropzone") ||
        document.querySelector(".lut-dropzone"),

    fileInput: $("lutFileInput") ||
        lutStudio?.querySelector('input[type="file"]'),

    browse: $("browseLutBtn") ||
        document.querySelector(".lut-browse-btn"),

    fileInfo: $("lutFileInfo") ||
        document.querySelector(".lut-file-info"),

    fileName: $("lutFileName"),

    fileSize: $("lutFileSize"),

    removeFile: $("removeLutFileBtn") ||
        document.querySelector(".lut-remove-file-btn"),

    uploadName: $("lutName") ||
        $("customLutName"),

    uploadCategory: $("lutUploadCategory") ||
        $("customLutCategory"),

    uploadDescription: $("lutDescription") ||
        $("customLutDescription"),

    upload: $("uploadLutBtn") ||
        document.querySelector(".lut-upload-btn"),

    uploadProgress: $("lutUploadProgress") ||
        document.querySelector(".lut-upload-progress"),

    uploadStatus: $("lutUploadStatus") ||
        document.querySelector(".lut-upload-status"),

    previewNotice: $("lutPreviewNotice"),

    exportSelection: $("exportSelectedLut"),

    renderLut: $("renderLut"),

    deleteDialog: $("lutDeleteDialog") ||
        document.querySelector(".lut-delete-dialog"),

    deleteName: $("deleteLutName"),

    deleteCancel: $("cancelDeleteLutBtn") ||
        document.querySelector(".lut-delete-cancel"),

    deleteConfirm: $("confirmDeleteLutBtn") ||
        document.querySelector(".lut-delete-confirm"),

    deleteStatus: $("lutDeleteStatus") ||
        document.querySelector(".lut-delete-status")
};

const lutTabs = document.querySelectorAll(".lut-tab");


// ==========================================
// LUT APPLICATION STATE
// ==========================================

let lutLibrary = [];

let selectedLut = null;

let lutIntensity = 100;

let activeLutTab = "all";

let pendingLutFile = null;

let pendingDeleteLut = null;

let isLutLoading = false;

let isLutUploading = false;

let isLutDeleting = false;

const MAX_LUT_UPLOAD_SIZE = 10 * 1024 * 1024;


// ==========================================
// LUT HELPER FUNCTIONS
// ==========================================

function lutText(element, value) {

    if (element) {
        element.textContent = value;
    }
}

function lutShow(element) {

    if (element) {
        showElement(element);
    }
}

function lutHide(element) {

    if (element) {
        hideElement(element);
    }
}

function lutDisable(element, disabled) {

    if (element) {
        element.disabled = disabled;
    }
}

function lutListen(element, event, callback) {

    if (element) {
        element.addEventListener(event, callback);
    }
}

function lutCreateElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function lutBusy() {

    return (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    );
}

async function lutApiRequest(url, options = {}) {

    const response = await fetch(url, options);

    let data;

    try {

        data = await response.json();

    } catch {

        throw new Error(
            `Invalid server response (${response.status}).`
        );
    }

    if (!response.ok || !data.success) {

        throw new Error(
            data.message || "LUT request failed."
        );
    }

    return data;
}


// ==========================================
// LUT STATUS MESSAGES
// ==========================================

function showLutUploadStatus(message, type = "info") {

    if (!lutUI.uploadStatus) return;

    lutUI.uploadStatus.classList.remove(
        "success",
        "error",
        "info"
    );

    lutUI.uploadStatus.classList.add(type);

    lutUI.uploadStatus.textContent = message;

    if (message) {

        lutShow(lutUI.uploadStatus);

    } else {

        lutHide(lutUI.uploadStatus);
    }
}

function showLutLibraryError(message) {

    lutText(lutUI.error, message);

    if (message) {

        lutShow(lutUI.error);

    } else {

        lutHide(lutUI.error);
    }
}


// ==========================================
// LUT LIBRARY STATISTICS
// ==========================================

function updateLutStatistics() {

    const builtinCount = lutLibrary.filter(
        lut => lut.type === "builtin"
    ).length;

    const customCount = lutLibrary.filter(
        lut => lut.type === "custom"
    ).length;

    lutText(lutUI.total, lutLibrary.length);

    lutText(lutUI.builtin, builtinCount);

    lutText(lutUI.custom, customCount);

    const statElements = lutStudio?.querySelectorAll(
        ".lut-library-stats .lut-stat strong"
    );

    if (statElements?.length >= 3) {

        statElements[0].textContent =
            lutLibrary.length;

        statElements[1].textContent =
            builtinCount;

        statElements[2].textContent =
            customCount;
    }
}


// ==========================================
// CATEGORY FILTER
// ==========================================

function updateLutCategories() {

    if (!lutUI.category) return;

    const previousCategory = lutUI.category.value;

    const categories = [
        ...new Set(
            lutLibrary.map(
                lut => lut.category || "Custom"
            )
        )
    ].sort((a, b) => a.localeCompare(b));

    lutUI.category.replaceChildren();

    const allOption = document.createElement("option");

    allOption.value = "all";

    allOption.textContent = "All Categories";

    lutUI.category.appendChild(allOption);

    categories.forEach(category => {

        const option = document.createElement("option");

        option.value = category;

        option.textContent = category;

        lutUI.category.appendChild(option);
    });

    lutUI.category.value =
        categories.includes(previousCategory)
            ? previousCategory
            : "all";
}


// ==========================================
// LOAD LUT LIBRARY FROM BACKEND
// ==========================================

async function loadLutLibrary() {

    if (isLutLoading) return;

    isLutLoading = true;

    lutShow(lutUI.loading);

    lutHide(lutUI.empty);

    showLutLibraryError("");

    updateLutControls();

    try {

        const data = await lutApiRequest(
            "/api/luts",
            {
                cache: "no-store"
            }
        );

        if (!Array.isArray(data.luts)) {

            throw new Error(
                "Invalid LUT library response."
            );
        }

        lutLibrary = data.luts;

        if (selectedLut) {

            selectedLut = lutLibrary.find(
                lut => lut.id === selectedLut.id
            ) || null;
        }

        updateLutStatistics();

        updateLutCategories();

        renderLutLibrary();

        updateSelectedLutPanel();

        console.log(
            "LUT Library loaded:",
            lutLibrary
        );

    } catch (error) {

        showLutLibraryError(error.message);

        console.error(
            "LUT library error:",
            error
        );

    } finally {

        isLutLoading = false;

        lutHide(lutUI.loading);

        updateLutControls();
    }
}


// ==========================================
// FILTER LUT LIBRARY
// ==========================================

function getFilteredLuts() {

    const search = (
        lutUI.search?.value || ""
    ).trim().toLowerCase();

    const category =
        lutUI.category?.value || "all";

    return lutLibrary.filter(lut => {

        const matchesTab =
            activeLutTab === "all" ||
            lut.type === activeLutTab;

        const matchesCategory =
            category === "all" ||
            lut.category === category;

        const searchableText = [
            lut.name,
            lut.description,
            lut.category,
            lut.type,
            lut.originalFilename
        ].filter(Boolean)
            .join(" ")
            .toLowerCase();

        const matchesSearch =
            searchableText.includes(search);

        return (
            matchesTab &&
            matchesCategory &&
            matchesSearch
        );
    });
}


// ==========================================
// CREATE PROFESSIONAL LUT CARD
// ==========================================

function createLutCard(lut) {

    const active =
        selectedLut?.id === lut.id;

    const card = lutCreateElement(
        "article",
        "lut-card"
    );

    card.dataset.lutId = lut.id;

    card.dataset.type = lut.type;

    card.classList.toggle(
        "active",
        active
    );

    card.classList.toggle(
        "selected",
        active
    );


    // Thumbnail

    const thumbnail = lutCreateElement(
        "div",
        "lut-thumbnail"
    );

    thumbnail.setAttribute(
        "aria-hidden",
        "true"
    );


    // Decorative cinematic landscape

    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute(
        "viewBox",
        "0 0 320 200"
    );

    svg.setAttribute(
        "preserveAspectRatio",
        "xMidYMid slice"
    );

    // Static decorative SVG only.
    // No user-uploaded text is inserted into markup.

    svg.innerHTML = `
        <circle
            cx="240"
            cy="50"
            r="24"
            fill="white"
            opacity=".22"
        />

        <path
            d="M0 140 L70 60 L150 145
               L220 85 L320 150 V200 H0Z"
            fill="#000"
            opacity=".18"
        />

        <path
            d="M0 165 L90 105 L170 160
               L250 130 L320 175 V200 H0Z"
            fill="#000"
            opacity=".32"
        />

        <path
            d="M0 185 L110 145 L200 175
               L270 160 L320 190 V200 H0Z"
            fill="#000"
            opacity=".30"
        />
    `;

    thumbnail.appendChild(svg);


    // LUT type badge

    const typeBadge = lutCreateElement(
        "span",
        `lut-card-badge ${lut.type}`,
        lut.type === "builtin"
            ? "BUILT-IN"
            : "CUSTOM"
    );

    thumbnail.appendChild(typeBadge);


    // Selected indicator

    const check = lutCreateElement(
        "span",
        "lut-card-check",
        "✓"
    );

    thumbnail.appendChild(check);


    // Card information

    const body = lutCreateElement(
        "div",
        "lut-card-body"
    );

    const title = lutCreateElement(
        "strong",
        "lut-card-title",
        lut.name || "Untitled LUT"
    );

    const description = lutCreateElement(
        "p",
        "lut-card-description",
        lut.description ||
        "Professional 3D color lookup table."
    );

    const meta = lutCreateElement(
        "div",
        "lut-card-meta"
    );

    const category = lutCreateElement(
        "span",
        "lut-card-category",
        lut.category || "Custom"
    );

    const size = lutCreateElement(
        "span",
        "lut-card-size",
        lut.cubeSize
            ? `${lut.cubeSize}³`
            : "3D LUT"
    );

    meta.append(category, size);


    // Card actions

    const actions = lutCreateElement(
        "div",
        "lut-card-actions"
    );

    const selectButton = lutCreateElement(
        "button",
        "lut-select-btn",
        active ? "Selected ✓" : "Apply LUT"
    );

    selectButton.type = "button";

    selectButton.disabled = lutBusy();

    selectButton.setAttribute(
        "aria-pressed",
        String(active)
    );

    selectButton.addEventListener(
        "click",
        () => selectLut(lut.id)
    );

    actions.appendChild(selectButton);


    // Custom LUT deletion

    if (
        lut.type === "custom" &&
        lut.deletable !== false
    ) {

        const deleteButton = lutCreateElement(
            "button",
            "lut-delete-btn",
            "Delete"
        );

        deleteButton.type = "button";

        deleteButton.disabled = lutBusy();

        deleteButton.title = `Delete ${lut.name}`;

        deleteButton.addEventListener(
            "click",
            () => openLutDeleteDialog(lut.id)
        );

        actions.appendChild(deleteButton);
    }

    body.append(
        title,
        description,
        meta,
        actions
    );

    card.append(
        thumbnail,
        body
    );

    return card;
}


// ==========================================
// RENDER LUT LIBRARY
// ==========================================

function renderLutLibrary() {

    if (!lutUI.grid) return;

    const filteredLuts = getFilteredLuts();

    lutUI.grid.replaceChildren();

    if (filteredLuts.length === 0) {

        lutShow(lutUI.empty);

        return;
    }

    lutHide(lutUI.empty);

    const fragment =
        document.createDocumentFragment();

    filteredLuts.forEach(lut => {

        fragment.appendChild(
            createLutCard(lut)
        );
    });

    lutUI.grid.appendChild(fragment);
}


// ==========================================
// LUT TAB SELECTION
// ==========================================

lutTabs.forEach(tab => {

    tab.addEventListener("click", event => {

        event.preventDefault();

        if (lutBusy()) return;

        const value =
            tab.dataset.tab ||
            tab.dataset.filter ||
            tab.dataset.type ||
            "all";

        activeLutTab =
            value === "built-in"
                ? "builtin"
                : value;

        lutTabs.forEach(item => {

            const active = item === tab;

            item.classList.toggle(
                "active",
                active
            );

            item.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

        renderLutLibrary();
    });
});

lutListen(
    lutUI.search,
    "input",
    renderLutLibrary
);

lutListen(
    lutUI.category,
    "change",
    renderLutLibrary
);

lutListen(
    lutUI.refresh,
    "click",
    event => {

        event.preventDefault();

        if (!lutBusy()) {
            loadLutLibrary();
        }
    }
);


// ==========================================
// SELECT LUT
// ==========================================

function selectLut(id) {

    if (lutBusy()) return;

    const lut = lutLibrary.find(
        item => item.id === id
    );

    if (!lut) {

        showLutLibraryError(
            "The selected LUT is unavailable."
        );

        return;
    }

    selectedLut = lut;

    updateSelectedLutPanel();

    renderLutLibrary();

    updateLutControls();

    console.log(
        "Selected LUT:",
        selectedLut
    );
}


// ==========================================
// CLEAR SELECTED LUT
// ==========================================

function clearSelectedLut() {

    if (lutBusy()) return;

    selectedLut = null;

    lutIntensity = 100;

    updateSelectedLutPanel();

    renderLutLibrary();

    updateLutControls();
}

lutListen(
    lutUI.clear,
    "click",
    event => {

        event.preventDefault();

        clearSelectedLut();
    }
);


// ==========================================
// SELECTED LUT INFORMATION PANEL
// ==========================================

function updateSelectedLutPanel() {

    if (!selectedLut) {

        lutHide(lutUI.selectedPanel);

        lutHide(lutUI.warnings);

        lutHide(lutUI.previewNotice);

        lutText(
            lutUI.exportSelection,
            "No LUT selected"
        );

        lutText(
            lutUI.intensityHelp,
            "Select a LUT to adjust its intensity."
        );

        updateLutIntensity();

        return;
    }

    lutShow(lutUI.selectedPanel);

    lutText(
        lutUI.selectedName,
        selectedLut.name
    );

    lutText(
        lutUI.selectedDescription,
        selectedLut.description || ""
    );

    lutText(
        lutUI.selectedCategory,
        selectedLut.category || "Custom"
    );

    lutText(
        lutUI.selectedType,
        selectedLut.type === "builtin"
            ? "Built-in"
            : "Custom"
    );

    lutText(
        lutUI.selectedSize,
        selectedLut.cubeSize
            ? `${selectedLut.cubeSize}³`
            : "Unknown"
    );

    lutText(
        lutUI.selectedPoints,
        Number(
            selectedLut.points || 0
        ).toLocaleString()
    );

    lutText(
        lutUI.selectedFileSize,
        formatSize(selectedLut.fileSize)
    );

    const warnings =
        selectedLut.warnings || [];

    if (warnings.length > 0) {

        lutText(
            lutUI.warnings,
            warnings.join(" • ")
        );

        lutShow(lutUI.warnings);

    } else {

        lutHide(lutUI.warnings);
    }

    lutText(
        lutUI.previewNotice,
        "The selected 3D LUT will be applied during export. Live preview currently shows preset and manual adjustments only."
    );

    lutShow(lutUI.previewNotice);

    lutText(
        lutUI.intensityHelp,
        "Control the strength of the selected 3D LUT independently of the grading preset."
    );

    updateLutIntensity();
}


// ==========================================
// LUT INTENSITY CONTROL
// ==========================================

function updateLutIntensity() {

    if (lutUI.intensity) {

        lutUI.intensity.value =
            lutIntensity;

        lutUI.intensity.style.setProperty(
            "--lut-progress",
            `${lutIntensity}%`
        );
    }

    lutText(
        lutUI.intensityValue,
        `${lutIntensity}%`
    );

    lutText(
        lutUI.exportSelection,
        selectedLut
            ? `${selectedLut.name} — ${lutIntensity}%`
            : "No LUT selected"
    );
}

lutListen(
    lutUI.intensity,
    "input",
    () => {

        if (lutBusy() || !selectedLut) return;

        lutIntensity = clamp(
            Number(lutUI.intensity.value),
            0,
            100
        );

        updateLutIntensity();
    }
);

lutListen(
    lutUI.resetIntensity,
    "click",
    event => {

        event.preventDefault();

        if (lutBusy()) return;

        lutIntensity = 100;

        updateLutIntensity();
    }
);


// ==========================================
// CUSTOM LUT FILE VALIDATION
// ==========================================

function validateCustomLutFile(file) {

    if (!file) {

        throw new Error(
            "Please select a LUT file."
        );
    }

    if (!file.name.toLowerCase().endsWith(".cube")) {

        throw new Error(
            "Only .cube LUT files are supported."
        );
    }

    if (file.size <= 0) {

        throw new Error(
            "The selected LUT file is empty."
        );
    }

    if (file.size > MAX_LUT_UPLOAD_SIZE) {

        throw new Error(
            "LUT file size must not exceed 10 MB."
        );
    }

    return true;
}


// ==========================================
// SELECT CUSTOM LUT FILE
// ==========================================

function selectCustomLutFile(file) {

    if (lutBusy()) return;

    try {

        validateCustomLutFile(file);

        pendingLutFile = file;

        lutText(
            lutUI.fileName,
            file.name
        );

        lutText(
            lutUI.fileSize,
            formatSize(file.size)
        );

        lutShow(lutUI.fileInfo);

        if (
            lutUI.uploadName &&
            !lutUI.uploadName.value.trim()
        ) {

            lutUI.uploadName.value =
                file.name
                    .replace(/\.cube$/i, "")
                    .replace(/[-_]/g, " ")
                    .slice(0, 100);
        }

        showLutUploadStatus(
            "LUT file selected. Ready to import.",
            "info"
        );

    } catch (error) {

        pendingLutFile = null;

        if (lutUI.fileInput) {

            lutUI.fileInput.value = "";
        }

        lutHide(lutUI.fileInfo);

        showLutUploadStatus(
            error.message,
            "error"
        );
    }

    updateLutControls();
}


// ==========================================
// REMOVE SELECTED CUSTOM FILE
// ==========================================

function clearCustomLutFile() {

    pendingLutFile = null;

    if (lutUI.fileInput) {

        lutUI.fileInput.value = "";
    }

    lutHide(lutUI.fileInfo);

    updateLutControls();
}

lutListen(
    lutUI.removeFile,
    "click",
    event => {

        event.preventDefault();

        if (lutBusy()) return;

        clearCustomLutFile();

        showLutUploadStatus("");
    }
);


// ==========================================
// CUSTOM LUT BROWSE BUTTON
// ==========================================

lutListen(
    lutUI.browse,
    "click",
    event => {

        event.preventDefault();

        if (lutBusy()) return;

        lutUI.fileInput?.click();
    }
);

lutListen(
    lutUI.fileInput,
    "change",
    () => {

        const file =
            lutUI.fileInput.files[0];

        if (file) {

            selectCustomLutFile(file);
        }
    }
);


// ==========================================
// DRAG AND DROP CUSTOM LUT
// ==========================================

if (lutUI.dropzone) {

    ["dragenter", "dragover"].forEach(eventName => {

        lutUI.dropzone.addEventListener(
            eventName,
            event => {

                event.preventDefault();

                event.stopPropagation();

                if (lutBusy()) return;

                lutUI.dropzone.classList.add(
                    "dragover"
                );
            }
        );
    });

    ["dragleave", "dragend", "drop"].forEach(eventName => {

        lutUI.dropzone.addEventListener(
            eventName,
            event => {

                event.preventDefault();

                event.stopPropagation();

                lutUI.dropzone.classList.remove(
                    "dragover"
                );
            }
        );
    });

    lutUI.dropzone.addEventListener(
        "drop",
        event => {

            if (lutBusy()) return;

            const files =
                event.dataTransfer?.files;

            if (!files?.length) return;

            if (files.length > 1) {

                showLutUploadStatus(
                    "Please upload one LUT at a time.",
                    "error"
                );

                return;
            }

            selectCustomLutFile(files[0]);
        }
    );
}


// ==========================================
// UPLOAD CUSTOM LUT TO BACKEND
// ==========================================

async function uploadCustomLut() {

    if (lutBusy()) return;

    if (!pendingLutFile) {

        showLutUploadStatus(
            "Please select a .cube file first.",
            "error"
        );

        return;
    }

    isLutUploading = true;

    lutShow(lutUI.uploadProgress);

    showLutUploadStatus(
        "Uploading and validating your LUT...",
        "info"
    );

    updateLutControls();

    try {

        const formData = new FormData();

        formData.append(
            "lut",
            pendingLutFile
        );

        formData.append(
            "name",
            lutUI.uploadName?.value.trim() || ""
        );

        formData.append(
            "category",
            lutUI.uploadCategory?.value.trim() ||
            "Custom"
        );

        formData.append(
            "description",
            lutUI.uploadDescription?.value.trim() ||
            ""
        );

        const data = await lutApiRequest(
            "/api/luts/upload",
            {
                method: "POST",
                body: formData
            }
        );

        clearCustomLutFile();

        if (lutUI.uploadName) {

            lutUI.uploadName.value = "";
        }

        if (lutUI.uploadCategory) {

            lutUI.uploadCategory.value = "";
        }

        if (lutUI.uploadDescription) {

            lutUI.uploadDescription.value = "";
        }

        await loadLutLibrary();

        if (data.lut) {

            selectedLut = lutLibrary.find(
                lut => lut.id === data.lut.id
            ) || data.lut;

            lutIntensity = 100;

            updateSelectedLutPanel();

            renderLutLibrary();
        }

        showLutUploadStatus(
            "Custom LUT imported successfully!",
            "success"
        );

        console.log(
            "Custom LUT uploaded:",
            data
        );

    } catch (error) {

        showLutUploadStatus(
            error.message,
            "error"
        );

        console.error(
            "Custom LUT upload error:",
            error
        );

    } finally {

        isLutUploading = false;

        lutHide(lutUI.uploadProgress);

        updateLutControls();
    }
}

lutListen(
    lutUI.upload,
    "click",
    event => {

        event.preventDefault();

        uploadCustomLut();
    }
);


// ==========================================
// OPEN LUT DELETE CONFIRMATION
// ==========================================

function openLutDeleteDialog(id) {

    if (lutBusy()) return;

    const lut = lutLibrary.find(
        item => item.id === id
    );

    if (!lut || lut.type !== "custom") {

        showLutUploadStatus(
            "Built-in LUTs cannot be deleted.",
            "error"
        );

        return;
    }

    pendingDeleteLut = lut;

    lutText(
        lutUI.deleteName,
        lut.name
    );

    lutText(
        lutUI.deleteStatus,
        ""
    );

    if (
        lutUI.deleteDialog &&
        typeof lutUI.deleteDialog.showModal === "function"
    ) {

        if (!lutUI.deleteDialog.open) {

            lutUI.deleteDialog.showModal();
        }

    } else {

        const confirmed = window.confirm(
            `Delete "${lut.name}" permanently?`
        );

        if (confirmed) {

            deleteCustomLut();

        } else {

            pendingDeleteLut = null;
        }
    }
}


// ==========================================
// CLOSE LUT DELETE CONFIRMATION
// ==========================================

function closeLutDeleteDialog() {

    if (isLutDeleting) return;

    if (lutUI.deleteDialog?.open) {

        lutUI.deleteDialog.close();
    }

    pendingDeleteLut = null;

    lutText(
        lutUI.deleteStatus,
        ""
    );
}

lutListen(
    lutUI.deleteCancel,
    "click",
    event => {

        event.preventDefault();

        closeLutDeleteDialog();
    }
);

lutListen(
    lutUI.deleteDialog,
    "cancel",
    event => {

        if (isLutDeleting) {

            event.preventDefault();

        } else {

            pendingDeleteLut = null;
        }
    }
);


// ==========================================
// DELETE CUSTOM LUT
// ==========================================

async function deleteCustomLut() {

    if (lutBusy() || !pendingDeleteLut) return;

    const lut = pendingDeleteLut;

    isLutDeleting = true;

    updateLutControls();

    lutText(
        lutUI.deleteStatus,
        "Deleting LUT..."
    );

    let deleted = false;

    try {

        await lutApiRequest(
            `/api/luts/custom/${encodeURIComponent(lut.id)}`,
            {
                method: "DELETE"
            }
        );

        deleted = true;

        lutLibrary = lutLibrary.filter(
            item => item.id !== lut.id
        );

        if (selectedLut?.id === lut.id) {

            selectedLut = null;

            lutIntensity = 100;
        }

        updateLutStatistics();

        updateLutCategories();

        updateSelectedLutPanel();

        renderLutLibrary();

        showLutUploadStatus(
            `"${lut.name}" deleted successfully.`,
            "success"
        );

        await loadLutLibrary();

    } catch (error) {

        lutText(
            lutUI.deleteStatus,
            error.message
        );

        showLutUploadStatus(
            error.message,
            "error"
        );

    } finally {

        isLutDeleting = false;

        if (deleted) {

            closeLutDeleteDialog();
        }

        updateLutControls();
    }
}

lutListen(
    lutUI.deleteConfirm,
    "click",
    event => {

        event.preventDefault();

        deleteCustomLut();
    }
);


// ==========================================
// ENABLE / DISABLE LUT CONTROLS
// ==========================================

function updateLutControls() {

    const busy = lutBusy();

    lutStudio?.classList.toggle(
        "is-processing",
        isProcessing
    );

    lutUI.dropzone?.classList.toggle(
        "disabled",
        busy
    );

    [
        lutUI.search,
        lutUI.category,
        lutUI.browse,
        lutUI.fileInput,
        lutUI.removeFile,
        lutUI.uploadName,
        lutUI.uploadCategory,
        lutUI.uploadDescription
    ].forEach(element => {

        lutDisable(element, busy);
    });

    lutTabs.forEach(tab => {

        tab.disabled = busy;
    });

    lutDisable(
        lutUI.refresh,
        busy || isLutLoading
    );

    lutDisable(
        lutUI.clear,
        busy || !selectedLut
    );

    lutDisable(
        lutUI.intensity,
        busy || !selectedLut
    );

    lutDisable(
        lutUI.resetIntensity,
        busy || !selectedLut
    );

    lutDisable(
        lutUI.upload,
        busy || !pendingLutFile
    );

    lutDisable(
        lutUI.deleteCancel,
        isLutDeleting
    );

    lutDisable(
        lutUI.deleteConfirm,
        busy || !pendingDeleteLut
    );

    lutUI.grid?.querySelectorAll("button")
        .forEach(button => {

            button.disabled = busy;

            $("headerExportBtn").disabled =
    uploadBtn.disabled;

$("headerImportBtn").disabled =
    isProcessing;

$("replaceVideoBtn").disabled =
    isProcessing;
        });

    uploadBtn.disabled =
        isProcessing ||
        isLutUploading ||
        isLutDeleting;
}


// ==========================================
// ADD LUT TO VIDEO EXPORT REQUEST
// ==========================================

function appendLutExportSettings(formData) {

    formData.set(
        "lutId",
        selectedLut?.id || ""
    );

    formData.set(
        "lutIntensity",
        String(
            selectedLut
                ? lutIntensity
                : 0
        )
    );

    lutText(
        lutUI.renderLut,
        selectedLut
            ? `${selectedLut.name} (${lutIntensity}%)`
            : "No LUT"
    );

    console.log(
        "LUT Export Settings:",
        {
            lutId: selectedLut?.id || null,
            name: selectedLut?.name || null,
            intensity: selectedLut
                ? lutIntensity
                : 0
        }
    );
}


// ==========================================
// LUT EXPORT SUMMARY
// ==========================================

function showLutExportSummary(data) {

    const lut =
        data.lut ||
        data.lut_settings ||
        data.lut_metadata ||
        data.export_settings?.lut ||
        null;

    const summaryPanel =
        $("lutExportSummary") ||
        document.querySelector(".lut-export-summary");

    if (
    !lut ||
    lut.enabled === false ||
    lut.applied === false
) {

        lutText(
            $("summaryLutName"),
            "No LUT applied"
        );

        lutText(
            $("summaryLutIntensity"),
            "0%"
        );

        lutText(
            $("summaryLutType"),
            "--"
        );

        lutText(
            $("summaryLutSize"),
            "--"
        );

        lutText(
            $("summaryLutInterpolation"),
            "--"
        );

        lutHide(summaryPanel);

        return;
    }

    const name =
        lut.name ||
        lut.title ||
        lut.id ||
        "Applied LUT";

    const intensity =
        lut.intensity ??
        lut.lutIntensity ??
        lut.lut_intensity;

    const cubeSize =
        lut.cubeSize ||
        lut.cube_size;

    lutText(
        $("summaryLutName"),
        name
    );

    lutText(
        $("summaryLutIntensity"),
        intensity == null
            ? "Unknown"
            : `${intensity}%`
    );

    lutText(
        $("summaryLutType"),
        lut.type === "builtin"
            ? "Built-in"
            : lut.type === "custom"
                ? "Custom"
                : "3D LUT"
    );

    lutText(
        $("summaryLutSize"),
        cubeSize
            ? `${cubeSize}³`
            : "--"
    );

    lutText(
        $("summaryLutInterpolation"),
        lut.interpolation || "--"
    );

    lutShow(lutUI.fileInfo);

lutShow($("lutImportFields"));
}


// ==========================================
// INITIALIZE PROFESSIONAL LUT STUDIO
// ==========================================

function initializeLutStudio() {

    if (!lutStudio) {

        console.warn(
            "LUT Studio HTML was not found."
        );

        return;
    }

lutShow(lutUI.fileInfo);

lutShow($("lutImportFields"));

lutHide($("selectedLutDetails"));

lutText(
    lutUI.selectedName,
    "No LUT selected"
);

lutText(
    lutUI.selectedDescription,
    "Select a LUT from the library to apply an additional creative color transformation."
);
    lutHide(lutUI.fileInfo);

lutHide($("lutImportFields"));

    lutHide(lutUI.uploadProgress);

    lutHide(lutUI.previewNotice);

    lutHide(lutUI.warnings);

    lutHide(lutUI.empty);

    lutHide(lutUI.fileInfo);

lutHide($("lutImportFields"));

    updateLutIntensity();

    updateSelectedLutPanel();

    updateLutControls();

    loadLutLibrary();

    console.log(
        "Phase 11 Professional LUT Studio initialized."
    );

    console.log(
        "Built-in and custom LUT management enabled."
    );

    console.log(
        "Independent LUT intensity control enabled."
    );
}

initializeLutStudio();


// ==========================================
// END OF PROFESSIONAL LUT STUDIO
// ==========================================

// ==========================================
// CHROMA STUDIO WORKSPACE INTEGRATION
// ==========================================

function switchWorkspace(name) {

    const editorWorkspaces = [
        "grading",
        "ai",
        "luts"
    ];

    const validWorkspaces = [
        ...editorWorkspaces,
        "comparison",
        "export"
    ];

    if (!validWorkspaces.includes(name)) {
        return;
    }

    const isEditorWorkspace =
        editorWorkspaces.includes(name);

    const professionalEditor =
        document.getElementById("professionalEditor");

    // Keep the three-panel editor visible while grading.

    professionalEditor.hidden = !isEditorWorkspace;

    professionalEditor.style.display =
        isEditorWorkspace ? "" : "none";


    // Pause the preview only when leaving the editor.

    if (!isEditorWorkspace) {
        livePreview.pause();
    }


    // Pause comparison when leaving comparison mode.

    if (name !== "comparison") {
        pauseComparison();
    }


    // Switch the creative tools without hiding the preview.

    document.querySelectorAll(
        ".workspace-panel[data-panel]"
    ).forEach(panel => {

        const active = panel.dataset.panel === name;

        panel.hidden = !active;

        panel.style.display =
            active ? "" : "none";

        panel.classList.toggle("active", active);

    });


    // Update navigation buttons.

    document.querySelectorAll(
        ".workspace-tab"
    ).forEach(tab => {

        const active =
            tab.dataset.workspace === name;

        tab.classList.toggle("active", active);

        tab.setAttribute(
            "aria-pressed",
            String(active)
        );

    });

}

// ==========================================
// PROJECT INFORMATION
// ==========================================

function updateProjectDetails() {

    const file = videoInput.files[0];

    $("projectName").textContent = file
        ? file.name.replace(/\.[^.]+$/, "")
        : "Untitled Project";

    $("videoFileName").textContent = file
        ? file.name
        : "No video selected";

    const parts = file
        ? [formatSize(file.size)]
        : [];

    if (file && livePreview.readyState >= 1) {

        if (
            livePreview.videoWidth &&
            livePreview.videoHeight
        ) {
            parts.push(
                `${livePreview.videoWidth} × ${livePreview.videoHeight}`
            );
        }

        if (Number.isFinite(livePreview.duration)) {
            parts.push(
                `${livePreview.duration.toFixed(2)}s`
            );
        }
    }

    $("videoFileMeta").textContent =
        parts.join(" · ") || "--";

    if (file) {

        showElement($("videoFileDetails"));
        hideElement($("videoDropzone"));

    } else {

        hideElement($("videoFileDetails"));
        showElement($("videoDropzone"));

    }
}


// ==========================================
// HEADER IMPORT BUTTON
// ==========================================

function openVideoPicker() {

    if (isProcessing) return;

    switchWorkspace("grading");

    videoInput.click();
}

$("headerImportBtn").addEventListener(
    "click",
    openVideoPicker
);

$("replaceVideoBtn").addEventListener(
    "click",
    openVideoPicker
);


// ==========================================
// WORKSPACE NAVIGATION
// ==========================================

document.querySelectorAll(".workspace-tab")
    .forEach(tab => {

        tab.addEventListener("click", () => {

            switchWorkspace(
                tab.dataset.workspace
            );

        });

    });


// ==========================================
// VIDEO FILE INFORMATION
// ==========================================

videoInput.addEventListener("change", () => {

    switchWorkspace("grading");

    updateProjectDetails();

});

livePreview.addEventListener(
    "loadedmetadata",
    updateProjectDetails
);


// ==========================================
// FORM VALIDATION
// ==========================================

videoInput.addEventListener("invalid", () => {

    switchWorkspace("grading");

    showStatus(
        "Please select a video first.",
        "error"
    );

});


// ==========================================
// VIDEO DRAG AND DROP
// ==========================================

const videoDropzone = $("videoDropzone");

["dragenter", "dragover"].forEach(type => {

    videoDropzone.addEventListener(type, event => {

        event.preventDefault();

        if (!isProcessing) {
            videoDropzone.classList.add("dragover");
        }

    });

});

videoDropzone.addEventListener(
    "dragleave",
    event => {

        if (
            !videoDropzone.contains(
                event.relatedTarget
            )
        ) {
            videoDropzone.classList.remove(
                "dragover"
            );
        }

    }
);

videoDropzone.addEventListener("drop", event => {

    event.preventDefault();

    videoDropzone.classList.remove("dragover");

    if (isProcessing) return;

    const file = event.dataTransfer.files[0];

    if (!file) return;

    if (
        !file.type.startsWith("video/") &&
        !/\.(mp4|mov|avi|mkv|webm|m4v|mpeg|mpg)$/i.test(file.name)
    ) {
        showStatus(
            "Please select a valid video file.",
            "error"
        );

        return;
    }

    if (
        file.size === 0 ||
        file.size > 100 * 1024 * 1024
    ) {
        showStatus(
            "Video must be non-empty and up to 100 MB.",
            "error"
        );

        return;
    }

    const transfer = new DataTransfer();

    transfer.items.add(file);

    videoInput.files = transfer.files;

    videoInput.dispatchEvent(
        new Event("change", {
            bubbles: true
        })
    );

});


// ==========================================
// PREVENT ACCIDENTAL BROWSER NAVIGATION
// ==========================================

window.addEventListener("dragover", event => {

    if (
        Array.from(
            event.dataTransfer?.types || []
        ).includes("Files")
    ) {
        event.preventDefault();
    }

});

window.addEventListener("drop", event => {

    if (event.dataTransfer?.files.length) {
        event.preventDefault();
    }

});


// ==========================================
// INITIALIZE CHROMA STUDIO
// ==========================================

switchWorkspace("grading");

updateProjectDetails();

// ==========================================
// CHROMA STUDIO 2.0 — PREVIEW CONTROLS
// ==========================================

const beforeAfterBtn = $("beforeAfterBtn");

const previewFullscreenBtn = $("previewFullscreenBtn");

const studioPreviewWrapper = $("previewWrapper");

let showingOriginal = false;


function updatePreviewMode() {

    studioPreviewWrapper.classList.toggle(
        "show-original",
        showingOriginal
    );

    beforeAfterBtn.textContent = showingOriginal
        ? "Show Graded"
        : "Show Original";

    beforeAfterBtn.setAttribute(
        "aria-pressed",
        String(showingOriginal)
    );

}


beforeAfterBtn.addEventListener("click", () => {

    showingOriginal = !showingOriginal;

    updatePreviewMode();

});


previewFullscreenBtn.addEventListener(
    "click",
    async () => {

        try {

            if (document.fullscreenElement) {

                await document.exitFullscreen();

            } else {

                await studioPreviewWrapper.requestFullscreen();

            }

        } catch (error) {

            showStatus(
                "Fullscreen preview is unavailable.",
                "error"
            );

        }

    }
);


videoInput.addEventListener("change", () => {

    showingOriginal = false;

    updatePreviewMode();

});


updatePreviewMode();


// ==========================================
// END OF PREVIEW CONTROLS
// ==========================================


// ==========================================
// END OF CHROMA STUDIO INTEGRATION
// ==========================================

// ==========================================
// CHROMA STUDIO 2.0 — GRADING HISTORY ENGINE
// ==========================================

const gradeUndoButton = $("undoGradeBtn");
const gradeRedoButton = $("redoGradeBtn");

const MAX_GRADE_HISTORY = 50;

const gradeHistory = [];

let gradeHistoryIndex = -1;
let restoringGradeHistory = false;
let gradeHistoryTimer = null;

const gradePresetNames = {
    auto: "Auto Natural",
    cinematic: "Cinematic",
    warm: "Warm",
    cool: "Cool",
    vibrant: "Vibrant",
    moody: "Dark & Moody",
    vintage: "Vintage",
    bw: "Black & White",
    soft: "Soft Aesthetic"
};


// ==========================================
// CAPTURE CURRENT GRADING STATE
// ==========================================

function captureGradeState() {

    return {
        preset: selectedPreset,

        intensity: Number(intensitySlider.value),

        manual: {
            ...manualAdjustments
        },

        lutId: selectedLut
            ? selectedLut.id
            : null,

        lutIntensity: Number(lutIntensity)
    };

}


// ==========================================
// UPDATE ACTIVE GRADING INFORMATION
// ==========================================

function refreshActiveGradeInformation() {

    $("activePresetName").textContent =
        gradePresetNames[selectedPreset] ||
        selectedPreset;

    $("activeLutName").textContent =
        selectedLut
            ? `${selectedLut.name} (${lutIntensity}%)`
            : "None";

    $("exportSelectedLut").textContent =
        selectedLut
            ? `${selectedLut.name} (${lutIntensity}%)`
            : "No LUT selected";

}


// ==========================================
// UPDATE HISTORY BUTTONS
// ==========================================

function refreshGradeHistoryButtons() {

    const busy =
        isProcessing ||
        isLutUploading ||
        isLutDeleting;

    gradeUndoButton.disabled =
        busy || gradeHistoryIndex <= 0;

    gradeRedoButton.disabled =
        busy ||
        gradeHistoryIndex >= gradeHistory.length - 1;

    gradeUndoButton.title = "Undo (Ctrl + Z)";

    gradeRedoButton.title = "Redo (Ctrl + Shift + Z)";

}


// ==========================================
// SAVE GRADING HISTORY
// ==========================================

function saveGradeHistory() {

    if (restoringGradeHistory) return;

    const currentState = captureGradeState();

    const previousState =
        gradeHistory[gradeHistoryIndex];

    refreshActiveGradeInformation();

    // Avoid duplicate history entries.

    if (
        previousState &&
        JSON.stringify(previousState) ===
        JSON.stringify(currentState)
    ) {

        refreshGradeHistoryButtons();

        return;
    }

    // Remove redo history after a new change.

    gradeHistory.splice(gradeHistoryIndex + 1);

    gradeHistory.push(currentState);

    // Limit history to 50 states.

    if (gradeHistory.length > MAX_GRADE_HISTORY) {

        gradeHistory.shift();

    }

    gradeHistoryIndex = gradeHistory.length - 1;

    refreshGradeHistoryButtons();

}


// ==========================================
// DEBOUNCED HISTORY RECORDING
// ==========================================

function scheduleGradeHistory() {

    if (restoringGradeHistory) return;

    refreshActiveGradeInformation();

    clearTimeout(gradeHistoryTimer);

    gradeHistoryTimer = setTimeout(() => {

        gradeHistoryTimer = null;

        saveGradeHistory();

    }, 250);

}


function flushGradeHistory() {

    clearTimeout(gradeHistoryTimer);

    gradeHistoryTimer = null;

    saveGradeHistory();

}


// ==========================================
// RESTORE A SAVED GRADING STATE
// ==========================================

function restoreGradeState(state) {

    if (!state) return false;

    if (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) {
        return false;
    }

    // Check whether the saved LUT still exists.

    const restoredLut = state.lutId
        ? lutLibrary.find(item => item.id === state.lutId)
        : null;

    if (state.lutId && !restoredLut) {

        showStatus(
            "This history state uses a LUT that is no longer available.",
            "warning"
        );

        return false;

    }

    restoringGradeHistory = true;

    try {

        // Restore preset.

        selectedPreset = state.preset;

        presetCards.forEach(card => {

            const active =
                card.dataset.preset === selectedPreset;

            card.classList.toggle("active", active);

            card.setAttribute(
                "aria-pressed",
                String(active)
            );

        });

        // Restore preset intensity.

        intensitySlider.value = state.intensity;

        intensityValue.textContent =
            `${state.intensity}%`;

        // Restore manual adjustments.

        Object.keys(manualAdjustments).forEach(key => {

            const value = Number(state.manual[key]) || 0;

            manualAdjustments[key] = value;

            const slider = $(key);

            const valueDisplay = $(`${key}Value`);

            if (slider) {

                slider.value = value;

            }

            if (valueDisplay) {

                valueDisplay.textContent =
                    value > 0 ? `+${value}` : value;

            }

        });

        // Restore LUT selection and intensity.

        selectedLut = restoredLut || null;

        lutIntensity = state.lutIntensity;

        updateSelectedLutPanel();

        renderLutLibrary();

        updateLutControls();

        // Refresh the video preview.

        updateLivePreview();

        refreshActiveGradeInformation();

        return true;

    } finally {

        restoringGradeHistory = false;

    }

}


// ==========================================
// UNDO GRADING CHANGE
// ==========================================

function undoGradeChange() {

    if (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) return;

    flushGradeHistory();

    if (gradeHistoryIndex <= 0) return;

    const targetIndex = gradeHistoryIndex - 1;

    if (restoreGradeState(gradeHistory[targetIndex])) {

        gradeHistoryIndex = targetIndex;

    }

    refreshGradeHistoryButtons();

}


// ==========================================
// REDO GRADING CHANGE
// ==========================================

function redoGradeChange() {

    if (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) return;

    flushGradeHistory();

    if (
        gradeHistoryIndex >= gradeHistory.length - 1
    ) return;

    const targetIndex = gradeHistoryIndex + 1;

    if (restoreGradeState(gradeHistory[targetIndex])) {

        gradeHistoryIndex = targetIndex;

    }

    refreshGradeHistoryButtons();

}


// ==========================================
// HISTORY BUTTON EVENTS
// ==========================================

gradeUndoButton.addEventListener(
    "click",
    undoGradeChange
);

gradeRedoButton.addEventListener(
    "click",
    redoGradeChange
);


// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================

document.addEventListener("keydown", event => {

    if (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) return;

    const target = event.target;

    // Do not interfere with typing or native controls.

    if (
        target instanceof HTMLElement &&
        (
            target.matches(
                "input:not([type='range']), textarea, select"
            ) ||
            target.isContentEditable
        )
    ) {
        return;
    }

    const modifier =
        event.ctrlKey || event.metaKey;

    if (!modifier || event.altKey) return;

    const key = event.key.toLowerCase();

    // Ctrl + Z

    if (key === "z" && !event.shiftKey) {

        event.preventDefault();

        undoGradeChange();

    }

    // Ctrl + Shift + Z or Ctrl + Y

    if (
        (key === "z" && event.shiftKey) ||
        key === "y"
    ) {

        event.preventDefault();

        redoGradeChange();

    }

});


// ==========================================
// RESET ALL GRADING SETTINGS
// ==========================================

function resetCompleteGrade() {

    if (
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) return;

    flushGradeHistory();

    const defaultManual = {};

    Object.keys(manualAdjustments).forEach(key => {

        defaultManual[key] = 0;

    });

    const defaultState = {

        preset: "auto",

        intensity: 100,

        manual: defaultManual,

        lutId: null,

        lutIntensity: 100

    };

    restoreGradeState(defaultState);

    saveGradeHistory();

    showStatus(
        "All grading settings restored to default.",
        "success"
    );

}


// ==========================================
// CONNECT HISTORY TO EXISTING GRADING ENGINE
// ==========================================

const originalGradePreviewUpdate = updateLivePreview;

updateLivePreview = function (...args) {

    const output = originalGradePreviewUpdate.apply(
        this,
        args
    );

    scheduleGradeHistory();

    return output;

};


// ==========================================
// CONNECT HISTORY TO LUT ENGINE
// ==========================================

const originalGradeLutIntensityUpdate =
    updateLutIntensity;

updateLutIntensity = function (...args) {

    const output =
        originalGradeLutIntensityUpdate.apply(
            this,
            args
        );

    scheduleGradeHistory();

    return output;

};


// ==========================================
// CONNECT HISTORY TO PROCESSING STATE
// ==========================================

const originalGradeProcessingState =
    setProcessingState;

setProcessingState = function (...args) {

    const output =
        originalGradeProcessingState.apply(
            this,
            args
        );

    refreshGradeHistoryButtons();

    return output;

};


// ==========================================
// CONNECT HISTORY TO LUT CONTROLS
// ==========================================

const originalGradeLutControls =
    updateLutControls;

updateLutControls = function (...args) {

    const output =
        originalGradeLutControls.apply(
            this,
            args
        );

    refreshGradeHistoryButtons();

    return output;

};


// ==========================================
// RECORD COMPLETED SLIDER CHANGES
// ==========================================

document.addEventListener("change", event => {

    const target = event.target;

    if (
        target.matches(
            ".adjustment-slider, #intensitySlider, #lutIntensitySlider"
        )
    ) {

        flushGradeHistory();

    }

});


// ==========================================
// RESET HISTORY WHEN IMPORTING NEW FOOTAGE
// ==========================================

videoInput.addEventListener("change", () => {

    if (!videoInput.files.length) return;

    clearTimeout(gradeHistoryTimer);

    gradeHistoryTimer = null;

    gradeHistory.length = 0;

    gradeHistoryIndex = -1;

    saveGradeHistory();

});


// ==========================================
// INITIALIZE GRADING HISTORY
// ==========================================

saveGradeHistory();

refreshActiveGradeInformation();

refreshGradeHistoryButtons();


// ==========================================
// END OF GRADING HISTORY ENGINE
// ==========================================


// ==========================================
// CHROMA STUDIO — AI COLOR GRADING FRONTEND
// ==========================================

const aiElements = {
    prompt: $("aiPrompt"),
    count: $("aiCharacterCount"),
    generate: $("generateAiGradeBtn"),
    loading: $("aiLoading"),
    loadingMessage: $("aiLoadingMessage"),
    status: $("aiStatus"),
    result: $("aiResult"),
    name: $("aiLookName"),
    explanation: $("aiExplanation"),
    adjustments: $("aiAdjustmentList"),
    intensity: $("aiIntensitySlider"),
    intensityValue: $("aiIntensityValue"),
    apply: $("applyAiGradeBtn"),
    regenerate: $("regenerateAiGradeBtn"),
    reset: $("resetAiGradeBtn"),
    activeName: $("activeAiGradeName"),
    exportName: $("exportSelectedAiGrade")
};

let generatedAiGrade = null;
let generatedAiPrompt = "";
let aiGenerating = false;
let aiRequestController = null;
let aiRequestVersion = 0;
let aiApplied = false;
let aiAppliedState = null;

const aiAdjustmentNames = {
    brightness: "Brightness",
    contrast: "Contrast",
    saturation: "Saturation",
    exposure: "Exposure",
    temperature: "Temperature",
    tint: "Tint",
    highlights: "Highlights",
    shadows: "Shadows",
    sharpness: "Sharpness",
    fade: "Fade",
    vignette: "Vignette",
    grain: "Film Grain"
};


// ==========================================
// AI STATUS MESSAGE
// ==========================================

function showAiStatus(message, type = "normal") {

    aiElements.status.textContent = message;

    const colors = {
        success: "#4ade80",
        error: "#f87171",
        warning: "#fbbf24",
        normal: "#a78bfa"
    };

    aiElements.status.style.color =
        colors[type] || colors.normal;

}


// ==========================================
// ENABLE / DISABLE AI CONTROLS
// ==========================================

function updateAiControls() {

    const busy =
        aiGenerating ||
        isProcessing ||
        isLutUploading ||
        isLutDeleting;

    const hasVideo =
        Boolean(videoInput.files?.length);

    const validPrompt =
        aiElements.prompt.value.trim().length >= 5 &&
        aiElements.prompt.value.trim().length <= 1000;

    aiElements.generate.disabled =
        busy || !hasVideo || !validPrompt;

    aiElements.prompt.disabled = busy;

    aiElements.apply.disabled =
        busy || !generatedAiGrade || !hasVideo;

    aiElements.regenerate.disabled =
        busy || !generatedAiGrade || !hasVideo;

    aiElements.reset.disabled =
        busy || !generatedAiGrade;

    aiElements.intensity.disabled =
        busy || !generatedAiGrade;

    document.querySelectorAll(".ai-suggestion")
        .forEach(button => {
            button.disabled = busy;
        });

}


// ==========================================
// UPDATE CHARACTER COUNT
// ==========================================

function updateAiCharacterCount() {

    aiElements.count.textContent =
        `${aiElements.prompt.value.length}/1000`;

    updateAiControls();

}

aiElements.prompt.addEventListener(
    "input",
    updateAiCharacterCount
);


// ==========================================
// AI PROMPT SUGGESTIONS
// ==========================================

document.querySelectorAll(".ai-suggestion")
    .forEach(button => {

        button.addEventListener("click", event => {

            event.preventDefault();

            if (aiGenerating || isProcessing) return;

            aiElements.prompt.value =
                button.dataset.prompt || "";

            updateAiCharacterCount();

        });

    });


// ==========================================
// AI LOADING STATE
// ==========================================

function setAiLoading(active) {

    aiGenerating = active;

    if (active) {

        showElement(aiElements.loading);

        aiElements.loadingMessage.textContent =
            "AI is creating your custom color grade...";

        aiElements.generate.textContent =
            "Generating AI Grade...";

    } else {

        hideElement(aiElements.loading);

        aiElements.generate.textContent =
            "Generate AI Grade";

    }

    updateAiControls();

}


// ==========================================
// VALIDATE FRONTEND AI RESPONSE
// ==========================================

function validateAiFrontendGrade(grade) {

    if (!grade || typeof grade !== "object") {
        throw new Error("Invalid AI grading response.");
    }

    if (
        !Object.prototype.hasOwnProperty.call(
            previewPresets,
            grade.preset
        )
    ) {
        throw new Error("AI returned an unsupported preset.");
    }

    const intensity = Number(grade.intensity);

    if (!Number.isFinite(intensity)) {
        throw new Error("Invalid AI preset intensity.");
    }

    const manual = {};

    Object.keys(manualAdjustments).forEach(key => {

        const slider = $(key);

        const value = Number(grade.manual?.[key]);

        const min = Number(slider.min);
        const max = Number(slider.max);

        manual[key] = Number.isFinite(value)
            ? Math.round(clamp(value, min, max))
            : 0;

    });

    return {
        lookName: String(
            grade.lookName || "AI Generated Grade"
        ),
        explanation: String(
            grade.explanation || ""
        ),
        preset: grade.preset,
        intensity: Math.round(clamp(intensity, 0, 100)),
        manual
    };

}


// ==========================================
// DISPLAY GENERATED AI ADJUSTMENTS
// ==========================================

function renderAiAdjustments() {

    aiElements.adjustments.replaceChildren();

    if (!generatedAiGrade) return;

    const strength =
        Number(aiElements.intensity.value) / 100;

    const fragment =
        document.createDocumentFragment();

    Object.entries(generatedAiGrade.manual)
        .forEach(([key, originalValue]) => {

            const value = Math.round(
                originalValue * strength
            );

            const row = document.createElement("div");

            row.className = "ai-adjustment-item";

            row.style.display = "flex";
            row.style.justifyContent = "space-between";
            row.style.padding = "7px 0";
            row.style.borderBottom =
                "1px solid rgba(255,255,255,0.06)";

            const label =
                document.createElement("span");

            label.textContent =
                aiAdjustmentNames[key] || key;

            const number =
                document.createElement("strong");

            number.textContent =
                value > 0 ? `+${value}` : String(value);

            number.style.color =
                value === 0 ? "#94a3b8" : "#a78bfa";

            row.append(label, number);

            fragment.appendChild(row);

        });

    aiElements.adjustments.appendChild(fragment);

}


// ==========================================
// DISPLAY AI RESULT
// ==========================================

function displayAiResult() {

    if (!generatedAiGrade) return;

    aiElements.name.textContent =
        generatedAiGrade.lookName;

    aiElements.explanation.textContent =
        generatedAiGrade.explanation;

    aiElements.intensity.value = 100;

    aiElements.intensityValue.textContent = "100%";

    renderAiAdjustments();

    showElement(aiElements.result);

    updateAiControls();

}


// ==========================================
// COLLECT AVAILABLE VIDEO METADATA
// ==========================================

function collectAiVideoMetadata() {

    const metadata = {};

    if (livePreview.videoWidth > 0) {
        metadata.width = livePreview.videoWidth;
    }

    if (livePreview.videoHeight > 0) {
        metadata.height = livePreview.videoHeight;
    }

    if (
        Number.isFinite(livePreview.duration) &&
        livePreview.duration > 0
    ) {
        metadata.duration = livePreview.duration;
    }

    return Object.keys(metadata).length
        ? metadata
        : null;

}


// ==========================================
// GENERATE AI COLOR GRADE
// ==========================================

async function requestAiGrade(regenerate = false) {

    if (
        aiGenerating ||
        isProcessing ||
        isLutUploading ||
        isLutDeleting
    ) return;

    if (!videoInput.files?.length) {

        showAiStatus(
            "Please upload a video first.",
            "warning"
        );

        return;
    }

    const prompt = regenerate
        ? generatedAiPrompt
        : aiElements.prompt.value.trim();

    if (prompt.length < 5 || prompt.length > 1000) {

        showAiStatus(
            "Enter a prompt between 5 and 1000 characters.",
            "warning"
        );

        return;
    }

    const requestVersion = ++aiRequestVersion;

    const controller = new AbortController();

    aiRequestController = controller;

    const timeout = setTimeout(
        () => controller.abort(),
        40000
    );

    setAiLoading(true);

    showAiStatus("");

    try {

        const response = await fetch(
            "/api/ai/generate",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                signal: controller.signal,

                body: JSON.stringify({
                    prompt,
                    videoAnalysis: collectAiVideoMetadata()
                })
            }
        );

        const data = await response.json();

        if (requestVersion !== aiRequestVersion) {
            return;
        }

        if (!response.ok || !data.success) {

            throw new Error(
                data.message ||
                "Unable to generate AI grade."
            );

        }

        generatedAiGrade =
            validateAiFrontendGrade(data.grade);

        generatedAiPrompt = prompt;

        aiApplied = false;

        displayAiResult();

        showAiStatus(
            `AI grade generated in ${data.processingTime}s. Click Apply AI Grade to preview.`,
            "success"
        );

        console.log("[Chroma AI]", data);

    } catch (error) {

        if (requestVersion !== aiRequestVersion) {
            return;
        }

        showAiStatus(
            error.name === "AbortError"
                ? "AI request timed out. Please try again."
                : error.message,
            "error"
        );

    } finally {

        clearTimeout(timeout);

        if (requestVersion === aiRequestVersion) {

            aiRequestController = null;

            setAiLoading(false);

        }

    }

}


// ==========================================
// APPLY AI GRADE TO EXISTING ENGINE
// ==========================================

function applyGeneratedAiGrade() {

    if (
        !generatedAiGrade ||
        aiGenerating ||
        isProcessing ||
        isLutUploading ||
        isLutDeleting ||
        !videoInput.files?.length
    ) return;

    flushGradeHistory();

    const strength =
        Number(aiElements.intensity.value) / 100;

    const scaledManual = {};

    Object.entries(generatedAiGrade.manual)
        .forEach(([key, value]) => {

            scaledManual[key] =
                Math.round(value * strength);

        });

    const newState = {

        preset: generatedAiGrade.preset,

        intensity: Math.round(
            generatedAiGrade.intensity * strength
        ),

        manual: scaledManual,

        // Avoid stacking an unrelated LUT
        // over the AI-generated grade.
        lutId: null,

        lutIntensity: 100

    };

    if (!restoreGradeState(newState)) {

        showAiStatus(
            "Unable to apply AI grade.",
            "error"
        );

        return;
    }

    aiApplied = true;

    aiAppliedState = {
        signature: JSON.stringify(captureGradeState()),
        name: generatedAiGrade.lookName,
        intensity: Number(aiElements.intensity.value),
        prompt: generatedAiPrompt
    };

    saveGradeHistory();

    refreshAiActiveInformation();

    showAiStatus(
        `"${generatedAiGrade.lookName}" applied successfully.`,
        "success"
    );

}


// ==========================================
// ACTIVE AI GRADE INFORMATION
// ==========================================

function refreshAiActiveInformation() {

    const matches =
        aiAppliedState &&
        aiAppliedState.signature ===
            JSON.stringify(captureGradeState());

    const label = matches
        ? `${aiAppliedState.name} (${aiAppliedState.intensity}%)`
        : "None";

    aiElements.activeName.textContent = label;

    aiElements.exportName.textContent = matches
        ? label
        : "No AI grade active";

}


// ==========================================
// AI INTENSITY SLIDER
// ==========================================

aiElements.intensity.addEventListener(
    "input",
    () => {

        aiElements.intensityValue.textContent =
            `${aiElements.intensity.value}%`;

        renderAiAdjustments();

    }
);

aiElements.intensity.addEventListener(
    "change",
    () => {

        if (aiApplied) {
            applyGeneratedAiGrade();
        }

    }
);


// ==========================================
// AI BUTTON EVENTS
// ==========================================

aiElements.generate.addEventListener(
    "click",
    event => {

        event.preventDefault();

        requestAiGrade();

    }
);

aiElements.apply.addEventListener(
    "click",
    event => {

        event.preventDefault();

        applyGeneratedAiGrade();

    }
);

aiElements.regenerate.addEventListener(
    "click",
    event => {

        event.preventDefault();

        requestAiGrade(true);

    }
);


// ==========================================
// RESET AI RESULT
// ==========================================

function resetAiResult() {

    generatedAiGrade = null;

    generatedAiPrompt = "";

    aiApplied = false;

    aiAppliedState = null;

    aiElements.intensity.value = 100;

    aiElements.intensityValue.textContent = "100%";

    aiElements.adjustments.replaceChildren();

    hideElement(aiElements.result);

    refreshAiActiveInformation();

    updateAiControls();

}

aiElements.reset.addEventListener(
    "click",
    event => {

        event.preventDefault();

        if (aiGenerating || isProcessing) return;

        resetAiResult();

        showAiStatus(
            "AI result cleared. Current grading settings retained.",
            "normal"
        );

    }
);


// ==========================================
// CONNECT AI WITH GRADING HISTORY
// ==========================================

const previousActiveGradeRefresh =
    refreshActiveGradeInformation;

refreshActiveGradeInformation = function (...args) {

    const output =
        previousActiveGradeRefresh.apply(this, args);

    refreshAiActiveInformation();

    return output;

};


// ==========================================
// CONNECT AI WITH PROCESSING STATE
// ==========================================

const previousAiProcessingState =
    setProcessingState;

setProcessingState = function (...args) {

    const output =
        previousAiProcessingState.apply(this, args);

    updateAiControls();

    return output;

};

const previousAiLutControls =
    updateLutControls;

updateLutControls = function (...args) {

    const output =
        previousAiLutControls.apply(this, args);

    updateAiControls();

    return output;

};


// ==========================================
// RESET AI WHEN IMPORTING NEW VIDEO
// ==========================================

videoInput.addEventListener("change", () => {

    aiRequestVersion++;

    if (aiRequestController) {

        aiRequestController.abort();

        aiRequestController = null;

    }

    setAiLoading(false);

    resetAiResult();

    showAiStatus("");

});


// ==========================================
// INITIALIZE AI STUDIO
// ==========================================

hideElement(aiElements.loading);

hideElement(aiElements.result);

updateAiCharacterCount();

refreshAiActiveInformation();

updateAiControls();

console.log("[Chroma Studio] AI Studio initialized.");

// ==========================================
// END OF AI COLOR GRADING FRONTEND
// ==========================================
