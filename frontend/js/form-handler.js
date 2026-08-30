// frontend/js/form-handler.js

document.addEventListener('DOMContentLoaded', () => {
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const documentPreview = document.getElementById('document-preview');
    const resetBtn = document.getElementById('reset-upload');
    const submitBtn = document.getElementById('submit-btn');
    
    const overlay = document.getElementById('processing-overlay');
    const statusBadge = document.getElementById('ocr-status');

    // Geo-location fetching on load
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
            document.getElementById('latitude').value = pos.coords.latitude.toFixed(6);
            document.getElementById('longitude').value = pos.coords.longitude.toFixed(6);
        }, () => {
            // Fallback
            document.getElementById('latitude').value = "22.8046";
            document.getElementById('longitude').value = "86.2029";
        });
    }

    // --- Drag and Drop Handlers ---
    uploadZone.addEventListener('click', () => fileInput.click());
    
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('dragover');
    });
    
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('dragover');
    });
    
    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    resetBtn.addEventListener('click', () => {
        uploadZone.style.display = 'flex';
        previewContainer.style.display = 'none';
        submitBtn.disabled = true;
        document.getElementById('compliance-form').reset();
        statusBadge.textContent = "Awaiting document...";
        statusBadge.style.color = "inherit";
        statusBadge.style.background = "rgba(11, 36, 71, 0.05)";
    });

    // --- Mocking the ML Pipeline (No Text) ---
    function handleFileUpload(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            documentPreview.src = e.target.result;
            uploadZone.style.display = 'none';
            previewContainer.style.display = 'flex';
            
            simulateOcrPipeline();
        };
        reader.readAsDataURL(file);
    }

    function simulateOcrPipeline() {
        overlay.style.display = 'flex';
        statusBadge.textContent = "Processing...";
        
        // Simply wait 3 seconds showing the spinner, then fill the data
        setTimeout(() => {
            overlay.style.display = 'none';
            fillExtractedData();
        }, 3000);
    }

    function fillExtractedData() {
        // Mock data parsed from the EasyOCR string
        document.getElementById('cert_type').value = "VENTILATION_COMPLIANCE_CERT";
        document.getElementById('issue_date').value = "2026-08-15";
        document.getElementById('expiry_date').value = "2027-08-15";
        
        statusBadge.textContent = "Extraction Successful";
        statusBadge.style.color = "var(--indiagreen)";
        statusBadge.style.background = "rgba(19, 136, 8, 0.1)";
        
        submitBtn.disabled = false;
    }

    // Handle form submission visually
    document.getElementById('compliance-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const btnOriginalText = submitBtn.innerHTML;
        
        // Updated text here as well
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting...';
        
        setTimeout(() => {
            submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Submitted Successfully';
            submitBtn.style.backgroundColor = 'var(--indiagreen)';
            
            setTimeout(() => {
                submitBtn.innerHTML = btnOriginalText;
                submitBtn.style.backgroundColor = 'var(--navy)';
                resetBtn.click();
            }, 2500);
        }, 1500);
    });
});