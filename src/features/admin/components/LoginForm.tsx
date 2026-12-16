"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { AdminApi } from "../types";
import { DEMO_PASSWORD } from "../api/demo";
import { errorMessage } from "./context";
import styles from "./Admin.module.css";

export function LoginForm({ api, onSuccess }: { api: AdminApi; onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      onSuccess();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${styles.card} ${styles.login}`} onSubmit={submit}>
      <h1>Panel de administración</h1>
      <p className={styles.hint}>Ingresa con la contraseña de la cuenta maestra.</p>
      <label className={styles.field}>
        <span className={styles.label}>Contraseña</span>
        <input className={styles.input} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
      </label>
      {api.mode === "demo" && <p className={styles.hint}>Modo demostración. Contraseña de prueba: <strong>{DEMO_PASSWORD}</strong></p>}
      {error && <p role="alert" className={styles.errorText}>{error}</p>}
      <button className={`${styles.btn} ${styles.btnPrimary}`} type="submit" disabled={busy || !password}>{busy ? "Entrando…" : "Entrar"}</button>
      <Link href="/" prefetch={false} className={`${styles.btn} ${styles.btnGhost}`}>← Volver a la página principal</Link>
    </form>
  );
}
