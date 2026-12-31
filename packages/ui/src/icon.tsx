/** Bộ nét duy nhất của giao diện: khung 20, nét đều, đầu tròn. */
const PATHS = {
  up: "M10 16V4M5 9l5-5 5 5",
  down: "M10 4v12M5 11l5 5 5-5",
  copy: "M7 7h9v9H7zM4 13V4h9",
  trash: "M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10",
  grip: "M7 5v.01M7 10v.01M7 15v.01M13 5v.01M13 10v.01M13 15v.01",
  plus: "M10 4v12M4 10h12",
  minus: "M4 10h12",
  edit: "M4 16l1-4 8-8 3 3-8 8zM11 6l3 3",
  check: "M4 11l4 4 8-10",
  close: "M5 5l10 10M15 5L5 15",
  open: "M5 8l5 5 5-5",
  bell: "M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.3 17.7h3.4M10 4V2.3",
  chat: "M3 4h14v9.5H9L5 17v-3.5H3zM6.5 7.3h7M6.5 10.2h4.5",
  send: "M3 9.5L17 3l-4.5 14-3-5.5zM9.5 11.5L17 3",
  expand: "M11.5 3.5h5v5M8.5 16.5h-5v-5M16.5 3.5L11 9M3.5 16.5L9 11",
  shrink: "M11 4v5h5M9 16v-5H4M11 9l5.5-5.5M9 11l-5.5 5.5",
  menu: "M3 5h14M3 10h14M3 15h14",
  people:
    "M7.5 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5M13 3.5a3 3 0 0 1 0 5M15 12.5c2 .7 3 2.4 3 4.5",
  person: "M10 9.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3.5 17.5c0-3.3 3-5 6.5-5s6.5 1.7 6.5 5",
  grade: "M7 3.5H4.5v14h11v-14H13M7 2h6v3H7zM7 11l2.3 2.3L13.5 9",
  book: "M10 5v12M10 5C8 3.5 5 3.3 2.5 4v11.5c2.5-.7 5.5-.5 7.5 1.5 2-2 5-2.2 7.5-1.5V4C15 3.3 12 3.5 10 5",
  code: "M6.5 6L2.5 10l4 4M13.5 6l4 4-4 4M11.5 4l-3 12",
  block: "M3 4h3.5v1.5h3V4H17v7h-7.5v1.5h-3V11H3zM3 11v5.5h14V11",
  quiz: "M3 5l1.5 1.5L7 4M3 13l1.5 1.5L7 12M10 5.5h7M10 13.5h7",
  chart: "M3 3v14h14M7 14v-4M11 14V6M15 14V9",
  clock: "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M10 6v4l3 2",
  target:
    "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15M10 13.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M10 10v.01",
  trophy:
    "M6 3h8v5a4 4 0 0 1-8 0zM6 4.5H3V6a3 3 0 0 0 3 3M14 4.5h3V6a3 3 0 0 1-3 3M10 12v3M6.5 17h7M8 15h4",
  flag: "M5 18V3M5 4h11l-2.5 3.5L16 11H5",
  tools: "M3 8h14v8.5H3zM7 8V5h6v3M3 11.5h5M12 11.5h5M8 10.3h4v2.6H8z",
  search: "M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12M13.5 13.5L17.5 17.5",
  next: "M4 10h12M11 5l5 5-5 5",
  previous: "M16 10H4M9 5l-5 5 5 5",
  left: "M12 5l-5 5 5 5",
  right: "M8 5l5 5-5 5",
  bolt: "M11 2.5L4.5 11H10l-1 6.5L15.5 9H10z",
  leave: "M12 4V3H4v14h8v-1M8 10h9M14 7l3 3-3 3",
  cards: "M3 4h6v5H3zM11 4h6v5h-6zM3 11h6v5H3zM11 11h6v5h-6z",
  pin: "M10 18c-3.5-3.6-5.5-6.6-5.5-9.5a5.5 5.5 0 0 1 11 0c0 2.9-2 5.9-5.5 9.5M10 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  news: "M3 4h11v12.5H4.5A1.5 1.5 0 0 1 3 15zM14 8h3v7a1.5 1.5 0 0 1-3 0M6 7.5h5M6 10.5h5M6 13.5h3",
  text: "M3 5h14M3 10h14M3 15h8",
  heading: "M4 4.5h12M10 4.5V16M8 16h4",
  play: "M3 4h14v12H3zM8.5 7.5v5l4-2.5z",
  link: "M8.5 11.5l3-3M7.5 8.5L5 11a2.8 2.8 0 0 0 4 4l2.5-2.5M12.5 11.5L15 9a2.8 2.8 0 0 0-4-4L8.5 7.5",
  file: "M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M10 9v5M7.8 12l2.2 2 2.2-2",
  paper: "M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M7.5 10h5M7.5 13.5h5",
  image: "M3 4h14v12H3zM3 13.5l4-4 3.5 3.5 2.5-2.5 4 4M13 7.5v.01",
  sigma: "M15 6.5v-3H4.5L11 10l-6.5 6.5H15v-3",
  atom: "M10 10v.01M4.7 15.3c-1.6-1.6-.5-5.2 2.4-8.2s6.6-4 8.2-2.4.5 5.2-2.4 8.2-6.6 4-8.2 2.4M15.3 15.3c1.6-1.6.5-5.2-2.4-8.2s-6.6-4-8.2-2.4-.5 5.2 2.4 8.2 6.6 4 8.2 2.4",
  flask:
    "M7.5 2.5h5M8.5 2.5V8l-4.8 7.5a1.3 1.3 0 0 0 1.1 2h10.4a1.3 1.3 0 0 0 1.1-2L11.5 8V2.5M6 12.5h8",
  leaf: "M4 16C3.5 8 8 3.5 16.5 3.5 17 12 12.5 16.5 6 14.5M4 16.5C6 12.5 8.5 10 12 8",
  globe:
    "M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M2.5 10h15M10 2.5c5 4.5 5 10.5 0 15-5-4.5-5-10.5 0-15",
  pen: "M3 17c1-6 5-12 14-14-1 7-6 11-11 11M3 17c2-4 5-7 8-8",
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
