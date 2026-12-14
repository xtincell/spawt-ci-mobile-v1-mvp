// Paramètres › Connexion › ajouter son numéro (compte Google sans numéro) : l'écran « Ton numéro »
// de l'onboarding v2, sans compteur ; « Continuer » l'enregistre « à vérifier » et revient.
import { EcranNumero } from "../../src/components/onboarding/EcranNumero";

export default function ConnexionNumeroScreen() {
  return <EcranNumero depuisReglages />;
}
