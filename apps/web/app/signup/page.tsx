import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import SignUpForm from "../components/SignUpForm";
import { authOptions } from "../../lib/auth";

type SignUpPageProps = {
  searchParams: {
    callbackUrl?: string;
  };
};

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const session = await getServerSession(authOptions);
  if (session?.user?.email) {
    redirect("/dashboard");
  }

  const callbackUrl = searchParams.callbackUrl ?? "/dashboard";

  return (
    <main className="page-wrap auth-page-wrap">
      <section className="panel auth-shell">
        <article className="auth-info">
          <p className="eyebrow">New Account</p>
          <h1 className="hero-title">Create your Canary workspace</h1>
          <p className="muted">Create an account with email and password to start auditing your pages.</p>
          <ul className="plain-list auth-benefits">
            <li className="list-card">Maintain cleaner accessibility history</li>
            <li className="list-card">Compare scans on the same site across time</li>
            <li className="list-card">Focus teams on high-impact fixes first</li>
          </ul>
        </article>

        <article className="auth-form-card">
          <h2 className="panel-title">Start scanning in minutes</h2>
          <SignUpForm callbackUrl={callbackUrl} />
          <p className="muted auth-switch-copy">
            Already have an account? <a href="/signin">Sign in</a>
          </p>
        </article>
      </section>
    </main>
  );
}
