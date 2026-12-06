"use client";

import { useState } from "react";
import { creerClient } from "@/lib/supabase/client";

type Etat = "repos" | "envoi" | "erreur";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [etat, setEtat] = useState<Etat>("repos");
  const [detail, setDetail] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi");
    setDetail("");
    try {
      const supabase = creerClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: motDePasse,
      });
      if (error) {
        setDetail(error.message);
        setEtat("erreur");
        return;
      }
      window.location.href = "/tableau";
    } catch (err) {
      setDetail(err instanceof Error ? err.message : String(err));
      setEtat("erreur");
    }
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <a href="/" className="font-titre text-2xl font-extrabold">Doublon</a>

      <section className="mt-10">
        <h1 className="font-titre text-3xl font-extrabold leading-tight">
          Accéder à votre espace
        </h1>
        <p className="mt-4 text-lg">
          Entrez l'email et le mot de passe qui vous ont été communiqués.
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
          <label htmlFor="mdp" className="mt-4 block font-semibold">
            Mot de passe
          </label>
          <input
            id="mdp"
            type="password"
            required
            autoComplete="current-password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            className="mt-2 block w-full rounded-lg border-2 border-encre bg-white px-4 py-4 text-lg"
          />
          <button
            type="submit"
            disabled={etat === "envoi"}
            className="mt-4 block w-full rounded-lg bg-brique px-6 py-4 text-center text-lg font-semibold text-white disabled:opacity-60"
          >
            {etat === "envoi" ? "Connexion…" : "Me connecter"}
          </button>
        </form>
        {etat === "erreur" && (
          <div className="mt-4 rounded-md bg-trait p-4">
            <p>
              Email ou mot de passe incorrect. Vérifiez-les et réessayez. Si
              le problème continue, écrivez-nous à
              ettorespagnuolo73@gmail.com.
            </p>
            {detail && (
              <p className="mt-2 text-sm">Détail technique : {detail}</p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
