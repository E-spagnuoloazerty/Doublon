"use client";

import { useState } from "react";
import { creerClient } from "@/lib/supabase/client";

type Etat = "repos" | "envoi" | "envoye" | "erreur";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [etat, setEtat] = useState<Etat>("repos");
  const [detail, setDetail] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    setDetail("");
    try {
      const supabase = creerClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        setDetail(error.message);
        setEtat("erreur");
      } else {
        setEtat("envoye");
      }
    } catch (err) {
      setDetail(err instanceof Error ? err.message : String(err));
      setEtat("erreur");
    }
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <a href="/" className="font-titre text-2xl font-extrabold">Doublon</a>
      <p className="mt-2 text-xs">Diagnostic : URL {process.env.NEXT_PUBLIC_SUPABASE_URL ? "oui" : "non"} · Clé {process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "oui" : "non"}</p>

      {etat === "envoye" ? (
        <section className="mt-10">
          <h1 className="font-titre text-3xl font-extrabold leading-tight">
            Consultez votre boîte mail.
          </h1>
          <p className="mt-4 text-lg">
            Nous avons envoyé un lien de connexion à <strong>{email}</strong>.
            Touchez-le pour accéder à votre espace. Pensez à vérifier vos
            courriers indésirables.
          </p>
        </section>
      ) : (
        <section className="mt-10">
          <h1 className="font-titre text-3xl font-extrabold leading-tight">
            Accéder à votre espace
          </h1>
          <p className="mt-4 text-lg">
            Entrez votre email : nous vous envoyons un lien de connexion.
            Aucun mot de passe à retenir.
          </p>
          <form onSubmit={envoyer} className="mt-6">
            <label htmlFor="email" className="block font-semibold">
              Email professionnel
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 block w-full rounded-lg border-2 border-encre bg-white px-4 py-4 text-lg"
            />
            <button
              type="submit"
              disabled={etat === "envoi"}
              className="mt-4 block w-full rounded-lg bg-brique px-6 py-4 text-center text-lg font-semibold text-white disabled:opacity-60"
            >
              {etat === "envoi" ? "Envoi en cours…" : "Recevoir mon lien"}
            </button>
          </form>
          {etat === "erreur" && (
            <div className="mt-4 rounded-md bg-trait p-4">
              <p>
                L'envoi n'a pas fonctionné. Réessayez dans une minute. Si le
                problème continue, écrivez-nous à ettorespagnuolo73@gmail.com.
              </p>
              {detail && (
                <p className="mt-2 text-sm">Détail technique : {detail}</p>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
