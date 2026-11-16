import React, { useState } from "react";
import Auth from "../components/Auth";
import { PModal } from "../components/ui";
import "../screens/modals.css";

// The account step for a visitor who started pricing without one (guest mode, see App.jsx). It is asked for only when they want to keep something:
//   save     pressed Save on the Price step: the quote is kept and becomes their first job as soon as the account exists
//   account  pressed "Sign up free" in the top bar
//   tab      tried to open something that lives in an account (Jobs, Templates, Clients, Insights, Profile, Plans)
// The form is the ordinary sign-in form (Auth, "bare"), opening on "create account"; its Supabase calls are the same as everywhere else. The title follows the
// form: someone who already has an account switches it to "Sign in". App mounts this only while it is open, so every opening starts on "create account".
const COPY = {
  save: {
    register: { title: "Keep this quote", lede: "Create a free account and this quote is saved as your first job, ready to turn into an invoice." },
    login: { title: "Keep this quote", lede: "Sign in and this quote is saved to your jobs." },
  },
  account: {
    register: { title: "Create your free account", lede: "Free to start, no card needed." },
    login: { title: "Welcome back", lede: "Sign in to your account." },
  },
  tab: {
    register: { title: "That lives in your account", lede: "Jobs, templates, clients and your profile are kept in an account. It's free to start, no card needed." },
    login: { title: "That lives in your account", lede: "Sign in to open it." },
  },
};
const RESET = { title: "Reset your password", lede: "We'll email you a link to choose a new one." };

export default function GuestAccount({ reason, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState("register");
  const copy = mode === "forgot_password" ? RESET : (COPY[reason] || COPY.account)[mode === "login" ? "login" : "register"];
  return (
    <div className="guest-account">
      <PModal isOpen onClose={onClose} title={copy.title}>
        <p className="mdl-lede guest-account-lede">{copy.lede}</p>
        <Auth variant="bare" initialMode="register" onModeChange={setMode} onAuthSuccess={onAuthSuccess} />
      </PModal>
    </div>
  );
}
