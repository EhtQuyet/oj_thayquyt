import type { Shape } from "@thayquyt/contracts";

export interface Pair {
  left: string;
  right: string;
  shape?: Shape;
}
const words = (list: Record<string, string>): Pair[] =>
  Object.entries(list).map(([left, right]) => ({ left, right }));
const shapes = (list: Partial<Record<Shape, [picture: string, name: string]>>): Pair[] =>
  Object.entries(list).map(([shape, [left, right]]) => ({ left, right, shape: shape as Shape }));

/** Hình với tên, đơn vị với đơn vị. Tên khoá trùng với chủ đề trong chương trình. */
export const MATH_PAIRS: Record<number, Record<string, Pair[]>> = {
  1: {
    "Nhận biết hình phẳng và hình khối": shapes({
      square: ["Hình có 4 cạnh bằng nhau", "Hình vuông"],
      circle: ["Hình tròn xoe, không có cạnh", "Hình tròn"],
      triangle: ["Hình có 3 cạnh", "Hình tam giác"],
      rectangle: ["Hình có 2 cạnh dài, 2 cạnh ngắn", "Hình chữ nhật"],
      cube: ["Khối có các mặt đều là hình vuông", "Khối lập phương"],
      box: ["Khối giống chiếc hộp dài", "Khối hộp chữ nhật"],
    }),
  },
  2: {
    "Đường gấp khúc, hình tứ giác": shapes({
      segment: ["Đường thẳng nối hai điểm", "Đoạn thẳng"],
      curve: ["Đường uốn lượn", "Đường cong"],
      polyline: ["Nhiều đoạn thẳng nối tiếp nhau", "Đường gấp khúc"],
      quadrilateral: ["Hình có 4 cạnh", "Hình tứ giác"],
      cylinder: ["Khối giống lon nước", "Khối trụ"],
      sphere: ["Khối giống quả bóng", "Khối cầu"],
    }),
  },
  3: {
    "Đơn vị đo và thời gian": words({
      "1 m": "100 cm",
      "1 km": "1000 m",
      "1 cm": "10 mm",
      "1 kg": "1000 g",
      "1 l": "1000 ml",
      "1 giờ": "60 phút",
      "1 ngày": "24 giờ",
      "1 tuần": "7 ngày",
      "1 năm": "12 tháng",
    }),
  },
  4: {
    "Góc nhọn, góc tù, góc bẹt": shapes({
      "right-angle": ["Góc bằng 90 độ", "Góc vuông"],
      "acute-angle": ["Góc bé hơn góc vuông", "Góc nhọn"],
      "obtuse-angle": ["Góc lớn hơn góc vuông, bé hơn góc bẹt", "Góc tù"],
      "straight-angle": ["Góc bằng hai góc vuông", "Góc bẹt"],
      rhombus: ["Hình có 4 cạnh bằng nhau, nằm nghiêng", "Hình thoi"],
      parallelogram: ["Hình có hai cặp cạnh đối song song", "Hình bình hành"],
    }),
    "Đơn vị đo diện tích, khối lượng, thời gian": words({
      "1 m²": "100 dm²",
      "1 dm²": "100 cm²",
      "1 yến": "10 kg",
      "1 tạ": "100 kg",
      "1 tấn": "1000 kg",
      "1 phút": "60 giây",
      "1 thế kỉ": "100 năm",
    }),
  },
  5: {
    "Số thập phân": words({
      "1/2": "0,5",
      "1/4": "0,25",
      "3/4": "0,75",
      "1/5": "0,2",
      "1/10": "0,1",
      "2/5": "0,4",
      "7/100": "0,07",
      "1/8": "0,125",
    }),
  },
};

