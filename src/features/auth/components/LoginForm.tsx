"use client";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type useAccountEntry from "../hooks/useAccountEntry";
export default function LoginForm({controller}:{controller:ReturnType<typeof useAccountEntry>}) {
  const {showPassword, setShowPassword, email, setEmail, pending, changeMode, handleLogin} = controller;
  return (
                <>
                  <h1 className="petrolero-account-form-title">Вход в аккаунт</h1>
                  <p className="petrolero-account-form-subtitle">
                    Управляйте заказами и покупками в Petrolero.
                  </p>

                  <form className="petrolero-account-form" onSubmit={handleLogin}>
                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">E-mail</span>
                      <input
                        type="email"
                        name="email"
                        placeholder="Введите e-mail"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                      />
                    </label>

                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">Пароль</span>
                      <div className="petrolero-account-password-wrap">
                        <input
                          type={showPassword ? "text" : "password"}
                          name="password"
                          placeholder="Введите пароль"
                          autoComplete="current-password"
                          required
                        />
                        <button
                          type="button"
                          className="petrolero-account-password-toggle"
                          onClick={() => setShowPassword((previous) => !previous)}
                          aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                        >
                          {showPassword ? "Скрыть" : "Показать"}
                        </button>
                      </div>
                    </label>

                    <div className="petrolero-account-form-row">
                      <label className="petrolero-account-checkbox">
                        <input type="checkbox" name="rememberMe" />
                        <span>Запомнить меня</span>
                      </label>

                      <button
                        type="button"
                        className="petrolero-account-link-button"
                        onClick={() => changeMode("forgot")}
                      >
                        Забыли пароль?
                      </button>
                    </div>

                    <GoldShimmerButton type="submit" className="petrolero-account-submit" disabled={pending}>
                      {pending ? "Выполняется вход…" : "Войти"}
                    </GoldShimmerButton>
                  </form>

                  <div className="petrolero-account-bottom-text">
                    Нет аккаунта?{" "}
                    <button
                      type="button"
                      className="petrolero-account-link-button"
                      onClick={() => changeMode("register")}
                    >
                      Зарегистрироваться
                    </button>
                  </div>
                </>
  );
}
