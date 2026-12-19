/**
 * 67Croissants seed script.
 *
 * Design goals:
 * - Idempotent: safe to re-run; uses fixed IDs + upserts.
 * - Explicit seed modes:
 *     SEED_MODE=production   → catalog, coupons and offers only. Never creates
 *                              users, demo credentials or transactional data.
 *     SEED_MODE=development  → one designated testing customer and their
 *                              cart/wishlist, plus the catalog. Default outside
 *                              production.
 *     SEED_MODE=qa           → all demo customers, addresses, cart/wishlist and
 *                              sample orders for QA fixtures.
 *     SEED_DEMO_DATA=true    → legacy alias for qa (ignored in production).
 *     SEED_DEMO_DATA=false   → catalog-only seed.
 * - No admin fixture is ever created by the seed.
 * - Local assets only: product/category images point at /images/... files
 *   shipped in this repository (optimized WebP photos where a verified
 *   product photo exists, otherwise the original SVG illustration fallback —
 *   no external CDN dependency).
 * - Never inserts plaintext passwords; always bcrypt-hashes.
 * - Never grants ADMIN via public registration paths (registration API always
 *   creates CUSTOMER users).
 */

import {
  PrismaClient,
  Role,
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  DeliveryOption,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { PRODUCT_IMAGES } from "./product-images";
import { createHash } from "crypto";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

// Load .env when present so `tsx prisma/seed.ts` works without the Prisma CLI.
// Does not override already-set process.env values.
function loadEnvFile(): void {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvFile();

const prisma = new PrismaClient();

const img = (name: string) => `/images/products/${name}.svg`;
const catImg = (name: string) => `/images/categories/${name}.svg`;
const offerImg = (name: string) => `/images/offers/${name}.svg`;

/** Stable IDs so re-seeding upserts instead of duplicating. */
const id = (prefix: string, key: string) =>
  `seed_${prefix}_${createHash("sha1").update(key).digest("hex").slice(0, 16)}`;

const PRODUCT_STOCK = 80;
const LOW_STOCK_SKUS = new Set(["SKU-BROCCOLI", "SKU-WATERMELON"]);

type SeedUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
};

const demoUsers: SeedUser[] = [
  {
    id: id("user", "customer@67croissants.local"),
    name: "Priya Sharma",
    email: "customer@67croissants.local",
    phone: "9876501234",
    password: "customer123",
    role: Role.CUSTOMER,
  },
  {
    id: id("user", "rahul@example.com"),
    name: "Rahul Verma",
    email: "rahul@example.com",
    phone: "9812345678",
    password: "test1234",
    role: Role.CUSTOMER,
  },
  {
    id: id("user", "ananya@example.com"),
    name: "Ananya Iyer",
    email: "ananya@example.com",
    phone: "9823456789",
    password: "test1234",
    role: Role.CUSTOMER,
  },
  {
    id: id("user", "vikram@example.com"),
    name: "Vikram Singh",
    email: "vikram@example.com",
    phone: "9834567890",
    password: "test1234",
    role: Role.CUSTOMER,
  },
];

type SeedAddress = {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

const demoAddresses: SeedAddress[] = [
  {
    id: id("addr", "priya-home"),
    userId: demoUsers[0].id,
    label: "Home",
    fullName: "Priya Sharma",
    phone: "9876501234",
    line1: "B-402, Green Meadows Apartments",
    line2: "67 Lane",
    city: "Kollam",
    state: "Kerala",
    pincode: "676767",
    isDefault: true,
  },
  {
    id: id("addr", "priya-office"),
    userId: demoUsers[0].id,
    label: "Office",
    fullName: "Priya Sharma",
    phone: "9876501234",
    line1: "67Croissants, 67 Lane",
    city: "Kollam",
    state: "Kerala",
    pincode: "676767",
    isDefault: false,
  },
  {
    id: id("addr", "rahul-home"),
    userId: demoUsers[1].id,
    label: "Home",
    fullName: "Rahul Verma",
    phone: "9812345678",
    line1: "12, Lake View Residency",
    line2: "Palm Grove Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400053",
    isDefault: true,
  },
  {
    id: id("addr", "ananya-home"),
    userId: demoUsers[2].id,
    label: "Home",
    fullName: "Ananya Iyer",
    phone: "9823456789",
    line1: "87, Rose Villa",
    line2: "TTK Road",
    city: "Chennai",
    state: "Tamil Nadu",
    pincode: "600018",
    isDefault: true,
  },
  {
    id: id("addr", "vikram-home"),
    userId: demoUsers[3].id,
    label: "Home",
    fullName: "Vikram Singh",
    phone: "9834567890",
    line1: "C-19, Green Park Extension",
    city: "New Delhi",
    state: "Delhi",
    pincode: "110016",
    isDefault: true,
  },
];

type SeedCategory = {
  slug: string;
  name: string;
  description: string;
  image: string;
  sortOrder: number;
};

const categories: SeedCategory[] = [
  { slug: "fruits", name: "Fruits", description: "Fresh seasonal fruits picked for you.", image: catImg("fruits"), sortOrder: 1 },
  { slug: "vegetables", name: "Vegetables", description: "Farm-fresh vegetables delivered daily.", image: catImg("vegetables"), sortOrder: 2 },
  { slug: "dairy", name: "Dairy", description: "Milk, cheese, paneer and more.", image: catImg("dairy"), sortOrder: 3 },
  { slug: "bakery", name: "Bakery", description: "Fresh breads and bakery delights.", image: catImg("bakery"), sortOrder: 4 },
  { slug: "meat-seafood", name: "Meat & Seafood", description: "Premium cuts of meat and fresh seafood.", image: catImg("meat-seafood"), sortOrder: 5 },
  { slug: "beverages", name: "Beverages", description: "Juices, coffee, tea and cold drinks.", image: catImg("beverages"), sortOrder: 6 },
  { slug: "snacks", name: "Snacks", description: "Chips, biscuits and tasty snacks.", image: catImg("snacks"), sortOrder: 7 },
  { slug: "breakfast", name: "Breakfast", description: "Start your day right.", image: catImg("breakfast"), sortOrder: 8 },
  { slug: "pantry", name: "Pantry", description: "Staples for your everyday cooking.", image: catImg("pantry"), sortOrder: 9 },
  { slug: "rice-grains", name: "Rice & Grains", description: "Rice, dal, atta and grains.", image: catImg("rice-grains"), sortOrder: 10 },
  { slug: "personal-care", name: "Personal Care", description: "Shampoo, soap and personal care.", image: catImg("personal-care"), sortOrder: 11 },
  { slug: "household", name: "Household", description: "Cleaning and household essentials.", image: catImg("household"), sortOrder: 12 },
];

type SeedProduct = {
  name: string;
  slug: string;
  brand: string;
  category: string;
  unit: string;
  price: number;
  mrp: number;
  rating: number;
  ratingCount: number;
  desc: string;
  image: string;
  featured?: boolean;
  popular?: boolean;
  isNew?: boolean;
  info?: string;
  stock?: number;
};

const products: SeedProduct[] = [
  // Dairy
  { name: "Fresh Full Cream Milk", slug: "full-cream-milk", brand: "Amul", category: "dairy", unit: "1 L Pouch", price: 66, mrp: 70, rating: 4.7, ratingCount: 2310, desc: "Amul Full Cream Milk — rich, creamy and full-fat. Perfect for tea, coffee and cooking.", image: img("full-cream-milk"), featured: true, popular: true, info: "Energy 225 kcal, Protein 8.5g, Fat 16g per 200ml" },
  { name: "Toned Milk", slug: "toned-milk", brand: "Amul", category: "dairy", unit: "500 ml Pouch", price: 29, mrp: 32, rating: 4.5, ratingCount: 1450, desc: "Everyday toned milk with balanced fat, ideal for daily consumption.", image: img("toned-milk"), popular: true, info: "Energy 157 kcal, Protein 10g, Fat 3g per 200ml" },
  { name: "Farm Fresh Eggs (6 pcs)", slug: "farm-fresh-eggs", brand: "CountryMade", category: "dairy", unit: "6 pcs", price: 48, mrp: 54, rating: 4.6, ratingCount: 3210, desc: "Farm-fresh brown eggs rich in protein. Great for breakfast.", image: img("farm-fresh-eggs"), featured: true, popular: true, info: "6g protein per egg" },
  { name: "Fresh Paneer", slug: "paneer-fresh", brand: "Amul", category: "dairy", unit: "200 g", price: 68, mrp: 75, rating: 4.6, ratingCount: 980, desc: "Soft, fresh paneer made from full cream milk. Perfect for curries.", image: img("paneer-fresh"), featured: true, popular: true },
  { name: "Salted Butter", slug: "salted-butter", brand: "Amul", category: "dairy", unit: "100 g", price: 55, mrp: 60, rating: 4.7, ratingCount: 1240, desc: "Creamy salted butter made from fresh cream.", image: img("salted-butter") },
  { name: "Processed Cheese Slices", slug: "processed-cheese-slices", brand: "Amul", category: "dairy", unit: "200 g (20 slices)", price: 120, mrp: 130, rating: 4.5, ratingCount: 890, desc: "Convenient cheese slices perfect for sandwiches and burgers.", image: img("processed-cheese-slices") },
  { name: "Greek Yogurt", slug: "greek-yogurt", brand: "Epigamia", category: "dairy", unit: "120 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 540, desc: "Thick and creamy Greek yogurt with natural probiotics.", image: img("greek-yogurt") },
  { name: "Countryside Curd", slug: "countryside-curd", brand: "Countrymade", category: "dairy", unit: "400 g", price: 40, mrp: 45, rating: 4.5, ratingCount: 720, desc: "Fresh set curd made from farm-fresh milk.", image: img("countryside-curd") },

  // Bakery
  { name: "100% Whole Wheat Brown Bread", slug: "brown-bread", brand: "The Harvest Gold", category: "bakery", unit: "400 g", price: 45, mrp: 52, rating: 4.5, ratingCount: 1560, desc: "Soft and healthy whole wheat bread, perfect for sandwiches.", image: img("brown-bread"), featured: true, popular: true, info: "Rich in fibre and whole grains" },
  { name: "Classic White Bread", slug: "white-bread", brand: "Britannia", category: "bakery", unit: "400 g", price: 40, mrp: 46, rating: 4.3, ratingCount: 1100, desc: "Soft classic sandwich bread for everyday use.", image: img("white-bread") },
  { name: "Butter Croissant (2 pcs)", slug: "butter-croissant", brand: "67Croissants Bakes", category: "bakery", unit: "2 pcs", price: 120, mrp: 140, rating: 4.6, ratingCount: 310, desc: "Flaky, buttery croissants baked fresh in-house.", image: img("butter-croissant"), isNew: true },
  { name: "Multi-Grain Bread", slug: "multi-grain-bread", brand: "The Harvest Gold", category: "bakery", unit: "400 g", price: 55, mrp: 62, rating: 4.4, ratingCount: 420, desc: "Healthy multi-grain bread with seeds and oats.", image: img("multi-grain-bread") },

  // Fruits
  { name: "Elakkai Bananas", slug: "bananas-elakkai", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 45, mrp: 52, rating: 4.6, ratingCount: 1780, desc: "Sweet, ripe Elakkai (Yelakki) bananas, rich in potassium.", image: img("bananas-elakkai"), featured: true, popular: true },
  { name: "Royal Gala Apples", slug: "apples-gala", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 240, mrp: 280, rating: 4.5, ratingCount: 980, desc: "Crisp and juicy Royal Gala apples, premium graded.", image: img("apples-gala") },
  { name: "Fuji Apples (Graded)", slug: "apple-fuji-graded", brand: "67Croissants Select", category: "fruits", unit: "4 pcs", price: 150, mrp: 175, rating: 4.6, ratingCount: 640, desc: "Sweet and crunchy Fuji apples, individually graded.", image: img("apple-fuji-graded"), featured: true },
  { name: "Nagpur Oranges", slug: "oranges-nagpur", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 90, mrp: 105, rating: 4.5, ratingCount: 830, desc: "Sweet and tangy Nagpur oranges, loaded with vitamin C.", image: img("oranges-nagpur") },
  { name: "Green Seedless Grapes", slug: "green-grapes", brand: "67Croissants Select", category: "fruits", unit: "500 g", price: 85, mrp: 99, rating: 4.4, ratingCount: 560, desc: "Crunchy, sweet seedless green grapes.", image: img("green-grapes") },
  { name: "Alphonso Mangoes", slug: "alphonso-mangoes", brand: "67Croissants Select", category: "fruits", unit: "6 pcs", price: 420, mrp: 480, rating: 4.8, ratingCount: 410, desc: "Premium Alphonso mangoes with rich, creamy flesh.", image: img("alphonso-mangoes") },
  { name: "Fresh Strawberries", slug: "fresh-strawberries", brand: "67Croissants Select", category: "fruits", unit: "250 g", price: 160, mrp: 190, rating: 4.7, ratingCount: 520, desc: "Plump, juicy strawberries for desserts and snacking.", image: img("fresh-strawberries") },
  { name: "Watermelon", slug: "watermelon", brand: "67Croissants Select", category: "fruits", unit: "1 pc (approx 3 kg)", price: 90, mrp: 110, rating: 4.3, ratingCount: 380, desc: "Sweet, hydrating watermelon, perfect for summers.", image: img("watermelon"), stock: 3 },

  // Vegetables
  { name: "Tomato (Local)", slug: "tomato-local", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 1650, desc: "Farm-fresh local tomatoes, ripe and ready to use.", image: img("tomato-local"), featured: true, popular: true },
  { name: "Silver Onions", slug: "silver-onion", brand: "67Croissants Farm", category: "vegetables", unit: "1 kg", price: 40, mrp: 45, rating: 4.6, ratingCount: 2100, desc: "Crisp silver onions essential for everyday cooking.", image: img("silver-onion"), popular: true },
  { name: "Kufri Potatoes", slug: "potatoes-kufri", brand: "67Croissants Farm", category: "vegetables", unit: "1 kg", price: 35, mrp: 40, rating: 4.5, ratingCount: 1980, desc: "Great for curries, chips and everyday cooking.", image: img("potatoes-kufri"), popular: true },
  { name: "Fresh Carrots", slug: "carrots-fresh", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 40, mrp: 46, rating: 4.5, ratingCount: 760, desc: "Crunchy, sweet carrots rich in beta-carotene.", image: img("carrots-fresh") },
  { name: "Palak (Spinach) Bunch", slug: "palak-spinach", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 25, mrp: 30, rating: 4.4, ratingCount: 620, desc: "Fresh green palak leaves, great for palak paneer and saag.", image: img("palak-spinach") },
  { name: "Green Capsicum", slug: "green-capsicum", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 55, mrp: 62, rating: 4.4, ratingCount: 540, desc: "Fresh, crisp green bell peppers.", image: img("green-capsicum") },
  { name: "Cucumber", slug: "cucumber", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 20, mrp: 24, rating: 4.3, ratingCount: 480, desc: "Cool and crisp cucumbers for salads and snacks.", image: img("cucumber") },
  { name: "Broccoli", slug: "broccoli", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 70, mrp: 80, rating: 4.5, ratingCount: 300, desc: "Nutrient-rich fresh broccoli florets.", image: img("broccoli"), stock: 0 },
  { name: "Cabbage", slug: "cabbage", brand: "67Croissants Farm", category: "vegetables", unit: "1 pc", price: 30, mrp: 34, rating: 4.3, ratingCount: 410, desc: "Fresh and crunchy green cabbage.", image: img("cabbage") },
  { name: "Button Mushrooms", slug: "button-mushrooms", brand: "67Croissants Farm", category: "vegetables", unit: "200 g", price: 65, mrp: 75, rating: 4.5, ratingCount: 330, desc: "Clean, fresh button mushrooms for curries and stir-fries.", image: img("button-mushrooms") },
  { name: "Garlic", slug: "garlic", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 45, mrp: 50, rating: 4.4, ratingCount: 520, desc: "Aromatic fresh garlic for flavourful cooking.", image: img("garlic") },
  { name: "Ginger", slug: "ginger", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 480, desc: "Fresh ginger root for everyday cooking and tea.", image: img("ginger") },
  { name: "Lemons", slug: "lemons", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 40, mrp: 45, rating: 4.5, ratingCount: 600, desc: "Juicy lemons rich in vitamin C.", image: img("lemons") },
  { name: "Cauliflower", slug: "cauliflower", brand: "67Croissants Farm", category: "vegetables", unit: "1 pc", price: 45, mrp: 50, rating: 4.3, ratingCount: 350, desc: "Fresh white cauliflower florets.", image: img("cauliflower") },
  { name: "Green Beans", slug: "green-beans", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 30, mrp: 34, rating: 4.3, ratingCount: 300, desc: "Tender fresh green beans for Indian cooking.", image: img("green-beans") },
  { name: "Fresh Corn Cob", slug: "fresh-corn-cob", brand: "67Croissants Farm", category: "vegetables", unit: "2 pcs", price: 40, mrp: 45, rating: 4.4, ratingCount: 280, desc: "Sweet fresh corn cobs for grilling and roasting.", image: img("fresh-corn-cob") },
  { name: "Green Chillies", slug: "green-chillies", brand: "67Croissants Farm", category: "vegetables", unit: "100 g", price: 15, mrp: 18, rating: 4.3, ratingCount: 320, desc: "Fresh green chillies for that extra kick.", image: img("green-chillies") },

  // Meat & Seafood
  { name: "Chicken Curry Cut (Boneless)", slug: "chicken-curry-cut", brand: "67Croissants Meat", category: "meat-seafood", unit: "500 g", price: 220, mrp: 250, rating: 4.5, ratingCount: 780, desc: "Fresh, hygienically packed boneless chicken for curries.", image: img("chicken-curry-cut"), featured: true, popular: true },
  { name: "Country Chicken (Whole)", slug: "country-chicken", brand: "67Croissants Meat", category: "meat-seafood", unit: "1 kg", price: 480, mrp: 540, rating: 4.6, ratingCount: 320, desc: "Farm-raised country chicken, full of flavour.", image: img("country-chicken") },
  { name: "Rohu Fish (Fresh Cut)", slug: "rohu-fish", brand: "67Croissants Meat", category: "meat-seafood", unit: "500 g", price: 210, mrp: 240, rating: 4.4, ratingCount: 410, desc: "Fresh river fish, cleaned and cut to order.", image: img("rohu-fish") },
  { name: "Atlantic Salmon Fillets", slug: "atlantic-salmon", brand: "67Croissants Meat", category: "meat-seafood", unit: "250 g", price: 420, mrp: 480, rating: 4.6, ratingCount: 210, desc: "Premium salmon fillets rich in omega-3.", image: img("atlantic-salmon"), isNew: true },

  // Beverages
  { name: "Real Orange Juice", slug: "real-orange-juice", brand: "Real", category: "beverages", unit: "1 L", price: 120, mrp: 135, rating: 4.5, ratingCount: 860, desc: "100% fruit juice with no added sugar.", image: img("real-orange-juice"), popular: true },
  { name: "Taj Mahal Tea (Leaf)", slug: "taj-mahal-tea", brand: "Taj Mahal", category: "beverages", unit: "500 g", price: 380, mrp: 420, rating: 4.6, ratingCount: 940, desc: "Premium Assam tea leaves for a strong brew.", image: img("taj-mahal-tea") },
  { name: "Bru Instant Coffee", slug: "bru-instant-coffee", brand: "Bru", category: "beverages", unit: "100 g", price: 145, mrp: 160, rating: 4.4, ratingCount: 720, desc: "Rich and aromatic instant coffee powder.", image: img("bru-instant-coffee") },
  { name: "Coca-Cola (24 cans)", slug: "coca-cola-cans", brand: "Coca-Cola", category: "beverages", unit: "330 ml x 24", price: 650, mrp: 720, rating: 4.3, ratingCount: 610, desc: "Classic chilled cola cans for the whole family.", image: img("coca-cola-cans") },
  { name: "Mineral Water (Pack of 12)", slug: "mineral-water", brand: "Bisleri", category: "beverages", unit: "1 L x 12", price: 168, mrp: 180, rating: 4.6, ratingCount: 1100, desc: "Trusted, safe and purified mineral water.", image: img("mineral-water") },

  // Snacks
  { name: "Classic Salted Potato Chips", slug: "salted-potato-chips", brand: "Lay's", category: "snacks", unit: "120 g", price: 30, mrp: 35, rating: 4.4, ratingCount: 1250, desc: "Crispy, golden salted chips.", image: img("salted-potato-chips"), popular: true },
  { name: "Parle-G Biscuits", slug: "parle-g-biscuits", brand: "Parle", category: "snacks", unit: "500 g", price: 58, mrp: 65, rating: 4.6, ratingCount: 2100, desc: "India's favourite glucose biscuits.", image: img("parle-g-biscuits"), popular: true },
  { name: "Oreo Chocolate Sandwich Biscuits", slug: "oreo-biscuits", brand: "Cadbury Oreo", category: "snacks", unit: "400 g", price: 110, mrp: 125, rating: 4.6, ratingCount: 1500, desc: "The classic dunking cookie, everyone's favourite.", image: img("oreo-biscuits") },
  { name: "Haldiram's Bhujia", slug: "haldiram-bhujia", brand: "Haldiram's", category: "snacks", unit: "200 g", price: 68, mrp: 75, rating: 4.6, ratingCount: 980, desc: "Crispy, spicy sev bhujia — a perfect tea-time snack.", image: img("haldiram-bhujia") },
  { name: "Potato Wafers", slug: "potato-wafers", brand: "Balaji", category: "snacks", unit: "150 g", price: 30, mrp: 35, rating: 4.3, ratingCount: 640, desc: "Thin, crispy salted potato wafers.", image: img("potato-wafers") },

  // Breakfast
  { name: "Kellogg's Corn Flakes", slug: "kelloggs-corn-flakes", brand: "Kellogg's", category: "breakfast", unit: "475 g", price: 125, mrp: 140, rating: 4.5, ratingCount: 820, desc: "Crunchy toasted corn flakes for a bright morning.", image: img("kelloggs-corn-flakes"), popular: true },
  { name: "Instant Oats", slug: "instant-oats", brand: "Saffola", category: "breakfast", unit: "1 kg", price: 215, mrp: 240, rating: 4.5, ratingCount: 690, desc: "Heart-friendly instant oats for a wholesome breakfast.", image: img("instant-oats") },
  { name: "Muesli with Fruits", slug: "muesli-fruits", brand: "Kellogg's", category: "breakfast", unit: "500 g", price: 290, mrp: 320, rating: 4.4, ratingCount: 340, desc: "Crispy muesli packed with dried fruits and nuts.", image: img("muesli-fruits") },

  // Pantry
  { name: "Fortune Sunflower Refined Oil", slug: "sunflower-oil", brand: "Fortune", category: "pantry", unit: "1 L", price: 155, mrp: 175, rating: 4.5, ratingCount: 1280, desc: "Light and healthy refined sunflower oil for everyday cooking.", image: img("sunflower-oil"), popular: true },
  { name: "Nature Fresh Organics Pure Honey", slug: "pure-honey", brand: "Nature Fresh", category: "pantry", unit: "500 g", price: 275, mrp: 315, rating: 4.6, ratingCount: 420, desc: "100% pure and natural honey, processed at low temperatures.", image: img("pure-honey") },
  { name: "Dabur Dettol Disinfectant", slug: "dettol-disinfectant", brand: "Dettol", category: "pantry", unit: "750 ml", price: 150, mrp: 165, rating: 4.7, ratingCount: 890, desc: "Trusted disinfectant for floors and surfaces.", image: img("dettol-disinfectant") },
  { name: "Kissan Tomato Ketchup", slug: "kissan-ketchup", brand: "Kissan", category: "pantry", unit: "500 g", price: 65, mrp: 72, rating: 4.4, ratingCount: 540, desc: "Thick, tangy tomato ketchup.", image: img("kissan-ketchup") },
  { name: "Maggi 2-Minute Noodles", slug: "maggi-noodles", brand: "Maggi", category: "pantry", unit: "280 g (4 pack)", price: 56, mrp: 65, rating: 4.6, ratingCount: 2400, desc: "India's most loved instant noodles with tastemaker.", image: img("maggi-noodles"), popular: true },
  { name: "Parle Marie Gold Biscuits", slug: "marie-gold", brand: "Parle", category: "pantry", unit: "300 g", price: 40, mrp: 46, rating: 4.5, ratingCount: 760, desc: "Light and crispy Marie biscuits.", image: img("marie-gold") },
  { name: "Tata Salt", slug: "tata-salt", brand: "Tata", category: "pantry", unit: "1 kg", price: 28, mrp: 32, rating: 4.7, ratingCount: 1700, desc: "Iodised crystal salt — trusted for generations.", image: img("tata-salt") },
  { name: "Everest Garam Masala", slug: "everest-garam-masala", brand: "Everest", category: "pantry", unit: "100 g", price: 75, mrp: 85, rating: 4.6, ratingCount: 640, desc: "Aromatic blend of spices for rich flavour.", image: img("everest-garam-masala") },

  // Rice & Grains
  { name: "India Gate Classic Basmati Rice", slug: "basmati-rice-premium", brand: "India Gate", category: "rice-grains", unit: "1 kg", price: 180, mrp: 205, rating: 4.6, ratingCount: 1320, desc: "Long-grain aged basmati rice with a delicate aroma.", image: img("basmati-rice-premium"), featured: true, popular: true },
  { name: "Aashirvaad Whole Wheat Atta", slug: "aashirvaad-atta", brand: "Aashirvaad", category: "rice-grains", unit: "5 kg", price: 285, mrp: 320, rating: 4.7, ratingCount: 2100, desc: "100% whole wheat flour for soft, fluffy rotis.", image: img("aashirvaad-atta"), popular: true, info: "High in fibre" },
  { name: "Toor Dal (Arhar) 1kg", slug: "toor-dal", brand: "Tata Sampann", category: "rice-grains", unit: "1 kg", price: 165, mrp: 185, rating: 4.5, ratingCount: 980, desc: "Sun-dried, unpolished toor dal rich in protein.", image: img("toor-dal"), popular: true },
  { name: "Moong Dal", slug: "moong-dal", brand: "Tata Sampann", category: "rice-grains", unit: "500 g", price: 80, mrp: 90, rating: 4.5, ratingCount: 540, desc: "Bright, washed yellow moong dal, easy to digest.", image: img("moong-dal") },
  { name: "Brown Rice (Organic)", slug: "brown-rice-organic", brand: "Organic Tattva", category: "rice-grains", unit: "1 kg", price: 145, mrp: 165, rating: 4.4, ratingCount: 380, desc: "Nutritious unpolished organic brown rice.", image: img("brown-rice-organic") },
  { name: "Chana Dal", slug: "chana-dal", brand: "Tata Sampann", category: "rice-grains", unit: "1 kg", price: 110, mrp: 125, rating: 4.5, ratingCount: 620, desc: "Sweet and nutty chana dal for everyday dals.", image: img("chana-dal") },

  // Personal Care
  { name: "Dove Shampoo (Anti-Dandruff)", slug: "dove-shampoo", brand: "Dove", category: "personal-care", unit: "340 ml", price: 265, mrp: 300, rating: 4.5, ratingCount: 820, desc: "Gentle, nourishing anti-dandruff shampoo.", image: img("dove-shampoo") },
  { name: "Dettol Original Soap", slug: "dettol-soap", brand: "Dettol", category: "personal-care", unit: "125 g x 3", price: 88, mrp: 100, rating: 4.7, ratingCount: 1900, desc: "Trusted antibacterial bathing soap for the family.", image: img("dettol-soap"), popular: true },
  { name: "Colgate MaxFresh Toothpaste", slug: "colgate-maxfresh", brand: "Colgate", category: "personal-care", unit: "150 g", price: 110, mrp: 125, rating: 4.5, ratingCount: 1100, desc: "Crystal-clear mint gel toothpaste for fresh breath.", image: img("colgate-maxfresh"), popular: true },

  // Household
  { name: "Lizol Citrus Floor Cleaner", slug: "lizol-floor-cleaner", brand: "Lizol", category: "household", unit: "975 ml", price: 130, mrp: 145, rating: 4.5, ratingCount: 880, desc: "Disinfectant floor cleaner with a fresh citrus scent.", image: img("lizol-floor-cleaner") },
  { name: "Vim Dishwash Liquid Gel", slug: "vim-dishwash", brand: "Vim", category: "household", unit: "750 ml", price: 110, mrp: 125, rating: 4.5, ratingCount: 1350, desc: "Powerful degreaser for sparkling clean dishes.", image: img("vim-dishwash"), popular: true },
  { name: "Godrej Mamachitale Dishwash Bar", slug: "godrej-dishwash-bar", brand: "Godrej", category: "household", unit: "300 g x 4", price: 46, mrp: 52, rating: 4.4, ratingCount: 950, desc: "Effective dishwashing bars at a great price.", image: img("godrej-dishwash-bar") },
];

// Prefer license-verified photography for products that have one; everything
// else keeps the deliberate illustration fallback defined above.
for (const p of products) {
  p.image = PRODUCT_IMAGES[p.slug] ?? p.image;
}

type SeedCoupon = {
  code: string;
  description: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minOrder: number;
  maxDiscount?: number;
  maxUsage?: number;
  expiresAt?: Date | null;
  isActive: boolean;
};

const coupons: SeedCoupon[] = [
  {
    code: "FRESH10",
    description: "Get 10% off on your order (max ₹100)",
    discountType: "PERCENT",
    discountValue: 10,
    minOrder: 299,
    maxDiscount: 100,
    maxUsage: 1000,
    isActive: true,
  },
  {
    code: "WELCOME20",
    description: "20% off for new customers (max ₹200)",
    discountType: "PERCENT",
    discountValue: 20,
    minOrder: 500,
    maxDiscount: 200,
    maxUsage: 500,
    isActive: true,
  },
  {
    code: "FLAT50",
    description: "Flat ₹50 off on orders above ₹750",
    discountType: "FIXED",
    discountValue: 50,
    minOrder: 750,
    isActive: true,
  },
  {
    code: "OLD50",
    description: "Expired coupon (demo of expiry handling)",
    discountType: "PERCENT",
    discountValue: 50,
    minOrder: 100,
    expiresAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
    isActive: false,
  },
];

type SeedOffer = {
  title: string;
  description: string;
  banner: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  categorySlug: string;
  sortOrder: number;
};

const offers: SeedOffer[] = [
  { title: "Dairy Delights — Up to 20% Off", description: "Save big on milk, paneer, cheese and more.", banner: offerImg("dairy-delights"), discountType: "PERCENT", discountValue: 20, categorySlug: "dairy", sortOrder: 1 },
  { title: "Fresh Fruits & Veggies", description: "Farm-fresh produce at unbeatable prices.", banner: offerImg("fresh-fruits-veggies"), discountType: "PERCENT", discountValue: 15, categorySlug: "vegetables", sortOrder: 2 },
  { title: "Morning Breakfast Special", description: "Kickstart your day with breakfast staples.", banner: offerImg("morning-breakfast"), discountType: "PERCENT", discountValue: 12, categorySlug: "breakfast", sortOrder: 3 },
  { title: "Pantry Fillers", description: "Stock up on cooking essentials.", banner: offerImg("pantry-fillers"), discountType: "PERCENT", discountValue: 18, categorySlug: "pantry", sortOrder: 4 },
];

const DELIVERY_AGENTS = ["Ramesh Kumar", "Suresh Yadav", "Manoj Patil", "Arjun Nair", "Deepak Gupta", "Santosh Rao"];

function discountPct(price: number, mrp: number) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

function skuFor(slug: string) {
  return `SKU-${slug.toUpperCase().replace(/-/g, "").slice(0, 12)}`;
}

type SeedMode = "production" | "development" | "qa";

function resolveSeedMode(): SeedMode {
  const raw = (process.env.SEED_MODE ?? "").trim().toLowerCase();
  if (raw === "production" || raw === "development" || raw === "qa") {
    return raw;
  }
  if (raw) {
    throw new Error(
      `Invalid SEED_MODE "${process.env.SEED_MODE}". Use production, development or qa.`
    );
  }
  if (process.env.SEED_DEMO_DATA === "false") return "production";
  if (process.env.SEED_DEMO_DATA === "true") {
    return process.env.NODE_ENV === "production" ? "production" : "qa";
  }
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

async function seedUsers(mode: SeedMode) {
  if (mode === "production") {
    console.log("  skipped users (production mode never creates demo accounts)");
    return { userMap: {} as Record<string, string> };
  }

  const passwordCache = new Map<string, string>();
  const hash = async (password: string) => {
    let h = passwordCache.get(password);
    if (!h) {
      h = await bcrypt.hash(password, 10);
      passwordCache.set(password, h);
    }
    return h;
  };

  const users = mode === "development" ? demoUsers.slice(0, 1) : demoUsers;
  const userMap: Record<string, string> = {};
  for (const u of users) {
    const passwordHash = await hash(u.password);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, phone: u.phone },
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        passwordHash,
        role: u.role,
      },
    });
    userMap[u.email] = user.id;
  }
  console.log(`  upserted ${users.length} demo customer(s)`);
  return { userMap };
}

