
"use strict";

/**
 * QWIKO — Main JavaScript
 * Homepage interactions and shared utilities.
 */

document.addEventListener("DOMContentLoaded", () => {
  initializeCurrentYear();
  initializeSmoothNavigation();
});

/**
 * Displays the current year in the footer.
 */
function initializeCurrentYear() {
  const yearElement = document.getElementById("current-year");

  if (!yearElement) {
    return;
  }

  yearElement.textContent = new Date().getFullYear();
}

/**
 * Handles smooth navigation to sections on the homepage.
 */
function initializeSmoothNavigation() {
  const navigationLinks = document.querySelectorAll(
    'a[href^="#"]'
  );

  navigationLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");

      if (!targetId || targetId === "#") {
        return;
      }

      const targetElement = document.querySelector(targetId);

      if (!targetElement) {
        return;
      }

      event.preventDefault();

      targetElement.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    });
  });
}
