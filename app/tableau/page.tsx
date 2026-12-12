import { redirect } from "next/navigation";
import { creerClientServeur } from "@/lib/supabase/server";

const LIEN_PAIEMENT = "https://buy.stripe.com/28E14g1vY1t34gTeWU5c400";

export const metadata = { title: "Votre espace · Doublon" };

async function deconnexion() {
  "use server";
  const supabase = await creerClientServeur();
  await supabase.auth.signOut();
  redirect("/");
}

export default async function Tableau() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/connexion");

  const { data: entreprise } = await supabase
    .from("companies")
    .select("name, subscription_status")
    .eq("owner_id", user.id)
    .single();

  const actif = entreprise?.subscription_status === "active";
  const lienPaiement = `${LIEN_PAIEMENT}?client_reference_id=${user.id}&prefilled_email=${encodeURIComponent(
    user.email ?? ""
  )}`;

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <header className="flex items-center justify-between">
        <a href="/" className="font-titre text-2xl font-extrabold">Doublon</a>
        <form action={deconnexion}>
          <button type="submit" className="text-sm underline">
            Se déconnecter
          </button>
        </form>
      </header>

      <p className="mt-8 text-sm">{user.email}</p>

      {actif ? (
        <section className="mt-4">
          <h1 className="font-titre text-3xl font-extrabold leading-tight">
            Votre espace est prêt.
          </h1>
          <p className="mt-4 text-lg">
            Vous pourrez bientôt ajouter ici vos abonnements logiciels, voir ce
            qu'ils coûtent par outil et par personne, et repérer ceux qui ne
            servent à rien.
          </p>
        </section>
      ) : (
        <section className="mt-4">
          <h1 className="font-titre text-3xl font-extrabold leading-tight">
            Votre accès n'est pas encore activé.
          </h1>
          <p className="mt-4 text-lg">
            Pour ouvrir votre espace, souscrivez à Doublon : 79 € par mois,
            sans engagement, remboursé sous 30 jours.
          </p>
          <a
            href={lienPaiement}
            className="mt-6 block rounded-lg bg-brique px-6 py-4 text-center text-lg font-semibold text-white"
          >
            Commencer
          </a>
          <p className="mt-3 text-center text-sm font-semibold">
            Sans engagement, résiliable à tout moment.
          </p>
        </section>
      )}
    </main>
  );
}
