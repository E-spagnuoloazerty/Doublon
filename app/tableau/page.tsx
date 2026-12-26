import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { creerClientServeur } from "@/lib/supabase/server";

const LIEN_PAIEMENT = "https://buy.stripe.com/28E14g1vY1t34gTeWU5c400";

export const metadata = { title: "Votre espace · Doublon" };

type Outil = {
  id: string;
  name: string;
  function: string | null;
  price_cents: number;
  billing: "monthly" | "annual";
  renewal_date: string | null;
};

const euros = (centimes: number) =>
  (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

const coutAnnuel = (o: Outil) =>
  o.billing === "monthly" ? o.price_cents * 12 : o.price_cents;

const cle = (texte: string | null) => (texte ?? "").trim().toLowerCase();

async function deconnexion() {
  "use server";
  const supabase = await creerClientServeur();
  await supabase.auth.signOut();
  redirect("/");
}

async function monEntreprise() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");

  const { data: entreprise } = await supabase
    .from("companies")
    .select("id, subscription_status")
    .eq("owner_id", user.id)
    .single();

  return { supabase, user, entreprise };
}

async function ajouterOutil(formulaire: FormData) {
  "use server";
  const { supabase, entreprise } = await monEntreprise();
  if (entreprise?.subscription_status !== "active") redirect("/tableau");

  const nom = String(formulaire.get("nom") ?? "").trim();
  const prix = Number(
    String(formulaire.get("prix") ?? "").replace(/\s/g, "").replace(",", ".")
  );
  if (!nom || !Number.isFinite(prix) || prix < 0) return;

  const { error } = await supabase.from("tools").insert({
    company_id: entreprise.id,
    name: nom,
    function: String(formulaire.get("usage") ?? "").trim() || null,
    price_cents: Math.round(prix * 100),
    billing: formulaire.get("rythme") === "annual" ? "annual" : "monthly",
    renewal_date: String(formulaire.get("echeance") ?? "") || null,
  });
  if (error) throw new Error("Ajout impossible");
  revalidatePath("/tableau");
}

async function supprimerOutil(formulaire: FormData) {
  "use server";
  const { supabase } = await monEntreprise();
  const { error } = await supabase
    .from("tools")
    .delete()
    .eq("id", String(formulaire.get("id")));
  if (error) throw new Error("Suppression impossible");
  revalidatePath("/tableau");
}

export default async function Tableau() {
  const { supabase, user, entreprise } = await monEntreprise();
  const actif = entreprise?.subscription_status === "active";
  const lienPaiement = `${LIEN_PAIEMENT}?client_reference_id=${user.id}&prefilled_email=${encodeURIComponent(
    user.email ?? ""
  )}`;

  let outils: Outil[] = [];
  if (actif) {
    const { data, error } = await supabase
      .from("tools")
      .select("id, name, function, price_cents, billing, renewal_date")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Lecture impossible");
    outils = (data ?? []) as Outil[];
  }

  const total = outils.reduce((somme, o) => somme + coutAnnuel(o), 0);
  const enDouble = (o: Outil) =>
    cle(o.function) !== "" &&
    outils.filter((x) => cle(x.function) === cle(o.function)).length > 1;

  const champ = "mt-1 w-full rounded-lg border px-3 py-3 text-base text-black bg-white";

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
        <>
          <section className="mt-4">
            <p className="text-sm">Vos abonnements coûtent par an</p>
            <h1 className="font-titre text-4xl font-extrabold">{euros(total)}</h1>
          </section>

          <form action={ajouterOutil} className="mt-8 space-y-4">
            <h2 className="font-titre text-2xl font-extrabold">Ajouter un outil</h2>
            <label className="block">
              Nom
              <input name="nom" required className={champ} />
            </label>
            <label className="block">
              À quoi sert-il ? (ex. visio, stockage)
              <input name="usage" className={champ} />
            </label>
            <label className="block">
              Prix total payé, en euros
              <input name="prix" required inputMode="decimal" className={champ} />
            </label>
            <label className="block">
              Rythme
              <select name="rythme" className={champ}>
                <option value="monthly">Par mois</option>
                <option value="annual">Par an</option>
              </select>
            </label>
            <label className="block">
              Prochain renouvellement (facultatif)
              <input name="echeance" type="date" className={`${champ} block min-w-0 min-h-[3.25rem] appearance-none`} />
            </label>
            <button
              type="submit"
              className="block w-full rounded-lg bg-brique px-6 py-4 text-lg font-semibold text-white"
            >
              Ajouter
            </button>
          </form>

          <ul className="mt-10 space-y-3">
            {outils.map((o) => (
              <li key={o.id} className="rounded-lg border p-4">
                <p className="font-semibold">{o.name}</p>
                <p className="text-sm">
                  {euros(coutAnnuel(o))} par an
                  {o.function ? ` · ${o.function}` : ""}
                  {o.renewal_date
                    ? ` · renouvellement le ${new Date(o.renewal_date).toLocaleDateString("fr-FR")}`
                    : ""}
                </p>
                {enDouble(o) && (
                  <p className="mt-1 text-sm font-semibold">
                    Doublon possible : un autre outil a le même usage.
                  </p>
                )}
                <form action={supprimerOutil}>
                  <input type="hidden" name="id" value={o.id} />
                  <button type="submit" className="mt-2 text-sm underline">
                    Supprimer
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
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
