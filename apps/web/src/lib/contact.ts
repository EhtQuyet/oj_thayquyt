import type { IconName } from "@thayquyt/ui";

interface Contact {
  emails: string[];
  phones: string[];
  address: string;
  /** Trang ngoài, hiện thành nút tròn dưới phần giới thiệu. */
  pages: { label: string; url: string; icon: IconName }[];
}

/** Thông tin liên hệ ở chân trang, ai cũng xem được. Mục để trống thì không hiện. */
export const CONTACT: Contact = {
  emails: ["ntq.145@gmail.com"],
  phones: ["0913 118 243"],
  address: "",
  pages: [
    { label: "Facebook", url: "https://www.facebook.com/ntq145/", icon: "facebook" },
    { label: "YouTube", url: "https://www.youtube.com/@thayquyet", icon: "youtube" },
  ],
};
