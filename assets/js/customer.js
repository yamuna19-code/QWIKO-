
"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#print-order-form");
    const fileInput = document.querySelector('input[type="file"]');
    const selectedFiles = document.querySelector("#selected-files");
    const copiesInput = document.querySelector('[name="copies"]');

    if (!form || !fileInput || !selectedFiles) {
        return;
    }

    const allowedExtensions = new Set([
        "pdf",
        "jpg",
        "jpeg",
        "png",
        "doc",
        "docx"
    ]);

    const maximumFileSize = 20 * 1024 * 1024;
    const maximumFiles = 10;

    const feedback = document.createElement("p");
    feedback.id = "form-feedback";
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    feedback.style.marginTop = "12px";
    form.appendChild(feedback);

    function showFeedback(message, isError = false) {
        feedback.textContent = message;
        feedback.style.color = isError ? "#DC2626" : "#2563EB";
    }

    function formatFileSize(bytes) {
        if (bytes < 1024 * 1024) {
            return `${(bytes / 1024).toFixed(1)} KB`;
        }

        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function getFileExtension(filename) {
        const parts = filename.toLowerCase().split(".");
        return parts.length > 1 ? parts.pop() : "";
    }

    function displaySelectedFiles(files) {
        selectedFiles.replaceChildren();

        if (files.length === 0) {
            selectedFiles.textContent = "No files selected yet.";
            return;
        }

        const heading = document.createElement("p");
        heading.textContent = `${files.length} file(s) selected:`;
        selectedFiles.appendChild(heading);

        const list = document.createElement("ul");

        files.forEach((file) => {
            const item = document.createElement("li");
            item.textContent = `${file.name} (${formatFileSize(file.size)})`;
            list.appendChild(item);
        });

        selectedFiles.appendChild(list);
    }

    fileInput.addEventListener("change", () => {
        showFeedback("");

        const files = Array.from(fileInput.files || []);

        if (files.length > maximumFiles) {
            fileInput.value = "";
            displaySelectedFiles([]);
            showFeedback(`Please select no more than ${maximumFiles} files.`, true);
            return;
        }

        for (const file of files) {
            const extension = getFileExtension(file.name);

            if (!allowedExtensions.has(extension)) {
                fileInput.value = "";
                displaySelectedFiles([]);
                showFeedback(`"${file.name}" is not a supported file type.`, true);
                return;
            }

            if (file.size > maximumFileSize) {
                fileInput.value = "";
                displaySelectedFiles([]);
                showFeedback(`"${file.name}" is larger than the 20 MB limit.`, true);
                return;
            }
        }

        displaySelectedFiles(files);
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        showFeedback("");

        const files = Array.from(fileInput.files || []);

        if (files.length === 0) {
            showFeedback("Please select at least one document.", true);
            fileInput.focus();
            return;
        }

        if (copiesInput) {
            const copies = Number(copiesInput.value);

            if (!Number.isInteger(copies) || copies < 1 || copies > 100) {
                showFeedback("Please enter between 1 and 100 copies.", true);
                copiesInput.focus();
                return;
            }
        }

        showFeedback(
            "Your files are selected successfully. Actual order submission will be enabled after QWIKO's secure backend is connected."
        );
    });

    displaySelectedFiles([]);
});
