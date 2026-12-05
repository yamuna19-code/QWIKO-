
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("reset-password-form");
  const passwordInput = document.getElementById("new-password");
  const confirmInput = document.getElementById("confirm-password");
  const resetButton = document.getElementById("reset-button");
  const message = document.getElementById("reset-message");

  let recoverySessionReady = false;

  function showMessage(text, isSuccess = false) {
    message.textContent = text;
    message.style.color = isSuccess ? "#15803d" : "#dc2626";
  }

  // Wait for Supabase to restore the recovery session from the email link.
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError || !sessionData.session) {
    showMessage(
      "This password reset link is invalid or expired. Request a new reset email."
    );
    resetButton.disabled = true;
    return;
  }

  recoverySessionReady = true;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!recoverySessionReady) {
      showMessage("Please open a valid password reset link from your email.");
      return;
    }

    const newPassword = passwordInput.value;
    const confirmPassword = confirmInput.value;

    if (newPassword.length < 8) {
      showMessage("Your password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      showMessage("The passwords do not match.");
      return;
    }

    resetButton.disabled = true;
    resetButton.textContent = "Updating...";
    showMessage("");

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      showMessage(
        "Password updated successfully. You can now sign in with your new password.",
        true
      );

      passwordInput.value = "";
      confirmInput.value = "";

      const role = new URLSearchParams(window.location.search).get("role");
      const loginPage =
        role === "admin" ? "admin-login.html" : "shopkeeper-login.html";

      const link = document.createElement("a");
      link.href = loginPage;
      link.textContent = "Go to Login";
      link.style.display = "block";
      link.style.marginTop = "14px";
      link.style.color = "#2563eb";
      link.style.fontWeight = "700";
      link.style.textDecoration = "none";

      message.appendChild(document.createElement("br"));
      message.appendChild(link);

      resetButton.textContent = "Password Updated";
    } catch (error) {
      showMessage(error.message || "Unable to update your password.");
      resetButton.disabled = false;
      resetButton.textContent = "Update Password";
    }
  });
});
