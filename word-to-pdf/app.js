document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const initialState = document.getElementById('initial-state');
    const fileState = document.getElementById('file-state');
    const fileNameDisplay = document.getElementById('file-name');
    const fileSizeDisplay = document.getElementById('file-size');
    const removeBtn = document.getElementById('remove-btn');
    
    const actionsPanel = document.getElementById('actions-panel');
    const convertBtn = document.getElementById('convert-btn');
    
    const progressPanel = document.getElementById('progress-panel');
    const statusText = document.getElementById('status-text');
    const progressBar = document.getElementById('progress-bar');
    
    const successPanel = document.getElementById('success-panel');
    const downloadBtn = document.getElementById('download-btn');
    const convertAnotherBtn = document.getElementById('convert-another-btn');
    
    const pdfRenderContainer = document.getElementById('pdf-render-container');

    // State
    let selectedFile = null;
    let generatedPdfBlob = null;
    let originalFileName = '';

    // Event Listeners for Drag & Drop
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            if (!selectedFile) dropZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('dragover');
        }, false);
    });

    dropZone.addEventListener('drop', handleDrop, false);
    
    // Click to upload
    dropZone.addEventListener('click', () => {
        if (!selectedFile && initialState.classList.contains('hidden') === false) {
            fileInput.click();
        }
    });

    fileInput.addEventListener('change', function() {
        if (this.files && this.files.length > 0) {
            handleFile(this.files[0]);
        }
    });

    removeBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent triggering dropZone click
        resetUI();
    });

    convertBtn.addEventListener('click', processFile);
    
    convertAnotherBtn.addEventListener('click', resetUI);
    
    downloadBtn.addEventListener('click', downloadPDF);

    // Core Functions
    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;

        if (files && files.length > 0) {
            handleFile(files[0]);
        }
    }

    function handleFile(file) {
        // Validate file type
        const validExtensions = ['.docx'];
        const fileName = file.name;
        const fileExtension = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        
        if (!validExtensions.includes(fileExtension) && file.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            alert('Please select a valid .docx file.');
            return;
        }

        selectedFile = file;
        originalFileName = fileName.replace(/\.[^/.]+$/, ""); // Remove extension
        
        // Update UI
        fileNameDisplay.textContent = fileName;
        fileSizeDisplay.textContent = formatBytes(file.size);
        
        initialState.classList.add('hidden');
        fileState.classList.remove('hidden');
        actionsPanel.classList.remove('hidden');
        dropZone.style.cursor = 'default';
    }

    async function processFile() {
        if (!selectedFile) return;

        // Update UI to Processing state
        actionsPanel.classList.add('hidden');
        dropZone.classList.add('hidden');
        progressPanel.classList.remove('hidden');
        
        try {
            // Step 1: Read File
            updateProgress(10, 'Reading document...');
            const arrayBuffer = await readFileAsArrayBuffer(selectedFile);
            
            // Step 2: Convert DOCX to HTML using Mammoth
            updateProgress(30, 'Extracting content...');
            // Add a small delay to allow UI to update
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });
            let htmlContent = result.value;
            
            // If empty, provide a fallback
            if (!htmlContent.trim()) {
                htmlContent = '<p>No text content found in document.</p>';
            }
            
            pdfRenderContainer.innerHTML = htmlContent;
            
            // Step 3: Convert HTML to PDF using html2pdf
            updateProgress(60, 'Generating PDF format...');
            
            const opt = {
                margin:       15,
                filename:     `${originalFileName}.pdf`,
                image:        { type: 'jpeg', quality: 0.98 },
                html2canvas:  { scale: 2, useCORS: true, logging: false },
                jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };
            
            updateProgress(80, 'Finalizing document...');
            
            // Generate PDF and get output as Blob
            const pdfWorker = html2pdf().set(opt).from(pdfRenderContainer);
            
            generatedPdfBlob = await pdfWorker.output('blob');
            
            updateProgress(100, 'Complete!');
            
            // Step 4: Show Success State
            setTimeout(() => {
                progressPanel.classList.add('hidden');
                successPanel.classList.remove('hidden');
                
                // Also trigger download automatically
                downloadPDF();
            }, 500);
            
        } catch (error) {
            console.error('Error during conversion:', error);
            alert('An error occurred during conversion: ' + error.message);
            resetUI();
        }
    }

    function downloadPDF() {
        if (!generatedPdfBlob) return;
        
        const url = URL.createObjectURL(generatedPdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${originalFileName}.pdf`;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }, 100);
    }

    // Helper Functions
    function resetUI() {
        selectedFile = null;
        generatedPdfBlob = null;
        originalFileName = '';
        fileInput.value = '';
        pdfRenderContainer.innerHTML = '';
        
        fileState.classList.add('hidden');
        actionsPanel.classList.add('hidden');
        progressPanel.classList.add('hidden');
        successPanel.classList.add('hidden');
        
        dropZone.classList.remove('hidden');
        initialState.classList.remove('hidden');
        dropZone.style.cursor = 'pointer';
        
        updateProgress(0, 'Processing document...');
    }

    function updateProgress(percent, text) {
        progressBar.style.width = `${percent}%`;
        if (text) {
            statusText.textContent = text;
        }
    }

    function readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('Failed to read file'));
            reader.readAsArrayBuffer(file);
        });
    }

    function formatBytes(bytes, decimals = 2) {
        if (!+bytes) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
    }
});
