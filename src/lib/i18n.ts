import type { ThreatCategory } from '../types/siem';

export type Language = 'es' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface Translations {
  brand: {
    name: string;
    productPill: string;
    tagline: string;
    liveMode: string;
    demoMode: string;
    connecting: string;
    realtimeConnected: string;
    demoInteractiveHint: string;
  };
  controls: {
    themeToggleLight: string;
    themeToggleDark: string;
    themeLabelDark: string;
    themeLabelLight: string;
    languageLabel: string;
    sendNormal: string;
    simulateBruteForce: string;
    simulateSqlInjection: string;
    simulateErrorSpike: string;
    curlButton: string;
    rulesButton: string;
    sending: string;
    resetDemo: string;
  };
  curlDrawer: {
    title: string;
    subtitle: string;
    endpointLabel: string;
    presetNormal: string;
    presetSqli: string;
    presetBruteForce: string;
    presetSpike: string;
    copy: string;
    copied: string;
    close: string;
    demoNote: string;
    liveNote: string;
  };
  metrics: {
    eventsPerMin: string;
    eventsSub: (total: number, avgLatency: number) => string;
    anomalyRate: string;
    anomalySub: (anomalies: number, total: number) => string;
    activeAlerts: string;
    alertsSub: (criticalCount: number, maxZ: string) => string;
    novelClusters: string;
    novelSub: (novelCount: number, totalClusters: number) => string;
    chartTitle: string;
    chartSubtitle: string;
    legendErrorRate: string;
    legendRollingAvg: string;
    legendStddevBand: string;
    legendSpike: string;
    tooltipBucket: string;
    tooltipEvents: string;
    tooltipErrors: string;
    tooltipErrorRate: string;
    tooltipAvg: string;
    tooltipStddev: string;
    tooltipZScore: string;
    spikeFlag: string;
    baselineFlag: string;
    noData: string;
  };
  alerts: {
    title: string;
    subtitle: string;
    novelBadge: string;
    knownBadge: string;
    zScoreLabel: string;
    similarityLabel: string;
    similarCountLabel: (count: number) => string;
    firstSeenLabel: string;
    clusterLabel: string;
    emptyTitle: string;
    emptySubtitle: string;
    inspectAction: string;
    totalCount: (count: number) => string;
    traceLabel: string;
    filterTraceTooltip: string;
  };
  categories: Record<ThreatCategory, string>;
  logTable: {
    title: string;
    subtitle: (shown: number, total: number) => string;
    searchPlaceholder: string;
    filters: {
      all: string;
      anomalies: string;
      sqli: string;
      brute_force: string;
      errors5xx: string;
    };
    columns: {
      time: string;
      status: string;
      endpoint: string;
      ip: string;
      latency: string;
      detection: string;
      trace: string;
      message: string;
    };
    traceFilterBanner: (traceId: string, count: number) => string;
    clearTraceFilter: string;
    emptyFiltered: string;
    clearFilters: string;
    inspector: {
      title: string;
      subtitle: string;
      sqlReason: string;
      noAnomalyReason: string;
      anomalyScore: string;
      zScore: string;
      pgvectorMemory: string;
      clusterLabel: string;
      maxSimilarity: string;
      similarIncidents: string;
      threatStatus: string;
      novelThreat: string;
      knownPattern: string;
      baselineTraffic: string;
      source: string;
      traceId: string;
      filterByTrace: string;
      payloadTitle: string;
      noPayload: string;
      close: string;
    };
  };
  rulesPanel: {
    title: string;
    subtitle: string;
    activeFileLabel: string;
    healthyBadge: string;
    tamperedBadge: string;
    tamperedBanner: string;
    healthyBanner: string;
    simulateTampering: string;
    simulating: string;
    rollbackButton: string;
    rollingBack: string;
    activeVersionTag: string;
    historyTitle: string;
    versionIdCol: string;
    timestampCol: string;
    statusCol: string;
    actionCol: string;
    configPreviewTitle: string;
    noteCol: string;
    close: string;
  };
  statusBar: {
    pipelineLabel: string;
    lastBatch: (count: number, anomalies: number) => string;
    ingestError: string;
    dismiss: string;
  };
}

