"use client";

import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";

type SignInFormProps = {
  callbackUrl: string;
};

export default function SignInForm({ callbackUrl }: SignInFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        callbackUrl,
        redirect: false
      });

      if (!result || result.error) {
        setError("Invalid email or password");
        return;
      }

      window.location.href = result.url ?? callbackUrl;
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
          placeholder="Password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button className="btn btn-strong" type="submit" disabled={submitting}>
        {submitting ? "Signing in..." : "Sign in"}
      </button>
      {error ? <p className="error-text">{error}</p> : null}
    </form>
  );
}
