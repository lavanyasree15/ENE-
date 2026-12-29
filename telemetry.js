import 'dotenv/config';
import { diag, DiagConsoleLogger, DiagLogLevel, metrics, trace } from '@opentelemetry/api';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';

/**
 * Parse OTEL_EXPORTER_OTLP_HEADERS ("key=value,key2=value2") without losing
 * "=" padding inside base64 tokens or logging secret header values.
 */
function parseOtlpHeaders(raw) {
  const headers = {};
  if (!raw || typeof raw !== 'string') return headers;

  for (const entry of raw.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    if (!key || !rawValue) continue;

    try {
      headers[key] = decodeURIComponent(rawValue);
    } catch {
      headers[key] = rawValue;
    }
  }
  return headers;
}

function buildSignalUrl(baseEndpoint, signalPath) {
  const normalized = baseEndpoint.trim().replace(/\/+$/, '');
  if (normalized.endsWith(signalPath)) return normalized;
  return `${normalized}${signalPath}`;
}

const serviceName = process.env.OTEL_SERVICE_NAME?.trim() || 'ene-repeat';
const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() || '';
const otlpProtocol = process.env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim() || 'http/protobuf';
const otlpHeaders = parseOtlpHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS);

let sdk = null;

if (process.env.OTEL_DEBUG === 'true') {
  diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.INFO);
}

if (!otlpEndpoint) {
  console.log('[telemetry] OTEL_EXPORTER_OTLP_ENDPOINT is not set; OpenTelemetry export disabled.');
} else {
  if (otlpProtocol && otlpProtocol !== 'http/protobuf') {
    console.warn(
      `[telemetry] OTEL_EXPORTER_OTLP_PROTOCOL is "${otlpProtocol}", using OTLP HTTP exporter (http/protobuf).`
    );
  }

  const traceExporter = new OTLPTraceExporter({
    url: buildSignalUrl(otlpEndpoint, '/v1/traces'),
    headers: otlpHeaders,
  });

  const metricExporter = new OTLPMetricExporter({
    url: buildSignalUrl(otlpEndpoint, '/v1/metrics'),
    headers: otlpHeaders,
  });

  const metricReader = new PeriodicExportingMetricReader({
    exporter: metricExporter,
    exportIntervalMillis: 60_000,
  });

  sdk = new NodeSDK({
    serviceName,
    traceExporter,
    metricReaders: [metricReader],
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });

  try {
    sdk.start();
    console.log(`[telemetry] OpenTelemetry initialized for service "${serviceName}" (${otlpProtocol}).`);
  } catch (err) {
    console.warn(
      '[telemetry] Failed to start OpenTelemetry SDK:',
      err instanceof Error ? err.message : 'Unknown error'
    );
  }

  const shutdownTelemetry = () => {
    if (!sdk) return;
    sdk
      .shutdown()
      .catch((err) => {
        console.warn(
          '[telemetry] Error shutting down OpenTelemetry SDK:',
          err instanceof Error ? err.message : 'Unknown error'
        );
      });
  };

  process.once('SIGTERM', shutdownTelemetry);
  process.once('SIGINT', shutdownTelemetry);
}

export const tracer = trace.getTracer(serviceName);
export const meter = metrics.getMeter(serviceName);
export { sdk };
