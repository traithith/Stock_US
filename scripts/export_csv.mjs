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

function formatDateTime(item) {
  if (item.createdAtStr) return item.createdAtStr;
  if (typeof item.createdAt === "string") return item.createdAt;
  if (item.createdAt && typeof item.createdAt.toDate === "function") {
    return item.createdAt.toDate().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
  }
  return "";
}

function getSortTime(item) {
  if (item.createdAt && typeof item.createdAt.toMillis === "function") {
    return item.createdAt.toMillis();
  }
  return Number(item.timestamp || 0);
}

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
  const records = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => getSortTime(a) - getSortTime(b)); // เรียงจากเก่าไปใหม่ตามลำดับการนับจริง

  const headers = [
    "ลำดับ",
    "เวลาที่บันทึก",
    "ผู้รับผิดชอบ",
    "แถวที่นับ",
    "เลข Part สินค้า",
    "ชื่อสินค้า",
    "หน่วย",
    "จำนวนในระบบ",
    "จำนวนที่นับได้",
    "ผลต่าง",
    "สถานะการ์ด",
    "สถานะระบบ",
    "สรุปสถานะ",
    "หมายเหตุ"
  ];

  const rows = records.map((item, idx) => {
    const systemQty = item.systemQty ?? item.cardQty ?? 0;
    const countedQty = item.countedQty ?? 0;
    const diff = item.diff ?? (countedQty - systemQty);

    const cardStatus =
      item.cardMatch === true ? "การ์ดตรง" :
      item.cardMatch === false ? "การ์ดไม่ตรง" : "-";

    const systemStatus =
      item.systemMatch === true ? "ระบบตรง" :
      item.systemMatch === false ? "ระบบไม่ตรง" : "-";

    const summaryStatus = diff === 0 ? "ตรงกัน" : diff < 0 ? "ขาด" : "เกิน";
    const staffName = item.staffName || item.staff || item.counterName || "ไม่ระบุผู้รับผิดชอบ";

    return [
      idx + 1,
      escapeCSV(formatDateTime(item)),
      escapeCSV(staffName),
      escapeCSV(item.row || ""),
      escapeCSV(item.partNo || ""),
      escapeCSV(item.partName || item.name || ""),
      escapeCSV(item.unit || ""),
      systemQty,
      countedQty,
      diff,
      escapeCSV(cardStatus),
      escapeCSV(systemStatus),
      escapeCSV(summaryStatus),
      escapeCSV(item.note || "")
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");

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
