"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {authClient} from "@/lib/auth-client";
type AuthMode = "login" | "register" | "forgot" | "two-factor";
type Feedback = {type:"error"|"success"|"info";text:string};
export default function useAccountEntry(next:string,verified:boolean,invalidLink:boolean) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [backupMode, setBackupMode] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(
    verified
      ? { type: "success", text: "Почта подтверждена. Теперь войдите в аккаунт." }
      : invalidLink
        ? { type: "error", text: "Ссылка подтверждения недействительна или устарела. Запросите новую." }
        : null,
  );

  const verificationCallback = "/account/login?verified=1&next=" + encodeURIComponent(next);

  const changeMode = (nextMode: AuthMode) => {
    if (pending) return;
    setMode(nextMode);
    setShowPassword(false);
    setBackupMode(false);
    setFeedback(null);
    setVerificationEmail("");
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const loginEmail = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");

    setPending(true);
    setFeedback(null);
    setVerificationEmail("");

    try {
      const result = await authClient.signIn.email({
        email: loginEmail,
        password,
        rememberMe: data.has("rememberMe"),
      });

      if (result.error) {
        if (result.error.code === "EMAIL_NOT_VERIFIED") {
          setVerificationEmail(loginEmail);
          setFeedback({ type: "info", text: "Подтвердите адрес электронной почты по ссылке из письма." });
        } else if (result.error.status === 403) {
          setFeedback({ type: "error", text: "Доступ к аккаунту ограничен. Если он заблокирован, обратитесь к администрации магазина." });
        } else if (result.error.status === 503) {
          setFeedback({ type: "error", text: "Авторизация пока не настроена на сервере." });
        } else if (result.error.status === 429) {
          setFeedback({ type: "error", text: "Слишком много попыток. Повторите немного позже." });
        } else {
          setFeedback({ type: "error", text: "Неверная почта или пароль. Проверьте данные и попробуйте снова." });
        }
        return;
      }

      // Better Auth deliberately does NOT create an authenticated session
      // until the second factor has been verified.
      if (result.data && "twoFactorRedirect" in result.data && result.data.twoFactorRedirect === true) {
        setBackupMode(false);
        setMode("two-factor");
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Не удалось связаться с сервером. Попробуйте снова." });
    } finally {
      setPending(false);
    }
  };

  const handleTwoFactor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const code = String(data.get("code") ?? "").trim();

    if (!backupMode && !/^\d{6}$/.test(code)) {
      setFeedback({ type: "error", text: "Введите шестизначный код из приложения." });
      return;
    }
    if (backupMode && !code) {
      setFeedback({ type: "error", text: "Введите резервный код." });
      return;
    }

    setPending(true);
    setFeedback(null);
    try {
      const result = backupMode
        ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice: false })
        : await authClient.twoFactor.verifyTotp({ code, trustDevice: false });
      if (result.error) {
        setFeedback({
          type: "error",
          text: result.error.status === 429
            ? "Слишком много попыток. Попробуйте позже."
            : "Код не подошёл или срок его действия истёк. Попробуйте снова.",
        });
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Не удалось подтвердить код. Попробуйте снова." });
    } finally {
      setPending(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const registerEmail = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const confirmation = String(data.get("confirmation") ?? "");

    if (name.length < 2) {
      setFeedback({ type: "error", text: "Укажите имя длиной не менее двух символов." });
      return;
    }
    if (password.length < 10) {
      setFeedback({ type: "error", text: "Пароль должен содержать не менее десяти символов." });
      return;
    }
    if (password !== confirmation) {
      setFeedback({ type: "error", text: "Пароли не совпадают." });
      return;
    }

    setPending(true);
    setFeedback(null);

    try {
      const result = await authClient.signUp.email({
        name,
        email: registerEmail,
        password,
        callbackURL: verificationCallback,
      });

      if (result.error) {
        setFeedback({
          type: "error",
          text: result.error.status === 503
            ? "Регистрация пока не настроена на сервере."
            : result.error.status === 429
              ? "Слишком много попыток. Повторите немного позже."
              : "Не удалось создать аккаунт. Проверьте данные и повторите попытку.",
        });
        return;
      }

      setEmail(registerEmail);
      setVerificationEmail(registerEmail);
      setMode("login");
      setFeedback({
        type: "success",
        text: "Если регистрация выполнена, письмо отправлено. Если нового письма нет, адрес уже может быть зарегистрирован — попробуйте войти или восстановить пароль.",
      });
    } catch {
      setFeedback({ type: "error", text: "Не удалось связаться с сервером. Попробуйте снова." });
    } finally {
      setPending(false);
    }
  };

  const handleForgot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const resetEmail = String(data.get("email") ?? "").trim().toLowerCase();

    setPending(true);
    setFeedback(null);
    try {
      const result = await authClient.requestPasswordReset({
        email: resetEmail,
        redirectTo: window.location.origin + "/account/reset-password",
      });
      if (result.error) {
        setFeedback({
          type: "error",
          text: result.error.status === 503
            ? "Восстановление пароля пока недоступно: сервис не настроен."
            : result.error.status === 429
              ? "Слишком много запросов. Попробуйте немного позже."
              : "Не удалось обработать запрос. Попробуйте снова.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: "Если такой аккаунт существует, мы отправили ссылку для смены пароля на указанную почту.",
      });
    } catch {
      setFeedback({ type: "error", text: "Не удалось связаться с сервером. Попробуйте снова." });
    } finally {
      setPending(false);
    }
  };

  const handleResendVerification = async () => {
    if (pending || !verificationEmail) return;
    setPending(true);
    setFeedback(null);
    try {
      const result = await authClient.sendVerificationEmail({
        email: verificationEmail,
        callbackURL: verificationCallback,
      });
      if (result.error) {
        setFeedback({ type: "error", text: "Не удалось отправить письмо. Попробуйте немного позже." });
      } else {
        setFeedback({ type: "success", text: "Если адрес ожидает подтверждения, письмо отправлено повторно." });
      }
    } catch {
      setFeedback({ type: "error", text: "Не удалось связаться с сервером. Попробуйте снова." });
    } finally {
      setPending(false);
    }
  };

  return {mode, showPassword, setShowPassword, backupMode, setBackupMode, email, setEmail, pending, verificationEmail, feedback, setFeedback, changeMode, handleLogin, handleTwoFactor, handleRegister, handleForgot, handleResendVerification};
}