export const translations: Record<Language, Translations> = {
  es: {
    brand: {
      name: 'Harlequins',
      productPill: 'pgSIEM',
      tagline: 'Detección de anomalías en tiempo real con PostgreSQL + pgvector',
      liveMode: 'LIVE SUPABASE',
      demoMode: 'MODO DEMO',
      connecting: 'CONECTANDO',
      realtimeConnected: 'Realtime Postgres activo',
      demoInteractiveHint: 'Motor SQL + pgvector local activo (sin .env)',
    },
    controls: {
      themeToggleLight: 'Cambiar a tema Blanco (Light)',
      themeToggleDark: 'Cambiar a tema Negro (Dark)',
      themeLabelDark: 'Negro',
      themeLabelLight: 'Blanco',
      languageLabel: 'Idioma',
      sendNormal: 'Enviar tráfico normal',
      simulateBruteForce: 'Simular Brute Force',
      simulateSqlInjection: 'Simular SQL Injection',
      simulateErrorSpike: 'Simular 500 Spike',
      curlButton: 'cURL',
      rulesButton: 'Reglas v1',
      sending: 'Enviando...',
      resetDemo: 'Reiniciar',
    },
    curlDrawer: {
      title: 'Ingesta directa vía API / cURL',
      subtitle: 'Envía eventos JSON al Edge Function para evaluar reglas SQL, Z-Score en ventana móvil y similitud vectorial pgvector.',
      endpointLabel: 'Endpoint de Ingesta',
      presetNormal: 'Tráfico Normal',
      presetSqli: 'SQL Injection',
      presetBruteForce: 'Brute Force',
      presetSpike: '500 Spike',
      copy: 'Copiar cURL',
      copied: '¡Copiado!',
      close: 'Cerrar',
      demoNote: 'Sin .env configurado: ejecuta este comando tras configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.',
      liveNote: 'Conectado a tu proyecto Supabase: el evento aparecerá en el stream en milisegundos vía Realtime.',
    },
    metrics: {
      eventsPerMin: 'Eventos / min',
      eventsSub: (total, avgLatency) => `${total} eventos en ventana · ${avgLatency} ms latencia prom.`,
      anomalyRate: 'Tasa de anomalías',
      anomalySub: (anomalies, total) => `${anomalies} detectadas de ${total} eventos totales`,
      activeAlerts: 'Alertas activas',
      alertsSub: (criticalCount, maxZ) => `${criticalCount} críticas · Z-Score máx. ${maxZ}σ`,
      novelClusters: 'Clusters nuevos (pgvector)',
      novelSub: (novelCount, totalClusters) => `${novelCount} patrones inéditos · ${totalClusters} clusters activos`,
      chartTitle: 'Ventana SQL Rolling — Tasa de error & Z-Score',
      chartSubtitle: 'AVG() OVER (...) ± 2σ STDDEV() · Detección estadística de picos en PostgreSQL',
      legendErrorRate: 'Tasa de error / anomalía (%)',
      legendRollingAvg: 'Media móvil (AVG)',
      legendStddevBand: 'Banda ±2σ (STDDEV)',
      legendSpike: 'Pico anómalo (Z ≥ 2.0)',
      tooltipBucket: 'Ventana',
      tooltipEvents: 'Eventos',
      tooltipErrors: 'Anómalos / 4xx-5xx',
      tooltipErrorRate: 'Tasa error',
      tooltipAvg: 'Media móvil',
      tooltipStddev: 'Desv. estándar',
      tooltipZScore: 'Z-Score',
      spikeFlag: 'PICO ANÓMALO',
      baselineFlag: 'DENTRO DE BASELINE',
      noData: 'Esperando telemetría de ventana móvil...',
    },
    alerts: {
      title: 'Alertas de Anomalías',
      subtitle: 'Reglas SQL + Z-Score estadístico + Memoria vectorial pgvector',
      novelBadge: 'PATRÓN NUEVO',
      knownBadge: 'PATRÓN CONOCIDO',
      zScoreLabel: 'Z-Score',
      similarityLabel: 'Similitud pgvector',
      similarCountLabel: (count) => `${count} ${count === 1 ? 'incidente similar' : 'incidentes similares'}`,
      firstSeenLabel: 'Primer avistamiento en memoria vectorial',
      clusterLabel: 'Cluster',
      emptyTitle: 'Sin alertas activas todavía',
      emptySubtitle: 'Dispara una simulación arriba o envía logs vía cURL para activar el motor pgSIEM.',
      inspectAction: 'Inspeccionar',
      totalCount: (count) => `${count} alertas`,
      traceLabel: 'Trace',
      filterTraceTooltip: 'Filtrar línea de tiempo correlacionada por trace_id',
    },
    categories: {
      normal: 'Normal',
      sqli: 'SQL Injection',
      brute_force: 'Brute Force',
      error_spike: '500 Spike',
      novel_anomaly: 'Anomalía Nueva',
      suspicious: 'Sospechoso',
    },
    logTable: {
      title: 'Flujo de Logs en Vivo',
      subtitle: (shown, total) => `Mostrando ${shown} de ${total} eventos recientes`,
      searchPlaceholder: 'Buscar por IP, ruta, mensaje, cluster o razón SQL...',
      filters: {
        all: 'Todos',
        anomalies: 'Anomalías',
        sqli: 'SQLi',
        brute_force: 'Brute Force',
        errors5xx: '5xx',
      },
      columns: {
        time: 'Hora',
        status: 'HTTP',
        endpoint: 'Método / Ruta',
        ip: 'IP Origen',
        latency: 'Latencia',
        detection: 'Detección / Z',
        trace: 'Trace ID',
        message: 'Mensaje',
      },
      traceFilterBanner: (traceId, count) => `Trace conectado (${traceId}): ${count} eventos correlacionados`,
      clearTraceFilter: 'Limpiar trace',
      emptyFiltered: 'Ningún evento coincide con el filtro o búsqueda actual.',
      clearFilters: 'Limpiar filtros',
      inspector: {
        title: 'Inspector de Evento',
        subtitle: 'Detalle forense, veredicto SQL y memoria vectorial',
        sqlReason: 'Motivo de detección SQL',
        noAnomalyReason: 'Tráfico dentro de parámetros normales (sin reglas disparadas).',
        anomalyScore: 'Puntuación anomalía',
        zScore: 'Z-Score en ventana',
        pgvectorMemory: 'Memoria vectorial pgvector',
        clusterLabel: 'Etiqueta de cluster',
        maxSimilarity: 'Similitud coseno máx.',
        similarIncidents: 'Incidentes similares',
        threatStatus: 'Estado del patrón',
        novelThreat: 'PATRÓN NUEVO (sin vecinos cercanos)',
        knownPattern: 'RECURRENTE (asociado en pgvector)',
        baselineTraffic: 'Tráfico baseline',
        source: 'Servicio origen',
        traceId: 'Connected Trace ID',
        filterByTrace: 'Ver trace completo',
        payloadTitle: 'Payload JSON',
        noPayload: 'Sin payload adjunto',
        close: 'Cerrar',
      },
    },
    rulesPanel: {
      title: 'Versionado de Reglas en Storage (LW16 Day 1)',
      subtitle: 'Control inmutable de versiones para siem-config/rules.json con rollback inmediato en 1 clic.',
      activeFileLabel: 'Archivo activo',
      healthyBadge: 'HEALTHY',
      tamperedBadge: 'TAMPERED',
      tamperedBanner: 'ALERTA DE INTEGRIDAD: rules.json fue alterado — detección SQLi y alertas Z-Score deshabilitadas. Ejecuta Rollback a una versión saludable.',
      healthyBanner: 'Reglas activas verificadas: detección SQLi, Brute Force y Z-Score operando normalmente.',
      simulateTampering: 'Simular alteración de reglas',
      simulating: 'Alterando...',
      rollbackButton: 'Rollback',
      rollingBack: 'Restaurando...',
      activeVersionTag: 'ACTIVA',
      historyTitle: 'Historial de Versiones (Supabase Storage)',
      versionIdCol: 'Storage Version ID',
      timestampCol: 'Marca temporal',
      statusCol: 'Estado',
      noteCol: 'Resumen de configuración',
      actionCol: 'Acción',
      configPreviewTitle: 'Snapshot JSON de rules.json activo',
      close: 'Cerrar',
    },
    statusBar: {
      pipelineLabel: 'Pipeline: Edge Ingest → SQL Window Z-Score → pgvector Cosine Memory',
      lastBatch: (count, anomalies) => `Último lote: +${count} logs (${anomalies} anomalías detectadas)`,
      ingestError: 'Error al enviar al Edge Function',
      dismiss: 'Ocultar',
    },
  },
  en: {
    brand: {
      name: 'Harlequins',
      productPill: 'pgSIEM',
      tagline: 'Real-Time Log Anomaly Detection powered by PostgreSQL + pgvector',
      liveMode: 'LIVE SUPABASE',
      demoMode: 'DEMO MODE',
      connecting: 'CONNECTING',
      realtimeConnected: 'Postgres Realtime active',
      demoInteractiveHint: 'Local SQL + pgvector simulator active (no .env)',
    },
    controls: {
      themeToggleLight: 'Switch to Light theme (Blanco)',
      themeToggleDark: 'Switch to Dark theme (Negro)',
      themeLabelDark: 'Dark',
      themeLabelLight: 'Light',
      languageLabel: 'Language',
      sendNormal: 'Send Normal Traffic',
      simulateBruteForce: 'Simulate Brute Force',
      simulateSqlInjection: 'Simulate SQL Injection',
      simulateErrorSpike: 'Simulate 500 Spike',
      curlButton: 'cURL',
      rulesButton: 'Rules Versioning',
      sending: 'Ingesting...',
      resetDemo: 'Reset',
    },
    curlDrawer: {
      title: 'Direct Ingestion via API / cURL',
      subtitle: 'POST JSON events to the Edge Function to evaluate SQL rules, rolling window Z-Score, and pgvector cosine similarity.',
      endpointLabel: 'Ingest Endpoint',
      presetNormal: 'Normal Traffic',
      presetSqli: 'SQL Injection',
      presetBruteForce: 'Brute Force',
      presetSpike: '500 Spike',
      copy: 'Copy cURL',
      copied: 'Copied!',
      close: 'Close',
      demoNote: 'No .env configured: run this command after setting VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.',
      liveNote: 'Connected to your Supabase project: ingested logs stream into the UI in milliseconds via Realtime.',
    },
    metrics: {
      eventsPerMin: 'Events / min',
      eventsSub: (total, avgLatency) => `${total} events in window · ${avgLatency} ms avg latency`,
      anomalyRate: 'Anomaly Rate',
      anomalySub: (anomalies, total) => `${anomalies} flagged out of ${total} total events`,
      activeAlerts: 'Active Alerts',
      alertsSub: (criticalCount, maxZ) => `${criticalCount} critical · Peak Z-Score ${maxZ}σ`,
      novelClusters: 'Novel Threat Clusters',
      novelSub: (novelCount, totalClusters) => `${novelCount} novel patterns · ${totalClusters} active clusters`,
      chartTitle: 'SQL Rolling Window — Error Rate & Z-Score',
      chartSubtitle: 'AVG() OVER (...) ± 2σ STDDEV() · Real-time statistical anomaly detection in PostgreSQL',
      legendErrorRate: 'Error / Anomaly Rate (%)',
      legendRollingAvg: 'Rolling AVG',
      legendStddevBand: '±2σ STDDEV Band',
      legendSpike: 'Anomaly Spike (Z ≥ 2.0)',
      tooltipBucket: 'Bucket',
      tooltipEvents: 'Events',
      tooltipErrors: 'Anomalies / 4xx-5xx',
      tooltipErrorRate: 'Error Rate',
      tooltipAvg: 'Rolling AVG',
      tooltipStddev: 'STDDEV',
      tooltipZScore: 'Z-Score',
      spikeFlag: 'ANOMALY SPIKE',
      baselineFlag: 'WITHIN BASELINE',
      noData: 'Waiting for rolling window telemetry...',
    },
    alerts: {
      title: 'Anomaly Alerts',
      subtitle: 'SQL Rules + Statistical Z-Score + pgvector Threat Memory',
      novelBadge: 'NOVEL THREAT',
      knownBadge: 'KNOWN PATTERN',
      zScoreLabel: 'Z-Score',
      similarityLabel: 'pgvector Similarity',
      similarCountLabel: (count) => `${count} similar ${count === 1 ? 'incident' : 'incidents'}`,
      firstSeenLabel: 'First sighting in vector memory',
      clusterLabel: 'Cluster',
      emptyTitle: 'No active alerts yet',
      emptySubtitle: 'Trigger an attack simulation above or POST logs via cURL to engage pgSIEM.',
      inspectAction: 'Inspect',
      totalCount: (count) => `${count} alerts`,
      traceLabel: 'Trace',
      filterTraceTooltip: 'Filter correlated attack timeline by trace_id',
    },
    categories: {
      normal: 'Normal',
      sqli: 'SQL Injection',
      brute_force: 'Brute Force',
      error_spike: '500 Spike',
      novel_anomaly: 'Novel Anomaly',
      suspicious: 'Suspicious',
    },
    logTable: {
      title: 'Live Log Stream',
      subtitle: (shown, total) => `Showing ${shown} of ${total} recent events`,
      searchPlaceholder: 'Filter by IP, path, message, cluster, or SQL reason...',
      filters: {
        all: 'All',
        anomalies: 'Anomalies',
        sqli: 'SQLi',
        brute_force: 'Brute Force',
        errors5xx: '5xx',
      },
      columns: {
        time: 'Time',
        status: 'HTTP',
        endpoint: 'Method / Path',
        ip: 'Source IP',
        latency: 'Latency',
        detection: 'Detection / Z',
        trace: 'Trace ID',
        message: 'Message',
      },
      traceFilterBanner: (traceId, count) => `Connected Trace (${traceId}): ${count} correlated events`,
      clearTraceFilter: 'Clear trace',
      emptyFiltered: 'No log events match the active filter or search query.',
      clearFilters: 'Clear filters',
      inspector: {
        title: 'Event Inspector',
        subtitle: 'Forensic details, SQL trigger verdict, and vector memory',
        sqlReason: 'SQL Detection Reason',
        noAnomalyReason: 'Traffic within expected baseline (no rules triggered).',
        anomalyScore: 'Anomaly Score',
        zScore: 'Window Z-Score',
        pgvectorMemory: 'pgvector Threat Memory',
        clusterLabel: 'Cluster Label',
        maxSimilarity: 'Max Cosine Similarity',
        similarIncidents: 'Similar Incidents',
        threatStatus: 'Pattern Classification',
        novelThreat: 'NOVEL THREAT (no close neighbors)',
        knownPattern: 'KNOWN PATTERN (matched in pgvector)',
        baselineTraffic: 'Baseline traffic',
        source: 'Source Service',
        traceId: 'Connected Trace ID',
        filterByTrace: 'Filter full trace',
        payloadTitle: 'Payload JSON',
        noPayload: 'No JSON payload attached',
        close: 'Close',
      },
    },
    rulesPanel: {
      title: 'Storage Versioning Rules (LW16 Day 1)',
      subtitle: 'Immutable version history for siem-config/rules.json with 1-click incident rollback.',
      activeFileLabel: 'Active file',
      healthyBadge: 'HEALTHY',
      tamperedBadge: 'TAMPERED',
      tamperedBanner: 'INTEGRITY WARNING: rules.json was tampered with — SQLi detection & Z-Score alerting are disabled. Rollback to a healthy version immediately.',
      healthyBanner: 'Active rules verified: SQLi detection, Brute Force window & Z-Score alerts are healthy.',
      simulateTampering: 'Simulate Rule Tampering',
      simulating: 'Tampering...',
      rollbackButton: 'Rollback',
      rollingBack: 'Rolling back...',
      activeVersionTag: 'ACTIVE',
      historyTitle: 'Version History (Supabase Storage)',
      versionIdCol: 'Storage Version ID',
      timestampCol: 'Timestamp',
      statusCol: 'Status',
      noteCol: 'Configuration Summary',
      actionCol: 'Action',
      configPreviewTitle: 'Active rules.json Snapshot',
      close: 'Close',
    },
    statusBar: {
      pipelineLabel: 'Pipeline: Edge Ingest → SQL Window Z-Score → pgvector Cosine Memory',
      lastBatch: (count, anomalies) => `Last batch: +${count} logs (${anomalies} anomalies detected)`,
      ingestError: 'Failed to ingest to Edge Function',
      dismiss: 'Dismiss',
    },
  },
};
