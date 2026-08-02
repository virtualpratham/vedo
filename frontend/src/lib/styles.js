// Music style catalogue — grouped by language. Used by Apply form + walk-in intake
// and shown on project cards. When a service is "recording", "mix-master" or "music",
// the artist picks one of these styles so the studio knows the vibe & scope.
export const STYLE_GROUPS = [
  {
    group: "Bhojpuri",
    styles: [
      "Desi Live Rhythms",
      "Desi Live Rhythms + Pop Sequence",
      "Bhojpuri Regular Songs",
      "Bhojpuri Western Songs",
      "Bhojpuri Sad Songs",
    ],
  },
  {
    group: "Magahi",
    styles: [
      "Magahi Rhythms",
      "Magahi Western Rhythms + Pop Sequence",
    ],
  },
  {
    group: "Hindi",
    styles: [
      "Acoustic Songs",
      "Pop Songs",
      "Hip-hop Songs",
      "All Type Western Fusion Songs",
    ],
  },
  {
    group: "Devotional",
    styles: ["Bhakti Song"],
  },
];

// Services where a style picker makes sense.
export const STYLE_SERVICES = new Set(["recording", "mix-master", "music", "bundle-full"]);

// Flat list for quick lookup / validation
export const ALL_STYLES = STYLE_GROUPS.flatMap((g) => g.styles);
