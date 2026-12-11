export type Language = 'es' | 'en';
export type ThemeMode = 'dark' | 'light';

type ScenarioKey = 'normal' | 'brute_force' | 'sqli' | 'error_spike';

interface ScenarioCopy {
  title: string;
  text: string;
  tag: string;
}

export interface Translations {
  locale: string;
  brand: {
    name: string;
    tagline: string;
    live: string;
    demo: string;
    connecting: string;
    offline: string;
    liveHint: string;
    demoHint: string;
  };
  controls: {
    rules: string;
    developers: string;
    themeLight: string;
    themeDark: string;
    themeToLight: string;
    themeToDark: string;
    language: string;
    reset: string;
  };
  dev: {
    title: string;
    subtitle: string;
    presetNormal: string;
    presetSqli: string;
    presetBruteForce: string;
    presetSpike: string;
    copy: string;
    copied: string;
    close: string;
    liveNote: string;
    demoNote: string;
  };
  hero: {
    protectedBadge: string;
    cautionBadge: string;
    attackBadge: string;
    tamperedBadge: string;
    protectedTitle: string;
    protectedText: string;
    protectedAdvice: string;
    alertTitle: string;
    alertAdvice: string;
    watchAdvice: string;
    tamperedTitle: string;
    tamperedText: string;
    restoreRules: string;
    reasons: {
      sqli: string;
      bruteForce: string;
      errorSpike: string;
      novel: string;
      suspicious: string;
    };
    statReviewed: string;
    statBlocked: string;
    statLearned: string;
  };
  tryIt: {
    title: string;
    subtitle: string;
    sending: string;
    result: (count: number, anomalies: number) => string;
    scenarios: Record<ScenarioKey, ScenarioCopy>;
  };
  howItWorks: {
    title: string;
    steps: Array<{ title: string; text: string; tag: string }>;
    poweredBy: string;
  };
  activity: {
    title: string;
    subtitle: string;
    simpleView: string;
    techView: string;
    filters: {
      all: (n: number) => string;
      threats: (n: number) => string;
    };
    empty: string;
    outcomes: {
      allowed: string;
      rejected: string;
      blocked: string;
      watched: string;
    };
    normalVisit: (path: string) => string;
    rejectedVisit: (path: string) => string;
    serverError: (path: string) => string;
    from: (ip: string) => string;
    journeyBanner: (n: number) => string;
    clearJourney: string;
    journeyButton: string;
    tech: {
      time: string;
      status: string;
      path: string;
      ip: string;
      detection: string;
      trace: string;
      reason: string;
      noReason: string;
      score: string;
      zscore: string;
      similarity: string;
      similar: string;
      cluster: string;
      service: string;
      payload: string;
      noPayload: string;
    };
  };
  alerts: {
    title: string;
    subtitle: string;
    newBadge: string;
    knownBadge: string;
    titles: {
      sqli: string;
      bruteForce: string;
      errorSpike: string;
      novel: string;
      known: string;
    };
    blockedLine: string;
    blockedNewLine: string;
    watchedLine: string;
    showTech: string;
    hideTech: string;
    zscore: string;
    similarity: string;
    similarCount: (n: number) => string;
    firstSeen: string;
    journey: string;
    emptyTitle: string;
    emptyText: string;
  };
  categories: Record<
    'normal' | 'sqli' | 'brute_force' | 'error_spike' | 'novel_anomaly' | 'suspicious',
    string
  >;
  chart: {
    title: string;
    subtitle: string;
    legendRisk: string;
    legendPeak: string;
    low: string;
    medium: string;
    high: string;
    tooltipVisits: string;
    tooltipSuspicious: string;
    peak: string;
    normal: string;
    noData: string;
  };
  rules: {
    title: string;
    subtitle: string;
    healthyBanner: string;
    tamperedBanner: string;
    protections: {
      sqli: string;
      bruteForce: string;
      spikes: string;
    };
    on: string;
    off: string;
    sabotage: string;
    sabotaging: string;
    historyTitle: string;
    safeVersion: string;
    sabotagedVersion: string;
    inUse: string;
    restore: string;
    restoring: string;
    techDetails: string;
    hideTechDetails: string;
    close: string;
    storageNote: string;
  };
  footer: {
    poweredBy: string;
    ingestError: string;
    dismiss: string;
  };
}

