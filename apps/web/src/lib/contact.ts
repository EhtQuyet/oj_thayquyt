import type { IconName } from "@thayquyt/ui";

interface Contact {
  emails: string[];
  phones: string[];
  address: string;
  /** Trang ngoài. `name` là phần chữ người xem đọc được. */
  pages: { label: string; name: string; url: string; icon: IconName }[];
}

/** Thông tin liên hệ ở chân trang, ai cũng xem được. Mục để trống thì không hiện. */
export const CONTACT: Contact = {
  emails: ["ntq.145@gmail.com"],
  phones: ["0913 118 243"],
  address: "",
  pages: [
    {
      label: "Facebook",
      name: "ntq145",
      url: "https://www.facebook.com/ntq145/",
      icon: "facebook",
    },
    {
      label: "YouTube",
      name: "@thayquyet",
      url: "https://www.youtube.com/@thayquyet",
      icon: "youtube",
    },
  ],
};
