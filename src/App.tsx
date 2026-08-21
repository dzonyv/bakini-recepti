import { useState, useEffect } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Screen = "home" | "recipes" | "add" | "search" | "profile" | "detail" | "pantry";

interface Recipe {
  id: number;
  title: string;
  category: string;
  time: string;
  servings: number;
  image: string;
  ingredients: string[];
  steps: string[];
  favorite: boolean;
  difficulty: "Lako" | "Srednje" | "Teško";
}

// ─── Data ─────────────────────────────────────────────────────────────────────

const INITIAL_RECIPES: Recipe[] = [
  {
    id: 1,
    title: "Pasulj sa suvim mesom",
    category: "Glavno jelo",
    time: "90 min",
    servings: 6,
    difficulty: "Srednje",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&h=400&fit=crop&auto=format",
    favorite: true,
    ingredients: ["beli pasulj", "suvo meso", "ulje", "luk", "beli luk", "aleva paprika", "so", "biber", "lovorov list"],
    steps: ["Pasulj potopiti u vodu dan unapred.", "Skuvati pasulj u slanoj vodi dok ne omekša.", "Na ulju propržiti luk i beli luk.", "Dodati seckano suvo meso i propržiti.", "Pomešati sa pasuljem i začiniti.", "Kuvati još 20 minuta na tihoj vatri."],
  },
  {
    id: 2,
    title: "Gibanica sa sirom",
    category: "Pecivo",
    time: "60 min",
    servings: 8,
    difficulty: "Lako",
    image: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=600&h=400&fit=crop&auto=format",
    favorite: true,
    ingredients: ["kore za pitu", "beli sir", "jaja", "kisela pavlaka", "ulje", "so"],
    steps: ["Zagrejati rernu na 200°C.", "Pomešati sir, jaja, pavlaku i so.", "Kore poprskati uljem i slagati ih u tepsiju.", "Između slojeva staviti fil od sira.", "Peći 40 minuta dok ne porumeni."],
  },
  {
    id: 3,
    title: "Čorba od povrća",
    category: "Supe i čorbe",
    time: "45 min",
    servings: 4,
    difficulty: "Lako",
    image: "https://images.unsplash.com/photo-1547592180-85f173990554?w=600&h=400&fit=crop&auto=format",
    favorite: false,
    ingredients: ["šargarepa", "krompir", "celer", "luk", "grašak", "so", "biber", "peršun", "ulje"],
    steps: ["Iseckati svo povrće na kockice.", "Propržiti luk na ulju.", "Dodati povrće i zaliti vodom.", "Kuvati 30 minuta.", "Začiniti i dodati sveži peršun pre služenja."],
  },
  {
    id: 4,
    title: "Kolač od jabuka",
    category: "Deserti",
    time: "75 min",
    servings: 10,
    difficulty: "Srednje",
    image: "https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=600&h=400&fit=crop&auto=format",
    favorite: true,
    ingredients: ["jabuke", "jaja", "šećer", "brašno", "ulje", "prašak za pecivo", "cimet", "vanilin šećer"],
    steps: ["Oljuštiti i iseckati jabuke.", "Pomešati jaja i šećer dok ne postane pena.", "Dodati ulje, brašno i prašak za pecivo.", "Dodati jabuke i cimet.", "Peći na 180°C 50-55 minuta."],
  },
  {
    id: 5,
    title: "Punjene paprike",
    category: "Glavno jelo",
    time: "120 min",
    servings: 5,
    difficulty: "Srednje",
    image: "https://images.unsplash.com/photo-1606923829579-0cb981a83e2e?w=600&h=400&fit=crop&auto=format",
    favorite: false,
    ingredients: ["paprike", "mleveno meso", "pirinač", "paradajz", "luk", "so", "biber", "aleva paprika", "kisela pavlaka"],
    steps: ["Oprati i očistiti paprike.", "Propržiti luk i meso.", "Dodati pirinač, začine i paradajz.", "Napuniti paprike i staviti u šerpu.", "Kuvati 90 minuta na tihoj vatri.", "Servirati sa pavlakom."],
  },
  {
    id: 6,
    title: "Supa od piletine",
    category: "Supe i čorbe",
    time: "60 min",
    servings: 4,
    difficulty: "Lako",
    image: "https://images.unsplash.com/photo-1603105037880-880cd4edfb0d?w=600&h=400&fit=crop&auto=format",
    favorite: false,
    ingredients: ["pile", "šargarepa", "koren peršuna", "luk", "so", "biber", "rezanci", "peršun"],
    steps: ["Pile oprati i staviti u hladnu vodu.", "Dodati povrće i začine.", "Kuvati 45 minuta na tihoj vatri.", "Izvaditi pile, odvojiti meso.", "Dodati rezance i kuvati još 10 minuta."],
  },
];

// All unique ingredients across all recipes for the pantry
const ALL_PANTRY_INGREDIENTS = [
  "beli pasulj", "suvo meso", "ulje", "luk", "beli luk", "aleva paprika", "so", "biber",
  "lovorov list", "kore za pitu", "beli sir", "jaja", "kisela pavlaka", "šargarepa",
  "krompir", "celer", "grašak", "peršun", "jabuke", "šećer", "brašno", "prašak za pecivo",
  "cimet", "vanilin šećer", "paprike", "mleveno meso", "pirinač", "paradajz", "pile",
  "koren peršuna", "rezanci", "celer", "puter", "mleko", "pavlaka", "beli luk",
];

const UNIQUE_PANTRY_INGREDIENTS = [...new Set(ALL_PANTRY_INGREDIENTS)].sort((a, b) => a.localeCompare(b, "sr"));

const CATEGORIES = ["Sve", "Glavno jelo", "Supe i čorbe", "Pecivo", "Deserti", "Salate", "Doručak"];

// ─── Icons ─────────────────────────────────────────────────────────────────────

function IconHome({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.75L12 3l9 6.75V21a1 1 0 01-1 1H4a1 1 0 01-1-1V9.75z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 22V12h6v10" />
    </svg>
  );
}

function IconBook({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.966 8.966 0 00-6 2.292m0-14.25v14.25" />
    </svg>
  );
}

function IconPlus({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M12 8v8M8 12h8" />
    </svg>
  );
}