const ENGLISH = {
  "Con vật": words({
    "con mèo": "cat",
    "con chó": "dog",
    "con chim": "bird",
    "con cá": "fish",
    "con vịt": "duck",
    "con bò": "cow",
    "con thỏ": "rabbit",
    "con khỉ": "monkey",
    "con voi": "elephant",
    "con hổ": "tiger",
  }),
  "Màu sắc": words({
    "màu đỏ": "red",
    "màu vàng": "yellow",
    "màu xanh lá": "green",
    "màu xanh dương": "blue",
    "màu cam": "orange",
    "màu hồng": "pink",
    "màu đen": "black",
    "màu trắng": "white",
    "màu nâu": "brown",
  }),
  "Số đếm": words({
    "số 1": "one",
    "số 2": "two",
    "số 3": "three",
    "số 4": "four",
    "số 5": "five",
    "số 6": "six",
    "số 7": "seven",
    "số 8": "eight",
    "số 9": "nine",
    "số 10": "ten",
  }),
  "Gia đình": words({
    bố: "father",
    mẹ: "mother",
    "anh, em trai": "brother",
    "chị, em gái": "sister",
    ông: "grandfather",
    bà: "grandmother",
    "gia đình": "family",
  }),
  "Đồ dùng học tập": words({
    "quyển sách": "book",
    "bút mực": "pen",
    "bút chì": "pencil",
    "cái thước": "ruler",
    "cục tẩy": "rubber",
    "cặp sách": "school bag",
    "cái bàn học": "desk",
    "cái ghế": "chair",
  }),
  "Cơ thể": words({
    mắt: "eye",
    mũi: "nose",
    miệng: "mouth",
    tai: "ear",
    tay: "hand",
    tóc: "hair",
    mặt: "face",
    răng: "tooth",
  }),
  "Đồ ăn, thức uống": words({
    cơm: "rice",
    "bánh mì": "bread",
    "thịt gà": "chicken",
    trứng: "egg",
    sữa: "milk",
    nước: "water",
    chuối: "banana",
    táo: "apple",
  }),
  "Thời tiết": words({
    "có nắng": "sunny",
    "có mưa": "rainy",
    "có gió": "windy",
    "nhiều mây": "cloudy",
    "có tuyết": "snowy",
    "có bão": "stormy",
  }),
  "Nghề nghiệp": words({
    "giáo viên": "teacher",
    "bác sĩ": "doctor",
    "y tá": "nurse",
    "nông dân": "farmer",
    "đầu bếp": "cook",
    "công an": "police officer",
    "ca sĩ": "singer",
  }),
  "Phương tiện": words({
    "xe đạp": "bicycle",
    "xe máy": "motorbike",
    "ô tô": "car",
    "xe buýt": "bus",
    "tàu hoả": "train",
    "máy bay": "plane",
    "tàu thuỷ": "ship",
  }),
  "Nơi chốn": words({
    "trường học": "school",
    "bệnh viện": "hospital",
    "thư viện": "library",
    "công viên": "park",
    "sở thú": "zoo",
    chợ: "market",
    "bãi biển": "beach",
  }),
  "Hoạt động": words({
    chạy: "run",
    bơi: "swim",
    đọc: "read",
    viết: "write",
    hát: "sing",
    nhảy: "jump",
    ngủ: "sleep",
    nấu: "cook",
  }),
} satisfies Record<string, Pair[]>;
const some = (...names: (keyof typeof ENGLISH)[]): Record<string, Pair[]> =>
  Object.fromEntries(names.map((name) => [name, ENGLISH[name]]));

/** Từ thông dụng để có cái chơi ngay; từ thầy cô soạn thì lấy thêm trong ngân hàng. */
export const ENGLISH_PAIRS: Record<number, Record<string, Pair[]>> = {
  1: some("Con vật", "Màu sắc", "Số đếm"),
  2: some("Con vật", "Màu sắc", "Số đếm", "Gia đình"),
  3: some("Gia đình", "Đồ dùng học tập", "Cơ thể", "Con vật"),
  4: some("Đồ ăn, thức uống", "Thời tiết", "Nghề nghiệp", "Cơ thể"),
  5: some("Phương tiện", "Nơi chốn", "Hoạt động", "Nghề nghiệp"),
};
