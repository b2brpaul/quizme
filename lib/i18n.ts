/**
 * Lightweight i18n dictionary.
 *
 * - FR is the source of truth and the default locale.
 * - The `en` dictionary is typed against `typeof fr` so any missing key in
 *   EN fails the build on Vercel.
 * - Locale is stored in the `qm_locale` cookie (readable server-side).
 */

export type Locale = "fr" | "en"

export const LOCALES: Locale[] = ["fr", "en"]
export const DEFAULT_LOCALE: Locale = "fr"
export const LOCALE_COOKIE = "qm_locale"
export const LOCALE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "fr" || value === "en"
}

export const fr = {
  meta: {
    title: "QuizMe — Mémorise pour de bon",
    description:
      "L'app de flashcards à répétition espacée : la méthode Leitner, une IA qui comprend tes réponses, 5 minutes par jour. Beta privée.",
  },

  auth: {
    signIn: "Se connecter avec Google",
    signingIn: "Connexion…",
  },

  nav: {
    knowledge: "Cartes",
    train: "Entraînement",
    generate: "Générer",
    import: "Importer",
    stats: "Stats",
    archive: "Archive",
    admin: "Admin",
  },

  topbar: {
    cardSingular: "carte",
    cardPlural: "cartes",
    toReview: "à réviser",
    allCaughtUp: "À jour !",
  },

  menu: {
    user: "Utilisateur",
    profile: "Profil",
    signOut: "Se déconnecter",
  },

  tour: {
    steps: [
      {
        title: "Bienvenue sur QuizMe !",
        body: "Tu viens de prendre la meilleure décision pour ta mémoire. Cette app repose sur les sciences du cerveau, pas sur du hasard.",
      },
      {
        title: "Le système Leitner",
        body: "7 boîtes. Une carte réussie monte de boîte et revient moins souvent. Ratée, elle retourne en boîte 1 pour être revue chaque jour. Ton cerveau ne révise que ce dont il a vraiment besoin.",
      },
      {
        title: "L'IA corrige tes réponses",
        body: "Pas besoin de réciter par cœur. Écris avec tes mots : l'IA comprend le sens, le contexte et les réponses partielles. Comme un vrai prof.",
      },
      {
        title: "5 minutes par jour. C'est tout.",
        body: "Crée une carte, entraîne-toi chaque jour, regarde tes cartes monter en boîte 7 : maîtrisées. Ton toi du futur te dira merci.",
      },
    ],
    next: "Suivant →",
    finish: "C'est parti !",
    skip: "Passer le tour",
  },

  admin: {
    title: "Vue d'ensemble de la beta",
    subtitle:
      "Qui s'inscrit, depuis quel canal, et ce que chacun fait. Liens d'invitation : quizme-peach.vercel.app/?via=forum-prepa",
    kpis: {
      users: "Utilisateurs",
      activated: "Activés (≥1 révision)",
      cards: "Cartes",
      reviews: "Révisions",
    },
    channelsTitle: "Canaux",
    noSignups: "Aucune inscription pour l'instant.",
    channels: {
      channel: "Canal",
      signups: "Inscriptions",
      activated: "Activés",
      cards: "Cartes",
      reviews: "Révisions",
      direct: "direct",
    },
    usersTitle: "Utilisateurs",
    users: {
      email: "Email",
      channel: "Canal",
      signedUp: "Inscrit le",
      cards: "Cartes",
      reviews: "Révisions",
      ai: "IA (c/g)",
      lastActivity: "Dernière activité",
      direct: "direct",
    },
  },

  landing: {
    nav: {
      start: "Commencer gratuitement",
    },
    hero: {
      badge: "Beta privée — rejoins les premiers testeurs",
      title1: "80 % de ce que tu apprends",
      title2: "est oublié",
      title3: "dès demain.",
      subA: "QuizMe repose sur la ",
      subStrong: "méthode Leitner",
      subB:
        " — le système de mémorisation utilisé depuis 50 ans par les étudiants en médecine et les polyglottes du monde entier.",
      tagline: "Étudie plus intelligemment. Mémorise pour de bon.",
      cta: "Rejoindre la beta — c'est gratuit",
      ctaNote: "Sans carte bancaire · Gratuit pendant toute la beta",
      stats: [
        { value: "7", label: "Boîtes mémoire" },
        { value: "IA", label: "Correction de tes réponses" },
        { value: "∞", label: "Matières" },
        { value: "🔒", label: "Privé par conception" },
      ],
    },
    loginCard: {
      title: "Commence en 10 secondes",
      subtitle: "Instantané · Gratuit pendant la beta · Aucune configuration",
      termsA: "En te connectant, tu acceptes nos ",
      termsLink: "conditions d'utilisation",
      termsB: " et notre ",
      privacyLink: "politique de confidentialité",
      termsC: ".",
      dataNote: "Tes données sont stockées de façon sécurisée.",
    },
    ebbinghaus: {
      eyebrow: "La courbe de l'oubli d'Ebbinghaus",
      titleA: "Ton cerveau est programmé pour oublier.",
      titleB: "QuizMe a été conçu pour l'en empêcher.",
      body:
        "En 1885, Hermann Ebbinghaus a découvert que sans révision active, nous perdons 70 % d'une connaissance nouvelle en 24 heures. La courbe est impitoyable — sauf si tu l'interromps activement.",
      withoutLabel: "Sans révision",
      withLabel: "Avec QuizMe",
      annotation24h: "−60 % en 24 h",
      annotation7d: "~90 % mémorisé",
      day: "Jour",
      footer:
        "La répétition espacée déclenche une révision juste avant que ton cerveau n'oublie — et réinitialise la courbe à chaque fois.",
    },
    how: {
      eyebrow: "Simple par conception",
      title: "Comment ça marche",
      steps: [
        {
          title: "Crée tes flashcards",
          body: "Écris une question et sa réponse. Range par matière dans des dossiers. N'importe quel sujet, n'importe quel niveau — sans limite.",
        },
        {
          title: "Entraîne-toi avec l'IA",
          body: "Tape ta réponse avec tes mots. Notre IA comprend le sens et le contexte — pas de copié-collé, pas de questions piège. Juste la vraie compréhension.",
        },
        {
          title: "Laisse l'algorithme travailler",
          body: "Les cartes que tu maîtrises reviennent moins souvent. Celles qui te résistent reviennent dès le lendemain. Zéro planning, zéro volonté — l'algorithme gère.",
        },
      ],
    },
    leitner: {
      eyebrow: "Le moteur derrière QuizMe",
      title: "Le système Leitner à 7 boîtes",
      sub: "Inventé par Sebastian Leitner en 1972 et toujours utilisé par les apprenants les plus efficaces au monde. Un principe simple, des résultats extraordinaires.",
      boxes: [
        "Chaque jour",
        "2 jours",
        "4 jours",
        "8 jours",
        "16 jours",
        "32 jours",
        "Maîtrisée",
      ],
      correctTitle: "Bonne réponse",
      correctBody:
        "La carte monte d'une boîte — elle revient moins souvent à mesure que tu la maîtrises.",
      wrongTitle: "Mauvaise réponse",
      wrongBody:
        "La carte retourne en boîte 1 — revue à nouveau demain, jusqu'à être vraiment acquise.",
      quote:
        "« Une carte en boîte 7 n'est revue que tous les 64 jours — parce que ton cerveau l'a vraiment intégrée. Ce n'est pas de la motivation, c'est des neurosciences. »",
    },
    features: {
      eyebrow: "Tout ce qu'il te faut",
      title: "Pensé pour celles et ceux qui apprennent sérieusement",
      items: [
        {
          title: "Répétition espacée",
          body: "Le système Leitner planifie chaque révision au moment exact où il faut — tu ne perds jamais une session à réviser ce que tu sais déjà.",
        },
        {
          title: "Correction par IA",
          body: "Notre IA comprend ta réponse — paraphrases, synonymes et réponses partielles comptent. Pas besoin d'apprendre mot pour mot.",
        },
        {
          title: "Base de connaissances organisée",
          body: "Dossiers, recherche et filtres. Chaque carte que tu crées reste là — organisée, trouvable, à un clic.",
        },
      ],
    },
    beta: {
      badge: "Beta privée",
      title: "Tu arrives au bon moment",
      body: "QuizMe est tout jeune. Pendant la beta privée, l'accès est gratuit en échange de ton feedback : ce qui te plaît, ce qui coince, ce qui manque. Chaque remarque arrive directement à l'équipe et décide de la suite.",
      points: [
        "Accès gratuit pendant toute la beta",
        "Ton feedback arrive directement à l'équipe",
        "Des nouveautés chaque semaine, guidées par tes retours",
      ],
      cta: "Rejoindre la beta",
    },
    bottomCta: {
      titleA: "Ta mémoire mérite",
      titleB: "mieux que l'oubli.",
      sub: "Gratuit pendant la beta. Instantané. Aucune configuration.",
    },
    footer: {
      terms: "Conditions",
      privacy: "Confidentialité",
      made: "Conçu en France · © 2026",
    },
  },
}

