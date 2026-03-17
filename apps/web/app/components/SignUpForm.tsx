"use client";

import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";

type SignUpFormProps = {
  callbackUrl: string;
};

export default function SignUpForm({ callbackUrl }: SignUpFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);

    try {
      const registerResponse = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, password })
      });

      if (!registerResponse.ok) {
        const payload = (await registerResponse.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Unable to create account");
        return;
      }

      const signInResult = await signIn("credentials", {
        email,
        password,
        callbackUrl,
        redirect: false
      });

      if (!signInResult || signInResult.error) {
        setError("Account created, but auto sign-in failed. Please sign in manually.");
        return;
      }

      window.location.href = signInResult.url ?? callbackUrl;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-stack" onSubmit={onSubmit}>
      <label className="field">
        <span>Email</span>
        <input
          className="input"
          type="email"
          placeholder="name@example.com"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          className="input"
          type="password"
          placeholder="Password (min 8 chars)"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Confirm Password</span>
        <input
          className="input"
          type="password"
          placeholder="Confirm password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </label>
      <button className="btn btn-strong" type="submit" disabled={submitting}>
        {submitting ? "Creating account..." : "Create account"}
      </button>
      {error ? <p className="error-text">{error}</p> : null}
    </form>
  );
}