async function seedAddresses(userMap: Record<string, string>) {
  const allowedUserIds = new Set(Object.values(userMap));
  const addresses = demoAddresses.filter((a) => allowedUserIds.has(a.userId));

  for (const a of addresses) {
    await prisma.address.upsert({
      where: { id: a.id },
      update: {
        label: a.label,
        fullName: a.fullName,
        phone: a.phone,
        line1: a.line1,
        line2: a.line2 ?? null,
        city: a.city,
        state: a.state,
        pincode: a.pincode,
        isDefault: a.isDefault,
      },
      create: a,
    });
  }
  console.log(`  upserted ${addresses.length} address(es)`);
}

async function seedCatalog() {
  const categoryMap: Record<string, string> = {};
  for (const c of categories) {
    const catId = id("cat", c.slug);
    const created = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        description: c.description,
        image: c.image,
        sortOrder: c.sortOrder,
        isActive: true,
      },
      create: {
        id: catId,
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image,
        sortOrder: c.sortOrder,
        isActive: true,
      },
    });
    categoryMap[c.slug] = created.id;
  }
  console.log(`  upserted ${categories.length} categories`);

  // Load existing products once to skip unchanged upserts on re-runs (Neon latency).
  const existingProducts = await prisma.product.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      brand: true,
      image: true,
      unit: true,
      price: true,
      mrp: true,
      categoryId: true,
      isActive: true,
      isFeatured: true,
      isPopular: true,
      isNew: true,
      inventory: { select: { sku: true, stock: true, reorderPoint: true } },
    },
  });
  const existingBySlug = new Map(existingProducts.map((p) => [p.slug, p]));

  // Reconcile existing product category IDs with the canonical category mapping.
  // This repairs partially seeded databases where a product may reference a
  // categoryId that no longer exists.
  const expectedCategoryIdBySlug = new Map<string, string>();
  for (const p of products) {
    const catId = categoryMap[p.category];
    if (catId) expectedCategoryIdBySlug.set(p.slug, catId);
  }
  for (const existing of existingProducts) {
    const expectedCatId = expectedCategoryIdBySlug.get(existing.slug);
    if (expectedCatId && existing.categoryId !== expectedCatId) {
      await prisma.product.update({
        where: { id: existing.id },
        data: { categoryId: expectedCatId },
      });
    }
  }

  let productsCreated = 0;
  let productsUpdated = 0;
  let productsSkipped = 0;

  // Small concurrency pool to speed up Neon round-trips without flooding.
  const CONCURRENCY = 8;
  const queue = [...products];
  const results = { created: 0, updated: 0, skipped: 0 };

  async function processProduct(p: SeedProduct) {
    const categoryId = categoryMap[p.category];
    if (!categoryId) throw new Error(`Unknown category ${p.category} for ${p.slug}`);

    const stock = p.stock ?? PRODUCT_STOCK;
    const sku = skuFor(p.slug);
    const reorderPoint = LOW_STOCK_SKUS.has(sku) ? Math.max(stock, 12) : 12;
    const pct = discountPct(p.price, p.mrp);
    const productId = id("prod", p.slug);
    const existing = existingBySlug.get(p.slug);

    if (existing) {
      const inv = existing.inventory;
      const unchanged =
        existing.name === p.name &&
        existing.brand === p.brand &&
        existing.image === p.image &&
        existing.unit === p.unit &&
        existing.price === p.price &&
        existing.mrp === p.mrp &&
        existing.categoryId === categoryId &&
        existing.isActive === true &&
        existing.isFeatured === !!p.featured &&
        existing.isPopular === !!p.popular &&
        existing.isNew === !!p.isNew &&
        inv &&
        inv.sku === sku &&
        inv.stock === stock &&
        inv.reorderPoint === reorderPoint;

      if (unchanged) {
        results.skipped++;
        return;
      }

      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: p.name,
          brand: p.brand,
          description: p.desc,
          image: p.image,
          unit: p.unit,
          price: p.price,
          mrp: p.mrp,
          discountPct: pct,
          rating: p.rating,
          ratingCount: p.ratingCount,
          isActive: true,
          isFeatured: !!p.featured,
          isPopular: !!p.popular,
          isNew: !!p.isNew,
          nutritionalInfo: p.info ?? null,
          categoryId,
          inventory: {
            upsert: {
              where: { productId: existing.id },
              update: { sku, stock, reorderPoint, warehouse: "Main Warehouse" },
              create: { sku, stock, reorderPoint, warehouse: "Main Warehouse" },
            },
          },
        },
      });
      results.updated++;
      return;
    }

    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        brand: p.brand,
        description: p.desc,
        image: p.image,
        unit: p.unit,
        price: p.price,
        mrp: p.mrp,
        discountPct: pct,
        rating: p.rating,
        ratingCount: p.ratingCount,
        isActive: true,
        isFeatured: !!p.featured,
        isPopular: !!p.popular,
        isNew: !!p.isNew,
        nutritionalInfo: p.info ?? null,
        categoryId,
      },
      create: {
        id: productId,
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        description: p.desc,
        image: p.image,
        unit: p.unit,
        price: p.price,
        mrp: p.mrp,
        discountPct: pct,
        rating: p.rating,
        ratingCount: p.ratingCount,
        isActive: true,
        isFeatured: !!p.featured,
        isPopular: !!p.popular,
        isNew: !!p.isNew,
        nutritionalInfo: p.info ?? null,
        categoryId,
      },
    });

    await prisma.inventory.upsert({
      where: { productId: productId },
      update: { sku, stock, reorderPoint, warehouse: "Main Warehouse" },
      create: {
        productId: productId,
        sku,
        stock,
        reorderPoint,
        warehouse: "Main Warehouse",
      },
    }).catch(async (e) => {
      // If product was created under a different id via race, attach by slug lookup.
      const row = await prisma.product.findUnique({ where: { slug: p.slug }, select: { id: true } });
      if (!row) throw e;
      await prisma.inventory.upsert({
        where: { productId: row.id },
        update: { sku, stock, reorderPoint, warehouse: "Main Warehouse" },
        create: {
          productId: row.id,
          sku,
          stock,
          reorderPoint,
          warehouse: "Main Warehouse",
        },
      });
    });
    results.created++;
  }

  async function worker() {
    for (;;) {
      const item = queue.shift();
      if (!item) return;
      await processProduct(item);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  productsCreated = results.created;
  productsUpdated = results.updated;
  productsSkipped = results.skipped;
  console.log(
    `  products: created=${productsCreated}, updated=${productsUpdated}, unchanged=${productsSkipped} (total ${products.length})`
  );
  return { categoryMap };
}

async function seedCouponsAndOffers(categoryMap: Record<string, string>) {
  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrder: c.minOrder,
        maxDiscount: c.maxDiscount ?? null,
        maxUsage: c.maxUsage ?? null,
        expiresAt: c.expiresAt ?? null,
        isActive: c.isActive,
      },
      create: {
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrder: c.minOrder,
        maxDiscount: c.maxDiscount ?? null,
        maxUsage: c.maxUsage ?? null,
        expiresAt: c.expiresAt ?? null,
        isActive: c.isActive,
      },
    });
  }
  console.log(`  upserted ${coupons.length} coupons`);

  const now = Date.now();
  const fresh10 = await prisma.coupon.findUnique({ where: { code: "FRESH10" } });
  for (const o of offers) {
    const offerId = id("offer", o.title);
    const startDate = new Date(now - 1000 * 60 * 60 * 24 * 5);
    const endDate = new Date(now + 1000 * 60 * 60 * 24 * 25);
    const offer = await prisma.offer.upsert({
      where: { id: offerId },
      update: {
        title: o.title,
        description: o.description,
        banner: o.banner,
        discountType: o.discountType,
        discountValue: o.discountValue,
        startDate,
        endDate,
        isActive: true,
        sortOrder: o.sortOrder,
        couponId: fresh10?.id ?? null,
      },
      create: {
        id: offerId,
        title: o.title,
        description: o.description,
        banner: o.banner,
        discountType: o.discountType,
        discountValue: o.discountValue,
        startDate,
        endDate,
        isActive: true,
        sortOrder: o.sortOrder,
        couponId: fresh10?.id ?? null,
      },
    });

    const categoryId = categoryMap[o.categorySlug];
    if (categoryId) {
      await prisma.categoryOnOffer.upsert({
        where: { offerId_categoryId: { offerId: offer.id, categoryId } },
        update: {},
        create: { offerId: offer.id, categoryId },
      });
    }
  }
  console.log(`  upserted ${offers.length} offers`);
}