export type Dictionary = typeof fr

export const en: Dictionary = {
  meta: {
    title: "QuizMe — Learn Smarter",
    description:
      "The spaced repetition flashcard app: the Leitner Box method, an AI that understands your answers, 5 minutes a day. Private beta.",
  },

  auth: {
    signIn: "Sign in with Google",
    signingIn: "Signing in...",
  },

  nav: {
    knowledge: "Cards",
    train: "Train",
    generate: "Generate",
    import: "Import",
    stats: "Stats",
    archive: "Archive",
    admin: "Admin",
  },

  topbar: {
    cardSingular: "card",
    cardPlural: "cards",
    toReview: "to review",
    allCaughtUp: "All caught up!",
  },

  menu: {
    user: "User",
    profile: "Profile",
    signOut: "Sign out",
  },

  tour: {
    steps: [
      {
        title: "Welcome to QuizMe!",
        body: "You just made the smartest decision for your memory. This app is built on neuroscience — not guesswork.",
      },
      {
        title: "The Leitner Box System",
        body: "7 boxes. Ace a card → it moves up and comes back less often. Forget it → back to Box 1 for daily practice. Your brain reviews only what it actually needs.",
      },
      {
        title: "AI grades your answers",
        body: "No copy-paste required. Type in your own words — our AI understands meaning, context, and partial answers. Just like a real teacher.",
      },
      {
        title: "5 minutes a day. That's it.",
        body: "Create a card, train daily, watch your Leitner boxes climb to Box 7 — Mastered. Your future self will thank you.",
      },
    ],
    next: "Next →",
    finish: "Let's go!",
    skip: "Skip tour",
  },

  admin: {
    title: "Beta overview",
    subtitle:
      "Who signed up, from which channel, and what they do. Invite links: quizme-peach.vercel.app/?via=forum-prepa",
    kpis: {
      users: "Users",
      activated: "Activated (≥1 review)",
      cards: "Cards",
      reviews: "Reviews",
    },
    channelsTitle: "Channels",
    noSignups: "No signups yet.",
    channels: {
      channel: "Channel",
      signups: "Signups",
      activated: "Activated",
      cards: "Cards",
      reviews: "Reviews",
      direct: "direct",
    },
    usersTitle: "Users",
    users: {
      email: "Email",
      channel: "Channel",
      signedUp: "Signed up",
      cards: "Cards",
      reviews: "Reviews",
      ai: "AI (e/g)",
      lastActivity: "Last activity",
      direct: "direct",
    },
  },

  landing: {
    nav: {
      start: "Start for free",
    },
    hero: {
      badge: "Private beta — join the first testers",
      title1: "80% of what you learn",
      title2: "is forgotten",
      title3: "by tomorrow.",
      subA: "QuizMe uses the ",
      subStrong: "Leitner Box method",
      subB:
        " — the memorization system trusted by medical students, polyglots and top performers worldwide for 50 years.",
      tagline: "Study smarter. Remember permanently.",
      cta: "Join the beta — it's free",
      ctaNote: "No credit card · Free for the whole beta",
      stats: [
        { value: "7", label: "Memory boxes" },
        { value: "AI", label: "Answer grading" },
        { value: "∞", label: "Subjects" },
        { value: "🔒", label: "Private by design" },
      ],
    },
    loginCard: {
      title: "Start in 10 seconds",
      subtitle: "Instant · Free during the beta · No setup",
      termsA: "By signing in, you agree to our ",
      termsLink: "terms of service",
      termsB: " and ",
      privacyLink: "privacy policy",
      termsC: ".",
      dataNote: "Your data is stored securely.",
    },
    ebbinghaus: {
      eyebrow: "The Ebbinghaus Forgetting Curve",
      titleA: "Your brain is wired to forget.",
      titleB: "We built QuizMe to fight back.",
      body:
        "In 1885, Hermann Ebbinghaus discovered that without deliberate review, we lose 70% of new knowledge within 24 hours. The curve is ruthless — unless you actively interrupt it.",
      withoutLabel: "Without review",
      withLabel: "With QuizMe",
      annotation24h: "−60% in 24h",
      annotation7d: "~90% retained",
      day: "Day",
      footer:
        "Spaced repetition forces a review just before your brain would forget — resetting the curve each time.",
    },
    how: {
      eyebrow: "Simple by design",
      title: "How it works",
      steps: [
        {
          title: "Create your flashcards",
          body: "Write a question and its answer. Organize by subject into folders. Any topic, any language, any level — there is no limit.",
        },
        {
          title: "Train with AI",
          body: "Type your answer in your own words. Our AI understands meaning and context — no copy-paste, no trick questions. Just real understanding.",
        },
        {
          title: "Let the system do the work",
          body: "Cards you know well come back less often. Cards you struggle with return the next day. No planning, no willpower — the algorithm handles it.",
        },
      ],
    },
    leitner: {
      eyebrow: "The engine behind QuizMe",
      title: "The 7-Box Leitner System",
      sub: "Invented by Sebastian Leitner in 1972 and still used by the world's most effective learners. Simple principle, extraordinary results.",
      boxes: [
        "Daily",
        "2 days",
        "4 days",
        "8 days",
        "16 days",
        "32 days",
        "Mastered",
      ],
      correctTitle: "Correct answer",
      correctBody:
        "Card moves to the next box — reviewed less often as confidence grows.",
      wrongTitle: "Wrong answer",
      wrongBody:
        "Card resets to Box 1 — reviewed again tomorrow until it truly sticks.",
      quote:
        "“A card in Box 7 is reviewed every 64 days — because your brain has truly internalized it. That's not motivation, that's neuroscience.”",
    },
    features: {
      eyebrow: "Everything you need",
      title: "Built for serious learners",
      items: [
        {
          title: "Spaced repetition",
          body: "The Leitner system schedules every review at the exact right moment — so you never waste a session reviewing what you already know.",
        },
        {
          title: "AI-powered grading",
          body: "Our AI understands your answer — paraphrasing, synonyms and partial answers all count. No need to memorize word for word.",
        },
        {
          title: "Organized knowledge base",
          body: "Folders, search, and filters. Every card you ever create lives here — organized, searchable, and always one tap away.",
        },
      ],
    },
    beta: {
      badge: "Private beta",
      title: "You're joining at the right time",
      body: "QuizMe is brand new. During the private beta, access is free in exchange for your feedback: what you love, what's broken, what's missing. Every comment goes straight to the team and shapes what we build next.",
      points: [
        "Free access for the whole beta",
        "Your feedback goes straight to the team",
        "New features every week, guided by your input",
      ],
      cta: "Join the beta",
    },
    bottomCta: {
      titleA: "Your memory deserves",
      titleB: "better than forgetting.",
      sub: "Free during the beta. Instant. No setup needed.",
    },
    footer: {
      terms: "Terms",
      privacy: "Privacy",
      made: "Built with love in France · © 2026",
    },
  },
}

export const dictionaries: Record<Locale, Dictionary> = { fr, en }

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? fr
}
