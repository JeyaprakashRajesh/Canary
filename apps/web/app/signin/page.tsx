import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import SignInForm from "../components/SignInForm";
import { authOptions } from "../../lib/auth";

type SignInPageProps = {
  searchParams: {
    callbackUrl?: string;
  };
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const session = await getServerSession(authOptions);
  if (session?.user?.email) {
    redirect("/dashboard");
  }

  const callbackUrl = searchParams.callbackUrl ?? "/dashboard";

  return (
    <main className="page-wrap auth-page-wrap">
      <section className="panel auth-shell">
        <article className="auth-info">
          <p className="eyebrow">Welcome Back</p>
          <h1 className="hero-title">Sign in to Canary</h1>
          <p className="muted">Use your email and password to access your accessibility reports.</p>
          <ul className="plain-list auth-benefits">
            <li className="list-card">Track better and worse scans over time</li>
            <li className="list-card">See site-level improvement trends instantly</li>
            <li className="list-card">Export reports with WCAG mapping</li>
          </ul>
        </article>

        <article className="auth-form-card">
          <h2 className="panel-title">Continue to your dashboard</h2>
          <SignInForm callbackUrl={callbackUrl} />
          <p className="muted auth-switch-copy">
            New to Canary? <a href="/signup">Create an account</a>
          </p>
        </article>
      </section>
    </main>
  );
}
