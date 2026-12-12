import { createHmac, timingSafeEqual } from "crypto";
import { SUPABASE_URL } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOLERANCE_SECONDES = 300;
const FORMAT_UUID = /^[0-9a-fA-F-]{36}$/;
const FORMAT_CLIENT_STRIPE = /^cus_[A-Za-z0-9]+$/;

function signatureValide(
  corps: string,
  entete: string | null,
  secret: string
): boolean {
  if (!entete) return false;
  const parties: string[][] = entete.split(",").map((p) => p.split("="));
  const horodatage = parties.find((p) => p[0] === "t")?.[1];
  const signatures = parties.filter((p) => p[0] === "v1").map((p) => p[1]);
  if (!horodatage || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(horodatage)) > TOLERANCE_SECONDES) {
    return false;
  }
  const attendue = Buffer.from(
    createHmac("sha256", secret).update(`${horodatage}.${corps}`).digest("hex")
  );
  return signatures.some((s) => {
    const recue = Buffer.from(s);
    return recue.length === attendue.length && timingSafeEqual(recue, attendue);
  });
}

async function mettreAJour(filtre: string, valeurs: Record<string, unknown>) {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const entetes: Record<string, string> = {
    apikey: cle,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
  if (cle.startsWith("eyJ")) entetes.Authorization = `Bearer ${cle}`;

  const reponse = await fetch(`${SUPABASE_URL}/rest/v1/companies?${filtre}`, {
    method: "PATCH",
    headers: entetes,
    body: JSON.stringify(valeurs),
  });
  if (!reponse.ok) {
    throw new Error(`Supabase a répondu ${reponse.status}`);
  }
  const lignes = await reponse.json();
  return Array.isArray(lignes) ? lignes.length : 0;
}

// Vérification rapide : ouvre cette adresse dans le navigateur pour savoir
// si les clés sont bien reçues (affiche seulement vrai ou faux).
export async function GET() {
  return Response.json({
    webhookSecret: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response("Configuration manquante", { status: 500 });
  }

  const corps = await request.text();
  if (!signatureValide(corps, request.headers.get("stripe-signature"), secret)) {
    return new Response("Signature invalide", { status: 400 });
  }

  const evenement = JSON.parse(corps);
  const objet = evenement.data?.object ?? {};

  try {
    if (evenement.type === "checkout.session.completed") {
      const reference: string | undefined = objet.client_reference_id;
      const client: string | undefined = objet.customer;
      if (
        objet.payment_status === "paid" &&
        reference &&
        FORMAT_UUID.test(reference)
      ) {
        await mettreAJour(`owner_id=eq.${reference}`, {
          subscription_status: "active",
          stripe_customer_id: client ?? null,
        });
      }
    } else if (evenement.type === "customer.subscription.deleted") {
      const client: string | undefined = objet.customer;
      if (client && FORMAT_CLIENT_STRIPE.test(client)) {
        await mettreAJour(`stripe_customer_id=eq.${client}`, {
          subscription_status: "canceled",
        });
      }
    } else if (evenement.type === "invoice.payment_failed") {
      const client: string | undefined = objet.customer;
      if (client && FORMAT_CLIENT_STRIPE.test(client)) {
        await mettreAJour(`stripe_customer_id=eq.${client}`, {
          subscription_status: "past_due",
        });
      }
    }
  } catch {
    return new Response("Erreur de traitement", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
