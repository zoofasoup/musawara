// The parts of Settings, in the order to set them up. The sidebar lists them under Settings (desktop); the page shows them as a row on phones.
export const SETTINGS_PARTS = [
  { key: "connections", label: "Connections", icon: "key" },
  { key: "clients", label: "Clients", icon: "building" },
  { key: "accounts", label: "Ad accounts", icon: "chart" },
  { key: "team", label: "Team", icon: "users" },
] as const;
