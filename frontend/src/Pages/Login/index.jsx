// src/Pages/Login/index.jsx
import React, { useState } from "react";
import { Sparkles, Loader2, Lock } from "lucide-react";
import { vaultApi } from "@/api/vaultApi";
import { Input } from "@/Components/ui/input";
import { Label } from "@/Components/ui/label";
import styles from "./Login.module.css";

export default function Login({ onSignedIn }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setSubmitting(true);
    setError(null);
    try {
      await vaultApi.login(password);
      onSignedIn();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <form className={styles.card} onSubmit={handleSubmit}>
        <div className={styles.logo}>
          <Sparkles className={styles.logoIcon} />
        </div>
        <h1 className={styles.title}>AI Second Brain</h1>
        <p className={styles.subtitle}>Enter the password to open your vault.</p>

        {/* Lets password managers save and fill the password for this site. */}
        <input type="text" name="username" autoComplete="username" value="second-brain" readOnly hidden />

        <div className={styles.field}>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
          />
        </div>

        {error && (
          <p id="login-error" className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={submitting || !password}>
          {submitting ? <Loader2 className={styles.spin} /> : <Lock className={styles.buttonIcon} />}
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
