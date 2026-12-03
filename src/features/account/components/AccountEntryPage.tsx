"use client";
import ForgotPasswordForm from "@/features/auth/components/ForgotPasswordForm";
import RegisterForm from "@/features/auth/components/RegisterForm";
import TwoFactorChallenge from "@/features/auth/components/TwoFactorChallenge";
import LoginForm from "@/features/auth/components/LoginForm";

import useAccountEntry from "@/features/auth/hooks/useAccountEntry";
import Link from "next/link";
import GoldenThreadsOrb from "@/components/account/GoldenThreadsOrb";
import "../styles/account.css";


const LOGO_SRC = "/home/images/petrolero-logo.svg";


type AccountEntryPageProps = {
  next?: string;
  verified?: boolean;
  invalidLink?: boolean;
};

export default function AccountEntryPage({
  next = "/account",
  verified = false,
  invalidLink = false,
}: AccountEntryPageProps) {
  const controller = useAccountEntry(next, verified, invalidLink);
  const {mode, pending, verificationEmail, feedback, handleResendVerification} = controller;

  return (
    <main className="petrolero-account-page">
      <section className="petrolero-account-hero">
        <div className="petrolero-account-media" aria-hidden="true" />
        <GoldenThreadsOrb />

        <Link href="/" className="petrolero-account-logo-link" aria-label="Petrolero — на главную">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_SRC} alt="Petrolero" className="petrolero-account-logo" />
        </Link>

        <Link href="/" className="petrolero-account-home-link">
          На главную
        </Link>

        <div className="petrolero-account-center">
          <div className="petrolero-account-panel">
            <div className="petrolero-account-panel-inner">
              <div className="petrolero-account-panel-line" aria-hidden="true" />
              <div className="petrolero-account-top-label">PETROLERO / ЛИЧНЫЙ КАБИНЕТ</div>

              {feedback && (
                <p
                  className="petrolero-account-feedback"
                  data-type={feedback.type}
                  role={feedback.type === "error" ? "alert" : "status"}
                >
                  {feedback.text}
                </p>
              )}
              {verificationEmail && mode === "login" && (
                <button
                  type="button"
                  className="petrolero-account-link-button petrolero-account-resend"
                  onClick={handleResendVerification}
                  disabled={pending}
                >
                  {pending ? "Отправка…" : "Отправить письмо подтверждения повторно"}
                </button>
              )}

              {mode === "login" && <LoginForm controller={controller} />}

              {mode === "two-factor" && <TwoFactorChallenge controller={controller} />}

              {mode === "register" && <RegisterForm controller={controller} />}

              {mode === "forgot" && <ForgotPasswordForm controller={controller} />}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
