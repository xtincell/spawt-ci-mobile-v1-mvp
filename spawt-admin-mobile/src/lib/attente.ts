// Files en attente, partagées entre la barre d'onglets et le tableau de bord.
import { createContext, useContext } from "react";
import type { Tableau } from "./donnees";

export type Attente = Tableau["attente"];
export const AttenteCtx = createContext<{ attente: Attente | null; relire: () => void }>({ attente: null, relire: () => undefined });
export const useAttente = () => useContext(AttenteCtx);
