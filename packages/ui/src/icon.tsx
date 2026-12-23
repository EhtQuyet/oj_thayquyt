/** Bộ nét duy nhất của giao diện: khung 20, nét đều, đầu tròn. */
const PATHS = {
  up: "M10 16V4M5 9l5-5 5 5",
  down: "M10 4v12M5 11l5 5 5-5",
  copy: "M7 7h9v9H7zM4 13V4h9",
  trash: "M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10",
  grip: "M7 5v.01M7 10v.01M7 15v.01M13 5v.01M13 10v.01M13 15v.01",
  plus: "M10 4v12M4 10h12",
  edit: "M4 16l1-4 8-8 3 3-8 8zM11 6l3 3",
  check: "M4 11l4 4 8-10",
  close: "M5 5l10 10M15 5L5 15",
  open: "M5 8l5 5 5-5",
  bell: "M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.3 17.7h3.4M10 4V2.3",
  menu: "M3 5h14M3 10h14M3 15h14",
  people:
    "M7.5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5M13 3.5a3 3 0 0 1 0 5M15 12.5c2 .7 3 2.4 3 4.5",
  person: "M10 9.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 17.5c0-3.3 3-5 6.5-5s6.5 1.7 6.5 5",
  grade: "M7 3.5H4.5v14h11v-14H13M7 2h6v3H7zM7 11l2.3 2.3L13.5 9",
  book: "M10 5v12M10 5C8 3.5 5 3.3 2.5 4v11.5c2.5-.7 5.5-.5 7.5 1.5 2-2 5-2.2 7.5-1.5V4C15 3.3 12 3.5 10 5",
  code: "M6.5 6L2.5 10l4 4M13.5 6l4 4-4 4M11.5 4l-3 12",
  block: "M3 4h3.5v1.5h3V4H17v7h-7.5v1.5h-3V11H3zM3 11v5.5h14V11",
  quiz: "M3 5l1.5 1.5L7 4M3 13l1.5 1.5L7 12M10 5.5h7M10 13.5h7",
  clock: "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M10 6v4l3 2",
  chip: "M5.5 5.5h9v9h-9zM8 5.5V3M12 5.5V3M8 17v-2.5M12 17v-2.5M5.5 8H3M5.5 12H3M17 8h-2.5M17 12h-2.5",
};
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "grip" ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
