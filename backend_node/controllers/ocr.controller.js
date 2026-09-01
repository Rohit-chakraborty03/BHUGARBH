const fs = require("fs");
const {cloudinary} = require("../config/cloudinary");

const processOcrImage = async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No document uploaded" });

    const mode = req.body.mode; // NEW

    try {
        const cloudRes = await cloudinary.uploader.upload(req.file.path, {
            folder: "smart_coal_audits"
        });

        if (mode === 'new_complaint') {
            // NEW: geo-watermark cross-check path for Live Complaint photos
            const { latitude, longitude } = req.body;
            let geoResult = { geo_mismatch: null };

            if (latitude && longitude) {
                try {
                    const fileBuffer = fs.readFileSync(req.file.path);
                    const fileBlob = new Blob([fileBuffer], { type: req.file.mimetype });

                    const geoFormData = new FormData();
                    geoFormData.append("document", fileBlob, req.file.originalname);
                    geoFormData.append("latitude", latitude);
                    geoFormData.append("longitude", longitude);

                    const pyResponse = await fetch("http://localhost:5000/verify-geo-watermark", {
                        method: "POST",
                        body: geoFormData
                    });
                    geoResult = await pyResponse.json();
                } catch (geoErr) {
                    console.warn("Geo-watermark check unreachable:", geoErr.message);
                }
            }

            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

            return res.status(200).json({
                message: "Image securely stored",
                document_url: cloudRes.secure_url,
                geo_mismatch: geoResult.geo_mismatch,
                geo_check_detail: geoResult
            });
        }

        // Existing Old Paper Report OCR path — unchanged
        const fileBuffer = fs.readFileSync(req.file.path);
        const fileBlob = new Blob([fileBuffer], { type: req.file.mimetype });

        const formData = new FormData();
        formData.append("document", fileBlob, req.file.originalname);

        const pyResponse = await fetch("http://localhost:5000/process-ocr", {
            method: "POST",
            body: formData
        });

        const pyData = await pyResponse.json();

        if (!pyResponse.ok) {
            console.error("Python OCR Error:", pyData);
            if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
            return res.status(502).json({ 
                message: "Cloudinary upload succeeded, but Python OCR failed", 
                python_error: pyData 
            });
        }

        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

        return res.status(200).json({
            message: "Image securely stored and analyzed",
            document_url: cloudRes.secure_url,
            extracted_data: pyData.extracted_data || pyData
        });

    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        console.error("OCR Pipeline Error:", error);
        return res.status(500).json({ message: "OCR processing failed" });
    }
};

module.exports = { processOcrImage };