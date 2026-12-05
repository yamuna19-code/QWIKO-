
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const $ = (id) => document.getElementById(id);

  // =========================================
  // ELEMENTS
  // =========================================

  const toggle = $("profile-toggle");
  const panel = $("profile-panel");
  const closeButton = $("profile-close");

  const logoutButton = $("logout-button");

  const profileDetails = $("profile-details");
  const profileForm = $("profile-form");
  const editProfileButton = $("edit-profile-button");
  const cancelProfileButton = $("cancel-profile-button");
  const saveProfileButton = $("save-profile-button");

  const shopNameElement = $("profile-shop-name");
  const emailElement = $("profile-email");
  const phoneElement = $("profile-phone");
  const addressElement = $("profile-address");
  const statusElement = $("profile-status");

  const editShopName = $("edit-shop-name");
  const editPhone = $("edit-phone");
  const editAddress = $("edit-address");

  const profileMessage = $("profile-message");

  const qrContainer = $("shop-qr-code");
  const qrLoading = $("shop-qr-loading");
  const qrName = $("shop-qr-name");
  const qrUrl = $("shop-qr-url");
  const qrMessage = $("shop-qr-message");

  const downloadQrButton = $("download-shop-qr");
  const printQrButton = $("print-shop-qr");

  const totalOrdersElement = $("total-orders");
  const newOrdersElement = $("new-orders");
  const printingOrdersElement = $("printing-orders");
  const completedOrdersElement = $("completed-orders");

  const orderCountElement = $("order-count");
  const ordersMessage = $("orders-message");
  const ordersList = $("orders-list");
  const ordersEmpty = $("orders-empty");
  const refreshButton = $("refresh-orders");

  const currentYear = $("current-year");

  // =========================================
  // APPLICATION STATE
  // =========================================

  let currentUser = null;
  let currentShop = null;
  let currentQrUrl = "";
  let qrLibraryLoading = null;

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // =========================================
  // GENERAL HELPERS
  // =========================================

  function showProfileMessage(message, isError = false) {
    if (!profileMessage) return;

    profileMessage.textContent = message;
    profileMessage.style.color = isError ? "#dc2626" : "#15803d";
  }

  function showQrMessage(message, isError = false) {
    if (!qrMessage) return;

    qrMessage.textContent = message;
    qrMessage.style.color = isError ? "#dc2626" : "#15803d";
  }

  function showOrdersMessage(message, isError = false) {
    if (!ordersMessage) return;

    ordersMessage.textContent = message;
    ordersMessage.style.color = isError ? "#dc2626" : "";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const replacements = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      };

      return replacements[character];
    });
  }

  function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  function formatStatus(status) {
    const labels = {
      new: "New",
      accepted: "Accepted",
      printing: "Printing",
      completed: "Completed"
    };

    return labels[status] || status || "Unknown";
  }

  // =========================================
  // PROFILE PANEL
  // =========================================

  function openProfile() {
    if (!panel || !toggle) return;

    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
  }

  function closeProfile() {
    if (!panel || !toggle) return;

    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  if (toggle) {
    toggle.addEventListener("click", (event) => {
      event.stopPropagation();

      if (panel.hidden) {
        openProfile();
      } else {
        closeProfile();
      }
    });
  }

  if (closeButton) {
    closeButton.addEventListener("click", closeProfile);
  }

  document.addEventListener("click", (event) => {
    const profileMenu = document.querySelector(".profile-menu");

    if (profileMenu && !profileMenu.contains(event.target)) {
      closeProfile();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeProfile();
    }
  });

  // =========================================
  // SHOPKEEPER LOGOUT
  // =========================================

  if (logoutButton) {
    logoutButton.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();

      const confirmed = window.confirm(
        "Are you sure you want to log out?"
      );

      if (!confirmed) return;

      logoutButton.disabled = true;
      logoutButton.textContent = "Logging out...";

      try {
        const { error } = await supabase.auth.signOut({
          scope: "local"
        });

        if (error) {
          throw error;
        }

        currentUser = null;
        currentShop = null;

        window.location.replace("./shopkeeper-login.html");

      } catch (error) {
        console.error("QWIKO logout error:", error);

        showProfileMessage(
          error.message || "Logout failed. Please try again.",
          true
        );

        logoutButton.disabled = false;
        logoutButton.textContent = "Logout";
      }
    });
  }

  // =========================================
  // LOAD SHOPKEEPER PROFILE
  // =========================================

  async function loadProfile() {
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    if (!user) {
      window.location.replace("./shopkeeper-login.html");
      return null;
    }

    currentUser = user;

    const { data: shop, error } = await supabase
      .from("shops")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!shop) {
      throw new Error("Your shop profile could not be found.");
    }

    currentShop = shop;

    if (shopNameElement) {
      shopNameElement.textContent = shop.shop_name || "Not added";
    }

    if (emailElement) {
      emailElement.textContent = user.email || "Not available";
    }

    if (phoneElement) {
      phoneElement.textContent = shop.phone || "Not added";
    }

    if (addressElement) {
      addressElement.textContent = shop.address || "Not added";
    }

    if (statusElement) {
      statusElement.textContent = shop.status || "Unknown";
    }

    if (editShopName) {
      editShopName.value = shop.shop_name || "";
    }

    if (editPhone) {
      editPhone.value = shop.phone || "";
    }

    if (editAddress) {
      editAddress.value = shop.address || "";
    }

    if (qrName) {
      qrName.textContent = shop.shop_name || "Your Shop";
    }

    return shop;
  }

  // =========================================
  // EDIT PROFILE
  // =========================================

  if (editProfileButton) {
    editProfileButton.addEventListener("click", () => {
      if (profileDetails) profileDetails.hidden = true;
      if (profileForm) profileForm.hidden = false;

      showProfileMessage("");
    });
  }

  if (cancelProfileButton) {
    cancelProfileButton.addEventListener("click", () => {
      if (profileForm) profileForm.hidden = true;
      if (profileDetails) profileDetails.hidden = false;

      if (currentShop) {
        editShopName.value = currentShop.shop_name || "";
        editPhone.value = currentShop.phone || "";
        editAddress.value = currentShop.address || "";
      }

      showProfileMessage("");
    });
  }

  if (profileForm) {
    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!currentShop) return;

      const shopName = editShopName.value.trim();
      const phone = editPhone.value.trim();
      const address = editAddress.value.trim();

      if (!shopName) {
        showProfileMessage("Please enter your shop name.", true);
        return;
      }

      saveProfileButton.disabled = true;
      saveProfileButton.textContent = "Saving...";

      try {
        const { data, error } = await supabase
          .from("shops")
          .update({
            shop_name: shopName,
            phone,
            address,
            updated_at: new Date().toISOString()
          })
          .eq("id", currentShop.id)
          .eq("owner_id", currentUser.id)
          .select()
          .single();

        if (error) throw error;

        currentShop = data;

        if (shopNameElement) {
          shopNameElement.textContent = data.shop_name;
        }

        if (phoneElement) {
          phoneElement.textContent = data.phone || "Not added";
        }

        if (addressElement) {
          addressElement.textContent = data.address || "Not added";
        }

        if (qrName) {
          qrName.textContent = data.shop_name;
        }

        if (profileDetails) profileDetails.hidden = false;
        if (profileForm) profileForm.hidden = true;

        showProfileMessage("Profile updated successfully.");

        await generateShopQR();

      } catch (error) {
        console.error("Profile update error:", error);
        showProfileMessage(
          error.message || "Could not update profile.",
          true
        );
      } finally {
        saveProfileButton.disabled = false;
        saveProfileButton.textContent = "Save Changes";
      }
    });
  }

  // =========================================
  // QR CODE LIBRARY
  // =========================================

  function loadQrLibrary() {
    if (window.QRCode) {
      return Promise.resolve();
    }

    if (qrLibraryLoading) {
      return qrLibraryLoading;
    }

    qrLibraryLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";

      script.onload = () => {
        if (window.QRCode) {
          resolve();
        } else {
          reject(new Error("QR code library could not be initialized."));
        }
      };

      script.onerror = () => {
        reject(new Error("Could not load the QR code library."));
      };

      document.head.appendChild(script);
    });

    return qrLibraryLoading;
  }

  function getCustomerUrl() {
    const shopId = encodeURIComponent(currentShop.id);

    let baseUrl = window.location.href.split("?")[0];

    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      baseUrl =
        window.location.protocol +
        "//172.20.10.7:8080/send-documents.html";
    } else {
      baseUrl = new URL(
        "send-documents.html",
        window.location.href
      ).href;
    }

    return `${baseUrl}?shop=${shopId}`;
  }

  // =========================================
  // GENERATE SHOP QR CODE
  // =========================================

  async function generateShopQR() {
    if (!currentShop || !qrContainer) return;

    try {
      await loadQrLibrary();

      currentQrUrl = getCustomerUrl();

      qrContainer.innerHTML = "";

      new window.QRCode(qrContainer, {
        text: currentQrUrl,
        width: 220,
        height: 220,
        colorDark: "#111827",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.H
      });

      if (qrUrl) {
        qrUrl.textContent = currentQrUrl;
      }

      if (qrName) {
        qrName.textContent = currentShop.shop_name || "Your Shop";
      }

      if (qrLoading) {
        qrLoading.hidden = true;
      }

      if (downloadQrButton) {
        downloadQrButton.disabled = false;
      }

      if (printQrButton) {
        printQrButton.disabled = false;
      }

      showQrMessage("Your shop QR code is ready.");

    } catch (error) {
      console.error("QR generation error:", error);

      if (qrContainer) {
        qrContainer.textContent = "QR code could not be generated.";
      }

      showQrMessage(error.message, true);
    }
  }

  // =========================================
  // DOWNLOAD QR CODE
  // =========================================

  if (downloadQrButton) {
    downloadQrButton.addEventListener("click", () => {
      const canvas = qrContainer?.querySelector("canvas");
      const image = qrContainer?.querySelector("img");

      let imageUrl = "";

      if (canvas) {
        imageUrl = canvas.toDataURL("image/png");
      } else if (image) {
        imageUrl = image.src;
      }

      if (!imageUrl) {
        showQrMessage("QR code is not ready yet.", true);
        return;
      }

      const link = document.createElement("a");

      link.href = imageUrl;
      link.download = "QWIKO-Shop-QR.png";

      document.body.appendChild(link);
      link.click();
      link.remove();

      showQrMessage("QR code downloaded successfully.");
    });
  }

  // =========================================
  // PRINT QR CODE
  // =========================================

  if (printQrButton) {
    printQrButton.addEventListener("click", () => {
      const canvas = qrContainer?.querySelector("canvas");
      const image = qrContainer?.querySelector("img");

      let imageUrl = "";

      if (canvas) {
        imageUrl = canvas.toDataURL("image/png");
      } else if (image) {
        imageUrl = image.src;
      }

      if (!imageUrl) {
        showQrMessage("QR code is not ready yet.", true);
        return;
      }

      const printWindow = window.open("", "_blank");

      if (!printWindow) {
        showQrMessage("Please allow popups to print your QR code.", true);
        return;
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>QWIKO Shop QR Code</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              text-align: center;
              padding: 40px;
              color: #111827;
            }
            img {
              width: 260px;
              height: 260px;
              margin: 20px auto;
            }
            h1 {
              font-size: 28px;
            }
          </style>
        </head>
        <body>
          <h1>${escapeHTML(currentShop.shop_name)}</h1>
          <p>Scan to submit your printing documents</p>
          <img src="${imageUrl}" alt="Shop QR Code">
          <p>Powered by QWIKO</p>
          <script>
            window.onload = function() {
              window.print();
            };
          <\/script>
        </body>
        </html>
      `);

      printWindow.document.close();
      showQrMessage("Print window opened.");
    });
  }

  // =========================================
  // ORDER STATISTICS
  // =========================================

  function updateOrderStatistics(orders) {
    const total = orders.length;

    const newCount = orders.filter(
      (order) => order.status === "new"
    ).length;

    const printingCount = orders.filter(
      (order) => order.status === "printing"
    ).length;

    const completedCount = orders.filter(
      (order) => order.status === "completed"
    ).length;

    if (totalOrdersElement) {
      totalOrdersElement.textContent = total;
    }

    if (newOrdersElement) {
      newOrdersElement.textContent = newCount;
    }

    if (printingOrdersElement) {
      printingOrdersElement.textContent = printingCount;
    }

    if (completedOrdersElement) {
      completedOrdersElement.textContent = completedCount;
    }

    if (orderCountElement) {
      orderCountElement.textContent =
        `${total} ${total === 1 ? "order" : "orders"}`;
    }
  }

  // =========================================
  // ORDER PRINT SETTINGS
  // =========================================

  function getPrintSettingsHTML(order) {
    const printType = order.print_type || "black_white";
    const copies = order.copies || 1;
    const paperSize = order.paper_size || "A4";
    const sides = order.sides || "single";

    return `
      <div class="order-print-settings">
        <h4>Printing Settings</h4>

        <label>
          Print Mode
          <select class="order-print-type">
            <option value="black_white"
              ${printType === "black_white" ? "selected" : ""}>
              Black & White
            </option>
            <option value="colour"
              ${printType === "colour" ? "selected" : ""}>
              Colour
            </option>
          </select>
        </label>

        <label>
          Copies
          <input
            class="order-copies"
            type="number"
            min="1"
            max="1000"
            value="${escapeHTML(copies)}"
          >
        </label>

        <label>
          Paper Size
          <select class="order-paper-size">
            <option value="A4" ${paperSize === "A4" ? "selected" : ""}>A4</option>
            <option value="A3" ${paperSize === "A3" ? "selected" : ""}>A3</option>
            <option value="A5" ${paperSize === "A5" ? "selected" : ""}>A5</option>
            <option value="Letter" ${paperSize === "Letter" ? "selected" : ""}>Letter</option>
            <option value="Legal" ${paperSize === "Legal" ? "selected" : ""}>Legal</option>
          </select>
        </label>

        <label>
          Sides
          <select class="order-sides">
            <option value="single" ${sides === "single" ? "selected" : ""}>Single Side</option>
            <option value="double" ${sides === "double" ? "selected" : ""}>Double Side</option>
          </select>
        </label>

        <button type="button" class="save-print-settings">
          Submit Print
        </button>
      </div>
    `;
  }

  // =========================================
  // ORDER CARD
  // =========================================

  function createOrderCard(order) {
    const card = document.createElement("article");

    card.className = "order-card";
    card.dataset.orderId = order.id;

    const status = order.status || "new";

    const fileName = order.file_name || "Document";
    const nextStatus = {
      new: "accepted",
      accepted: "printing",
      printing: "completed"
    }[status];

    const nextButtonText = {
      new: "Accept Order",
      accepted: "Start Printing",
      printing: "Complete Print"
    }[status];

    const documentButtons = order.storage_path
      ? `
        <button type="button" class="view-document-button">
          View / Download Document
        </button>
      `
      : `<p>No document file available.</p>`;

    const statusButton = nextStatus
      ? `
        <button
          type="button"
          class="next-status-button"
          data-next-status="${nextStatus}"
        >
          ${nextButtonText}
        </button>
      `
      : `<span class="order-completed-label">Print Completed</span>`;

    card.innerHTML = `
      <div class="order-card-header">
        <div>
          <span class="order-card-label">ORDER</span>
          <h3>${escapeHTML(fileName)}</h3>
        </div>

        <span class="order-status order-status-${escapeHTML(status)}">
          ${escapeHTML(formatStatus(status))}
        </span>
      </div>

      <div class="order-card-details">
        <p><strong>Order ID:</strong> ${escapeHTML(order.id)}</p>
        <p><strong>Date:</strong> ${escapeHTML(formatDate(order.created_at))}</p>
        <p><strong>Customer:</strong> ${escapeHTML(order.customer_name || "Not provided")}</p>
        <p><strong>Print Mode:</strong> ${escapeHTML(order.print_type || "black_white")}</p>
        <p><strong>Copies:</strong> ${escapeHTML(order.copies || 1)}</p>
        <p><strong>Paper Size:</strong> ${escapeHTML(order.paper_size || "A4")}</p>
        <p><strong>Sides:</strong> ${escapeHTML(order.sides || "single")}</p>
        ${order.notes ? `<p><strong>Notes:</strong> ${escapeHTML(order.notes)}</p>` : ""}
      </div>

      ${getPrintSettingsHTML(order)}

      <div class="order-card-actions">
        ${documentButtons}
        ${statusButton}

        <button type="button" class="delete-document-button">
          Delete Document
        </button>
      </div>

      <p class="order-card-message" role="status"></p>
    `;

    return card;
  }

  // =========================================
  // ORDER CARD MESSAGE
  // =========================================

  function showCardMessage(card, message, isError = false) {
    const messageElement = card.querySelector(".order-card-message");

    if (!messageElement) return;

    messageElement.textContent = message;
    messageElement.style.color = isError ? "#dc2626" : "#15803d";
  }

  // =========================================
  // LOAD ORDERS
  // =========================================

  async function loadOrders() {
    if (!currentShop) return;

    showOrdersMessage("Loading your orders...");

    if (ordersEmpty) ordersEmpty.hidden = true;

    const { data: orders, error } = await supabase
      .from("orders")
      .select("*")
      .eq("shop_id", currentShop.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Order loading error:", error);
      showOrdersMessage(error.message, true);
      return;
    }

    const safeOrders = orders || [];

    updateOrderStatistics(safeOrders);

    if (ordersList) {
      ordersList.innerHTML = "";

      safeOrders.forEach((order) => {
        ordersList.appendChild(createOrderCard(order));
      });
    }

    if (safeOrders.length === 0) {
      showOrdersMessage("");

      if (ordersEmpty) {
        ordersEmpty.hidden = false;
      }
    } else {
      showOrdersMessage("");
    }
  }

  // =========================================
  // SAVE PRINT SETTINGS
  // =========================================

  async function savePrintSettings(card) {
    const orderId = card.dataset.orderId;

    const printType = card.querySelector(".order-print-type").value;
    const copies = Number(card.querySelector(".order-copies").value);
    const paperSize = card.querySelector(".order-paper-size").value;
    const sides = card.querySelector(".order-sides").value;

    if (!Number.isInteger(copies) || copies < 1 || copies > 1000) {
      showCardMessage(card, "Enter a valid number of copies.", true);
      return;
    }

    const button = card.querySelector(".save-print-settings");

    button.disabled = true;
    button.textContent = "Saving...";

    try {
      const { error } = await supabase
        .from("orders")
        .update({
          print_type: printType,
          copies,
          paper_size: paperSize,
          sides,
          status: "accepted",
          print_settings_saved: true,
          print_settings_saved_at: new Date().toISOString()
        })
        .eq("id", orderId)
        .eq("shop_id", currentShop.id);

      if (error) throw error;

      showCardMessage(card, "Printing settings saved successfully.");

      await loadOrders();

    } catch (error) {
      console.error("Print settings error:", error);
      showCardMessage(card, error.message, true);

    } finally {
      button.disabled = false;
      button.textContent = "Submit Print";
    }
  }

  // =========================================
  // CHANGE ORDER STATUS
  // =========================================

  async function changeOrderStatus(card, nextStatus) {
    const orderId = card.dataset.orderId;

    const button = card.querySelector(".next-status-button");

    button.disabled = true;
    button.textContent = "Updating...";

    try {
      const { error } = await supabase
        .from("orders")
        .update({
          status: nextStatus
        })
        .eq("id", orderId)
        .eq("shop_id", currentShop.id);

      if (error) throw error;

      await loadOrders();

    } catch (error) {
      console.error("Order status error:", error);
      showCardMessage(card, error.message, true);

      button.disabled = false;
      button.textContent = "Try Again";
    }
  }

  // =========================================
  // VIEW / DOWNLOAD DOCUMENT
  // =========================================

  async function viewDocument(card) {
    const orderId = card.dataset.orderId;

    const button = card.querySelector(".view-document-button");

    button.disabled = true;
    button.textContent = "Opening...";

    try {
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("storage_path,file_name")
        .eq("id", orderId)
        .eq("shop_id", currentShop.id)
        .single();

      if (orderError) throw orderError;

      if (!order.storage_path) {
        throw new Error("Document file not found.");
      }

      const { data, error } = await supabase.storage
        .from("qwiko-documents")
        .createSignedUrl(order.storage_path, 300);

      if (error) throw error;

      if (!data?.signedUrl) {
        throw new Error("Could not create document link.");
      }

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");

    } catch (error) {
      console.error("Document opening error:", error);
      showCardMessage(card, error.message, true);

    } finally {
      button.disabled = false;
      button.textContent = "View / Download Document";
    }
  }

  // =========================================
  // DELETE DOCUMENT AND ORDER
  // =========================================

  async function deleteDocument(card) {
    const orderId = card.dataset.orderId;

    const confirmed = window.confirm(
      "Are you sure you want to delete this document and its order?"
    );

    if (!confirmed) return;

    const button = card.querySelector(".delete-document-button");

    button.disabled = true;
    button.textContent = "Deleting...";

    try {
      const { data: order, error: readError } = await supabase
        .from("orders")
        .select("storage_path")
        .eq("id", orderId)
        .eq("shop_id", currentShop.id)
        .single();

      if (readError) throw readError;

      if (order.storage_path) {
        const { error: storageError } = await supabase.storage
          .from("qwiko-documents")
          .remove([order.storage_path]);

        if (storageError) throw storageError;
      }

      const { error: deleteError } = await supabase
        .from("orders")
        .delete()
        .eq("id", orderId)
        .eq("shop_id", currentShop.id);

      if (deleteError) throw deleteError;

      await loadOrders();

    } catch (error) {
      console.error("Document deletion error:", error);
      showCardMessage(card, error.message, true);

      button.disabled = false;
      button.textContent = "Delete Document";
    }
  }

  // =========================================
  // ORDER ACTION EVENTS
  // =========================================

  if (ordersList) {
    ordersList.addEventListener("click", async (event) => {
      const button = event.target.closest("button");

      if (!button) return;

      const card = button.closest(".order-card");

      if (!card) return;

      if (button.classList.contains("save-print-settings")) {
        await savePrintSettings(card);
      }

      if (button.classList.contains("next-status-button")) {
        const nextStatus = button.dataset.nextStatus;
        await changeOrderStatus(card, nextStatus);
      }

      if (button.classList.contains("view-document-button")) {
        await viewDocument(card);
      }

      if (button.classList.contains("delete-document-button")) {
        await deleteDocument(card);
      }
    });
  }

  // =========================================
  // REFRESH ORDERS
  // =========================================

  if (refreshButton) {
    refreshButton.addEventListener("click", async () => {
      refreshButton.disabled = true;
      refreshButton.textContent = "Refreshing...";

      try {
        await loadOrders();
      } finally {
        refreshButton.disabled = false;
        refreshButton.textContent = "Refresh Orders";
      }
    });
  }

  // =========================================
  // DASHBOARD INITIALIZATION
  // =========================================

  try {
    showOrdersMessage("Connecting to QWIKO...");

    await loadProfile();

    if (!currentShop) return;

    await generateShopQR();

    await loadOrders();

    console.log("QWIKO shopkeeper dashboard initialized.");

  } catch (error) {
    console.error("QWIKO dashboard initialization error:", error);

    showOrdersMessage(
      error.message || "Could not load your dashboard.",
      true
    );
  }
});