export const translations: Record<Language, Translations> = {
  es: {
    locale: 'es',
    brand: {
      name: 'Harlequins',
      tagline: 'Tu guardia de seguridad digital, en tiempo real',
      live: 'En vivo',
      demo: 'Modo demo',
      connecting: 'Conectando…',
      offline: 'Sin conexión',
      liveHint: 'Conectado a Supabase en tiempo real',
      demoHint: 'Simulación local, sin conexión a Supabase',
    },
    controls: {
      rules: 'Reglas',
      developers: 'Desarrolladores',
      themeLight: 'Blanco',
      themeDark: 'Negro',
      themeToLight: 'Cambiar a tema blanco',
      themeToDark: 'Cambiar a tema negro',
      language: 'Idioma',
      reset: 'Reiniciar',
    },
    dev: {
      title: 'Envía tus propios eventos',
      subtitle: 'Copia este comando y pégalo en una terminal. El evento aparecerá en esta pantalla al instante.',
      presetNormal: 'Visita normal',
      presetSqli: 'Robo de datos',
      presetBruteForce: 'Adivinar contraseñas',
      presetSpike: 'Servidor saturado',
      copy: 'Copiar comando',
      copied: '¡Copiado!',
      close: 'Cerrar',
      liveNote: 'Conectado a tu proyecto de Supabase.',
      demoNote: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para usarlo en vivo.',
    },
    hero: {
      protectedBadge: 'Todo en orden',
      cautionBadge: 'Atención',
      attackBadge: 'Ataque detenido',
      tamperedBadge: 'Protección apagada',
      protectedTitle: 'Sistema protegido — Tráfico normal',
      protectedText: 'Harlequins revisa cada visita a tu aplicación y no ve nada fuera de lo normal.',
      protectedAdvice: 'No necesitas hacer nada.',
      alertTitle: '¡Alerta! Ataque detectado y bloqueado',
      alertAdvice: 'No necesitas hacer nada: ya lo detuvimos por ti.',
      watchAdvice: 'Lo estamos vigilando de cerca por ti.',
      tamperedTitle: 'Alguien apagó tus protecciones',
      tamperedText: 'Las reglas que deciden qué bloquear fueron modificadas. Vuelve a la última versión segura.',
      restoreRules: 'Restaurar en un clic',
      reasons: {
        sqli: 'Alguien intentó robar información de tu base de datos. Intento de robo de datos bloqueado.',
        bruteForce: 'Alguien está intentando adivinar contraseñas para entrar a una cuenta.',
        errorSpike: 'Tu servidor empezó a fallar de golpe, algo poco común.',
        novel: 'Apareció un comportamiento que nunca habíamos visto y la IA lo aisló.',
        suspicious: 'Detectamos un acceso sospechoso y lo bloqueamos.',
      },
      statReviewed: 'Visitas revisadas',
      statBlocked: 'Ataques detenidos',
      statLearned: 'Ataques nuevos aprendidos',
    },
    tryIt: {
      title: 'Prueba el escudo en vivo',
      subtitle: 'Elige una situación y mira cómo Harlequins reacciona en segundos.',
      sending: 'Enviando…',
      result: (count, anomalies) =>
        anomalies > 0
          ? `Enviamos ${count} visitas · ${anomalies} detenidas`
          : `Enviamos ${count} visitas · todo normal`,
      scenarios: {
        normal: {
          title: 'Visitas normales',
          text: 'Personas usando tu aplicación como cualquier día.',
          tag: 'Tráfico normal',
        },
        brute_force: {
          title: 'Adivinar contraseñas',
          text: 'Alguien prueba muchas contraseñas seguidas para entrar a una cuenta.',
          tag: 'Brute Force',
        },
        sqli: {
          title: 'Robo de datos',
          text: 'Alguien intenta engañar a tu base de datos para sacar información.',
          tag: 'SQL Injection',
        },
        error_spike: {
          title: 'Servidor saturado',
          text: 'Una ola repentina de errores, como si algo se hubiera roto.',
          tag: '500 Spike',
        },
      },
    },
    howItWorks: {
      title: '¿Cómo funciona?',
      steps: [
        {
          title: 'Recibe cada visita',
          text: 'Cada petición a tu aplicación llega a Harlequins al instante.',
          tag: 'Supabase Edge Function',
        },
        {
          title: 'Detecta lo raro',
          text: 'La base de datos compara con lo normal y la IA recuerda ataques pasados.',
          tag: 'PostgreSQL + pgvector',
        },
        {
          title: 'Bloquea y te avisa',
          text: 'Si algo es peligroso lo marca y lo ves aquí en milisegundos.',
          tag: 'Supabase Realtime',
        },
      ],
      poweredBy: 'Construido 100% sobre Supabase: base de datos, funciones, tiempo real y almacenamiento.',
    },
    activity: {
      title: 'Actividad en vivo',
      subtitle: 'Cada visita a tu aplicación, explicada en palabras simples.',
      simpleView: 'Sencilla',
      techView: 'Técnica',
      filters: {
        all: (n) => `Todo · ${n}`,
        threats: (n) => `Amenazas · ${n}`,
      },
      empty: 'Aún no hay actividad. Prueba una de las situaciones de arriba.',
      outcomes: {
        allowed: 'Permitido',
        rejected: 'Rechazado',
        blocked: 'Bloqueado',
        watched: 'En vigilancia',
      },
      normalVisit: (path) => `Visita normal a ${path}`,
      rejectedVisit: (path) => `Acceso rechazado a ${path}`,
      serverError: (path) => `Error del servidor en ${path}`,
      from: (ip) => `Desde ${ip}`,
      journeyBanner: (n) => `Estás viendo el recorrido completo de un ataque: ${n} pasos conectados.`,
      clearJourney: 'Ver toda la actividad',
      journeyButton: 'Ver el recorrido completo de este ataque',
      tech: {
        time: 'Hora',
        status: 'HTTP',
        path: 'Ruta',
        ip: 'IP',
        detection: 'Detección',
        trace: 'Recorrido',
        reason: 'Por qué se marcó',
        noReason: 'Nada sospechoso: tráfico normal.',
        score: 'Riesgo',
        zscore: 'Z-Score',
        similarity: 'Parecido (IA)',
        similar: 'Casos similares',
        cluster: 'Grupo',
        service: 'Servicio',
        payload: 'Datos recibidos',
        noPayload: 'Sin datos adicionales',
      },
    },
    alerts: {
      title: 'Ataques detenidos',
      subtitle: 'Lo más importante, sin jerga.',
      newBadge: 'Nuevo',
      knownBadge: 'Conocido',
      titles: {
        sqli: 'Intento de robo de datos bloqueado',
        bruteForce: 'Intento de adivinar contraseñas bloqueado',
        errorSpike: 'Pico inusual de errores detectado',
        novel: 'Intento de acceso sospechoso (Nuevo)',
        known: 'Ataque conocido bloqueado',
      },
      blockedLine: 'Bloqueado automáticamente por la memoria de IA.',
      blockedNewLine: 'Bloqueado automáticamente. La IA lo guardó como un patrón nuevo.',
      watchedLine: 'Detectado automáticamente y bajo vigilancia.',
      showTech: 'Ver detalles técnicos',
      hideTech: 'Ocultar detalles técnicos',
      zscore: 'Z-Score',
      similarity: 'Parecido con ataques previos',
      similarCount: (n) => `${n} ${n === 1 ? 'caso similar' : 'casos similares'}`,
      firstSeen: 'Visto por primera vez',
      journey: 'Ver recorrido',
      emptyTitle: 'Ningún ataque por ahora',
      emptyText: 'Cuando alguien intente algo raro, aparecerá aquí explicado en palabras simples.',
    },
    categories: {
      normal: 'Normal',
      sqli: 'SQL Injection',
      brute_force: 'Brute Force',
      error_spike: '500 Spike',
      novel_anomaly: 'Anomalía nueva',
      suspicious: 'Sospechoso',
    },
    chart: {
      title: 'Nivel de riesgo',
      subtitle: 'Así se ve el tráfico de los últimos minutos. Los rombos rojos son ataques.',
      legendRisk: 'Nivel de riesgo',
      legendPeak: 'Pico de ataque',
      low: 'Bajo',
      medium: 'Medio',
      high: 'Alto',
      tooltipVisits: 'Visitas',
      tooltipSuspicious: 'Sospechosas',
      peak: 'Pico de ataque',
      normal: 'Normal',
      noData: 'Esperando actividad…',
    },
    rules: {
      title: 'Reglas de protección',
      subtitle:
        'Son las instrucciones que usa Harlequins para decidir qué bloquear. Cada cambio se guarda como copia de seguridad, así puedes volver atrás en un clic.',
      healthyBanner: 'Tus reglas están intactas: todas las protecciones están encendidas.',
      tamperedBanner: 'Alguien apagó parte de tus protecciones. Restaura una versión segura.',
      protections: {
        sqli: 'Bloqueo de robo de datos',
        bruteForce: 'Bloqueo de contraseñas adivinadas',
        spikes: 'Detección de picos raros',
      },
      on: 'Encendido',
      off: 'Apagado',
      sabotage: 'Simular sabotaje',
      sabotaging: 'Saboteando…',
      historyTitle: 'Copias de seguridad',
      safeVersion: 'Versión segura',
      sabotagedVersion: 'Versión saboteada',
      inUse: 'En uso',
      restore: 'Restaurar',
      restoring: 'Restaurando…',
      techDetails: 'Ver detalles técnicos',
      hideTechDetails: 'Ocultar detalles técnicos',
      close: 'Cerrar',
      storageNote: 'Guardado en Supabase Storage con versionado · siem-rules/rules.json',
    },
    footer: {
      poweredBy: 'Hecho con Supabase · PostgreSQL · pgvector · Edge Functions · Realtime · Storage',
      ingestError: 'No pudimos enviar los eventos',
      dismiss: 'Cerrar',
    },
  },
  en: {
    locale: 'en',
    brand: {
      name: 'Harlequins',
      tagline: 'Your digital security guard, in real time',
      live: 'Live',
      demo: 'Demo mode',
      connecting: 'Connecting…',
      offline: 'Offline',
      liveHint: 'Connected to Supabase in real time',
      demoHint: 'Local simulation, not connected to Supabase',
    },
    controls: {
      rules: 'Rules',
      developers: 'Developers',
      themeLight: 'Light',
      themeDark: 'Dark',
      themeToLight: 'Switch to light theme',
      themeToDark: 'Switch to dark theme',
      language: 'Language',
      reset: 'Reset',
    },
    dev: {
      title: 'Send your own events',
      subtitle: 'Copy this command and paste it in a terminal. The event will show up on this screen instantly.',
      presetNormal: 'Normal visit',
      presetSqli: 'Data theft',
      presetBruteForce: 'Password guessing',
      presetSpike: 'Overloaded server',
      copy: 'Copy command',
      copied: 'Copied!',
      close: 'Close',
      liveNote: 'Connected to your Supabase project.',
      demoNote: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use it live.',
    },
    hero: {
      protectedBadge: 'All good',
      cautionBadge: 'Heads up',
      attackBadge: 'Attack stopped',
      tamperedBadge: 'Protection off',
      protectedTitle: 'System protected — Normal traffic',
      protectedText: 'Harlequins checks every visit to your app and sees nothing out of the ordinary.',
      protectedAdvice: 'You don’t need to do anything.',
      alertTitle: 'Alert! Attack detected and blocked',
      alertAdvice: 'You don’t need to do anything: we already stopped it for you.',
      watchAdvice: 'We are keeping a close eye on it for you.',
      tamperedTitle: 'Someone turned off your protections',
      tamperedText: 'The rules that decide what to block were changed. Go back to the last safe version.',
      restoreRules: 'Restore in one click',
      reasons: {
        sqli: 'Someone tried to steal information from your database. Data theft attempt blocked.',
        bruteForce: 'Someone is trying to guess passwords to break into an account.',
        errorSpike: 'Your server suddenly started failing, which is unusual.',
        novel: 'A never-before-seen behavior appeared and the AI isolated it.',
        suspicious: 'We detected a suspicious access attempt and blocked it.',
      },
      statReviewed: 'Visits checked',
      statBlocked: 'Attacks stopped',
      statLearned: 'New attacks learned',
    },
    tryIt: {
      title: 'Test the shield live',
      subtitle: 'Pick a situation and watch Harlequins react in seconds.',
      sending: 'Sending…',
      result: (count, anomalies) =>
        anomalies > 0
          ? `Sent ${count} visits · ${anomalies} stopped`
          : `Sent ${count} visits · all normal`,
      scenarios: {
        normal: {
          title: 'Normal visits',
          text: 'People using your app like any other day.',
          tag: 'Normal traffic',
        },
        brute_force: {
          title: 'Password guessing',
          text: 'Someone tries many passwords in a row to get into an account.',
          tag: 'Brute Force',
        },
        sqli: {
          title: 'Data theft',
          text: 'Someone tries to trick your database into handing over information.',
          tag: 'SQL Injection',
        },
        error_spike: {
          title: 'Overloaded server',
          text: 'A sudden wave of errors, as if something just broke.',
          tag: '500 Spike',
        },
      },
    },
    howItWorks: {
      title: 'How does it work?',
      steps: [
        {
          title: 'Receives every visit',
          text: 'Every request to your app reaches Harlequins instantly.',
          tag: 'Supabase Edge Function',
        },
        {
          title: 'Spots what’s odd',
          text: 'The database compares against normal behavior and the AI remembers past attacks.',
          tag: 'PostgreSQL + pgvector',
        },
        {
          title: 'Blocks and tells you',
          text: 'If something is dangerous it gets flagged and you see it here in milliseconds.',
          tag: 'Supabase Realtime',
        },
      ],
      poweredBy: 'Built 100% on Supabase: database, functions, realtime and storage.',
    },
    activity: {
      title: 'Live activity',
      subtitle: 'Every visit to your app, explained in plain words.',
      simpleView: 'Simple',
      techView: 'Technical',
      filters: {
        all: (n) => `All · ${n}`,
        threats: (n) => `Threats · ${n}`,
      },
      empty: 'No activity yet. Try one of the situations above.',
      outcomes: {
        allowed: 'Allowed',
        rejected: 'Rejected',
        blocked: 'Blocked',
        watched: 'Watching',
      },
      normalVisit: (path) => `Normal visit to ${path}`,
      rejectedVisit: (path) => `Access denied to ${path}`,
      serverError: (path) => `Server error on ${path}`,
      from: (ip) => `From ${ip}`,
      journeyBanner: (n) => `You are viewing the full path of one attack: ${n} connected steps.`,
      clearJourney: 'Show all activity',
      journeyButton: 'See the full path of this attack',
      tech: {
        time: 'Time',
        status: 'HTTP',
        path: 'Path',
        ip: 'IP',
        detection: 'Detection',
        trace: 'Path ID',
        reason: 'Why it was flagged',
        noReason: 'Nothing suspicious: normal traffic.',
        score: 'Risk',
        zscore: 'Z-Score',
        similarity: 'Similarity (AI)',
        similar: 'Similar cases',
        cluster: 'Group',
        service: 'Service',
        payload: 'Received data',
        noPayload: 'No extra data',
      },
    },
    alerts: {
      title: 'Stopped attacks',
      subtitle: 'What matters most, no jargon.',
      newBadge: 'New',
      knownBadge: 'Known',
      titles: {
        sqli: 'Data theft attempt blocked',
        bruteForce: 'Password guessing attempt blocked',
        errorSpike: 'Unusual error spike detected',
        novel: 'Suspicious access attempt (New)',
        known: 'Known attack blocked',
      },
      blockedLine: 'Automatically blocked by AI memory.',
      blockedNewLine: 'Automatically blocked. The AI saved it as a new pattern.',
      watchedLine: 'Automatically detected and under watch.',
      showTech: 'View technical details',
      hideTech: 'Hide technical details',
      zscore: 'Z-Score',
      similarity: 'Similarity to past attacks',
      similarCount: (n) => `${n} similar ${n === 1 ? 'case' : 'cases'}`,
      firstSeen: 'Seen for the first time',
      journey: 'View path',
      emptyTitle: 'No attacks right now',
      emptyText: 'When someone tries something odd, it will show up here in plain words.',
    },
    categories: {
      normal: 'Normal',
      sqli: 'SQL Injection',
      brute_force: 'Brute Force',
      error_spike: '500 Spike',
      novel_anomaly: 'New anomaly',
      suspicious: 'Suspicious',
    },
    chart: {
      title: 'Risk level',
      subtitle: 'How traffic looked over the last few minutes. Red diamonds are attacks.',
      legendRisk: 'Risk level',
      legendPeak: 'Attack peak',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      tooltipVisits: 'Visits',
      tooltipSuspicious: 'Suspicious',
      peak: 'Attack peak',
      normal: 'Normal',
      noData: 'Waiting for activity…',
    },
    rules: {
      title: 'Protection rules',
      subtitle:
        'These are the instructions Harlequins uses to decide what to block. Every change is saved as a backup, so you can go back in one click.',
      healthyBanner: 'Your rules are intact: every protection is on.',
      tamperedBanner: 'Someone turned off some of your protections. Restore a safe version.',
      protections: {
        sqli: 'Data theft blocking',
        bruteForce: 'Password guessing blocking',
        spikes: 'Unusual spike detection',
      },
      on: 'On',
      off: 'Off',
      sabotage: 'Simulate sabotage',
      sabotaging: 'Sabotaging…',
      historyTitle: 'Backups',
      safeVersion: 'Safe version',
      sabotagedVersion: 'Sabotaged version',
      inUse: 'In use',
      restore: 'Restore',
      restoring: 'Restoring…',
      techDetails: 'View technical details',
      hideTechDetails: 'Hide technical details',
      close: 'Close',
      storageNote: 'Stored in Supabase Storage with versioning · siem-rules/rules.json',
    },
    footer: {
      poweredBy: 'Built with Supabase · PostgreSQL · pgvector · Edge Functions · Realtime · Storage',
      ingestError: 'We couldn’t send the events',
      dismiss: 'Close',
    },
  },
};
