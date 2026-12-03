"use client";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type useAccountEntry from "../hooks/useAccountEntry";
export default function ForgotPasswordForm({controller}:{controller:ReturnType<typeof useAccountEntry>}) {
  const {email, setEmail, pending, changeMode, handleForgot} = controller;
  return (
                <>
                  <h1 className="petrolero-account-form-title">Восстановление пароля</h1>
                  <p className="petrolero-account-form-subtitle">
                    Укажите e-mail, связанный с аккаунтом.
                  </p>

                  <form className="petrolero-account-form" onSubmit={handleForgot}>
                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">E-mail</span>
                      <input name="email" type="email" placeholder="Введите e-mail" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                    </label>

                    <GoldShimmerButton type="submit" className="petrolero-account-submit" disabled={pending}>
                      {pending ? "Отправка…" : "Отправить ссылку"}
                    </GoldShimmerButton>
                  </form>

                  <div className="petrolero-account-bottom-text">
                    <button
                      type="button"
                      className="petrolero-account-link-button"
                      onClick={() => changeMode("login")}
                    >
                      Вернуться ко входу
                    </button>
                  </div>
                </>
  );
}
