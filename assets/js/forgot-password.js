
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("forgot-password-form");
  const emailInput = document.getElementById("recovery-email");
  const sendButton = document.getElementById("recovery-button");
  const message = document.getElementById("recovery-message");
  const backLink = document.getElementById("back-to-login");

  const params = new URLSearchParams(window.location.search);
  const requestedRole = params.get("role");

  const role = requestedRole === "admin" ? "admin" : "shopkeeper";

  backLink.href =
    role === "admin" ? "admin-login.html" : "shopkeeper-login.html";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();

    if (!email) {
      message.textContent = "Please enter your email address.";
      return;
    }

    sendButton.disabled = true;
    sendButton.textContent = "Sending...";
    message.textContent = "";

    try {
      const redirectUrl = new URL(
        "reset-password.html",
        window.location.origin
      );

      redirectUrl.searchParams.set("role", role);

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl.toString()
      });

      if (error) {
        throw error;
      }

      message.style.color = "#15803d";
      message.textContent =
        "If an account exists for this email, a password reset link will be sent. Please check your inbox and spam folder.";

      emailInput.value = "";
    } catch (error) {
      message.style.color = "#dc2626";
      message.textContent =
        error.message || "Unable to send the reset email. Please try again.";
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "Send Reset Link";
    }
  });
});
