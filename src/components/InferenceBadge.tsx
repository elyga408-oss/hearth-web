type Source = "on_device" | "in_cloud" | "unknown" | null;

const LABELS: Record<Exclude<Source, null>, string> = {
  on_device: "on this computer",
  in_cloud: "cloud",
  unknown: "source unknown",
};

export function InferenceBadge({ source }: { source: Source }) {
  if (!source) return null;
  const tone =
    source === "on_device" ? "device" : source === "in_cloud" ? "cloud" : "unknown";
  return (
    <span className={`badge badge-${tone}`} title="Firebase AI Logic inferenceSource">
      {LABELS[source]}
    </span>
  );
}