async function seedDemoUserState() {
  const customer = await prisma.user.findUnique({ where: { email: demoUsers[0].email } });
  if (!customer) return;

  const desiredWishSlugs = ["basmati-rice-premium", "pure-honey", "paneer-fresh"];
  const desiredCart: Array<{ slug: string; qty: number }> = [
    { slug: "full-cream-milk", qty: 2 },
    { slug: "farm-fresh-eggs", qty: 1 },
    { slug: "brown-bread", qty: 1 },
  ];

  const existingWishlist = await prisma.wishlist.findUnique({
    where: { userId: customer.id },
    include: { items: { include: { product: { select: { slug: true } } } } },
  });
  const existingCart = await prisma.cart.findUnique({
    where: { userId: customer.id },
    include: { items: { include: { product: { select: { slug: true } } } } },
  });

  const currentWish = new Set(existingWishlist?.items.map((i) => i.product.slug) ?? []);
  const wishMatches =
    existingWishlist &&
    currentWish.size === desiredWishSlugs.length &&
    desiredWishSlugs.every((s) => currentWish.has(s));

  const cartBySlug = new Map(
    existingCart?.items.map((i) => [i.product.slug, i.quantity]) ?? []
  );
  const cartMatches =
    existingCart &&
    cartBySlug.size === desiredCart.length &&
    desiredCart.every((c) => cartBySlug.get(c.slug) === c.qty);

  if (wishMatches && cartMatches) {
    console.log("  demo wishlist + cart already match desired state");
    return;
  }

  // Wishlist
  const wishlistId = id("wish", customer.id);
  await prisma.wishlist.upsert({
    where: { userId: customer.id },
    update: {},
    create: { id: wishlistId, userId: customer.id },
  });
  const wishlist = await prisma.wishlist.findUnique({ where: { userId: customer.id } });
  if (wishlist) {
    for (const slug of desiredWishSlugs) {
      const product = await prisma.product.findUnique({ where: { slug } });
      if (!product) continue;
      await prisma.wishlistItem.upsert({
        where: { wishlistId_productId: { wishlistId: wishlist.id, productId: product.id } },
        update: {},
        create: {
          id: id("wishitem", `${wishlist.id}:${product.id}`),
          wishlistId: wishlist.id,
          productId: product.id,
        },
      });
    }
  }

  // Cart
  const cartId = id("cart", customer.id);
  await prisma.cart.upsert({
    where: { userId: customer.id },
    update: {},
    create: { id: cartId, userId: customer.id },
  });
  const cart = await prisma.cart.findUnique({ where: { userId: customer.id } });
  if (cart) {
    for (const item of desiredCart) {
      const product = await prisma.product.findUnique({ where: { slug: item.slug } });
      if (!product) continue;
      await prisma.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId: product.id } },
        update: { quantity: item.qty },
        create: {
          id: id("cartitem", `${cart.id}:${product.id}`),
          cartId: cart.id,
          productId: product.id,
          quantity: item.qty,
        },
      });
    }
  }
  console.log("  upserted demo wishlist + cart");
}

