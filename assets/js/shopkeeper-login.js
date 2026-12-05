
import { supabase } from "./supabase.js";

document.addEventListener("DOMContentLoaded", () => {
  const loginTab = document.getElementById("login-tab");
  const signupTab = document.getElementById("signup-tab");
  const form = document.getElementById("auth-form");
  const shopNameInput = document.getElementById("shop-name");
  const shopNameLabel = document.getElementById("shop-name-label");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const submitButton = document.getElementById("submit-button");
  const message = document.getElementById("message");

  let currentMode = "login";

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? "#dc2626" : "#15803d";
  }

  function setMode(mode) {
    currentMode = mode;

    const isSignup = mode === "signup";

    loginTab.classList.toggle("active", !isSignup);
    signupTab.classList.toggle("active", isSignup);

    shopNameInput.hidden = !isSignup;
    shopNameLabel.hidden = !isSignup;
    shopNameInput.required = isSignup;

    passwordInput.autocomplete = isSignup
      ? "new-password"
      : "current-password";

    submitButton.textContent = isSignup ? "Create account" : "Login";

    showMessage("");
  }

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));

  async function createShopIfNeeded(user) {
    const { data: existingShop, error: lookupError } = await supabase
      .from("shops")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (existingShop) {
      return;
    }

    const shopName = user.user_metadata?.shop_name;

    if (!shopName) {
      throw new Error(
        "Your account has no shop name. Please contact the administrator."
      );
    }

    const { error: insertError } = await supabase
      .from("shops")
      .insert({
        owner_id: user.id,
        shop_name: shopName
      });

    if (insertError) {
      throw insertError;
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const shopName = shopNameInput.value.trim();

    if (currentMode === "signup" && !shopName) {
      showMessage("Please enter your shop name.", true);
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Please wait...";
    showMessage("");

    try {
      if (currentMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              shop_name: shopName
            }
          }
        });

        if (error) {
          throw error;
        }

        if (data.session && data.user) {
          await createShopIfNeeded(data.user);
          window.location.href = "shopkeeper.html";
          return;
        }

        showMessage(
          "Registration started! Check your email to confirm your account. Then return here and log in."
        );
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) {
          throw error;
        }

        if (!data.user) {
          throw new Error("Login succeeded, but the account was not returned.");
        }

        await createShopIfNeeded(data.user);

        window.location.href = "shopkeeper.html";
        return;
      }
    } catch (error) {
      console.error("QWIKO shopkeeper authentication error:", error);
      showMessage(error.message || "Something went wrong. Please try again.", true);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent =
        currentMode === "signup" ? "Create account" : "Login";
    }
  });
});
