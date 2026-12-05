
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("admin-login-form");
  const emailInput = document.getElementById("admin-email");
  const passwordInput = document.getElementById("admin-password");
  const loginButton = document.getElementById("login-button");
  const message = document.getElementById("login-message");

  if (!form || !emailInput || !passwordInput || !loginButton || !message) {
    console.error("QWIKO: Admin login HTML elements are missing.");
    return;
  }

  function showMessage(text, isError = true) {
    message.textContent = text;
    message.style.color = isError ? "#dc2626" : "#15803d";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage("Please enter your email and password.");
      return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "Verifying...";
    showMessage("", false);

    let authenticated = false;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        throw new Error("Incorrect email or password.");
      }

      if (!data.user) {
        throw new Error("Authentication failed. Please try again.");
      }

      authenticated = true;

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (adminError) {
        throw new Error("Administrator verification failed. Please try again.");
      }

      if (!admin) {
        throw new Error(
          "Access denied. This account is not an authorized administrator."
        );
      }

      showMessage("Login successful. Redirecting...", false);
      window.location.replace("admin.html");

    } catch (error) {
      console.error("QWIKO admin login error:", error);

      if (authenticated) {
        const { error: logoutError } = await supabase.auth.signOut();

        if (logoutError) {
          console.error("QWIKO admin logout error:", logoutError);
        }
      }

      showMessage(error.message || "Something went wrong. Please try again.");

      loginButton.disabled = false;
      loginButton.textContent = "Sign In to Admin Panel";
    }
  });
});
