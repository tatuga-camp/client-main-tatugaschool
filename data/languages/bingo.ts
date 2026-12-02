import { Language } from "../../interfaces";

export const BingoLanguage = {
  title: (language: Language) =>
    language === "th" ? "สร้างบิงโก" : "Bingo Generator",
  subtitle: (language: Language) =>
    language === "th"
      ? "สร้างการ์ดบิงโกสำหรับพิมพ์ แล้วสุ่มเรียกคำในห้องเรียน"
      : "Make bingo cards to print, then call the items in class",
  close: (language: Language) => (language === "th" ? "ปิด" : "Close"),
  tab_cards: (language: Language) => (language === "th" ? "การ์ด" : "Cards"),
  tab_caller: (language: Language) =>
    language === "th" ? "สุ่มเรียก" : "Caller",

  // Setup
  card_title: (language: Language) =>
    language === "th" ? "ชื่อบนการ์ด" : "Card title",
  default_card_title: (_language: Language) => "BINGO",
  items: (language: Language) =>
    language === "th" ? "คำหรือตัวเลข" : "Words or numbers",
  items_placeholder: (language: Language) =>
    language === "th"
      ? "พิมพ์บรรทัดละ 1 คำ\nแมว\nสุนัข\nนก"
      : "Type one per line\ncat\ndog\nbird",
  items_hint: (language: Language) =>
    language === "th"
      ? "บรรทัดละ 1 รายการ หรือวางรายการที่คั่นด้วยเครื่องหมายจุลภาค"
      : "One item per line, or paste a list separated by commas.",
  items_count: (language: Language, have: number, need: number) =>
    language === "th"
      ? `${have} รายการ (ต้องมีอย่างน้อย ${need})`
      : `${have} item${have === 1 ? "" : "s"} (at least ${need} needed)`,
  items_missing: (language: Language, missing: number) =>
    language === "th"
      ? `เพิ่มอีก ${missing} รายการเพื่อสร้างการ์ด`
      : `Add ${missing} more item${missing === 1 ? "" : "s"} to make cards`,
  fill_numbers: (language: Language) =>
    language === "th" ? "เติมตัวเลข" : "Fill with numbers",
  replace_items_confirm: (language: Language) =>
    language === "th"
      ? "แทนที่รายการที่พิมพ์ไว้ด้วยตัวเลขใช่ไหม"
      : "Replace the items you typed with numbers?",
  grid_size: (language: Language) =>
    language === "th" ? "ขนาดตาราง" : "Grid size",
  free_center: (language: Language) =>
    language === "th" ? "ช่องฟรีตรงกลาง" : "Free space in the middle",
  free_center_even: (language: Language) =>
    language === "th"
      ? "ตาราง 4×4 ไม่มีช่องตรงกลาง"
      : "A 4×4 grid has no middle cell",
  free_cell: (language: Language) => (language === "th" ? "ฟรี" : "FREE"),
  cards_for: (language: Language) =>
    language === "th" ? "จำนวนการ์ด" : "How many cards",
  per_student: (language: Language, count: number) =>
    language === "th"
      ? `นักเรียนคนละใบ (${count})`
      : `One per student (${count})`,
  custom_count: (language: Language) =>
    language === "th" ? "กำหนดเอง" : "Set a number",
  custom_count_label: (language: Language) =>
    language === "th" ? "จำนวนการ์ด" : "Number of cards",
  no_students: (language: Language) =>
    language === "th"
      ? "วิชานี้ยังไม่มีนักเรียน จึงกำหนดจำนวนการ์ดเองแทน"
      : "This subject has no students yet, so set a number instead.",
  per_page: (language: Language) =>
    language === "th" ? "การ์ดต่อหน้ากระดาษ" : "Cards per page",

  temporary_note: (language: Language) =>
    language === "th"
      ? "บันทึกไว้ในเครื่องนี้เท่านั้นและอาจถูกล้างได้ พิมพ์หรือบันทึกเป็น PDF เพื่อเก็บการ์ดไว้"
      : "Saved on this device only and may be cleared. Print or save a PDF to keep your cards.",

  // Preview
  page_of: (language: Language, page: number, total: number) =>
    language === "th"
      ? `หน้า ${page} จาก ${total} · A4`
      : `Page ${page} of ${total} · A4`,
  previous_page: (language: Language) =>
    language === "th" ? "หน้าก่อนหน้า" : "Previous page",
  next_page: (language: Language) =>
    language === "th" ? "หน้าถัดไป" : "Next page",
  shuffle: (language: Language) => (language === "th" ? "สุ่มใหม่" : "Shuffle"),
  empty_title: (language: Language) =>
    language === "th" ? "การ์ดจะแสดงที่นี่" : "Your cards will appear here",
  card_number: (language: Language, n: number) =>
    language === "th" ? `ใบที่ ${n}` : `Card ${n}`,
  name_line: (language: Language) => (language === "th" ? "ชื่อ" : "Name"),
  // With nothing to print yet the button is disabled and shows no number.
  print_pages: (language: Language, count: number) =>
    language === "th"
      ? count === 0
        ? "พิมพ์การ์ด"
        : `พิมพ์ ${count} หน้า`
      : count === 0
        ? "Print cards"
        : `Print ${count} page${count === 1 ? "" : "s"}`,
  start_calling: (language: Language) =>
    language === "th" ? "เริ่มสุ่มเรียก" : "Start calling",

  // Caller
  call_next: (language: Language) =>
    language === "th" ? "เรียกคำถัดไป" : "Call next",
  call_first: (language: Language) =>
    language === "th" ? "เริ่มเรียก" : "Call the first one",
  call_hint: (language: Language) =>
    language === "th" ? "หรือกด Space" : "or press Space",
  ready: (language: Language) => (language === "th" ? "พร้อมแล้ว" : "Ready"),
  all_called: (language: Language) =>
    language === "th" ? "เรียกครบทุกรายการแล้ว" : "Every item has been called",
  called_count: (language: Language, called: number, total: number) =>
    language === "th"
      ? `เรียกแล้ว ${called} จาก ${total}`
      : `${called} of ${total} called`,
  restart: (language: Language) =>
    language === "th" ? "เริ่มเกมใหม่" : "New game",
  restart_confirm: (language: Language) =>
    language === "th"
      ? "ล้างรายการที่เรียกไปแล้วและเริ่มเกมใหม่ใช่ไหม"
      : "Clear the called items and start a new game?",
  board: (language: Language) =>
    language === "th" ? "รายการทั้งหมด" : "All items",
  winners: (language: Language) =>
    language === "th" ? "การ์ดที่บิงโกแล้ว" : "Cards with bingo",
  winners_none: (language: Language) =>
    language === "th"
      ? "ยังไม่มีการ์ดใบใดครบแถว"
      : "No card has a full line yet",
  winners_hint: (language: Language) =>
    language === "th"
      ? "ครบ 1 แถว แนวนอน แนวตั้ง หรือแนวทแยง ใช้ตรวจเมื่อนักเรียนตะโกน “บิงโก!”"
      : "One full row, column or diagonal. Use it to check a student who shouts “Bingo!”",
  caller_needs_items: (language: Language) =>
    language === "th"
      ? "เพิ่มรายการในแท็บการ์ดก่อน แล้วจึงเริ่มสุ่มเรียก"
      : "Add items on the Cards tab first, then start calling.",
} as const;
