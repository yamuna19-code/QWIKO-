
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const $ = (id) => document.getElementById(id);

  const approvalList = $("approval-list");
  const allShopsList = $("all-shops-list");
  const logoutButton = $("admin-logout");
  const refreshButton = $("refresh-dashboard");
  const searchInput = $("shop-search");
  const statusFilter = $("shop-status-filter");

  const totalCount = $("total-shops-count");
  const pendingCount = $("pending-shops-count");
  const approvedCount = $("approved-shops-count");
  const rejectedCount = $("rejected-shops-count");

  const sidebarPendingCount = $("sidebar-pending-count");
  const approvalSectionCount = $("approval-section-count");
  const directoryResult = $("directory-result");

  let shopsCache = [];
  let isAdmin = false;
  let isLoading = false;

  // --------------------------------------------------
  // INITIAL DASHBOARD DETAILS
  // --------------------------------------------------

  if ($("current-year")) {
    $("current-year").textContent = new Date().getFullYear();
  }

  if ($("dashboard-date")) {
    $("dashboard-date").textContent =
      new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
  }

  // --------------------------------------------------
  // NAVIGATION ACTIVE STATE
  // --------------------------------------------------

  document.querySelectorAll(".nav-link[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link[href^='#']").forEach((item) => {
        item.classList.remove("active");
      });

      link.classList.add("active");
    });
  });

  // --------------------------------------------------
  // SAFE ELEMENT CREATION
  // --------------------------------------------------

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }

    return element;
  }

  function showMessage(container, message, className = "empty-message") {
    if (!container) return;

    const paragraph = createElement("p", className, message);
    container.replaceChildren(paragraph);
  }

  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(date);
  }

  // --------------------------------------------------
  // QR CODE LIBRARY
  // --------------------------------------------------

  let qrLibraryPromise = null;

  function loadQrLibrary() {
    if (window.QRCode) {
      return Promise.resolve();
    }

    if (qrLibraryPromise) {
      return qrLibraryPromise;
    }

    qrLibraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";

      script.async = true;

      script.onload = () => {
        if (window.QRCode) {
          resolve();
        } else {
          qrLibraryPromise = null;
          reject(new Error("QR code library could not be initialized."));
        }
      };

      script.onerror = () => {
        qrLibraryPromise = null;
        reject(new Error("Could not load the QR code library. Check your internet connection."));
      };

      document.head.appendChild(script);
    });

    return qrLibraryPromise;
  }

  // --------------------------------------------------
  // QR CODE MODAL DESIGN
  // --------------------------------------------------

  function addQrModalStyles() {
    if ($("qwiko-qr-styles")) return;

    const style = document.createElement("style");
    style.id = "qwiko-qr-styles";

    style.textContent = `
      .qwiko-qr-overlay {
        position: fixed;
        inset: 0;
        z-index: 99999;
        background: rgba(10, 15, 30, 0.72);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }

      .qwiko-qr-modal {
        width: 100%;
        max-width: 440px;
        max-height: 90vh;
        overflow-y: auto;
        background: #ffffff;
        color: #172033;
        border-radius: 20px;
        padding: 28px;
        text-align: center;
        box-shadow: 0 24px 70px rgba(0,0,0,0.25);
      }

      .qwiko-qr-modal h2 {
        font-size: 23px;
        margin: 0 0 8px;
      }

      .qwiko-qr-description {
        color: #687386;
        font-size: 14px;
        line-height: 1.6;
        margin-bottom: 20px;
      }

      .qwiko-qr-image {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 230px;
        padding: 14px;
        background: #f5f7fb;
        border: 1px solid #e5e9f1;
        border-radius: 16px;
      }

      .qwiko-qr-image canvas,
      .qwiko-qr-image img {
        max-width: 100%;
        height: auto;
      }

      .qwiko-qr-shop-name {
        font-size: 17px;
        font-weight: 700;
        margin: 18px 0 5px;
      }

      .qwiko-qr-url {
        overflow-wrap: anywhere;
        font-size: 12px;
        color: #667085;
        margin: 10px 0 20px;
      }

      .qwiko-qr-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: center;
      }

      .qwiko-qr-actions button {
        border: 0;
        border-radius: 10px;
        padding: 12px 17px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }

      .qwiko-qr-download {
        background: #2457e6;
        color: #ffffff;
      }

      .qwiko-qr-print {
        background: #172033;
        color: #ffffff;
      }

      .qwiko-qr-close {
        background: #edf0f5;
        color: #263247;
      }

      .qwiko-qr-actions button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
    `;

    document.head.appendChild(style);
  }

  // --------------------------------------------------
  // GENERATE AND DISPLAY SHOP QR
  // --------------------------------------------------

  async function showShopQr(shop, button) {
    if (!shop.id || shop.status !== "approved") {
      window.alert("QR codes are available only for approved shops.");
      return;
    }

    button.disabled = true;
    button.textContent = "Generating...";

    try {
      await loadQrLibrary();

      addQrModalStyles();

      const customerUrl = new URL(
        "send-documents.html",
        window.location.href
      );

      customerUrl.search = "";
      customerUrl.searchParams.set("shop", shop.id);

      const overlay = createElement("div", "qwiko-qr-overlay");
      const modal = createElement("div", "qwiko-qr-modal");

      const heading = createElement("h2", "", "Your QWIKO Shop QR");
      const description = createElement(
        "p",
        "qwiko-qr-description",
        "Customers can scan this code to open your shop's document upload page."
      );

      const qrContainer = createElement("div", "qwiko-qr-image");

      const shopName = createElement(
        "p",
        "qwiko-qr-shop-name",
        shop.shop_name || "QWIKO Shop"
      );

      const urlText = createElement(
        "p",
        "qwiko-qr-url",
        customerUrl.href
      );

      const actions = createElement("div", "qwiko-qr-actions");

      const downloadButton = createElement(
        "button",
        "qwiko-qr-download",
        "Download QR"
      );

      const printButton = createElement(
        "button",
        "qwiko-qr-print",
        "Print QR"
      );

      const closeButton = createElement(
        "button",
        "qwiko-qr-close",
        "Close"
      );

      downloadButton.type = "button";
      printButton.type = "button";
      closeButton.type = "button";

      actions.append(downloadButton, printButton, closeButton);

      modal.append(
        heading,
        description,
        qrContainer,
        shopName,
        urlText,
        actions
      );

      overlay.appendChild(modal);
      document.body.appendChild(overlay);

      new window.QRCode(qrContainer, {
        text: customerUrl.href,
        width: 220,
        height: 220,
        colorDark: "#111827",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.H
      });

      function getQrImage() {
        const canvas = qrContainer.querySelector("canvas");

        if (!canvas) {
          throw new Error("QR code image is not ready. Please try again.");
        }

        return canvas.toDataURL("image/png");
      }

      downloadButton.addEventListener("click", () => {
        try {
          const imageData = getQrImage();
          const link = document.createElement("a");

          link.href = imageData;
          link.download = `QWIKO-${shop.shop_name || "Shop"}-QR.png`;

          document.body.appendChild(link);
          link.click();
          link.remove();
        } catch (error) {
          window.alert(error.message);
        }
      });

      printButton.addEventListener("click", () => {
        try {
          const imageData = getQrImage();
          const printWindow = window.open("", "_blank");

          if (!printWindow) {
            window.alert("Please allow pop-ups to print the QR code.");
            return;
          }

          const safeShopName = String(shop.shop_name || "QWIKO Shop")
            .replace(/[&<>"']/g, (character) => ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;"
            })[character]);

          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>QWIKO Shop QR</title>
                <style>
                  body {
                    font-family: Arial, sans-serif;
                    text-align: center;
                    padding: 35px;
                    color: #172033;
                  }
                  h1 { font-size: 25px; }
                  img { width: 280px; height: 280px; }
                  p { font-size: 14px; }
                </style>
              </head>
              <body>
                <h1>QWIKO</h1>
                <h2>${safeShopName}</h2>
                <img src="${imageData}" alt="Shop QR Code">
                <p>Scan to submit your printing documents.</p>
                <script>
                  window.onload = function () {
                    window.print();
                  };
                <\/script>
              </body>
            </html>
          `);

          printWindow.document.close();
        } catch (error) {
          window.alert(error.message);
        }
      });

      function closeModal() {
        overlay.remove();
      }

      closeButton.addEventListener("click", closeModal);

      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) {
          closeModal();
        }
      });

    } catch (error) {
      console.error("QWIKO QR generation error:", error);
      window.alert(error.message || "Could not generate the shop QR code.");
    } finally {
      button.disabled = false;
      button.textContent = "Generate QR";
    }
  }

  // --------------------------------------------------
  // DASHBOARD STATISTICS
  // --------------------------------------------------

  function updateStatistics(shops) {
    const total = shops.length;

    const pending = shops.filter(
      (shop) => shop.status === "pending"
    ).length;

    const approved = shops.filter(
      (shop) => shop.status === "approved"
    ).length;

    const rejected = shops.filter(
      (shop) => shop.status === "rejected"
    ).length;

    if (totalCount) totalCount.textContent = total;
    if (pendingCount) pendingCount.textContent = pending;
    if (approvedCount) approvedCount.textContent = approved;
    if (rejectedCount) rejectedCount.textContent = rejected;

    if (sidebarPendingCount) {
      sidebarPendingCount.textContent = pending;
    }

    if (approvalSectionCount) {
      approvalSectionCount.textContent = `${pending} pending`;
    }
  }

  // --------------------------------------------------
  // SHOP STATUS BADGE
  // --------------------------------------------------

  function createStatusBadge(status) {
    const validStatuses = ["pending", "approved", "rejected"];

    const safeStatus = validStatuses.includes(status)
      ? status
      : "pending";

    return createElement(
      "span",
      `status-badge status-${safeStatus}`,
      safeStatus
    );
  }

  // --------------------------------------------------
  // SHOP DETAILS
  // --------------------------------------------------

  function addShopDetail(container, label, value) {
    const detail = createElement("div", "shop-detail");

    detail.append(
      createElement("span", "", label),
      createElement("span", "", value || "Not provided")
    );

    container.appendChild(detail);
  }

  function createShopCard(shop, showActions = false) {
    const card = createElement("article", "shop-card");

    const header = createElement("div", "shop-card-header");
    const titleGroup = createElement("div", "shop-card-title");

    const initial = (shop.shop_name || "S")
      .trim()
      .charAt(0)
      .toUpperCase();

    const avatar = createElement("div", "shop-avatar", initial);

    const titleDetails = createElement("div");

    titleDetails.append(
      createElement("h3", "", shop.shop_name || "Unnamed Shop"),
      createElement("span", "", `Registered ${formatDate(shop.created_at)}`)
    );

    titleGroup.append(avatar, titleDetails);
    header.append(titleGroup, createStatusBadge(shop.status));

    const details = createElement("div", "shop-details");

    addShopDetail(details, "Phone", shop.phone);
    addShopDetail(details, "Address", shop.address);
    addShopDetail(details, "Shop ID", shop.id);

    card.append(header, details);

    // QR BUTTON — APPROVED SHOPS ONLY
    if (!showActions && shop.status === "approved") {
      const qrActions = createElement("div", "shop-card-actions");

      const qrButton = createElement(
        "button",
        "action-button approve-button",
        "Generate QR"
      );

      qrButton.type = "button";

      qrButton.addEventListener("click", () => {
        showShopQr(shop, qrButton);
      });

      qrActions.appendChild(qrButton);
      card.appendChild(qrActions);
    }

    if (showActions && shop.status === "pending") {
      const actions = createElement("div", "shop-card-actions");

      const approveButton = createElement(
        "button",
        "action-button approve-button",
        "✓ Approve Shop"
      );

      approveButton.type = "button";

      const rejectButton = createElement(
        "button",
        "action-button reject-button",
        "✕ Reject"
      );

      rejectButton.type = "button";

      approveButton.addEventListener("click", () => {
        updateShopStatus(shop.id, "approved", approveButton, rejectButton);
      });

      rejectButton.addEventListener("click", () => {
        updateShopStatus(shop.id, "rejected", approveButton, rejectButton);
      });

      actions.append(approveButton, rejectButton);
      card.appendChild(actions);
    }

    return card;
  }

  // --------------------------------------------------
  // RENDER APPROVAL REQUESTS
  // --------------------------------------------------

  function renderApprovalRequests() {
    if (!approvalList) return;

    const pendingShops = shopsCache.filter(
      (shop) => shop.status === "pending"
    );

    approvalList.replaceChildren();

    if (pendingShops.length === 0) {
      showMessage(
        approvalList,
        "All caught up! There are no pending shop approval requests."
      );
      return;
    }

    pendingShops.forEach((shop) => {
      approvalList.appendChild(createShopCard(shop, true));
    });
  }

  // --------------------------------------------------
  // SEARCH AND FILTER SHOP DIRECTORY
  // --------------------------------------------------

  function renderShopDirectory() {
    if (!allShopsList) return;

    const searchTerm = (searchInput?.value || "")
      .trim()
      .toLowerCase();

    const selectedStatus = statusFilter?.value || "all";

    const filteredShops = shopsCache.filter((shop) => {
      const matchesSearch = [
        shop.shop_name,
        shop.phone,
        shop.address,
        shop.id
      ].some((value) =>
        String(value || "").toLowerCase().includes(searchTerm)
      );

      const matchesStatus =
        selectedStatus === "all" ||
        shop.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });

    allShopsList.replaceChildren();

    if (filteredShops.length === 0) {
      showMessage(
        allShopsList,
        shopsCache.length === 0
          ? "No shopkeepers have registered on QWIKO yet."
          : "No shops match your search or selected filter."
      );
    } else {
      filteredShops.forEach((shop) => {
        allShopsList.appendChild(createShopCard(shop, false));
      });
    }

    if (directoryResult) {
      directoryResult.textContent =
        `Showing ${filteredShops.length} of ${shopsCache.length} registered shops`;
    }
  }

  function renderDashboard() {
    updateStatistics(shopsCache);
    renderApprovalRequests();
    renderShopDirectory();
  }

  // --------------------------------------------------
  // LOAD SHOPS FROM SUPABASE
  // --------------------------------------------------

  async function loadShops() {
    if (isLoading) return;

    isLoading = true;

    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.innerHTML = "<span>↻</span> Loading...";
    }

    if (approvalList) {
      showMessage(
        approvalList,
        "Loading shopkeeper approval requests...",
        "loading-message"
      );
    }

    if (allShopsList) {
      showMessage(
        allShopsList,
        "Loading registered shopkeepers...",
        "loading-message"
      );
    }

    try {
      const { data: shops, error } = await supabase
        .from("shops")
        .select("id, shop_name, phone, address, status, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      shopsCache = Array.isArray(shops) ? shops : [];

      renderDashboard();

    } catch (error) {
      console.error("QWIKO shop loading error:", error);

      const message =
        error.message || "Could not load shopkeeper records.";

      showMessage(approvalList, message);
      showMessage(allShopsList, message);

      throw error;

    } finally {
      isLoading = false;

      if (refreshButton) {
        refreshButton.disabled = false;
        refreshButton.innerHTML = "<span>↻</span> Refresh data";
      }
    }
  }

  // --------------------------------------------------
  // APPROVE OR REJECT SHOP
  // --------------------------------------------------

  async function updateShopStatus(
    shopId,
    newStatus,
    approveButton,
    rejectButton
  ) {
    if (!isAdmin) return;

    const action = newStatus === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this shop?`
    );

    if (!confirmed) return;

    const buttons = [approveButton, rejectButton].filter(Boolean);

    buttons.forEach((button) => {
      button.disabled = true;
    });

    try {
      const { data, error } = await supabase
        .from("shops")
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq("id", shopId)
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "The shop status was not updated. Check your admin database permissions."
        );
      }

      window.alert(
        newStatus === "approved"
          ? "Shop approved successfully."
          : "Shop rejected successfully."
      );

      await loadShops();

    } catch (error) {
      console.error("QWIKO shop approval error:", error);

      window.alert(
        error.message || "Could not update shop status."
      );

      buttons.forEach((button) => {
        button.disabled = false;
      });
    }
  }

  // --------------------------------------------------
  // VERIFY ADMIN ACCOUNT
  // --------------------------------------------------

  async function initializeAdmin() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      window.location.replace("admin-login.html");
      return false;
    }

    const { data: admin, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) {
      throw adminError;
    }

    if (!admin) {
      await supabase.auth.signOut();

      document.body.replaceChildren();

      const message = createElement(
        "p",
        "",
        "Access denied. You are not an authorized QWIKO administrator."
      );

      message.style.padding = "30px";
      message.style.fontSize = "16px";

      document.body.appendChild(message);

      return false;
    }

    isAdmin = true;
    return true;
  }

  // --------------------------------------------------
  // EVENT LISTENERS
  // --------------------------------------------------

  searchInput?.addEventListener("input", renderShopDirectory);
  statusFilter?.addEventListener("change", renderShopDirectory);

  refreshButton?.addEventListener("click", async () => {
    try {
      await loadShops();
    } catch {
      window.alert("Could not refresh dashboard data. Please try again.");
    }
  });

  logoutButton?.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "Are you sure you want to log out of QWIKO Admin?"
    );

    if (!confirmed) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("QWIKO admin logout error:", error);

      window.alert("Could not log out. Please try again.");

      logoutButton.disabled = false;
      logoutButton.innerHTML = 'Logout <span>↗</span>';
      return;
    }

    window.location.replace("admin-login.html");
  });

  // --------------------------------------------------
  // START ADMIN DASHBOARD
  // --------------------------------------------------

  try {
    const authorized = await initializeAdmin();

    if (!authorized) return;

    await loadShops();

  } catch (error) {
    console.error("QWIKO Admin Dashboard error:", error);

    const message =
      error.message || "Could not initialize the admin dashboard.";

    [
      totalCount,
      pendingCount,
      approvedCount,
      rejectedCount
    ].forEach((element) => {
      if (element) element.textContent = "—";
    });

    showMessage(approvalList, message);
    showMessage(allShopsList, message);
  }
});
