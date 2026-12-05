
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const shopName = document.getElementById("shop-name");
  const shopAddress = document.getElementById("shop-address");
  const pageMessage = document.getElementById("page-message");

  const fileButton = document.getElementById("file-option");
  const whatsappButton = document.getElementById("whatsapp-option");

  const uploadSection = document.getElementById("upload-section");
  const documentForm = document.getElementById("document-form");
  const documentInput = document.getElementById("document-file");
  const submitButton = document.getElementById("submit-order");
  const uploadMessage = document.getElementById("upload-message");

  const BUCKET_NAME = "qwiko-documents";
  const MAX_FILE_SIZE = 20 * 1024 * 1024;

  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png"
  ];

  // =========================================
  // MESSAGE HELPER
  // =========================================

  function showMessage(element, message, isError = false) {
    element.textContent = message;
    element.style.color = isError ? "#dc2626" : "#15803d";
  }

  // =========================================
  // WHATSAPP NUMBER
  // =========================================

  function normalizeWhatsAppNumber(phone) {
    let number = String(phone || "").replace(/\D/g, "");

    if (number.length === 10) {
      number = `91${number}`;
    } else if (number.length === 11 && number.startsWith("0")) {
      number = `91${number.slice(1)}`;
    }

    if (number.length < 11 || number.length > 15) {
      return null;
    }

    return number;
  }

  // =========================================
  // FILE NAME SECURITY
  // =========================================

  function sanitizeFileName(fileName) {
    return fileName
      .replace(/[\\/]/g, "_")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(-150);
  }

  // =========================================
  // UNIQUE FILE ID
  // =========================================

  function generateUniqueId() {
    if (
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
    ) {
      return crypto.randomUUID();
    }

    if (
      typeof crypto !== "undefined" &&
      typeof crypto.getRandomValues === "function"
    ) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);

      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;

      const hex = Array.from(bytes, byte =>
        byte.toString(16).padStart(2, "0")
      ).join("");

      return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20)
      ].join("-");
    }

    return (
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2) +
      "-" +
      Math.random().toString(36).slice(2)
    );
  }

  // =========================================
  // READ SHOP ID FROM URL
  // =========================================

  const params = new URLSearchParams(window.location.search);
  const shopId = params.get("shop");

  if (!shopId) {
    shopName.textContent = "Shop not found";

    showMessage(
      pageMessage,
      "This QR code does not contain a valid shop ID.",
      true
    );

    return;
  }

  let shop;

  // =========================================
  // LOAD APPROVED SHOP DETAILS
  // =========================================

  try {
    const { data, error } = await supabase.rpc(
      "get_qwiko_public_shop",
      {
        p_shop_id: shopId
      }
    );

    if (error) throw error;

    shop = Array.isArray(data) ? data[0] : data;

    if (!shop) {
      shopName.textContent = "Shop unavailable";

      showMessage(
        pageMessage,
        "This shop is not approved or could not be found.",
        true
      );

      return;
    }

    shopName.textContent = shop.shop_name;
    shopAddress.textContent = shop.address || "";

    // =========================================
    // FILE UPLOAD OPTION
    // =========================================

    fileButton.disabled = false;

    fileButton.addEventListener("click", () => {
      uploadSection.hidden = false;

      uploadSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });

    // =========================================
    // WHATSAPP OPTION
    // =========================================

    const whatsappNumber = normalizeWhatsAppNumber(shop.phone);

    if (whatsappNumber) {
      whatsappButton.disabled = false;

      whatsappButton.addEventListener("click", () => {
        const whatsappUrl = `https://wa.me/${whatsappNumber}`;

        // Open the correct shopkeeper WhatsApp chat.
        window.open(
          whatsappUrl,
          "_blank",
          "noopener,noreferrer"
        );

        // Show the File Upload section.
        uploadSection.hidden = false;

        // Remind the customer about the temporary workflow.
        showMessage(
          pageMessage,
          "WhatsApp chat opened. After sending your document there, return to QWIKO and upload the same document here using File Upload."
        );

        showMessage(
          uploadMessage,
          "Important: Upload the same document here after sending it through WhatsApp."
        );
      });

    } else {
      whatsappButton.disabled = true;
      whatsappButton.textContent = "WhatsApp unavailable";
    }

    showMessage(
      pageMessage,
      "Shop details loaded successfully."
    );

  } catch (error) {
    console.error("QWIKO shop loading error:", error);

    shopName.textContent = "Unable to load shop";

    showMessage(
      pageMessage,
      "Unable to load shop details. Please try again.",
      true
    );

    return;
  }

  // =========================================
  // CUSTOMER DOCUMENT SUBMISSION
  // =========================================

  documentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const file = documentInput.files[0];

    // =========================================
    // FILE VALIDATION
    // =========================================

    if (!file) {
      showMessage(
        uploadMessage,
        "Please select a document.",
        true
      );

      return;
    }

    if (!allowedTypes.includes(file.type)) {
      showMessage(
        uploadMessage,
        "Only PDF, DOC, DOCX, JPG and PNG files are allowed.",
        true
      );

      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      showMessage(
        uploadMessage,
        "Your document must be smaller than 20 MB.",
        true
      );

      return;
    }

    // =========================================
    // START UPLOAD
    // =========================================

    submitButton.disabled = true;
    submitButton.textContent = "Uploading document...";

    showMessage(
      uploadMessage,
      "Please wait. Your document is uploading."
    );

    let storagePath = null;
    let uploadCompleted = false;

    try {
      const safeFileName = sanitizeFileName(file.name);
      const uniqueId = generateUniqueId();

      storagePath =
        `${shop.id}/${uniqueId}-${safeFileName}`;

      // =========================================
      // SUPABASE SESSION DIAGNOSTICS
      // =========================================

      const {
        data: { session },
        error: sessionError
      } = await supabase.auth.getSession();

      console.log("QWIKO upload diagnostics:", {
        shopId: shop.id,
        storagePath,
        hasSession: Boolean(session),
        sessionError: sessionError?.message || null
      });

      // =========================================
      // UPLOAD TO PRIVATE STORAGE
      // =========================================

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadCompleted = true;

      // =========================================
      // CREATE CUSTOMER ORDER
      // =========================================

      submitButton.textContent = "Creating your order...";

      const {
        data: orderId,
        error: orderError
      } = await supabase.rpc(
        "create_qwiko_customer_order",
        {
          p_shop_id: shop.id,
          p_file_name: file.name,
          p_storage_path: storagePath
        }
      );

      if (orderError) {
        throw orderError;
      }

      // =========================================
      // SUCCESS
      // =========================================

      showMessage(
        uploadMessage,
        `Your document was submitted successfully! Order ID: ${orderId}`
      );

      documentForm.reset();

      submitButton.textContent = "Document Submitted";

    } catch (error) {
      console.error(
        "QWIKO document submission error:",
        error
      );

      if (uploadCompleted && storagePath) {
        console.warn(
          "Document uploaded, but order creation failed. Storage file needs cleanup:",
          storagePath
        );
      }

      showMessage(
        uploadMessage,
        error.message ||
          "Unable to submit your document. Please try again.",
        true
      );

      submitButton.disabled = false;
      submitButton.textContent = "Send Document";
    }
  });
});
