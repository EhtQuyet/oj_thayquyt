/** Câu của từng khối mà máy chấm hiểu. {TÊN} là ô trong khối, theo tên gốc của Scratch. */
const LABELS: Record<string, string> = {
  control_wait: "đợi {DURATION} giây",
  control_repeat: "lặp lại {TIMES} lần",
  control_forever: "liên tục",
  control_if: "nếu {CONDITION} thì",
  control_if_else: "nếu {CONDITION} thì",
  control_wait_until: "đợi đến khi {CONDITION}",
  control_repeat_until: "lặp lại cho đến khi {CONDITION}",
  control_while: "lặp lại khi {CONDITION}",
  control_for_each: "với mỗi {VARIABLE} trong {VALUE}",
  control_stop: "dừng {STOP_OPTION}",
  event_broadcast: "phát tin {BROADCAST_INPUT}",
  event_broadcastandwait: "phát tin {BROADCAST_INPUT} và đợi",
  looks_say: "nói {MESSAGE}",
  looks_sayforsecs: "nói {MESSAGE} trong {SECS} giây",
  sensing_askandwait: "hỏi {QUESTION} và đợi",
  sensing_answer: "trả lời",
  sensing_timer: "đồng hồ bấm giờ",
  sensing_resettimer: "đặt lại đồng hồ bấm giờ",
  data_setvariableto: "đặt {VARIABLE} thành {VALUE}",
  data_changevariableby: "thay đổi {VARIABLE} một lượng {VALUE}",
  data_addtolist: "thêm {ITEM} vào {LIST}",
  data_deleteoflist: "xoá phần tử {INDEX} của {LIST}",
  data_deletealloflist: "xoá tất cả của {LIST}",
  data_insertatlist: "chèn {ITEM} vào vị trí {INDEX} của {LIST}",
  data_replaceitemoflist: "thay phần tử {INDEX} của {LIST} bằng {ITEM}",
  data_itemoflist: "phần tử {INDEX} của {LIST}",
  data_itemnumoflist: "vị trí của {ITEM} trong {LIST}",
  data_lengthoflist: "độ dài của {LIST}",
  data_listcontainsitem: "{LIST} chứa {ITEM}",
  operator_add: "{NUM1} + {NUM2}",
  operator_subtract: "{NUM1} - {NUM2}",
  operator_multiply: "{NUM1} * {NUM2}",
  operator_divide: "{NUM1} / {NUM2}",
  operator_random: "số ngẫu nhiên từ {FROM} đến {TO}",
  operator_gt: "{OPERAND1} > {OPERAND2}",
  operator_lt: "{OPERAND1} < {OPERAND2}",
  operator_equals: "{OPERAND1} = {OPERAND2}",
  operator_and: "{OPERAND1} và {OPERAND2}",
  operator_or: "{OPERAND1} hoặc {OPERAND2}",
  operator_not: "không phải {OPERAND}",
  operator_join: "kết hợp {STRING1} {STRING2}",
  operator_letter_of: "ký tự thứ {LETTER} của {STRING}",
  operator_length: "độ dài của {STRING}",
  operator_contains: "{STRING1} chứa {STRING2}",
  operator_mod: "{NUM1} chia lấy dư {NUM2}",
  operator_round: "làm tròn {NUM}",
  operator_mathop: "{OPERATOR} của {NUM}",
  argument_reporter_string_number: "{VALUE}",
  argument_reporter_boolean: "{VALUE}",
  procedures_call: "",
};

/** Khối hay gặp mà máy chấm không làm được. Chỉ để gọi đúng tên khi báo cho học sinh. */
const STRANGE: Record<string, string> = {
  control_create_clone_of: "tạo bản sao",
  control_delete_this_clone: "xoá bản sao này",
  sensing_touchingobject: "đang chạm",
  sensing_touchingcolor: "đang chạm màu",
  sensing_coloristouchingcolor: "màu đang chạm màu",
  sensing_distanceto: "khoảng cách đến",
  sensing_keypressed: "phím được bấm",
  sensing_mousedown: "chuột được nhấn",
  sensing_mousex: "toạ độ x con trỏ chuột",
  sensing_mousey: "toạ độ y con trỏ chuột",
  sensing_loudness: "độ ồn",
  sensing_current: "ngày giờ hiện tại",
  sensing_dayssince2000: "số ngày kể từ năm 2000",
  sensing_username: "tên tài khoản",
  sensing_of: "thuộc tính của nhân vật khác",
  motion_xposition: "toạ độ x",
  motion_yposition: "toạ độ y",
  motion_direction: "hướng",
  looks_size: "kích thước",
  looks_costumenumbername: "trang phục",
  looks_backdropnumbername: "phông nền",
  sound_volume: "âm lượng",
};

export const isKnown = (op: string) => Object.hasOwn(LABELS, op);

/** Khối chỉ để nhìn hay để nghe: máy chấm bỏ qua, coi như chạy xong ngay. */
export const isIgnored = (op: string) =>
  !isKnown(op) &&
  !Object.hasOwn(STRANGE, op) &&
  (/^(motion|looks|sound|pen|music)_/.test(op) ||
    /^data_(show|hide)(variable|list)$/.test(op) ||
    op === "sensing_setdragmode");

export const labelOf = (op: string) =>
  (Object.hasOwn(LABELS, op) && LABELS[op]) || (Object.hasOwn(STRANGE, op) && STRANGE[op]) || op;
