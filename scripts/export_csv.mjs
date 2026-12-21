import fs from "fs";
import path from "path";
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore, collection, getDocs } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDykzgEIG7LYF0T7IfEw4uhv0barPxpOw4",
  authDomain: "us-store-387d1.firebaseapp.com",
  projectId: "us-store-387d1",
  storageBucket: "us-store-387d1.firebasestorage.app",
  messagingSenderId: "548996953085",
  appId: "1:548996953085:web:940b73aa4549f313385f94",
};

const COLLECTION_NAME = "stock_counts_2569";

const escapeCSV = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

async function main() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

try {
    await signInAnonymously(auth);
  } catch (e) {
    console.log("ข้าม Anonymous Auth แล้วดึงข้อมูลจาก Firestore โดยตรง...");
  }
  const snap = await getDocs(collection(db, COLLECTION_NAME));

  const records = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const headers = [
    "ลำดับ", "เวลาที่บันทึก", "ผู้รับผิดชอบ", "แถวที่นับ",
    "เลข Part สินค้า", "จำนวนที่นับได้", "จำนวนในการ์ด/ระบบ",
    "ผลต่าง", "สถานะ", "หมายเหตุ"
  ];

  const rows = records.map((item, idx) => {
    const counted = item.countedQty ?? 0;
    const baseQty = item.systemQty ?? item.cardQty ?? 0;
    const diff = item.diff ?? (counted - baseQty);
    const status = diff === 0 ? "ตรงกัน" : diff < 0 ? "ขาด" : "เกิน";

    return [
      idx + 1,
      escapeCSV(item.createdAtStr || item.createdAt || ""),
      escapeCSV(item.staffName || ""),
      escapeCSV(item.row || ""),
      escapeCSV(item.partNo || ""),
      counted,
      baseQty,
      diff,
      escapeCSV(status),
      escapeCSV(item.note || "")
    ].join(",");
  });

  // ใส่ \uFEFF (UTF-8 BOM) เพื่อให้ Excel เปิดภาษาไทยไม่เพี้ยน
  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");

  // สร้างเวลาไทย (UTC+7) สำหรับตั้งชื่อไฟล์
  const nowTH = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const stamp = nowTH.toISOString().replace(/[:T]/g, "-").slice(0, 16);

  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync(path.join("exports", "stock_latest.csv"), csvContent, "utf8");
  fs.writeFileSync(path.join("exports", `stock_${stamp}.csv`), csvContent, "utf8");

  console.log(`ส่งออกสำเร็จ ${records.length} รายการ (${stamp})`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Export error:", err);
  process.exit(1);
});