function IconSearch({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="11" cy="11" r="7" />
      <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function IconUser({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <circle cx="12" cy="8" r="4" />
      <path strokeLinecap="round" d="M4 20c0-4 3.582-7 8-7s8 3 8 7" />
    </svg>
  );
}

function IconPantry({ active }: { active?: boolean }) {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke={active ? "#E88D67" : "#6B6B6B"} strokeWidth={active ? 2.2 : 1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20 7H4a1 1 0 00-1 1v11a1 1 0 001 1h16a1 1 0 001-1V8a1 1 0 00-1-1z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
      <path strokeLinecap="round" d="M9 12h6M9 16h4" />
    </svg>
  );
}

function IconHeart({ filled }: { filled?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "#E88D67" : "none"} stroke={filled ? "#E88D67" : "#6B6B6B"} strokeWidth="2">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  );
}

function IconMic() {
  return (
    <svg width="28" height="28" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth="2">
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path strokeLinecap="round" d="M5 10a7 7 0 0014 0M12 19v3M9 22h6" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="#6B6B6B" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M12 7v5l3 3" />
    </svg>
  );
}

function IconChevronLeft() {
  return (
    <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="#2D2D2D" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}

function IconChef() {
  return (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="#E88D67" strokeWidth="1.8">
      <path strokeLinecap="round" d="M12 2a4 4 0 014 4c1.657 0 3 1.343 3 3s-1.343 3-3 3H8a3 3 0 010-6 4 4 0 014-4z" />
      <rect x="8" y="12" width="8" height="8" rx="2" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="#6B6B6B" strokeWidth="1.8">
      <circle cx="12" cy="12" r="3" />
      <path strokeLinecap="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="#6B6B6B" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  );
}

function IconDot() {
  return <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: "#E88D67", flexShrink: 0, marginTop: 7 }} />;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function DifficultyBadge({ level }: { level: string }) {
  const colors: Record<string, string> = { "Lako": "#7CB342", "Srednje": "#F9A825", "Teško": "#E88D67" };
  return (
    <span style={{
      background: colors[level] + "22", color: colors[level],
      fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 20,
    }}>{level}</span>
  );
}

// ─── Recipe Card ──────────────────────────────────────────────────────────────

function RecipeCard({ recipe, onClick, onToggleFav }: { recipe: Recipe; onClick: () => void; onToggleFav: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: "#fff", borderRadius: 16, overflow: "hidden",
        border: "1px solid #E5E0D8", cursor: "pointer",
        transition: "transform 0.18s ease, box-shadow 0.18s ease",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(-3px)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 24px rgba(0,0,0,0.1)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)"; }}
    >
      <div style={{ position: "relative" }}>
        <img src={recipe.image} alt={recipe.title} style={{ width: "100%", height: 180, objectFit: "cover", display: "block", background: "#F5EDE3" }} />
        <button
          onClick={e => { e.stopPropagation(); onToggleFav(); }}
          style={{
            position: "absolute", top: 10, right: 10,
            background: "rgba(255,255,255,0.92)", border: "none", borderRadius: "50%",
            width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", backdropFilter: "blur(4px)", boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
          }}
          aria-label={recipe.favorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
        >
          <IconHeart filled={recipe.favorite} />
        </button>
        <span style={{
          position: "absolute", top: 10, left: 10, background: "rgba(255,255,255,0.92)",
          fontSize: 12, fontWeight: 700, color: "#5B8C85", padding: "3px 10px", borderRadius: 20,
        }}>{recipe.category}</span>
      </div>
      <div style={{ padding: "14px 16px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#2D2D2D", lineHeight: 1.3, flex: 1, paddingRight: 8 }}>{recipe.title}</h3>
          <DifficultyBadge level={recipe.difficulty} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <IconClock />
          <span style={{ fontSize: 14, color: "#6B6B6B", fontWeight: 600 }}>{recipe.time}</span>
          <span style={{ fontSize: 14, color: "#E5E0D8", marginLeft: 4 }}>•</span>
          <span style={{ fontSize: 14, color: "#6B6B6B", fontWeight: 600 }}>{recipe.servings} por.</span>
        </div>
      </div>
    </div>
  );
}

// ─── Bottom Nav ───────────────────────────────────────────────────────────────

function BottomNav({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const items: { id: Screen; label: string; icon: (a: boolean) => JSX.Element }[] = [
    { id: "home", label: "Početna", icon: (a) => <IconHome active={a} /> },
    { id: "recipes", label: "Recepti", icon: (a) => <IconBook active={a} /> },
    { id: "add", label: "Dodaj", icon: (a) => <IconPlus active={a} /> },
    { id: "pantry", label: "Ostava", icon: (a) => <IconPantry active={a} /> },
    { id: "profile", label: "Profil", icon: (a) => <IconUser active={a} /> },
  ];

  return (
    <nav style={{
      position: "fixed", bottom: 0, left: 0, right: 0,
      background: "#fff", borderTop: "1px solid #E5E0D8",
      display: "flex", padding: "8px 0 16px",
      zIndex: 100, boxShadow: "0 -4px 20px rgba(0,0,0,0.06)",
    }}>
      {items.map(item => (
        <button
          key={item.id}
          onClick={() => setScreen(item.id)}
          style={{
            flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
            gap: 4, background: "none", border: "none", cursor: "pointer",
            padding: "6px 0", minHeight: 44,
          }}
          aria-label={item.label}
          aria-current={screen === item.id ? "page" : undefined}
        >
          {item.id === "add" ? (
            <div style={{
              width: 48, height: 48, borderRadius: "50%",
              background: "#E88D67", display: "flex", alignItems: "center",
              justifyContent: "center", marginTop: -20,
              boxShadow: "0 4px 16px rgba(232,141,103,0.45)",
            }}>
              <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth="2.4">
                <path strokeLinecap="round" d="M12 5v14M5 12h14" />
              </svg>
            </div>
          ) : item.icon(screen === item.id)}
          <span style={{
            fontSize: 11, fontWeight: screen === item.id ? 700 : 600,
            color: screen === item.id ? "#E88D67" : "#6B6B6B",
          }}>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

// ─── Top Nav (desktop) ────────────────────────────────────────────────────────

function TopNav({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const items: { id: Screen; label: string }[] = [
    { id: "home", label: "Početna" },
    { id: "recipes", label: "Moji recepti" },
    { id: "add", label: "Dodaj recept" },
    { id: "pantry", label: "Ostava" },
    { id: "profile", label: "Profil" },
  ];

  return (
    <nav style={{
      background: "#fff", borderBottom: "1px solid #E5E0D8",
      padding: "0 40px", display: "flex", alignItems: "center",
      gap: 8, height: 64, position: "sticky", top: 0, zIndex: 100,
      boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginRight: 32 }}>
        <IconChef />
        <span style={{ fontFamily: "'Lora', serif", fontSize: 22, fontWeight: 700, color: "#2D2D2D" }}>BakiniRecepti</span>
      </div>
      <div style={{ display: "flex", gap: 2, flex: 1 }}>
        {items.map(item => (
          <button
            key={item.id}
            onClick={() => setScreen(item.id)}
            style={{
              background: screen === item.id ? "#FDF4EF" : "none",
              border: "none", cursor: "pointer", padding: "8px 18px", borderRadius: 8,
              fontSize: 15, fontWeight: screen === item.id ? 700 : 600,
              color: screen === item.id ? "#E88D67" : "#6B6B6B",
              transition: "all 0.15s ease",
            }}
            onMouseEnter={e => { if (screen !== item.id) (e.currentTarget as HTMLElement).style.color = "#2D2D2D"; }}
            onMouseLeave={e => { if (screen !== item.id) (e.currentTarget as HTMLElement).style.color = "#6B6B6B"; }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button
        style={{
          background: "#E88D67", color: "#fff", border: "none", borderRadius: 10,
          padding: "9px 20px", fontSize: 14, fontWeight: 700, cursor: "pointer",
          fontFamily: "Nunito, sans-serif", transition: "background 0.15s ease",
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#D47A56"; }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#E88D67"; }}
        onClick={() => setScreen("add")}
      >
        + Novi recept
      </button>
    </nav>
  );
}

// ─── Home Screen ──────────────────────────────────────────────────────────────

function HomeScreen({ recipes, setScreen, setDetailId, toggleFav }: {
  recipes: Recipe[];
  setScreen: (s: Screen) => void;
  setDetailId: (id: number) => void;
  toggleFav: (id: number) => void;
}) {
  const favorites = recipes.filter(r => r.favorite);
  const recent = recipes.slice(0, 4);

  return (
    <div style={{ padding: "24px 0 32px" }}>
      <div style={{ padding: "0 24px 28px" }}>
        <p style={{ margin: "0 0 4px", fontSize: 15, color: "#6B6B6B", fontWeight: 600 }}>Dobro jutro 👋</p>
        <h1 style={{ margin: "0 0 6px", fontFamily: "'Lora', serif", fontSize: 30, fontWeight: 700, color: "#2D2D2D", lineHeight: 1.25 }}>
          Šta kuvamo danas?
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: "#6B6B6B" }}>Imate {recipes.length} sačuvanih recepata</p>
      </div>

      {/* Banner */}
      <div style={{ padding: "0 24px 28px" }}>
        <div style={{
          background: "linear-gradient(135deg, #E88D67 0%, #D47A56 100%)",
          borderRadius: 18, padding: "22px 24px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          boxShadow: "0 8px 24px rgba(232,141,103,0.35)",
        }}>
          <div>
            <p style={{ margin: "0 0 4px", color: "rgba(255,255,255,0.85)", fontSize: 14, fontWeight: 600 }}>Brzo dodajte novi recept</p>
            <h2 style={{ margin: "0 0 14px", color: "#fff", fontSize: 20, fontWeight: 800, fontFamily: "'Lora', serif" }}>Glasom ili tipkanjem</h2>
            <button
              onClick={() => setScreen("add")}
              style={{
                background: "#fff", color: "#E88D67", border: "none",
                borderRadius: 10, padding: "10px 20px", fontSize: 14,
                fontWeight: 800, cursor: "pointer", fontFamily: "Nunito, sans-serif",
              }}
            >
              Dodaj recept →
            </button>
          </div>
          <div style={{
            width: 72, height: 72, background: "rgba(255,255,255,0.2)",
            borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ fontSize: 36 }}>🍳</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ padding: "0 24px 28px", display: "flex", gap: 12 }}>
        {[
          { label: "Ukupno", value: recipes.length, emoji: "📖" },
          { label: "Omiljeni", value: favorites.length, emoji: "❤️" },
          { label: "Ovaj mesec", value: 3, emoji: "✨" },
        ].map(stat => (
          <div key={stat.label} style={{
            flex: 1, background: "#fff", borderRadius: 14, padding: "14px 12px",
            border: "1px solid #E5E0D8", textAlign: "center",
          }}>
            <div style={{ fontSize: 22 }}>{stat.emoji}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#2D2D2D", lineHeight: 1.2 }}>{stat.value}</div>
            <div style={{ fontSize: 12, color: "#6B6B6B", fontWeight: 600, marginTop: 2 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Pantry shortcut */}
      <div style={{ padding: "0 24px 28px" }}>
        <button
          onClick={() => setScreen("pantry")}
          style={{
            width: "100%", background: "#fff", border: "1.5px solid #5B8C85",
            borderRadius: 14, padding: "14px 18px", cursor: "pointer",
            display: "flex", alignItems: "center", gap: 14, fontFamily: "Nunito, sans-serif",
            textAlign: "left",
          }}
        >
          <div style={{
            width: 44, height: 44, borderRadius: 12, background: "#EEF5F4",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ fontSize: 22 }}>🧺</span>
          </div>
          <div>
            <p style={{ margin: "0 0 2px", fontSize: 15, fontWeight: 700, color: "#2D2D2D" }}>Šta ima u ostavi?</p>
            <p style={{ margin: 0, fontSize: 13, color: "#6B6B6B" }}>Označite sastojke i dobijte predloge jela</p>
          </div>
          <span style={{ marginLeft: "auto", fontSize: 20, color: "#5B8C85" }}>›</span>
        </button>
      </div>

      {/* Favorites */}
      {favorites.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 24px 14px" }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#2D2D2D" }}>❤️ Omiljeni</h2>
            <button onClick={() => setScreen("recipes")} style={{ background: "none", border: "none", color: "#E88D67", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Vidi sve</button>
          </div>
          <div style={{ display: "flex", gap: 16, padding: "0 24px", overflowX: "auto", paddingBottom: 4 }}>
            {favorites.map(r => (
              <div key={r.id} onClick={() => { setDetailId(r.id); setScreen("detail"); }} style={{
                minWidth: 200, background: "#fff", borderRadius: 14,
                border: "1px solid #E5E0D8", overflow: "hidden", cursor: "pointer",
                flexShrink: 0, boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              }}>
                <img src={r.image} alt={r.title} style={{ width: "100%", height: 120, objectFit: "cover", background: "#F5EDE3" }} />
                <div style={{ padding: "10px 12px" }}>
                  <p style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: "#2D2D2D" }}>{r.title}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <IconClock /><span style={{ fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>{r.time}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 24px 14px" }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#2D2D2D" }}>🕐 Nedavno dodati</h2>
          <button onClick={() => setScreen("recipes")} style={{ background: "none", border: "none", color: "#E88D67", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Vidi sve</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: "0 24px" }}>
          {recent.map(r => (
            <RecipeCard key={r.id} recipe={r}
              onClick={() => { setDetailId(r.id); setScreen("detail"); }}
              onToggleFav={() => toggleFav(r.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Recipe List Screen ───────────────────────────────────────────────────────

function RecipesScreen({ recipes, setScreen, setDetailId, toggleFav }: {
  recipes: Recipe[];
  setScreen: (s: Screen) => void;
  setDetailId: (id: number) => void;
  toggleFav: (id: number) => void;
}) {
  const [activeCategory, setActiveCategory] = useState("Sve");
  const [view, setView] = useState<"grid" | "list">("grid");

  const filtered = activeCategory === "Sve" ? recipes : recipes.filter(r => r.category === activeCategory);

  return (
    <div style={{ padding: "24px 0 32px" }}>
      <div style={{ padding: "0 24px 20px" }}>
        <h1 style={{ margin: "0 0 6px", fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 700, color: "#2D2D2D" }}>Moji recepti</h1>
        <p style={{ margin: 0, fontSize: 15, color: "#6B6B6B" }}>{filtered.length} recepata</p>
      </div>

      <div style={{ display: "flex", gap: 10, padding: "0 24px 20px", overflowX: "auto", paddingBottom: 4 }}>
        {CATEGORIES.map(cat => (
          <button key={cat} onClick={() => setActiveCategory(cat)} style={{
            padding: "8px 18px", borderRadius: 24, border: "1.5px solid",
            borderColor: activeCategory === cat ? "#E88D67" : "#E5E0D8",
            background: activeCategory === cat ? "#FDF4EF" : "#fff",
            color: activeCategory === cat ? "#E88D67" : "#6B6B6B",
            fontSize: 14, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
            fontFamily: "Nunito, sans-serif", transition: "all 0.15s ease", flexShrink: 0,
          }}>{cat}</button>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", padding: "0 24px 16px", gap: 8 }}>
        {(["grid", "list"] as const).map(v => (
          <button key={v} onClick={() => setView(v)} style={{
            background: view === v ? "#E88D67" : "#fff", border: "1.5px solid",
            borderColor: view === v ? "#E88D67" : "#E5E0D8", borderRadius: 8,
            padding: "6px 12px", cursor: "pointer", color: view === v ? "#fff" : "#6B6B6B",
            fontSize: 13, fontWeight: 700, fontFamily: "Nunito, sans-serif",
          }}>
            {v === "grid" ? "▦ Mreža" : "☰ Lista"}
          </button>
        ))}
      </div>

      <div style={view === "grid"
        ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: "0 24px" }
        : { display: "flex", flexDirection: "column", gap: 12, padding: "0 24px" }
      }>
        {filtered.map(r => view === "grid" ? (
          <RecipeCard key={r.id} recipe={r}
            onClick={() => { setDetailId(r.id); setScreen("detail"); }}
            onToggleFav={() => toggleFav(r.id)}
          />
        ) : (
          <div key={r.id} onClick={() => { setDetailId(r.id); setScreen("detail"); }} style={{
            background: "#fff", borderRadius: 14, border: "1px solid #E5E0D8",
            display: "flex", gap: 14, overflow: "hidden", cursor: "pointer",
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <img src={r.image} alt={r.title} style={{ width: 90, height: 90, objectFit: "cover", background: "#F5EDE3", flexShrink: 0 }} />
            <div style={{ padding: "12px 14px 12px 0", flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#2D2D2D" }}>{r.title}</h3>
                <button onClick={e => { e.stopPropagation(); toggleFav(r.id); }} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                  <IconHeart filled={r.favorite} />
                </button>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: "#5B8C85", fontWeight: 700 }}>{r.category}</span>
                <span style={{ color: "#E5E0D8" }}>•</span>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}><IconClock /><span style={{ fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>{r.time}</span></div>
                <DifficultyBadge level={r.difficulty} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Recipe Detail Screen ─────────────────────────────────────────────────────

function DetailScreen({ recipe, onBack, toggleFav }: { recipe: Recipe; onBack: () => void; toggleFav: () => void }) {
  return (
    <div style={{ paddingBottom: 60 }}>
      <div style={{ position: "relative" }}>
        <img src={recipe.image} alt={recipe.title} style={{ width: "100%", height: 280, objectFit: "cover", display: "block", background: "#F5EDE3" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, transparent 50%)" }} />
        <button onClick={onBack} style={{
          position: "absolute", top: 16, left: 16,
          background: "rgba(255,255,255,0.92)", border: "none", borderRadius: "50%",
          width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", backdropFilter: "blur(4px)",
        }}>
          <IconChevronLeft />
        </button>
        <button onClick={toggleFav} style={{
          position: "absolute", top: 16, right: 16,
          background: "rgba(255,255,255,0.92)", border: "none", borderRadius: "50%",
          width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", backdropFilter: "blur(4px)",
        }}>
          <IconHeart filled={recipe.favorite} />
        </button>
      </div>

      <div style={{ padding: "24px 24px 0" }}>
        <div style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 13, color: "#5B8C85", fontWeight: 700 }}>{recipe.category}</span>
          <h1 style={{ margin: "6px 0 12px", fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 700, color: "#2D2D2D", lineHeight: 1.25 }}>{recipe.title}</h1>
          <DifficultyBadge level={recipe.difficulty} />
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 28 }}>
          {[
            { icon: "⏱", label: "Vreme", value: recipe.time },
            { icon: "👥", label: "Porcije", value: `${recipe.servings} osoba` },
            { icon: "📋", label: "Koraci", value: `${recipe.steps.length} koraka` },
          ].map(stat => (
            <div key={stat.label} style={{
              flex: 1, background: "#FDF8F3", border: "1px solid #E5E0D8",
              borderRadius: 14, padding: "12px 8px", textAlign: "center",
            }}>
              <div style={{ fontSize: 20 }}>{stat.icon}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#2D2D2D" }}>{stat.value}</div>
              <div style={{ fontSize: 12, color: "#6B6B6B" }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Ingredients — plain list */}
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 800, color: "#2D2D2D" }}>🛒 Sastojci</h2>
          <div style={{
            background: "#fff", border: "1px solid #E5E0D8", borderRadius: 14, padding: "6px 16px",
          }}>
            {recipe.ingredients.map((ing, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "flex-start", gap: 12,
                padding: "11px 0",
                borderBottom: i < recipe.ingredients.length - 1 ? "1px solid #F5EDE3" : "none",
              }}>
                <IconDot />
                <span style={{ fontSize: 16, fontWeight: 600, color: "#2D2D2D", lineHeight: 1.4 }}>{ing}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Steps */}
        <div>
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 800, color: "#2D2D2D" }}>👩‍🍳 Koraci pripreme</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {recipe.steps.map((step, i) => (
              <div key={i} style={{
                display: "flex", gap: 14, background: "#fff",
                borderRadius: 14, padding: "16px", border: "1px solid #E5E0D8",
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: "50%", background: "#E88D67",
                  color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 16, fontWeight: 800, flexShrink: 0,
                }}>{i + 1}</div>
                <p style={{ margin: 0, fontSize: 16, color: "#2D2D2D", lineHeight: 1.6, fontWeight: 500, paddingTop: 6 }}>{step}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Pantry Screen ────────────────────────────────────────────────────────────

function PantryScreen({ recipes, setScreen, setDetailId }: {
  recipes: Recipe[];
  setScreen: (s: Screen) => void;
  setDetailId: (id: number) => void;
}) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const toggle = (ing: string) => {
    setChecked(prev => {
      const n = new Set(prev);
      n.has(ing) ? n.delete(ing) : n.add(ing);
      return n;
    });
  };

  const filtered = UNIQUE_PANTRY_INGREDIENTS.filter(i =>
    !search || i.toLowerCase().includes(search.toLowerCase())
  );

  // Score recipes by how many of their ingredients the user has
  const suggestions = recipes
    .map(r => {
      const have = r.ingredients.filter(ing =>
        [...checked].some(c => ing.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(ing.toLowerCase()))
      );
      return { recipe: r, have: have.length, total: r.ingredients.length };
    })
    .filter(s => s.have > 0)
    .sort((a, b) => b.have / b.total - a.have / a.total);

  return (
    <div style={{ padding: "24px 24px 100px" }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: "0 0 6px", fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 700, color: "#2D2D2D" }}>🧺 Moja ostava</h1>
        <p style={{ margin: 0, fontSize: 15, color: "#6B6B6B" }}>Označite šta imate — dobijte predloge jela</p>
      </div>

      {/* Selected count + clear */}
      {checked.size > 0 && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: "#EEF5F4", border: "1.5px solid #5B8C85", borderRadius: 12,
          padding: "10px 16px", marginBottom: 16,
        }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: "#5B8C85" }}>
            ✅ {checked.size} {checked.size === 1 ? "sastojak izabran" : "sastojaka izabrano"}
          </span>
          <button
            onClick={() => setChecked(new Set())}
            style={{
              background: "none", border: "none", color: "#5B8C85",
              fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
            }}
          >
            Obriši sve
          </button>
        </div>
      )}

      {/* Search */}
      <div style={{ position: "relative", marginBottom: 16 }}>
        <div style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }}>
          <IconSearch />
        </div>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Pronađi sastojak..."
          style={{
            width: "100%", border: "1.5px solid #E5E0D8", borderRadius: 12,
            padding: "13px 14px 13px 46px", fontSize: 16, color: "#2D2D2D",
            fontFamily: "Nunito, sans-serif", outline: "none",
            transition: "border-color 0.15s ease", background: "#fff", boxSizing: "border-box",
          }}
          onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
          onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"}
        />
      </div>

      {/* Ingredient grid */}
      <div style={{
        background: "#fff", borderRadius: 16, border: "1px solid #E5E0D8",
        padding: "16px", marginBottom: 24,
      }}>
        <p style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 700, color: "#6B6B6B" }}>IZABERITE ŠTA IMATE U KUHINJI</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {filtered.map(ing => {
            const isChecked = checked.has(ing);
            return (
              <button
                key={ing}
                onClick={() => toggle(ing)}
                style={{
                  padding: "8px 16px", borderRadius: 24, border: "1.5px solid",
                  borderColor: isChecked ? "#5B8C85" : "#E5E0D8",
                  background: isChecked ? "#EEF5F4" : "#FDF8F3",
                  color: isChecked ? "#5B8C85" : "#6B6B6B",
                  fontSize: 14, fontWeight: 700, cursor: "pointer",
                  fontFamily: "Nunito, sans-serif", transition: "all 0.15s ease",
                  display: "flex", alignItems: "center", gap: 6,
                }}
              >
                {isChecked && <span style={{ fontSize: 12 }}>✓</span>}
                {ing}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p style={{ margin: 0, color: "#6B6B6B", fontSize: 15 }}>Nema rezultata za "{search}"</p>
          )}
        </div>
      </div>

      {/* Suggestions button */}
      <button
        onClick={() => setShowSuggestions(true)}
        disabled={checked.size === 0}
        style={{
          width: "100%", background: checked.size > 0 ? "#E88D67" : "#E5E0D8",
          color: checked.size > 0 ? "#fff" : "#6B6B6B", border: "none",
          borderRadius: 12, padding: "16px", fontSize: 17, fontWeight: 800,
          cursor: checked.size > 0 ? "pointer" : "not-allowed",
          fontFamily: "Nunito, sans-serif",
          boxShadow: checked.size > 0 ? "0 4px 16px rgba(232,141,103,0.4)" : "none",
          transition: "all 0.2s ease", marginBottom: 24,
        }}
      >
        🍽️ Prikaži predloge jela ({suggestions.length})
      </button>

      {/* Suggestions */}
      {showSuggestions && checked.size > 0 && (
        <div className="animate-fade-in">
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 800, color: "#2D2D2D" }}>
            Predlozi na osnovu vaše ostave
          </h2>
          {suggestions.length === 0 ? (
            <div style={{ textAlign: "center", padding: "32px 20px", background: "#fff", borderRadius: 16, border: "1px solid #E5E0D8" }}>
              <div style={{ fontSize: 48 }}>🤔</div>
              <p style={{ margin: "12px 0 6px", fontSize: 18, fontWeight: 700, color: "#2D2D2D" }}>Nema dovoljno podudaranja</p>
              <p style={{ margin: 0, fontSize: 15, color: "#6B6B6B" }}>Dodajte još sastojaka u ostavu</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {suggestions.map(({ recipe: r, have, total }) => {
                const pct = Math.round((have / total) * 100);
                const missing = r.ingredients.filter(ing =>
                  ![...checked].some(c => ing.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(ing.toLowerCase()))
                );
                return (
                  <div
                    key={r.id}
                    style={{
                      background: "#fff", borderRadius: 16, border: "1px solid #E5E0D8",
                      overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                    }}
                  >
                    <div style={{ display: "flex", gap: 0 }}>
                      <img src={r.image} alt={r.title} style={{ width: 100, height: 100, objectFit: "cover", background: "#F5EDE3", flexShrink: 0 }} />
                      <div style={{ padding: "12px 14px", flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#2D2D2D", lineHeight: 1.3 }}>{r.title}</h3>
                          <span style={{
                            fontSize: 13, fontWeight: 800,
                            color: pct === 100 ? "#7CB342" : pct >= 60 ? "#E88D67" : "#6B6B6B",
                            flexShrink: 0, marginLeft: 8,
                          }}>{pct}%</span>
                        </div>
                        {/* Progress bar */}
                        <div style={{ background: "#F5EDE3", borderRadius: 4, height: 6, marginBottom: 6 }}>
                          <div style={{
                            height: "100%", borderRadius: 4,
                            background: pct === 100 ? "#7CB342" : "#E88D67",
                            width: `${pct}%`, transition: "width 0.4s ease",
                          }} />
                        </div>
                        <p style={{ margin: "0 0 4px", fontSize: 13, color: "#6B6B6B" }}>
                          {have} od {total} sastojaka
                        </p>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <IconClock />
                          <span style={{ fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>{r.time}</span>
                        </div>
                      </div>
                    </div>
                    {missing.length > 0 && (
                      <div style={{ padding: "10px 14px", background: "#FFFBF5", borderTop: "1px solid #F5EDE3" }}>
                        <p style={{ margin: "0 0 4px", fontSize: 12, color: "#6B6B6B", fontWeight: 700 }}>NEDOSTAJE:</p>
                        <p style={{ margin: 0, fontSize: 13, color: "#2D2D2D" }}>{missing.join(", ")}</p>
                      </div>
                    )}
                    <div style={{ padding: "0 14px 12px" }}>
                      <button
                        onClick={() => { setDetailId(r.id); setScreen("detail"); }}
                        style={{
                          background: "#FDF4EF", color: "#E88D67", border: "none",
                          borderRadius: 8, padding: "8px 16px", fontSize: 14,
                          fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
                          marginTop: 8,
                        }}
                      >
                        Pogledaj recept →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Add Recipe Screen ────────────────────────────────────────────────────────

function AddRecipeScreen({ onAdd }: { onAdd: (r: Recipe) => void }) {
  const [isVoice, setIsVoice] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    title: "", category: "Glavno jelo", time: "", servings: "",
    difficulty: "Lako" as "Lako" | "Srednje" | "Teško",
    ingredients: "", steps: "",
  });

  const activateVoice = () => {
    setVoiceActive(true);
    setTimeout(() => {
      setVoiceActive(false);
      setForm(f => ({
        ...f,
        title: "Pita sa spanaćem",
        category: "Pecivo",
        time: "55 min",
        servings: "6",
        ingredients: "kore za pitu\nspanać\njaja\nfeta sir\nso\nbiber\nulje",
        steps: "Oprati i usitniti spanać.\nPomešati spanać, jaja i feta sir.\nSlagati kore, poprskati uljem.\nStaviti fil između slojeva.\nPeći 40 minuta na 180°C.",
      }));
    }, 3000);
  };

  const handleSubmit = () => {
    if (!form.title) return;
    const newRecipe: Recipe = {
      id: Date.now(),
      title: form.title,
      category: form.category,
      time: form.time || "30 min",
      servings: parseInt(form.servings) || 4,
      difficulty: form.difficulty,
      image: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=600&h=400&fit=crop&auto=format",
      favorite: false,
      ingredients: form.ingredients.split("\n").filter(Boolean),
      steps: form.steps.split("\n").filter(Boolean),
    };
    onAdd(newRecipe);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    setForm({ title: "", category: "Glavno jelo", time: "", servings: "", difficulty: "Lako", ingredients: "", steps: "" });
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", border: "1.5px solid #E5E0D8", borderRadius: 12,
    padding: "13px 15px", fontSize: 16, color: "#2D2D2D",
    fontFamily: "Nunito, sans-serif", outline: "none",
    transition: "border-color 0.15s ease", background: "#fff", boxSizing: "border-box",
  };

  return (
    <div style={{ padding: "24px 24px 100px" }}>
      <h1 style={{ margin: "0 0 6px", fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 700, color: "#2D2D2D" }}>Dodaj recept</h1>
      <p style={{ margin: "0 0 24px", fontSize: 15, color: "#6B6B6B" }}>Sačuvajte omiljeni recept glasom ili ručno</p>

      {/* Mode toggle */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <button onClick={() => setIsVoice(false)} style={{
          flex: 1, padding: "11px", borderRadius: 10, border: "1.5px solid",
          borderColor: !isVoice ? "#E88D67" : "#E5E0D8",
          background: !isVoice ? "#FDF4EF" : "#fff",
          color: !isVoice ? "#E88D67" : "#6B6B6B",
          fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
        }}>✏️ Ručno</button>
        <button onClick={() => setIsVoice(true)} style={{
          flex: 1, padding: "11px", borderRadius: 10, border: "1.5px solid",
          borderColor: isVoice ? "#E88D67" : "#E5E0D8",
          background: isVoice ? "#FDF4EF" : "#fff",
          color: isVoice ? "#E88D67" : "#6B6B6B",
          fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
        }}>🎤 Glasom</button>
      </div>

      {/* Voice UI */}
      {isVoice && (
        <div style={{
          background: "#fff", borderRadius: 18, padding: "28px 24px",
          border: "1.5px solid #E5E0D8", textAlign: "center", marginBottom: 24,
        }} className="animate-fade-in">
          <button
            onClick={activateVoice}
            disabled={voiceActive}
            style={{
              width: 88, height: 88, borderRadius: "50%",
              background: voiceActive ? "#5B8C85" : "#E88D67",
              border: "none", cursor: voiceActive ? "default" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 16px", position: "relative", transition: "background 0.2s",
              boxShadow: voiceActive ? "none" : "0 8px 24px rgba(232,141,103,0.45)",
            }}
            aria-label="Dodaj glasom"
          >
            {voiceActive && (
              <>
                <div style={{ position: "absolute", inset: -12, borderRadius: "50%", border: "3px solid #5B8C85", opacity: 0.5, animation: "pulse-ring 1.2s ease-out infinite" }} />
                <div style={{ position: "absolute", inset: -22, borderRadius: "50%", border: "3px solid #5B8C85", opacity: 0.3, animation: "pulse-ring 1.2s ease-out 0.4s infinite" }} />
              </>
            )}
            <IconMic />
          </button>
          {voiceActive ? (
            <>
              <p style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700, color: "#5B8C85" }}>Govorite...</p>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 4, justifyContent: "center", height: 40 }}>
                {[0.4, 0.7, 1, 0.6, 0.9, 0.5, 0.8, 0.4, 0.7, 1, 0.6].map((h, i) => (
                  <div key={i} style={{
                    width: 4, height: `${h * 36}px`, borderRadius: 4, background: "#5B8C85",
                    animation: `wave ${0.8 + i * 0.1}s ease-in-out ${i * 0.07}s infinite`,
                  }} />
                ))}
              </div>
              <p style={{ margin: "12px 0 0", fontSize: 14, color: "#6B6B6B" }}>Recitujte naziv, sastojke i korake...</p>
            </>
          ) : (
            <>
              <p style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#2D2D2D" }}>Dodaj glasom</p>
              <p style={{ margin: 0, fontSize: 14, color: "#6B6B6B", lineHeight: 1.6 }}>
                Pritisnite dugme i recitujte recept.<br />
                Npr: <em>"Pita sa sirom, trebaš..."</em>
              </p>
            </>
          )}
        </div>
      )}

      {saved && (
        <div style={{
          background: "#F0F7F0", border: "1.5px solid #7CB342", borderRadius: 12,
          padding: "14px 18px", marginBottom: 20, display: "flex", gap: 10, alignItems: "center",
        }} className="animate-fade-in">
          <span style={{ fontSize: 20 }}>✅</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: "#4a7a29" }}>Recept je uspešno sačuvan!</span>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Naziv recepta *</label>
          <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="npr. Pasulj sa suvim mesom" style={inputStyle}
            onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
            onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Kategorija</label>
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} style={{ ...inputStyle, cursor: "pointer" }}>
              {CATEGORIES.slice(1).map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Težina</label>
            <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value as typeof form.difficulty }))} style={{ ...inputStyle, cursor: "pointer" }}>
              <option>Lako</option><option>Srednje</option><option>Teško</option>
            </select>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Vreme</label>
            <input value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
              placeholder="npr. 45 min" style={inputStyle}
              onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
              onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Porcije</label>
            <input type="number" value={form.servings} onChange={e => setForm(f => ({ ...f, servings: e.target.value }))}
              placeholder="npr. 4" style={inputStyle}
              onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
              onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
          </div>
        </div>
        <div>
          <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Sastojci</label>
          <p style={{ margin: "0 0 6px", fontSize: 13, color: "#6B6B6B" }}>Svaki sastojak u posebnom redu</p>
          <textarea value={form.ingredients} onChange={e => setForm(f => ({ ...f, ingredients: e.target.value }))}
            placeholder={"brašno\njaja\nmleko"} rows={5}
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }}
            onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
            onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 15, fontWeight: 700, color: "#2D2D2D", marginBottom: 6 }}>Koraci pripreme</label>
          <p style={{ margin: "0 0 6px", fontSize: 13, color: "#6B6B6B" }}>Svaki korak u posebnom redu</p>
          <textarea value={form.steps} onChange={e => setForm(f => ({ ...f, steps: e.target.value }))}
            placeholder={"Pomešati brašno i so.\nDodati jaja i mešati.\nPeći 30 minuta."} rows={5}
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }}
            onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
            onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
        </div>
        <button onClick={handleSubmit}
          style={{
            background: "#E88D67", color: "#fff", border: "none", borderRadius: 12,
            padding: "16px", fontSize: 17, fontWeight: 800, cursor: "pointer",
            fontFamily: "Nunito, sans-serif", boxShadow: "0 4px 16px rgba(232,141,103,0.4)",
            transition: "background 0.15s ease",
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#D47A56"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#E88D67"; }}
        >
          💾 Sačuvaj recept
        </button>
      </div>
    </div>
  );
}

// ─── Search Screen ────────────────────────────────────────────────────────────

function SearchScreen({ recipes, setScreen, setDetailId }: {
  recipes: Recipe[];
  setScreen: (s: Screen) => void;
  setDetailId: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [filterTime, setFilterTime] = useState("Sve");
  const [filterDiff, setFilterDiff] = useState("Sve");

  const results = recipes.filter(r => {
    const q = query.toLowerCase();
    const matchesQuery = !query ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.ingredients.some(i => i.toLowerCase().includes(q));
    const matchesTime = filterTime === "Sve" ||
      (filterTime === "Do 30 min" && parseInt(r.time) <= 30) ||
      (filterTime === "30-60 min" && parseInt(r.time) > 30 && parseInt(r.time) <= 60) ||
      (filterTime === "Više od 60 min" && parseInt(r.time) > 60);
    const matchesDiff = filterDiff === "Sve" || r.difficulty === filterDiff;
    return matchesQuery && matchesTime && matchesDiff;
  });

  return (
    <div style={{ padding: "24px 24px 100px" }}>
      <h1 style={{ margin: "0 0 20px", fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 700, color: "#2D2D2D" }}>Pretraga</h1>
      <div style={{ position: "relative", marginBottom: 20 }}>
        <div style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }}><IconSearch /></div>
        <input value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Naziv, sastojak, kategorija..."
          style={{
            width: "100%", border: "1.5px solid #E5E0D8", borderRadius: 14,
            padding: "14px 14px 14px 48px", fontSize: 16, color: "#2D2D2D",
            fontFamily: "Nunito, sans-serif", outline: "none",
            transition: "border-color 0.15s ease", background: "#fff", boxSizing: "border-box",
          }}
          onFocus={e => e.currentTarget.style.borderColor = "#E88D67"}
          onBlur={e => e.currentTarget.style.borderColor = "#E5E0D8"} />
      </div>
      <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #E5E0D8", padding: "16px", marginBottom: 20 }}>
        <p style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "#2D2D2D" }}>🔧 Filteri</p>
        <div style={{ marginBottom: 12 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>Vreme pripreme</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["Sve", "Do 30 min", "30-60 min", "Više od 60 min"].map(opt => (
              <button key={opt} onClick={() => setFilterTime(opt)} style={{
                padding: "6px 14px", borderRadius: 20, border: "1.5px solid",
                borderColor: filterTime === opt ? "#E88D67" : "#E5E0D8",
                background: filterTime === opt ? "#FDF4EF" : "transparent",
                color: filterTime === opt ? "#E88D67" : "#6B6B6B",
                fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
              }}>{opt}</button>
            ))}
          </div>
        </div>
        <div>
          <p style={{ margin: "0 0 8px", fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>Težina</p>
          <div style={{ display: "flex", gap: 8 }}>
            {["Sve", "Lako", "Srednje", "Teško"].map(opt => (
              <button key={opt} onClick={() => setFilterDiff(opt)} style={{
                padding: "6px 14px", borderRadius: 20, border: "1.5px solid",
                borderColor: filterDiff === opt ? "#E88D67" : "#E5E0D8",
                background: filterDiff === opt ? "#FDF4EF" : "transparent",
                color: filterDiff === opt ? "#E88D67" : "#6B6B6B",
                fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
              }}>{opt}</button>
            ))}
          </div>
        </div>
      </div>
      <p style={{ margin: "0 0 14px", fontSize: 14, color: "#6B6B6B", fontWeight: 600 }}>
        {results.length} {results.length === 1 ? "rezultat" : "rezultata"}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {results.map(r => (
          <div key={r.id} onClick={() => { setDetailId(r.id); setScreen("detail"); }} style={{
            background: "#fff", borderRadius: 14, border: "1px solid #E5E0D8",
            display: "flex", gap: 14, overflow: "hidden", cursor: "pointer",
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <img src={r.image} alt={r.title} style={{ width: 90, height: 90, objectFit: "cover", background: "#F5EDE3", flexShrink: 0 }} />
            <div style={{ padding: "12px 14px 12px 0", flex: 1 }}>
              <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#2D2D2D" }}>{r.title}</h3>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: "#5B8C85", fontWeight: 700 }}>{r.category}</span>
                <span style={{ color: "#E5E0D8" }}>•</span>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}><IconClock /><span style={{ fontSize: 13, color: "#6B6B6B", fontWeight: 600 }}>{r.time}</span></div>
                <DifficultyBadge level={r.difficulty} />
              </div>
            </div>
          </div>
        ))}
        {results.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{ fontSize: 48 }}>🔍</div>
            <p style={{ fontSize: 18, fontWeight: 700, color: "#2D2D2D", margin: "12px 0 6px" }}>Nema rezultata</p>
            <p style={{ fontSize: 15, color: "#6B6B6B", margin: 0 }}>Pokušajte sa drugačijim pojmom</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Profile Screen ───────────────────────────────────────────────────────────

function ProfileScreen({ recipes }: { recipes: Recipe[] }) {
  const [fontSize, setFontSize] = useState("Normalno");
  const favorites = recipes.filter(r => r.favorite);

  return (
    <div style={{ padding: "24px 24px 100px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28 }}>
        <div style={{
          width: 72, height: 72, borderRadius: "50%",
          background: "linear-gradient(135deg, #E88D67, #D47A56)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 30, boxShadow: "0 4px 16px rgba(232,141,103,0.35)",
        }}>👩‍🍳</div>
        <div>
          <h1 style={{ margin: "0 0 4px", fontFamily: "'Lora', serif", fontSize: 24, fontWeight: 700, color: "#2D2D2D" }}>Marija Petrović</h1>
          <p style={{ margin: 0, fontSize: 14, color: "#6B6B6B", fontWeight: 600 }}>marija@email.com</p>
        </div>
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Recepti", value: recipes.length, emoji: "📖" },
          { label: "Omiljeni", value: favorites.length, emoji: "❤️" },
          { label: "Kategorije", value: new Set(recipes.map(r => r.category)).size, emoji: "🏷️" },
        ].map(stat => (
          <div key={stat.label} style={{
            flex: 1, background: "#fff", borderRadius: 14, padding: "14px 10px",
            border: "1px solid #E5E0D8", textAlign: "center",
          }}>
            <div style={{ fontSize: 22 }}>{stat.emoji}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#2D2D2D", lineHeight: 1.2 }}>{stat.value}</div>
            <div style={{ fontSize: 12, color: "#6B6B6B" }}>{stat.label}</div>
          </div>
        ))}
      </div>
      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E5E0D8", padding: "18px", marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 800, color: "#2D2D2D" }}>❤️ Omiljeni recepti</h2>
        {favorites.length === 0 ? (
          <p style={{ margin: 0, color: "#6B6B6B", fontSize: 15 }}>Još nema omiljenih.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {favorites.map(r => (
              <div key={r.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: "1px solid #F5EDE3" }}>
                <img src={r.image} alt={r.title} style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover", background: "#F5EDE3" }} />
                <div>
                  <p style={{ margin: "0 0 2px", fontSize: 15, fontWeight: 700, color: "#2D2D2D" }}>{r.title}</p>
                  <p style={{ margin: 0, fontSize: 13, color: "#6B6B6B" }}>{r.category} • {r.time}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #E5E0D8", padding: "18px", marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 800, color: "#2D2D2D" }}>⚙️ Podešavanja</h2>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #F5EDE3" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <IconSettings />
            <span style={{ fontSize: 16, fontWeight: 600, color: "#2D2D2D" }}>Veličina fonta</span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {["Malo", "Normalno", "Veliko"].map(size => (
              <button key={size} onClick={() => setFontSize(size)} style={{
                padding: "5px 12px", borderRadius: 8, border: "1.5px solid",
                borderColor: fontSize === size ? "#E88D67" : "#E5E0D8",
                background: fontSize === size ? "#FDF4EF" : "transparent",
                color: fontSize === size ? "#E88D67" : "#6B6B6B",
                fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
              }}>{size}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <IconLogout />
            <span style={{ fontSize: 16, fontWeight: 600, color: "#2D2D2D" }}>Odjava</span>
          </div>
          <button style={{
            background: "#FDF4EF", color: "#E88D67", border: "none",
            borderRadius: 8, padding: "7px 16px", fontSize: 14,
            fontWeight: 700, cursor: "pointer", fontFamily: "Nunito, sans-serif",
          }}>Odjavi se</button>
        </div>
      </div>
      <p style={{ textAlign: "center", fontSize: 13, color: "#6B6B6B", margin: 0 }}>BakiniRecepti v1.0 • Napravljeno sa ❤️</p>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [prevScreen, setPrevScreen] = useState<Screen>("home");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>(INITIAL_RECIPES);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const navigateTo = (s: Screen) => {
    setPrevScreen(screen);
    setScreen(s);
  };

  const toggleFav = (id: number) => {
    setRecipes(prev => prev.map(r => r.id === id ? { ...r, favorite: !r.favorite } : r));
  };

  const detailRecipe = recipes.find(r => r.id === detailId);

  const renderContent = () => {
    if (screen === "detail" && detailRecipe) {
      return (
        <DetailScreen
          recipe={detailRecipe}
          onBack={() => setScreen(prevScreen === "detail" ? "home" : prevScreen)}
          toggleFav={() => toggleFav(detailRecipe.id)}
        />
      );
    }
    switch (screen) {
      case "home": return <HomeScreen recipes={recipes} setScreen={navigateTo} setDetailId={setDetailId} toggleFav={toggleFav} />;
      case "recipes": return <RecipesScreen recipes={recipes} setScreen={navigateTo} setDetailId={setDetailId} toggleFav={toggleFav} />;
      case "add": return <AddRecipeScreen onAdd={r => setRecipes(prev => [r, ...prev])} />;
      case "search": return <SearchScreen recipes={recipes} setScreen={navigateTo} setDetailId={setDetailId} />;
      case "pantry": return <PantryScreen recipes={recipes} setScreen={navigateTo} setDetailId={setDetailId} />;
      case "profile": return <ProfileScreen recipes={recipes} />;
    }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "#FDF8F3",
      fontFamily: "Nunito, sans-serif",
      maxWidth: isMobile ? "100%" : 1200, margin: "0 auto",
    }}>
      {!isMobile && screen !== "detail" && <TopNav screen={screen} setScreen={navigateTo} />}
      <div style={{
        maxWidth: isMobile ? "100%" : 900, margin: "0 auto",
        paddingBottom: isMobile && screen !== "detail" ? 80 : 0,
      }}>
        {renderContent()}
      </div>
      {isMobile && screen !== "detail" && <BottomNav screen={screen} setScreen={navigateTo} />}
    </div>
  );
}
