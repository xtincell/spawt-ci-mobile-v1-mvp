import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Ellipsis,
  ExternalLink,
  Eye,
  Flower2,
  Leaf,
  LayoutDashboard,
  Menu as MenuIcon,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  Utensils,
  X,
} from "lucide-react";
import {
  STORAGE_KEY,
  DEMO_TODAY,
  seed,
  reviews as demoReviews,
  emptyProgram,
  loadState,
  affinity,
  selectReviews,
  average,
  money,
  total,
  validateProgram,
} from "./model.js";

import Feedback, { Reputation } from "./Feedback.jsx";
import Dashboard from "./Dashboard.jsx";

const titles = {
  dashboard: "Dashboard",
  feedback: "Retour des spawters",
  place: "Ma fiche",
  programs: "Programmes & promos",
  actions: "Améliorer l’expérience",
};
const nav = [
  ["dashboard", LayoutDashboard],
  ["place", Store],
  ["programs", CalendarDays],
  ["feedback", MessageCircle],
  ["actions", TrendingUp],
];
const dateLabel = (value) =>
  new Date(value + "T12:00:00Z").toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
  });
const score = (n) =>
  n === null
    ? "—"
    : n.toLocaleString("fr-FR", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      });
const uid = () => crypto.randomUUID();
function Button({
  children,
  icon: Icon,
  kind = "secondary",
  className = "",
  ...props
}) {
  return (
    <button className={`button ${kind} ${className}`} {...props}>
      {Icon && <Icon size={17} />}
      <span>{children}</span>
    </button>
  );
}
function Badge({ children, tone = "neutral" }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function Avatar({ person, large = false }) {
  return (
    <span
      aria-hidden="true"
      className={`avatar ${person.color} ${large ? "large" : ""}`}
    >
      {person.initials}
    </span>
  );
}
function Stars({ value }) {
  return (
    <span className="stars" aria-label={`${score(value)} sur 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={16}
          fill={value >= i + 0.5 ? "currentColor" : "none"}
          className={value >= i + 0.5 ? "" : "muted-star"}
        />
      ))}
    </span>
  );
}
function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <Search size={28} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function Dialog({ title, subtitle, children, onClose, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
    const dialog = ref.current;
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className={`dialog ${wide ? "wide" : ""}`}
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button className="icon-button" aria-label="Fermer" onClick={onClose}>
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export default function App({
  initialData,
  onPersist,
  online = false,
  syncState = "saved",
  syncError = "",
  onRetry,
  onSignOut,
}) {
  const [data, setData] = useState(
    () => initialData || loadState(window.localStorage),
  );
  const reviews = data.reviews || demoReviews;
  const readyToPersist = useRef(false);
  const [page, setPage] = useState(() =>
    location.hash.slice(1) in titles ? location.hash.slice(1) : "dashboard",
  );
  const [mobileNav, setMobileNav] = useState(false),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(null),
    [storageError, setStorageError] = useState(false);
  const [query, setQuery] = useState(""),
    [feedbackTab, setFeedbackTab] = useState("summary"),
    [filter, setFilter] = useState("all"),
    [sort, setSort] = useState("recent"),
    [period, setPeriod] = useState("30");
  const [programFilter, setProgramFilter] = useState("all"),
    [programQuery, setProgramQuery] = useState(""),
    [programView, setProgramView] = useState("list");
  const [month, setMonth] = useState(new Date("2026-11-01T12:00:00Z")),
    [selectedDay, setSelectedDay] = useState(null);
  const [error, setError] = useState("");
  const notify = (message) => setToast({ message, id: Date.now() });
  useEffect(() => {
    if (online) {
      if (!readyToPersist.current) {
        readyToPersist.current = true;
        return;
      }
      onPersist(data);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, data }));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [data, online, onPersist]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    document.title = titles[page] + " · SPAWT Pro";
    location.hash = page;
    setMobileNav(false);
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    const f = () => {
      const key = location.hash.slice(1);
      if (key in titles) setPage(key);
    };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const open = (value) => {
    setError("");
    setModal(value);
  };
  const close = () => {
    setError("");
    setModal(null);
  };
  const update = (key, value) => setData((d) => ({ ...d, [key]: value }));
  const periodRows = selectReviews({
    period,
    tastes: data.place.tastes,
    rows: reviews,
  });
  const visibleReviews = selectReviews({
    query,
    filter,
    sort,
    period,
    tastes: data.place.tastes,
    rows: reviews,
  });
  const activeActions = data.actions.filter((a) => a.status !== "Terminé");
  const prepareAction = (review) => {
    setPage("actions");
    open({
      type: "action",
      draft: {
        title:
          review.theme === "Attente"
            ? "Fluidifier le service"
            : review.theme === "Menu"
              ? "Faire évoluer le menu"
              : review.theme === "Offre duo"
                ? "Imaginer une formule duo"
                : "Améliorer l’expérience",
        category:
          review.theme === "Attente"
            ? "Service"
            : review.theme === "Offre duo"
              ? "Programme"
              : "Cuisine",
        date: "2026-11-15",
        status: "À faire",
        source: review.id,
        note: review.comment,
      },
    });
  };
  const exportReviews = () => {
    const rows = [
      [
        "Spawter",
        "Affinité",
        "Goûts",
        "Cuisine",
        "Cadre",
        "Service",
        "Retour",
        "Date",
      ],
      ...visibleReviews.map((r) => [
        r.name,
        affinity(r, data.place.tastes).label,
        r.tastes.join(", "),
        r.cuisine,
        r.cadre,
        r.service,
        r.comment,
        r.date,
      ]),
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((row) =>
          row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(";"),
        )
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "spawt-pro-retours-demo.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`${visibleReviews.length} retours exportés.`);
  };
  const themeCounts = Object.entries(
    periodRows.reduce(
      (obj, r) => ((obj[r.theme] = (obj[r.theme] || 0) + 1), obj),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  const shownPrograms = data.programs
    .filter((p) =>
      programFilter === "all"
        ? p.status !== "Archivé"
        : programFilter === "archives"
          ? p.status === "Archivé"
          : p.status !== "Archivé" && p.kind === programFilter,
    )
    .filter((p) =>
      (p.title + " " + p.description)
        .toLowerCase()
        .includes(programQuery.toLowerCase()),
    )
    .filter((p) => !selectedDay || p.date === selectedDay);
  function savePlace(e) {
    e.preventDefault();
    update("place", modal.draft);
    close();
    notify("Ta fiche a été mise à jour dans la démo.");
  }
  function saveMenu(e) {
    e.preventDefault();
    const item = modal.draft;
    if (
      !item.name.trim() ||
      !Number.isFinite(Number(item.price)) ||
      Number(item.price) < 0
    ) {
      setError("Ajoute un nom et un tarif valide.");
      return;
    }
    update(
      "menu",
      item.id
        ? data.menu.map((m) =>
            m.id === item.id ? { ...item, price: Number(item.price) } : m,
          )
        : [...data.menu, { ...item, price: Number(item.price), id: uid() }],
    );
    close();
    notify("Le menu a été mis à jour.");
  }
  function saveProgram(e) {
    e.preventDefault();
    const draft = modal.draft;
    const message = validateProgram(draft);
    if (message) {
      setError(message);
      return;
    }
    update(
      "programs",
      draft.id
        ? data.programs.map((p) =>
            p.id === draft.id ? { ...draft, price: Number(draft.price) } : p,
          )
        : [
            ...data.programs,
            { ...draft, price: Number(draft.price), id: uid() },
          ],
    );
    close();
    notify(
      draft.status === "Publié"
        ? "Expérience publiée dans la démo."
        : "Expérience enregistrée.",
    );
  }
  function saveAction(e) {
    e.preventDefault();
    const draft = modal.draft;
    if (!draft.title.trim() || !draft.date) {
      setError("Donne un nom et une échéance à cette action.");
      return;
    }
    update(
      "actions",
      draft.id
        ? data.actions.map((a) => (a.id === draft.id ? draft : a))
        : [...data.actions, { ...draft, id: uid() }],
    );
    close();
    notify("L’action a été ajoutée à ton plan.");
  }
  const draftField = (key, value) =>
    setModal((m) => ({ ...m, draft: { ...m.draft, [key]: value } }));
  function uploadPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError("Choisis une image JPG, PNG ou WebP de moins de 2 Mo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => draftField("photo", reader.result);
    reader.onerror = () =>
      setError("Cette photo n’a pas pu être lue. Essaie un autre fichier.");
    reader.readAsDataURL(file);
  }

  return (
    <div className="app-shell">
      {mobileNav && (
        <div className="nav-scrim" onClick={() => setMobileNav(false)} />
      )}
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <a
          className="brand"
          href="#dashboard"
          aria-label="SPAWT Pro, dashboard"
        >
          <span className="brand-cat">
            <Sparkles size={23} />
          </span>
          <span>
            spawt<span className="brand-pro">pro</span>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-symbol">
            <Sprout size={22} />
          </span>
          <div>
            <strong>{data.place.name}</strong>
            <span>{data.place.neighborhood}</span>
          </div>
          <ChevronDown size={14} />
        </div>
        <nav aria-label="Navigation principale">
          {nav.map(([key, Icon]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              aria-current={page === key ? "page" : undefined}
              onClick={() => { setFeedbackTab("summary"); setPage(key); }}
            >
              <Icon size={20} />
              <span>{titles[key]}</span>
              {key === "feedback" && <b>{periodRows.length}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-note">
            <Flower2 size={30} />
            <strong>
              Les bons moments
              <br />
              se cultivent.
            </strong>
            <p>
              Ton lieu grandit avec
              <br />
              ceux qui le vivent.
            </p>
          </div>
          <button className="nav-item" onClick={() => open({ type: "demo" })}>
            <Settings2 size={19} />
            <span>À propos de cette démo</span>
          </button>
          {online && (
            <button
              className="nav-item"
              disabled={syncState === "saving"}
              onClick={onSignOut}
            >
              <ExternalLink size={18} />
              <span>Se déconnecter</span>
            </button>
          )}
          <div className="sidebar-person">
            <span className="owner-avatar">JD</span>
            <div>
              <strong>L’équipe du Jardin</strong>
              <small>Espace restaurateur</small>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Ouvrir la navigation"
              onClick={() => setMobileNav(!mobileNav)}
            >
              <MenuIcon size={22} />
            </button>
            <span>{data.place.name}</span>
            <ChevronRight size={13} />
            <strong>{titles[page]}</strong>
          </div>
          <div className="topbar-right">
            <span className="demo-label">
              <span />
              Mode démo
            </span>
            <button
              className="icon-button notification-button"
              aria-label="Voir les notifications"
              onClick={() => open({ type: "notifications" })}
            >
              <Bell size={19} />
              <i />
            </button>
            <button
              className="owner-avatar"
              aria-label="Paramètres de la démonstration"
              onClick={() => open({ type: "demo" })}
            >
              JD
            </button>
          </div>
        </header>
        {syncError && (
          <div className="storage-warning" role="alert">
            {syncError}
            <button className="button" onClick={onRetry}>
              Réessayer la sauvegarde
            </button>
            <button className="button" onClick={() => location.reload()}>
              Recharger
            </button>
          </div>
        )}
        {storageError && (
          <div className="storage-warning" role="alert">
            Le stockage du navigateur est indisponible ou plein. Tes changements
            restent ouverts ici, mais ne seront pas conservés au rechargement.
          </div>
        )}
        <main id="main-content">
          {page !== "dashboard" && <div className="page-heading">
            <div>
              <p className="page-intro">
                {page === "feedback"
                  ? "Une sortie vécue. Une piste pour grandir."
                  : page === "place"
                    ? "Donne envie, en toute transparence."
                    : page === "programs"
                      ? "De nouvelles raisons de venir."
                      : "Des retours aux prochains bons moments."}
              </p>
              <h1>{titles[page]}</h1>
              <p>
                {page === "feedback"
                  ? "Ce qu’ils ont vécu. Les goûts qui les rapprochent de toi."
                  : page === "place"
                    ? "Les bonnes informations, avant même la première visite."
                    : page === "programs"
                      ? "Fais vivre ton lieu avec des rendez-vous et des offres qui te ressemblent."
                      : "Fais évoluer les plats, le service et tout ce qui donne envie de revenir."}
              </p>
            </div>
            <div className="heading-actions">
              {page === "feedback" ? (
                <>
                  <Button icon={ArrowDownToLine} onClick={exportReviews}>
                    Exporter
                  </Button>
                  <Button
                    kind="primary"
                    icon={Plus}
                    onClick={() =>
                      open({
                        type: "action",
                        draft: {
                          title: "",
                          category: "Service",
                          date: "2026-11-15",
                          status: "À faire",
                          source: "",
                          note: "",
                        },
                      })
                    }
                  >
                    Créer une action
                  </Button>
                </>
              ) : page === "place" ? (
                <Button icon={Eye} onClick={() => open({ type: "preview" })}>
                  Voir ma fiche foodie
                </Button>
              ) : page === "programs" ? (
                <Button
                  kind="primary"
                  icon={Plus}
                  onClick={() =>
                    open({ type: "program", draft: { ...emptyProgram } })
                  }
                >
                  Créer une expérience
                </Button>
              ) : (
                <Button
                  kind="primary"
                  icon={Plus}
                  onClick={() =>
                    open({
                      type: "action",
                      draft: {
                        title: "",
                        category: "Service",
                        date: "2026-11-15",
                        status: "À faire",
                        source: "",
                        note: "",
                      },
                    })
                  }
                >
                  Nouvelle action
                </Button>
              )}
            </div>
          </div>}

          {page === "dashboard" && <Dashboard
            data={data}
            onNavigate={setPage}
            onFeedback={({ tab = "summary", period: selectedPeriod = "30", query: selectedQuery = "" } = {}) => {
              setFeedbackTab(tab); setPeriod(selectedPeriod); setQuery(selectedQuery); setFilter("all"); setSort("recent"); setPage("feedback");
            }}
            onProfile={(review) => open({ type: "profile", review })}
            onAction={(action) => open({ type: "action", draft: { ...action } })}
            onPrepareAction={prepareAction}
            onProgram={(program) => open({ type: "program", draft: { ...program } })}
            onCreateProgram={() => open({ type: "program", draft: { ...emptyProgram } })}
          />}

          {page === "feedback" && (
            <Feedback
              initialTab={feedbackTab}
              rows={periodRows}
              allReviews={reviews}
              visibleReviews={visibleReviews}
              place={data.place}
              period={period}
              setPeriod={setPeriod}
              query={query}
              setQuery={setQuery}
              filter={filter}
              setFilter={setFilter}
              sort={sort}
              setSort={setSort}
              onProfile={(review) => open({ type: "profile", review })}
              onAction={prepareAction}
              onPlan={() => setPage("actions")}
            />
          )}

          {page === "place" && (
            <div className="place-layout">
              <section className="place-overview panel">
                <div className="place-cover">
                  <img
                    src={data.place.photo || "/brand/jardin-lieu.webp"}
                    alt="Ambiance de restaurant, photographie illustrative du fonds SPAWT"
                  />
                  <span className="photo-label">
                    Lieu fictif · image générée
                  </span>
                </div>
                <div className="place-identity">
                  <Badge tone="green">
                    <Leaf size={12} />
                    Cuisine de saison
                  </Badge>
                  <h2>{data.place.name}</h2>
                  <p>{data.place.description}</p>
                  <div className="taste-tags">
                    {data.place.tastes.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </div>
                  <Button
                    icon={Pencil}
                    onClick={() =>
                      open({
                        type: "place",
                        draft: structuredClone(data.place),
                      })
                    }
                  >
                    Modifier les informations
                  </Button>
                </div>
                <div className="contact-info">
                  <h3>Pour préparer la sortie</h3>
                  <p>
                    <Store size={17} />
                    {data.place.address}
                  </p>
                  <p>
                    <MessageCircle size={17} />
                    {data.place.phone}
                  </p>
                  <p>
                    <ExternalLink size={17} />
                    {data.place.email}
                  </p>
                </div>
                <div className="venue-gallery">
                  {(data.place.gallery || []).slice(1).map((image) => (
                    <img
                      key={image}
                      src={"/brand/" + image + ".webp"}
                      alt={
                        image.includes("service")
                          ? "Service attentionné au Jardin, image générée"
                          : "Terrasse du Jardin, image générée"
                      }
                    />
                  ))}
                  <small>
                    Le Jardin est fictif. Images générées pour la démonstration.
                  </small>
                </div>
              </section>
              <div className="place-details">
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Le menu</h2>
                      <p>Les plats, les prix. Aucune mauvaise surprise.</p>
                    </div>
                    <Button
                      icon={Plus}
                      onClick={() =>
                        open({
                          type: "menu",
                          draft: {
                            name: "",
                            description: "",
                            category: "Plat",
                            price: 0,
                          },
                        })
                      }
                    >
                      Ajouter un plat
                    </Button>
                  </div>
                  <div className="menu-list">
                    {data.menu.map((item) => (
                      <article className="menu-row" key={item.id}>
                        {item.image && (
                          <img
                            className="dish-thumbnail"
                            src={"/brand/" + item.image + ".webp"}
                            alt={item.name + " · image générée"}
                          />
                        )}
                        <span className="menu-symbol">
                          <Utensils size={20} />
                        </span>
                        <div>
                          <small>{item.category}</small>
                          <h3>{item.name}</h3>
                          <p>{item.description}</p>
                        </div>
                        <strong>{money(item.price)}</strong>
                        <button
                          className="icon-button"
                          aria-label={`Modifier ${item.name}`}
                          onClick={() =>
                            open({ type: "menu", draft: { ...item } })
                          }
                        >
                          <Pencil size={16} />
                        </button>
                      </article>
                    ))}
                  </div>
                  {!data.menu.length && (
                    <Empty title="Le menu attend ses premiers plats">
                      Ajoute les plats et leurs prix pour aider les foodies à
                      choisir.
                    </Empty>
                  )}
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Les horaires</h2>
                      <p>Pour arriver au bon moment.</p>
                    </div>
                    <Button
                      icon={Pencil}
                      onClick={() =>
                        open({
                          type: "hours",
                          draft: structuredClone(data.place),
                        })
                      }
                    >
                      Modifier
                    </Button>
                  </div>
                  <div className="hours-list">
                    {data.place.hours.map((day) => (
                      <div key={day.day}>
                        <span>{day.day}</span>
                        <strong className={day.closed ? "closed" : ""}>
                          {day.closed ? "Fermé" : `${day.open} – ${day.close}`}
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {page === "programs" && (
            <>
              <div className="program-intro">
                <Sprout size={24} />
                <p>
                  <strong>
                    Un programme crée un rendez-vous. Une promo donne un petit
                    coup de pouce.
                  </strong>
                  <br />
                  Dans les deux cas, c’est l’expérience qui donne envie de
                  revenir.
                </p>
              </div>
              <div className="program-toolbar">
                <div className="tabs">
                  {[
                    ["all", "Tout"],
                    ["Programme", "Programmes"],
                    ["Promotion", "Promotions"],
                    ["archives", "Archives"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      className={programFilter === value ? "selected" : ""}
                      aria-pressed={programFilter === value}
                      onClick={() => setProgramFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="program-tools">
                  <label className="search">
                    <Search size={16} />
                    <input
                      aria-label="Rechercher une expérience"
                      placeholder="Rechercher une expérience"
                      value={programQuery}
                      onChange={(e) => setProgramQuery(e.target.value)}
                    />
                  </label>
                  <div className="view-toggle">
                    <button
                      className={programView === "list" ? "selected" : ""}
                      aria-label="Vue liste"
                      aria-pressed={programView === "list"}
                      onClick={() => {
                        setProgramView("list");
                        setSelectedDay(null);
                      }}
                    >
                      <MenuIcon size={17} />
                    </button>
                    <button
                      className={programView === "calendar" ? "selected" : ""}
                      aria-label="Vue calendrier"
                      aria-pressed={programView === "calendar"}
                      onClick={() => setProgramView("calendar")}
                    >
                      <CalendarDays size={17} />
                    </button>
                  </div>
                </div>
              </div>
              {programView === "calendar" && (
                <section className="panel calendar">
                  <div className="calendar-heading">
                    <h2>
                      {month.toLocaleDateString("fr-FR", {
                        month: "long",
                        year: "numeric",
                      })}
                    </h2>
                    <div>
                      <button
                        className="icon-button"
                        aria-label="Mois précédent"
                        onClick={() => {
                          setMonth(
                            new Date(
                              Date.UTC(
                                month.getUTCFullYear(),
                                month.getUTCMonth() - 1,
                                1,
                                12,
                              ),
                            ),
                          );
                          setSelectedDay(null);
                        }}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label="Mois suivant"
                        onClick={() => {
                          setMonth(
                            new Date(
                              Date.UTC(
                                month.getUTCFullYear(),
                                month.getUTCMonth() + 1,
                                1,
                                12,
                              ),
                            ),
                          );
                          setSelectedDay(null);
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="calendar-grid">
                    {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(
                      (d) => (
                        <span className="weekday" key={d}>
                          {d}
                        </span>
                      ),
                    )}
                    {Array.from(
                      { length: (month.getUTCDay() + 6) % 7 },
                      (_, i) => (
                        <span key={"blank" + i} />
                      ),
                    )}
                    {Array.from(
                      {
                        length: new Date(
                          Date.UTC(
                            month.getUTCFullYear(),
                            month.getUTCMonth() + 1,
                            0,
                          ),
                        ).getUTCDate(),
                      },
                      (_, i) => {
                        const date = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
                        const items = data.programs.filter(
                          (p) => p.date === date && p.status !== "Archivé",
                        );
                        return (
                          <button
                            key={date}
                            className={`calendar-day ${selectedDay === date ? "selected" : ""} ${date === DEMO_TODAY ? "today" : ""}`}
                            onClick={() =>
                              setSelectedDay(selectedDay === date ? null : date)
                            }
                            aria-label={`${dateLabel(date)}, ${items.length} expérience${items.length > 1 ? "s" : ""}`}
                          >
                            <b>{i + 1}</b>
                            {items.map((p) => (
                              <span
                                key={p.id}
                                className={
                                  p.kind === "Promotion" ? "promo" : ""
                                }
                              >
                                {p.title}
                              </span>
                            ))}
                          </button>
                        );
                      },
                    )}
                  </div>
                  {selectedDay && (
                    <button
                      className="text-link"
                      onClick={() => setSelectedDay(null)}
                    >
                      Effacer le filtre du {dateLabel(selectedDay)}{" "}
                      <X size={14} />
                    </button>
                  )}
                </section>
              )}
              <div className="program-grid">
                {shownPrograms.map((program) => (
                  <article className="program-card" key={program.id}>
                    <div className="program-photo">
                      <img
                        src={"/brand/" + program.image + ".webp"}
                        alt="Ambiance illustrative SPAWT"
                      />
                      <Badge
                        tone={
                          program.status === "Publié"
                            ? "green"
                            : program.status === "Brouillon"
                              ? "sand"
                              : "neutral"
                        }
                      >
                        {program.status === "Publié" && (
                          <span className="tiny-dot" />
                        )}
                        {program.status === "Publié"
                          ? "Publié dans la démo"
                          : program.status}
                      </Badge>
                      <span className="program-kind">
                        {program.kind === "Promotion" ? (
                          <Tag size={15} />
                        ) : (
                          <CalendarDays size={15} />
                        )}{" "}
                        {program.kind}
                      </span>
                    </div>
                    <div className="program-body">
                      <div className="program-date">
                        <CalendarDays size={14} />
                        {dateLabel(program.date)}
                        <span>·</span>
                        {program.time.replace(":", "h")}
                      </div>
                      <h2>{program.title}</h2>
                      <p>{program.description}</p>
                      <strong className="program-price">
                        {money(program.price)}
                        <small>
                          {program.kind === "Promotion"
                            ? " / offre"
                            : " / personne"}
                        </small>
                      </strong>
                      <div className="program-actions">
                        <Button
                          icon={Pencil}
                          onClick={() =>
                            open({ type: "program", draft: { ...program } })
                          }
                        >
                          Modifier
                        </Button>
                        {program.status !== "Archivé" && (
                          <button
                            className="text-link"
                            onClick={() => {
                              update(
                                "programs",
                                data.programs.map((p) =>
                                  p.id === program.id
                                    ? {
                                        ...p,
                                        status:
                                          p.status === "Publié"
                                            ? "En pause"
                                            : "Publié",
                                      }
                                    : p,
                                ),
                              );
                              notify(
                                program.status === "Publié"
                                  ? "L’expérience est en pause."
                                  : "Expérience publiée dans la démo.",
                              );
                            }}
                          >
                            {program.status === "Publié"
                              ? "Mettre en pause"
                              : "Publier"}
                            {program.status === "Publié" ? (
                              <Clock3 size={14} />
                            ) : (
                              <ArrowRight size={14} />
                            )}
                          </button>
                        )}
                        <button
                          className="icon-button"
                          aria-label={`Dupliquer ${program.title}`}
                          onClick={() => {
                            update("programs", [
                              ...data.programs,
                              {
                                ...program,
                                id: uid(),
                                title: program.title + " (copie)",
                                status: "Brouillon",
                              },
                            ]);
                            notify("Une copie a été ajoutée aux brouillons.");
                          }}
                        >
                          <Copy size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {!shownPrograms.length && (
                <Empty
                  title="Place à une nouvelle expérience"
                  action={
                    <Button
                      icon={Plus}
                      kind="primary"
                      onClick={() =>
                        open({
                          type: "program",
                          draft: {
                            ...emptyProgram,
                            ...(selectedDay ? { date: selectedDay } : {}),
                          },
                        })
                      }
                    >
                      Créer une expérience
                    </Button>
                  }
                >
                  {selectedDay
                    ? "Aucun rendez-vous ce jour-là."
                    : "Aucune expérience ne correspond à ces critères."}
                </Empty>
              )}
              <p className="bottom-note">
                Les programmes de cet espace fictif servent uniquement à la
                démonstration.
              </p>
            </>
          )}

          {page === "actions" && (
            <>
              <div className="action-overview">
                <div className="action-overview-copy">
                  <span className="next-icon">
                    <Sprout size={24} />
                  </span>
                  <div>
                    <h2>Écouter, puis faire évoluer.</h2>
                    <p>
                      {activeActions.length} action
                      {activeActions.length !== 1 ? "s" : ""} en cours ou à
                      préparer. Une seule intention : une meilleure prochaine
                      visite.
                    </p>
                  </div>
                </div>
                <span className="progress-label">
                  <CheckCheck size={17} />
                  {
                    data.actions.filter((a) => a.status === "Terminé").length
                  }{" "}
                  terminée
                  {data.actions.filter((a) => a.status === "Terminé").length > 1
                    ? "s"
                    : ""}
                </span>
              </div>
              <div className="kanban">
                {["À faire", "En cours", "Terminé"].map((status, i) => (
                  <section className="kanban-column" key={status}>
                    <div className="column-title">
                      <span className={`status-dot status-${i}`} />
                      <h2>{status}</h2>
                      <b>
                        {data.actions.filter((a) => a.status === status).length}
                      </b>
                    </div>
                    {data.actions
                      .filter((a) => a.status === status)
                      .map((action) => {
                        const author = reviews.find(
                          (r) => r.id === action.source,
                        );
                        return (
                          <article className="action-card" key={action.id}>
                            <div className="action-card-top">
                              <Badge
                                tone={
                                  action.category === "Service"
                                    ? "sand"
                                    : "green"
                                }
                              >
                                {action.category}
                              </Badge>
                              <button
                                className="icon-button"
                                aria-label={`Modifier ${action.title}`}
                                onClick={() =>
                                  open({ type: "action", draft: { ...action } })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                            </div>
                            <h3>{action.title}</h3>
                            <p>{action.note}</p>
                            {author && (
                              <button
                                className="source-review"
                                onClick={() =>
                                  open({ type: "profile", review: author })
                                }
                              >
                                <Avatar person={author} />
                                <span>
                                  Inspiré du retour de{" "}
                                  <strong>{author.name}</strong>
                                </span>
                                <ArrowRight size={13} />
                              </button>
                            )}
                            <div className="action-card-bottom">
                              <span>
                                <CalendarDays size={14} />
                                {dateLabel(action.date)}
                              </span>
                              <select
                                aria-label={`Statut de ${action.title}`}
                                value={action.status}
                                onChange={(e) => {
                                  update(
                                    "actions",
                                    data.actions.map((a) =>
                                      a.id === action.id
                                        ? { ...a, status: e.target.value }
                                        : a,
                                    ),
                                  );
                                  notify("Statut mis à jour.");
                                }}
                              >
                                {["À faire", "En cours", "Terminé"].map((s) => (
                                  <option key={s}>{s}</option>
                                ))}
                              </select>
                            </div>
                          </article>
                        );
                      })}
                    {!data.actions.some((a) => a.status === status) && (
                      <p className="column-empty">
                        {i === 2
                          ? "Les prochaines améliorations accomplies apparaîtront ici."
                          : "Aucune action ici pour le moment."}
                      </p>
                    )}
                    <button
                      className="add-action"
                      onClick={() =>
                        open({
                          type: "action",
                          draft: {
                            title: "",
                            category: "Service",
                            date: "2026-11-15",
                            status,
                            source: "",
                            note: "",
                          },
                        })
                      }
                    >
                      <Plus size={16} />
                      Ajouter une action
                    </button>
                  </section>
                ))}
              </div>
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>
            spawt pro <span>· Les bons moments se cultivent.</span>
          </span>
          <span>
            <span className="save-dot" />
            {storageError
              ? "Sauvegarde locale indisponible"
              : online
                ? syncState === "saving"
                  ? "Sauvegarde en cours…"
                  : syncState === "error"
                    ? "Sauvegarde à réessayer"
                    : "Enregistré sur les serveurs SPAWT"
                : "Changements enregistrés sur cet appareil"}
          </span>
        </footer>
      </div>
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>
            <Check size={17} />
          </span>
          {toast.message}
          <button
            className="icon-button"
            aria-label="Masquer la confirmation"
            onClick={() => setToast(null)}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {modal?.type === "profile" && (
        <Dialog
          title={`Le Palais de ${modal.review.name}`}
          subtitle="Profil et retour d’expérience · données d’exemple"
          onClose={close}
          wide
        >
          <div className="profile-dialog">
            <section className="profile-summary">
              <Avatar person={modal.review} large />
              <Reputation person={modal.review} />
              <div className="profile-credentials">
                <h4>Ses spécialités</h4>
                <div className="specialties">
                  {modal.review.specialties?.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="person-badges">
                  {modal.review.badges?.map((b) => (
                    <span key={b}>
                      <ShieldCheck size={14} />
                      {b}
                    </span>
                  ))}
                </div>
              </div>
              <h3>{modal.review.name}</h3>
              <p>{modal.review.palais}</p>
              <Badge
                tone={
                  affinity(modal.review, data.place.tastes).strong
                    ? "green"
                    : "sand"
                }
              >
                {affinity(modal.review, data.place.tastes).label}
              </Badge>
              <div className="profile-tastes">
                <h4>Ses goûts & occasions</h4>
                <div className="taste-tags">
                  {modal.review.tastes.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </div>
              <p className="affinity-explanation">
                {affinity(modal.review, data.place.tastes).matching.length} goût
                {affinity(modal.review, data.place.tastes).matching.length > 1
                  ? "s"
                  : ""}{" "}
                en commun avec les goûts associés à ton lieu.
              </p>
              <div className="visit-count">
                <strong>{modal.review.visits}</strong>
                <span>
                  visite{modal.review.visits > 1 ? "s" : ""} déclarée
                  {modal.review.visits > 1 ? "s" : ""}
                  <small>Exemple, présence non vérifiée</small>
                </span>
              </div>
            </section>
            <div className="profile-review">
              <div className="section-line">
                <h3>Son expérience au Jardin</h3>
                <time>{dateLabel(modal.review.date)}</time>
              </div>
              <div className="detail-scores">
                {["cuisine", "cadre", "service"].map((key) => (
                  <div key={key}>
                    <span>{key}</span>
                    <strong>
                      {modal.review[key]}
                      <small>/5</small>
                    </strong>
                    <Stars value={modal.review[key]} />
                  </div>
                ))}
              </div>
              <blockquote>{modal.review.comment}</blockquote>
              {modal.review.detail && <p>{modal.review.detail}</p>}
              <div className="review-bottom">
                <Badge>{modal.review.theme}</Badge>
                {modal.review.detailed && (
                  <span className="quality">
                    <CheckCheck size={14} />
                    Retour détaillé
                  </span>
                )}
              </div>
              <div className="reply-box">
                <h4>
                  {data.replies[modal.review.id]
                    ? "Ta réponse"
                    : "Prolonger l’échange"}
                </h4>
                <p className="subtle">
                  La réponse appartient à cet espace privé de démonstration.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const reply = new FormData(e.currentTarget)
                      .get("reply")
                      .trim();
                    if (!reply) return;
                    update("replies", {
                      ...data.replies,
                      [modal.review.id]: reply,
                    });
                    notify("Réponse enregistrée dans la démo.");
                  }}
                >
                  <label className="sr-only" htmlFor="reply">
                    Ta réponse à {modal.review.name}
                  </label>
                  <textarea
                    id="reply"
                    name="reply"
                    required
                    maxLength={1500}
                    defaultValue={data.replies[modal.review.id] || ""}
                    placeholder={`Merci ${modal.review.name}, ton retour nous aide à…`}
                    rows={3}
                  />
                  <Button type="submit" icon={MessageCircle}>
                    {data.replies[modal.review.id]
                      ? "Mettre à jour ma réponse"
                      : "Enregistrer ma réponse"}
                  </Button>
                </form>
              </div>
              <Button
                kind="primary"
                icon={Sprout}
                onClick={() => prepareAction(modal.review)}
              >
                Préparer une amélioration
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {modal?.type === "affinity" && (
        <Dialog
          title="L’affinité et la qualité du retour"
          subtitle="Deux repères qui se complètent."
          onClose={close}
        >
          <div className="dialog-content explainer">
            <Sprout size={30} />
            <h3>L’affinité rapproche les goûts</h3>
            <p>
              Dans ce prototype, deux goûts en commun avec ton lieu donnent une
              « affinité forte ». Un seul ouvre une affinité à découvrir. Tu
              peux modifier les goûts associés à ton lieu dans Ma fiche.
            </p>
            <MessageCircle size={28} />
            <h3>Le détail aide à comprendre</h3>
            <p>
              La mention « Retour détaillé » signale les exemples de retours qui
              décrivent une expérience concrète et une piste d’amélioration.
              Elle est renseignée dans les données d’exemple, sans calcul
              automatique de qualité.
            </p>
            <p>
              Une faible note peut porter un retour très utile : l’affinité ne
              filtre jamais les critiques par défaut.
            </p>
            <Button kind="primary" onClick={close}>
              C’est compris
            </Button>
          </div>
        </Dialog>
      )}
      {modal?.type === "notifications" && (
        <Dialog
          title="Du nouveau au Jardin"
          subtitle="Notifications de démonstration"
          onClose={close}
        >
          <div className="dialog-content notifications">
            <button
              onClick={() => {
                setPage("feedback");
                open({ type: "profile", review: reviews[0] });
              }}
            >
              <MessageCircle />
              <div>
                <strong>Sara a partagé son expérience</strong>
                <p>Un brunch apprécié, une piste pour le service.</p>
                <small>2 novembre · Exemple</small>
              </div>
              <ChevronRight size={17} />
            </button>
            <button
              onClick={() => {
                close();
                setPage("actions");
              }}
            >
              <CalendarDays />
              <div>
                <strong>Le prochain brunch se prépare</strong>
                <p>Retrouve tes actions avant le 8 novembre.</p>
                <small>Plan d’amélioration</small>
              </div>
              <ChevronRight size={17} />
            </button>
          </div>
        </Dialog>
      )}
      {modal?.type === "demo" && (
        <Dialog title="Ton espace de démonstration" onClose={close}>
          <div className="dialog-content explainer">
            <Badge tone="sand">Prototype interactif</Badge>
            <p>
              Le Jardin, les profils, les retours, les tarifs et les rendez-vous
              sont fictifs. La date de référence est le 4 novembre 2026.
            </p>
            <p>
              Tu peux modifier la fiche et le menu, créer des programmes et
              promos, explorer les Palais, répondre aux retours et préparer des
              améliorations. Les données de démonstration sont enregistrées dans
              ton espace privé.
            </p>
            <p>
              Cet espace privé est connecté à ton compte SPAWT. Les publications
              de démonstration ne sont pas diffusées à l’application foodie.
            </p>
            <h3>Repartir des exemples</h3>
            <p>
              Cette action remplace les changements de cette démo par les
              exemples initiaux.
            </p>
            <Button
              kind="danger"
              icon={Copy}
              onClick={() => {
                setData(structuredClone(seed));
                close();
                notify("Les données d’exemple ont été réinitialisées.");
              }}
            >
              Réinitialiser la démo
            </Button>
          </div>
        </Dialog>
      )}
      {modal?.type === "preview" && (
        <Dialog
          title="Ta fiche, côté foodie"
          subtitle="Aperçu local · aucune publication réelle"
          onClose={close}
        >
          <div className="preview-place">
            <img
              src={data.place.photo || "/brand/jardin-lieu.webp"}
              alt="Ambiance illustrative"
            />
            <div className="dialog-content">
              <Badge tone="green">{data.place.category}</Badge>
              <h2>{data.place.name}</h2>
              <p>{data.place.description}</p>
              <h3>Le menu</h3>
              {data.menu.map((m) => (
                <div className="preview-menu" key={m.id}>
                  <span>{m.name}</span>
                  <strong>{money(m.price)}</strong>
                </div>
              ))}
              <h3>Les infos utiles</h3>
              <p>
                {data.place.address}
                <br />
                {data.place.phone}
                <br />
                {data.place.email}
              </p>
              {data.place.hours.map((d) => (
                <div className="preview-menu" key={d.day}>
                  <span>{d.day}</span>
                  <strong>
                    {d.closed ? "Fermé" : `${d.open} – ${d.close}`}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </Dialog>
      )}
      {["place", "hours"].includes(modal?.type) && (
        <Dialog
          title={
            modal.type === "hours"
              ? "Les horaires du Jardin"
              : "Les informations de ton lieu"
          }
          subtitle={
            online
              ? "Sauvegarde dans ton espace privé"
              : "Modifications locales dans cette démo"
          }
          onClose={close}
        >
          <form className="dialog-form" onSubmit={savePlace}>
            {modal.type === "place" ? (
              <>
                <Field label="Nom de l’établissement">
                  <input
                    required
                    maxLength={80}
                    value={modal.draft.name}
                    onChange={(e) => draftField("name", e.target.value)}
                  />
                </Field>
                <Field label="Une phrase pour ton lieu">
                  <input
                    required
                    maxLength={100}
                    value={modal.draft.category}
                    onChange={(e) => draftField("category", e.target.value)}
                  />
                </Field>
                <Field label="Description">
                  <textarea
                    required
                    rows={3}
                    maxLength={800}
                    value={modal.draft.description}
                    onChange={(e) => draftField("description", e.target.value)}
                  />
                </Field>
                <Field label="Adresse">
                  <input
                    required
                    value={modal.draft.address}
                    onChange={(e) => draftField("address", e.target.value)}
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Téléphone">
                    <input
                      required
                      type="tel"
                      value={modal.draft.phone}
                      onChange={(e) => draftField("phone", e.target.value)}
                    />
                  </Field>
                  <Field label="Contact email">
                    <input
                      required
                      type="email"
                      value={modal.draft.email}
                      onChange={(e) => draftField("email", e.target.value)}
                    />
                  </Field>
                </div>
                <fieldset className="taste-field">
                  <legend>Les goûts associés à ton lieu</legend>
                  <small>
                    Ils servent à illustrer l’affinité avec les spawters.
                  </small>
                  <div>
                    {[
                      "Brunch",
                      "Terrasse",
                      "Cuisine locale",
                      "Cadre calme",
                      "Sorties duo",
                      "Découverte",
                      "Street food",
                      "Sorties entre amis",
                    ].map((t) => (
                      <label key={t}>
                        <input
                          type="checkbox"
                          checked={modal.draft.tastes.includes(t)}
                          onChange={(e) =>
                            draftField(
                              "tastes",
                              e.target.checked
                                ? [...modal.draft.tastes, t]
                                : modal.draft.tastes.filter((x) => x !== t),
                            )
                          }
                        />
                        {t}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field
                  label="Photo de couverture"
                  hint="JPG, PNG ou WebP · 2 Mo maximum"
                >
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={uploadPhoto}
                  />
                </Field>
              </>
            ) : (
              <div className="hours-editor">
                {modal.draft.hours.map((day, index) => (
                  <div key={day.day}>
                    <strong>{day.day}</strong>
                    <label>
                      <input
                        type="checkbox"
                        checked={day.closed}
                        onChange={(e) =>
                          draftField(
                            "hours",
                            modal.draft.hours.map((d, i) =>
                              i === index
                                ? { ...d, closed: e.target.checked }
                                : d,
                            ),
                          )
                        }
                      />
                      Fermé
                    </label>
                    <input
                      aria-label={`Ouverture ${day.day}`}
                      type="time"
                      required
                      disabled={day.closed}
                      value={day.open}
                      onChange={(e) =>
                        draftField(
                          "hours",
                          modal.draft.hours.map((d, i) =>
                            i === index ? { ...d, open: e.target.value } : d,
                          ),
                        )
                      }
                    />
                    <span>à</span>
                    <input
                      aria-label={`Fermeture ${day.day}`}
                      type="time"
                      required
                      disabled={day.closed}
                      value={day.close}
                      onChange={(e) =>
                        draftField(
                          "hours",
                          modal.draft.hours.map((d, i) =>
                            i === index ? { ...d, close: e.target.value } : d,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <Button type="button" onClick={close}>
                Annuler
              </Button>
              <Button type="submit" kind="primary" icon={Check}>
                Enregistrer
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {modal?.type === "menu" && (
        <Dialog
          title={
            modal.draft.id ? "Modifier ce plat" : "Un nouveau plat au menu"
          }
          onClose={close}
        >
          <form className="dialog-form" onSubmit={saveMenu}>
            <Field label="Nom du plat">
              <input
                required
                maxLength={100}
                value={modal.draft.name}
                onChange={(e) => draftField("name", e.target.value)}
              />
            </Field>
            <div className="form-grid">
              <Field label="Catégorie">
                <select
                  value={modal.draft.category}
                  onChange={(e) => draftField("category", e.target.value)}
                >
                  {["Entrée", "Plat", "Dessert", "Boisson"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Prix en FCFA">
                <input
                  type="number"
                  required
                  min="0"
                  step="100"
                  value={modal.draft.price}
                  onChange={(e) => draftField("price", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Ce qu’il y a dans l’assiette">
              <textarea
                rows={3}
                value={modal.draft.description}
                onChange={(e) => draftField("description", e.target.value)}
              />
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              {modal.draft.id && (
                <Button
                  kind="danger"
                  type="button"
                  icon={Trash2}
                  onClick={() => {
                    update(
                      "menu",
                      data.menu.filter((m) => m.id !== modal.draft.id),
                    );
                    close();
                    notify("Le plat a été retiré du menu de démonstration.");
                  }}
                >
                  Retirer
                </Button>
              )}
              <Button type="button" onClick={close}>
                Annuler
              </Button>
              <Button kind="primary" type="submit" icon={Check}>
                Enregistrer le plat
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {modal?.type === "program" && (
        <Dialog
          title={
            modal.draft.id
              ? "Faire évoluer cette expérience"
              : "Créer une expérience"
          }
          subtitle="Un programme, une promotion, une raison de revenir."
          onClose={close}
        >
          <form className="dialog-form" onSubmit={saveProgram}>
            <Field label="Type d’expérience">
              <select
                value={modal.draft.kind}
                onChange={(e) => draftField("kind", e.target.value)}
              >
                <option>Programme</option>
                <option>Promotion</option>
              </select>
            </Field>
            <Field label="Nom de l’expérience">
              <input
                required
                placeholder="Ex. Le brunch du dimanche"
                maxLength={100}
                value={modal.draft.title}
                onChange={(e) => draftField("title", e.target.value)}
              />
            </Field>
            <Field label="La promesse de ce moment">
              <textarea
                required
                rows={3}
                maxLength={600}
                value={modal.draft.description}
                onChange={(e) => draftField("description", e.target.value)}
              />
            </Field>
            <div className="form-grid">
              <Field label="Date">
                <input
                  type="date"
                  min={DEMO_TODAY}
                  required
                  value={modal.draft.date}
                  onChange={(e) => draftField("date", e.target.value)}
                />
              </Field>
              <Field label="Heure">
                <input
                  type="time"
                  required
                  value={modal.draft.time}
                  onChange={(e) => draftField("time", e.target.value)}
                />
              </Field>
            </div>
            <div className="form-grid">
              <Field label="Tarif en FCFA">
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  value={modal.draft.price}
                  onChange={(e) => draftField("price", e.target.value)}
                />
              </Field>
              <Field label="Statut dans la démo">
                <select
                  value={modal.draft.status}
                  onChange={(e) => draftField("status", e.target.value)}
                >
                  {["Brouillon", "Publié", "En pause", "Archivé"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Ambiance illustrative">
              <select
                value={modal.draft.image}
                onChange={(e) => draftField("image", e.target.value)}
              >
                <option value="jardin-lieu">La salle du Jardin</option>
                <option value="jardin-terrasse">La terrasse</option>
                <option value="jardin-service">Un moment ensemble</option>
                <option value="jardin-poisson">À partager</option>
              </select>
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <Button type="button" onClick={close}>
                Annuler
              </Button>
              <Button kind="primary" type="submit" icon={Check}>
                {modal.draft.status === "Publié"
                  ? "Publier dans la démo"
                  : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
      {modal?.type === "action" && (
        <Dialog
          title={
            modal.draft.id
              ? "Faire évoluer cette action"
              : "Préparer une amélioration"
          }
          subtitle="Un petit changement, une meilleure prochaine visite."
          onClose={close}
        >
          <form className="dialog-form" onSubmit={saveAction}>
            {modal.draft.source && (
              <div className="source-banner">
                <MessageCircle size={18} />À partir du retour de{" "}
                {reviews.find((r) => r.id === modal.draft.source)?.name}
              </div>
            )}
            <Field label="L’amélioration à préparer">
              <input
                required
                maxLength={120}
                value={modal.draft.title}
                onChange={(e) => draftField("title", e.target.value)}
              />
            </Field>
            <div className="form-grid">
              <Field label="Ce qui évolue">
                <select
                  value={modal.draft.category}
                  onChange={(e) => draftField("category", e.target.value)}
                >
                  {[
                    "Cuisine",
                    "Cadre",
                    "Service",
                    "Programme",
                    "Promotion",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Pour quand ?">
                <input
                  type="date"
                  required
                  value={modal.draft.date}
                  onChange={(e) => draftField("date", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Les prochaines étapes">
              <textarea
                rows={4}
                maxLength={1200}
                value={modal.draft.note}
                onChange={(e) => draftField("note", e.target.value)}
              />
            </Field>
            <Field label="Avancement">
              <select
                value={modal.draft.status}
                onChange={(e) => draftField("status", e.target.value)}
              >
                {["À faire", "En cours", "Terminé"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <Button type="button" onClick={close}>
                Annuler
              </Button>
              <Button type="submit" kind="primary" icon={Check}>
                Enregistrer l’action
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