async function seedDemoOrders() {
  const productPool = await prisma.product.findMany({
    where: { slug: { in: products.slice(0, 30).map((p) => p.slug) } },
    orderBy: { slug: "asc" },
  });
  if (productPool.length === 0) return;

  const users = await prisma.user.findMany({
    where: { email: { in: demoUsers.map((u) => u.email) } },
    orderBy: { email: "asc" },
  });
  if (users.length === 0) return;

  const addresses = await prisma.address.findMany({
    where: { userId: { in: users.map((u) => u.id) } },
    orderBy: { id: "asc" },
  });
  if (addresses.length === 0) return;

  // Deterministic pseudo-random from index
  const rand = (i: number, salt: number, mod: number) =>
    ((i * 7919 + salt * 104729) % mod + mod) % mod;

  // Fixed epoch base so re-runs produce the same createdAt windows.
  const baseTs = Date.UTC(2026, 9, 1, 12, 0, 0);
  const statuses: OrderStatus[] = ["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"];
  const DEMO_ORDER_COUNT = 40;
  const orderNumbers = Array.from({ length: DEMO_ORDER_COUNT }, (_, i) => `FM-${10032 + i}`);

  const existingOrders = await prisma.order.findMany({
    where: { orderNumber: { in: orderNumbers } },
    select: { id: true, orderNumber: true },
  });
  const existingByNumber = new Map(existingOrders.map((o) => [o.orderNumber, o.id]));

  const missingOrderNumbers = orderNumbers.filter((n) => !existingByNumber.has(n));
  const allOrdersPresent = missingOrderNumbers.length === 0;

  if (allOrdersPresent) {
    // Fast path: only ensure payments exist for demo orders (single query).
    const demoOrderRows = await prisma.order.findMany({
      where: { orderNumber: { in: orderNumbers } },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        total: true,
        paymentMethod: true,
        paymentStatus: true,
        couponCode: true,
        couponDiscount: true,
        payments: { select: { id: true, metadata: true } },
      },
    });
    const missingPay = demoOrderRows.filter((o) => o.payments.length === 0);
    let backfilled = 0;
    for (const order of missingPay) {
      const numMatch = order.orderNumber.match(/^FM-(\d+)$/);
      const canonicalTxn = numMatch
        ? `TXN-${100000 + (Number(numMatch[1]) - 10032)}`
        : `TXN-BACKFILL-${order.id}`;
      const already = await prisma.payment.findFirst({
        where: { OR: [{ orderId: order.id }, { transactionId: canonicalTxn }] },
        select: { id: true },
      });
      if (already) continue;
      await prisma.payment.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          method: order.paymentMethod,
          amount: order.total,
          status: order.paymentStatus === "PENDING" ? "SUCCESS" : order.paymentStatus,
          transactionId: canonicalTxn,
          provider: "67croissants-demo",
          metadata: { demo: true, source: "seed", method: order.paymentMethod },
        },
      });
      backfilled++;
    }

    // Demo payments created before metadata was introduced carry a null
    // metadata payload. Fill it in (only where missing — never overwrite).
    let metaFilled = 0;
    for (const order of demoOrderRows) {
      for (const p of order.payments) {
        if (p.metadata != null) continue;
        await prisma.payment.update({
          where: { id: p.id },
          data: {
            metadata: { demo: true, source: "seed", method: order.paymentMethod },
          },
        });
        metaFilled++;
      }
    }

    // CouponUsage rows for seeded orders that applied FRESH10 (mirrors
    // real checkout, which always records usage inside its transaction).
    let usageBackfilled = 0;
    for (const order of demoOrderRows) {
      if (!order.couponCode || order.couponDiscount <= 0) continue;
      const existingUsage = await prisma.couponUsage.findUnique({
        where: { orderId: order.id },
        select: { id: true },
      });
      if (existingUsage) continue;
      const coupon = await prisma.coupon.findUnique({
        where: { code: order.couponCode },
        select: { id: true },
      });
      if (!coupon) continue;
      await prisma.couponUsage.create({
        data: {
          couponId: coupon.id,
          userId: order.userId,
          orderId: order.id,
          discount: order.couponDiscount,
        },
      });
      usageBackfilled++;
    }
    await syncDemoCouponCounts();

    console.log(
      `  demo orders already present (${demoOrderRows.length}); ` +
        `payments backfilled=${backfilled}, metadata filled=${metaFilled}, ` +
        `coupon usages backfilled=${usageBackfilled}`
    );
    return;
  }

  console.log(`  creating ${missingOrderNumbers.length} missing demo orders...`);

  let createdOrders = 0;
  let skippedOrders = 0;
  let createdPayments = 0;

  // Process sequentially (no interactive transaction) — Neon latency can
  // exceed Prisma's default interactive-transaction timeout.
  for (let i = 0; i < DEMO_ORDER_COUNT; i++) {
    const orderNumber = orderNumbers[i];
    if (existingByNumber.has(orderNumber)) {
      skippedOrders++;
      continue;
    }

    let nowTs = baseTs;
    for (let j = 0; j <= i; j++) {
      nowTs -= (2 + rand(j, 1, 6)) * 60 * 60 * 1000;
    }

    const user = users[rand(i, 2, users.length)];
    const userAddresses = addresses.filter((a) => a.userId === user.id);
    const addr = userAddresses[0] || addresses[0];

    const numItems = 1 + rand(i, 3, 5);
    const chosen: typeof productPool = [];
    for (let k = 0; k < numItems; k++) {
      const p = productPool[rand(i * 10 + k, 4, productPool.length)];
      if (p && !chosen.find((c) => c.id === p.id)) chosen.push(p);
    }
    if (chosen.length === 0) continue;

    let subTotal = 0;
    const orderItems = chosen.map((p, idx) => {
      const qty = 1 + rand(i, 5 + idx, 3);
      const total = p.price * qty;
      subTotal += total;
      return {
        id: id("orderitem", `${orderNumber}:${idx}`),
        productId: p.id,
        name: p.name,
        brand: p.brand,
        image: p.image,
        unit: p.unit,
        price: p.price,
        quantity: qty,
        total,
      };
    });

    let discount = 0;
    let couponCode: string | null = null;
    if (rand(i, 9, 10) < 3 && subTotal >= 299) {
      couponCode = "FRESH10";
      discount = Math.min(Math.round(subTotal * 0.1), 100);
    }

    const deliveryOption = (["STANDARD", "EXPRESS", "SCHEDULED"] as DeliveryOption[])[
      rand(i, 10, 3)
    ];
    const isDelivered = i < 32;
    const deliveryFee = subTotal >= 499 ? 0 : 39;
    const tax = Math.round(subTotal * 0.05 * 100) / 100;
    const total = Math.round((subTotal + deliveryFee + tax - discount) * 100) / 100;
    const status: OrderStatus = isDelivered ? "DELIVERED" : statuses[rand(i, 11, statuses.length)];
    const paymentMethod = (["UPI", "CARD", "COD"] as PaymentMethod[])[rand(i, 12, 3)];
    const paymentStatus: PaymentStatus = status === "CANCELLED" ? "REFUNDED" : "SUCCESS";
    const orderId = id("order", orderNumber);
    const txnId = `TXN-${100000 + i}`;

    const order = await prisma.order.create({
      data: {
        id: orderId,
        orderNumber,
        userId: user.id,
        addressId: addr.id,
        status,
        paymentStatus,
        paymentMethod,
        deliveryOption,
        deliverySlot: "10:00 AM - 12:00 PM",
        subTotal,
        discount,
        deliveryFee,
        tax,
        total,
        couponCode,
        couponDiscount: discount,
        deliveryAgent: isDelivered ? DELIVERY_AGENTS[i % DELIVERY_AGENTS.length] : null,
        estimatedDelivery: new Date(nowTs + 60 * 60 * 24),
        createdAt: new Date(nowTs),
        items: { create: orderItems },
      },
    });
    createdOrders++;

    // Mirror real checkout: record coupon usage + bump usedCount when the
    // order applied a coupon (orderId is unique — re-runs stay idempotent).
    if (couponCode) {
      const couponRow = await prisma.coupon.findUnique({
        where: { code: couponCode },
        select: { id: true },
      });
      const usageExists = await prisma.couponUsage.findUnique({
        where: { orderId: order.id },
        select: { id: true },
      });
      if (couponRow && !usageExists) {
        await prisma.couponUsage.create({
          data: {
            couponId: couponRow.id,
            userId: user.id,
            orderId: order.id,
            discount,
          },
        });
        await prisma.coupon.update({
          where: { id: couponRow.id },
          data: { usedCount: { increment: 1 } },
        });
      }
    }

    const paymentExists = await prisma.payment.findFirst({
      where: { OR: [{ orderId: order.id }, { transactionId: txnId }] },
      select: { id: true },
    });
    if (!paymentExists) {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          userId: user.id,
          method: paymentMethod,
          amount: total,
          status: paymentStatus,
          transactionId: txnId,
          provider: "67croissants-demo",
          metadata: { demo: true, source: "seed", method: paymentMethod },
        },
      });
      createdPayments++;
    }

    if ((i + 1) % 10 === 0) {
      console.log(`  orders progress ${i + 1}/${DEMO_ORDER_COUNT} (created=${createdOrders}, skipped=${skippedOrders})`);
    }
  }

  await syncDemoCouponCounts();

  console.log(
    `  demo orders complete: created=${createdOrders}, skipped_existing=${skippedOrders}, payments_created=${createdPayments}`
  );
}

