"use client";
import GoldShimmerButton from "@/components/ui/GoldShimmerButton";
import type useAccountEntry from "../hooks/useAccountEntry";
export default function TwoFactorChallenge({controller}:{controller:ReturnType<typeof useAccountEntry>}) {
  const {backupMode, setBackupMode, pending, setFeedback, changeMode, handleTwoFactor} = controller;
  return (
                <>
                  <h1 className="petrolero-account-form-title">Подтверждение входа</h1>
                  <p className="petrolero-account-form-subtitle">
                    {backupMode
                      ? "Введите один из сохранённых резервных кодов."
                      : "Введите одноразовый код из приложения-аутентификатора."}
                  </p>
                  <form className="petrolero-account-form" onSubmit={handleTwoFactor}>
                    <label className="petrolero-account-field">
                      <span className="petrolero-account-field-label">
                        {backupMode ? "Резервный код" : "Код подтверждения"}
                      </span>
                      <input
                        key={backupMode ? "backup" : "totp"}
                        type="text"
                        name="code"
                        inputMode={backupMode ? "text" : "numeric"}
                        autoComplete="one-time-code"
                        maxLength={backupMode ? 100 : 6}
                        pattern={backupMode ? undefined : "[0-9]{6}"}
                        placeholder={backupMode ? "Введите резервный код" : "000000"}
                        required
                        autoFocus
                      />
                    </label>
                    <GoldShimmerButton type="submit" className="petrolero-account-submit" disabled={pending}>
                      {pending ? "Проверка кода…" : "Подтвердить вход"}
                    </GoldShimmerButton>
                  </form>
                  <div className="petrolero-account-bottom-text">
                    <button
                      type="button" className="petrolero-account-link-button"
                      disabled={pending}
                      onClick={() => { setBackupMode(value => !value); setFeedback(null); }}
                    >
                      {backupMode ? "Ввести код из приложения" : "Использовать резервный код"}
                    </button>
                  </div>
                  <div className="petrolero-account-bottom-text">
                    <button type="button" className="petrolero-account-link-button"
                      disabled={pending} onClick={() => changeMode("login")}>
                      Вернуться ко входу
                    </button>
                  </div>
                </>
  );
}
