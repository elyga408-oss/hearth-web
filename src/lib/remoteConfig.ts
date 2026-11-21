import { getApp } from "firebase/app";
import {
  getRemoteConfig,
  fetchAndActivate,
  getValue,
  type RemoteConfig,
} from "firebase/remote-config";
import { getFirebaseApp, InferenceMode } from "./firebase";

export type FeatureKey = "hello" | "flyer" | "outage" | "checkin" | "recap";

const DEFAULTS: Record<string, string> = {
  mode_hello: InferenceMode.PREFER_ON_DEVICE,
  mode_flyer: InferenceMode.PREFER_ON_DEVICE,
  mode_outage: InferenceMode.ONLY_ON_DEVICE,
  mode_checkin: InferenceMode.ONLY_ON_DEVICE,
  mode_recap: InferenceMode.PREFER_IN_CLOUD,
  prompt_hello: "",
  prompt_flyer: "",
  prompt_outage: "",
  prompt_checkin: "",
  prompt_recap: "",
};

let rc: RemoteConfig | null = null;
let activated = false;

function ensureRemoteConfig(): RemoteConfig {
  getFirebaseApp();
  if (!rc) {
    rc = getRemoteConfig(getApp());
    rc.settings.minimumFetchIntervalMillis = 60_000;
    rc.defaultConfig = DEFAULTS;
  }
  return rc;
}

export async function refreshRemoteConfig(): Promise<boolean> {
  const config = ensureRemoteConfig();
  const ok = await fetchAndActivate(config);
  activated = true;
  return ok;
}

export function isRemoteConfigReady(): boolean {
  return activated;
}

export function getFeatureMode(
  feature: FeatureKey,
): (typeof InferenceMode)[keyof typeof InferenceMode] {
  const config = ensureRemoteConfig();
  const raw = getValue(config, `mode_${feature}`).asString();
  if (
    raw === InferenceMode.ONLY_ON_DEVICE ||
    raw === InferenceMode.PREFER_ON_DEVICE ||
    raw === InferenceMode.PREFER_IN_CLOUD
  ) {
    return raw;
  }
  return (DEFAULTS[`mode_${feature}`] ||
    InferenceMode.PREFER_ON_DEVICE) as (typeof InferenceMode)[keyof typeof InferenceMode];
}

export function getFeaturePrompt(feature: FeatureKey): string {
  const config = ensureRemoteConfig();
  return getValue(config, `prompt_${feature}`).asString();
}

export function snapshotRemoteConfig(): Record<string, string> {
  ensureRemoteConfig();
  const out: Record<string, string> = {};
  for (const feature of [
    "hello",
    "flyer",
    "outage",
    "checkin",
    "recap",
  ] as FeatureKey[]) {
    out[`mode_${feature}`] = getFeatureMode(feature);
    const p = getFeaturePrompt(feature);
    if (p) out[`prompt_${feature}`] = p;
  }
  return out;
}
