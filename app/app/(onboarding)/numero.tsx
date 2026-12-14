// Onboarding v2, étape 2 sur 4 : le numéro, obligatoire, « à vérifier » (voir EcranNumero).
import { EcranNumero } from "../../src/components/onboarding/EcranNumero";

export default function NumeroScreen() {
  return <EcranNumero depuisReglages={false} />;
}
