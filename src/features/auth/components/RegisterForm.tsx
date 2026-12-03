"use client";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type useAccountEntry from "../hooks/useAccountEntry";
export default function RegisterForm({controller}:{controller:ReturnType<typeof useAccountEntry>}) {
  const {email, setEmail, pending, changeMode, handleRegister} = controller;
  return (
                <>
                  <h1 className="petrolero-account-form-title">Регистрация</h1>
                  <p className="petrolero-account-form-subtitle">
                    Создайте аккаунт для заказов и сохранённых товаров.
                  </p>

                  <form className="petrolero-account-form" onSubmit={handleRegister}>
                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">Имя</span>
                      <input name="name" type="text" placeholder="Введите имя" autoComplete="name" minLength={2} maxLength={120} required />
                    </label>

                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">E-mail</span>
                      <input name="email" type="email" placeholder="Введите e-mail" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                    </label>

                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">Пароль</span>
                      <input name="password" type="password" placeholder="Создайте пароль" autoComplete="new-password" minLength={10} maxLength={128} required />
                    </label>

                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">Повторите пароль</span>
                      <input name="confirmation" type="password" placeholder="Повторите пароль" autoComplete="new-password" minLength={10} maxLength={128} required />
                    </label>

                    <GoldShimmerButton type="submit" className="petrolero-account-submit" disabled={pending}>
                      {pending ? "Создание аккаунта…" : "Зарегистрироваться"}
                    </GoldShimmerButton>
                  </form>

                  <div className="petrolero-account-bottom-text">
                    Уже есть аккаунт?{" "}
                    <button
                      type="button"
                      className="petrolero-account-link-button"
                      onClick={() => changeMode("login")}
                    >
                      Войти
                    </button>
                  </div>
                </>
  );
}
