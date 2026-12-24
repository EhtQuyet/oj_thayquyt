import { z } from "zod";

// CSP của trang cấm sinh code lúc chạy. Không tắt thì zod vẫn thử một lần và trình duyệt báo vi phạm.
z.config({ jitless: true });
