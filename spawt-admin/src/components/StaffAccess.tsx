import { useEffect, useRef, type ReactNode } from "react";
import { SpawtWordmark } from "./SpawtWordmark";
import mokaSalut from "../assets/mascots/moka-salut.png";
import mokaCherche from "../assets/mascots/moka-cherche.png";
import mokaConfiance from "../assets/mascots/moka-confiance.png";
import mokaErreur from "../assets/mascots/moka-erreur.png";

/** Une pose par situation : Moka dit l'état de l'écran avant le texte. */
const POSES = {
  salut: mokaSalut,
  cherche: mokaCherche,
  confiance: mokaConfiance,
  erreur: mokaErreur,
} as const;

export type StaffAccessPose = keyof typeof POSES;

type StaffAccessProps = {
  title: string;
  description?: string;
  focusTitleOnMount?: boolean;
  /** Pose de Moka dans le panneau de marque. Décorative : aucun texte alternatif. */
  pose?: StaffAccessPose;
  children: ReactNode;
};

/**
 * Gabarit commun de la connexion et de la récupération de l'équipe.
 * Deux zones : le panneau de marque (logo, Moka) et le formulaire. Sous
 * 900 px le panneau devient un bandeau au-dessus du formulaire.
 * Aucune logique d'authentification ici.
 */
export function StaffAccess({ title, description, children, focusTitleOnMount, pose = "salut" }: StaffAccessProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitleOnMount) titleRef.current?.focus();
  }, [focusTitleOnMount]);

  return (
    <div className="staff-access">
      <header className="staff-access__brand">
        <SpawtWordmark className="staff-access__logo" />
        <p className="staff-access__tagline">Les coulisses de la carte du bon goût.</p>
        {/* `key` relance l'entrée de Moka quand l'état de l'écran change de pose. */}
        <img key={pose} className="staff-access__moka" src={POSES[pose]} alt="" />
      </header>
      <main className="staff-access__main">
        <section className="staff-access__panel" aria-labelledby="staff-access-title">
          <h1 ref={titleRef} tabIndex={focusTitleOnMount ? -1 : undefined} id="staff-access-title" className="staff-access__title">{title}</h1>
          {description && <p className="staff-access__description">{description}</p>}
          {children}
        </section>
      </main>
    </div>
  );
}

/** Indicateur d'attente du bouton principal. Décoratif : le libellé porte l'état. */
export function StaffAccessSpinner() {
  return <span className="staff-access__spinner" aria-hidden="true" />;
}