/**
 * Align each demo Coupon.usedCount with the number of CouponUsage rows.
 * The app only increments usedCount when it creates a usage row, so the
 * count of rows is the source of truth; this repairs drift (e.g. after
 * backfilling usages for previously seeded orders).
 */
async function syncDemoCouponCounts() {
  for (const c of coupons) {
    const row = await prisma.coupon.findUnique({
      where: { code: c.code },
      select: { id: true, usedCount: true },
    });
    if (!row) continue;
    const n = await prisma.couponUsage.count({ where: { couponId: row.id } });
    if (row.usedCount !== n) {
      await prisma.coupon.update({
        where: { id: row.id },
        data: { usedCount: n },
      });
      console.log(`  synced coupon ${c.code}.usedCount -> ${n}`);
    }
  }
}

async function main() {
  const mode = resolveSeedMode();
  const userCount = await prisma.user.count();

  console.log("67Croissants seed");
  console.log(`  mode: ${mode}`);
  console.log(`  existing users: ${userCount}`);

  console.log("Seeding users...");
  const { userMap } = await seedUsers(mode);

  console.log("Seeding catalog...");
  const { categoryMap } = await seedCatalog();

  console.log("Seeding addresses...");
  await seedAddresses(userMap);

  console.log("Seeding coupons & offers...");
  await seedCouponsAndOffers(categoryMap);

  if (mode === "qa") {
    console.log("Seeding QA user state (cart/wishlist)...");
    await seedDemoUserState();
    console.log("Seeding QA orders...");
    await seedDemoOrders();
  } else if (mode === "development") {
    console.log("Seeding development user state (cart/wishlist)...");
    await seedDemoUserState();
  } else {
    console.log("Skipped demo users, cart/wishlist and orders (production mode)");
  }

  const counts = {
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    inventory: await prisma.inventory.count(),
    coupons: await prisma.coupon.count(),
    offers: await prisma.offer.count(),
    orders: await prisma.order.count(),
    payments: await prisma.payment.count(),
    carts: await prisma.cart.count(),
    wishlists: await prisma.wishlist.count(),
  };
  console.log("Seed complete. Final counts:");
  console.log(JSON.stringify(counts, null, 2));
  if (mode !== "production") {
    console.log("Demo customer:     customer@67croissants.local / customer123");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
