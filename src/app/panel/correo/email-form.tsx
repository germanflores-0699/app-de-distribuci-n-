"use client";

import { useActionState, useState } from "react";
import { saveEmailAccount } from "./actions";

type Preset = { label: string; host: string; port: number; help: string };

export function EmailForm({
  presets,
  initial,
}: {
  presets: Record<string, Preset>;
  initial: { fromName: string; fromEmail: string; smtpHost: string; smtpPort: number; dailyLimit: number; preset: string; connected: boolean };
}) {
  const [message, action, pending] = useActionState(saveEmailAccount, null);
  const [preset, setPreset] = useState(initial.preset);
  const p = presets[preset];
  return (
    <form action={action} className="card space-y-4">
      <div>
        <label className="label" htmlFor="proveedor">¿Dónde tienes tu correo?</label>
        <select className="input" id="proveedor" name="proveedor" value={preset} onChange={(e) => setPreset(e.target.value)}>
          {Object.entries(presets).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <p className="mt-1.5 text-xs text-muted">{p.help}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="nombre">Nombre que verán</label>
          <input className="input" id="nombre" name="nombre" defaultValue={initial.fromName} placeholder="Germán de LYTO" />
        </div>
        <div>
          <label className="label" htmlFor="correo">Tu correo</label>
          <input className="input" id="correo" name="correo" type="email" required defaultValue={initial.fromEmail} placeholder="ventas@tumarca.com" />
        </div>
        <div>
          <label className="label" htmlFor="contrasena">Contraseña de aplicación</label>
          <input className="input" id="contrasena" name="contrasena" type="password" autoComplete="new-password" placeholder={initial.connected ? "Déjala vacía para no cambiarla" : "abcd efgh ijkl mnop"} />
        </div>
        <div>
          <label className="label" htmlFor="limite">Máximo de correos al día</label>
          <input className="input" id="limite" name="limite" type="number" min={10} max={300} defaultValue={initial.dailyLimit} />
        </div>
        {preset === "otro" && (
          <>
            <div>
              <label className="label" htmlFor="servidor">Servidor SMTP</label>
              <input className="input" id="servidor" name="servidor" defaultValue={initial.smtpHost} placeholder="smtp.tuproveedor.com" />
            </div>
            <div>
              <label className="label" htmlFor="puerto">Puerto</label>
              <input className="input" id="puerto" name="puerto" type="number" defaultValue={initial.smtpPort} />
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-muted">
        Empieza con 30 a 50 al día y sube poco a poco: así tu correo no cae en spam. Tu contraseña se guarda cifrada y solo se usa para mandar los correos que tú apruebes.
      </p>
      <button className="btn" disabled={pending}>{pending ? "Probando tu correo..." : initial.connected ? "Guardar y probar" : "Conectar y probar"}</button>
      {message && <p className="text-sm font-semibold" role="status">{message}</p>}
    </form>
  );
}
