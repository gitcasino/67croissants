import { PrismaClient, Role, OrderStatus, PaymentStatus, PaymentMethod } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Local SVG product image assets (stored under public/images/products/*.svg).
// Individual product/category/offer image paths are derived from their slug at
// seed time; this map is used as a safe fallback keyed by descriptive name.
const IMG = (name: string) => `/images/products/${name}.svg`;

const imgs = {
  milk: IMG("photo-1550583724-b2692b85b150"),
  eggs: IMG("photo-1582722872445-44dc5f7e3c8f"),
  bread: IMG("photo-1509440159596-0249088772ff"),
  banana: IMG("photo-1571771894821-ce9b6c11b08e"),
  apple: IMG("photo-1560806887-1e4cd0b6cbd6"),
  orange: IMG("photo-1547514701-42782101795e"),
  grapes: IMG("photo-1537640538966-79f369143f8f"),
  tomato: IMG("tomato-local"),
  potato: IMG("photo-1518977676601-b53f82aba655"),
  onion: IMG("photo-1508747703725-719777637510"),
  carrot: IMG("photo-1598170845058-32b9d6a5da37"),
  spinach: IMG("photo-1576045057995-568f588f82fb"),
  paneer: IMG("photo-1631452180519-c014fe946bc7"),
  butter: IMG("photo-1589985270826-4b7bb135bc9d"),
  cheese: IMG("photo-1486297678162-eb2a19b0a32d"),
  yogurt: IMG("photo-1571212515416-fca6e765259e"),
  rice: IMG("photo-1586201375761-83865001e31c"),
  atta: IMG("photo-1509440159596-0249088772ff"),
  dal: IMG("photo-1515543904379-3d757afe72e4"),
  oil: IMG("photo-1474979266404-7eaacbcd87c5"),
  tea: IMG("photo-1544787219-7f47ccb76574"),
  coffee: IMG("photo-1509042239860-f550ce710b93"),
  juice: IMG("photo-1600271886742-f049cd451bba"),
  biscuit: IMG("photo-1558961363-fa8fdf82db35"),
  chips: IMG("photo-1566478989037-eec170784d0b"),
  cereal: IMG("photo-1525578457286-a639e7675519"),
  peanut: IMG("photo-1517998966932-62158c45c2a4"),
  chicken: IMG("photo-1604503468506-a8da13d82791"),
  fish: IMG("photo-1519708227418-c8fd9a32b7a2"),
  cleaner: IMG("photo-1585421514738-01798e348b17"),
  dishwash: IMG("photo-1600857544200-b2f666a9a2ec"),
  shampoo: IMG("photo-1556228720-195a672e8a03"),
  soap: IMG("photo-1607008824019-3a2e00b0e3c0"),
  toothpaste: IMG("photo-1597854832376-e6cc9a4b8b2f"),
  paneers: IMG("photo-1559561853-08451507cbe7"),
  mango: IMG("photo-1553279768-865429fa0078"),
  strawberry: IMG("photo-1464965911861-746a04b4bca6"),
  watermelon: IMG("photo-1563114773-84221bd62daa"),
  capsicum: IMG("photo-1563565375-f3fdfdbefa83"),
  cucumber: IMG("photo-1604977042946-1eecc30f269e"),
  broccoli: IMG("photo-1584270354949-c26b0d5b4a0c"),
  cabbage: IMG("photo-1573803354631-3bc9a0e3a72f"),
  curd: IMG("photo-1571212515416-fca6e765259e"),
  flour: IMG("photo-1509440159596-0249088772ff"),
  honey: IMG("photo-1587049352846-4a222e784d38"),
  oats: IMG("photo-1517673400267-0251440c45dc"),
  noodles: IMG("photo-1569718212165-3a8278d5f624"),
  pasta: IMG("photo-1551462147-ff29053bfc14"),
  choco: IMG("photo-1549007994-cb92caebd54b"),
  icecream: IMG("photo-1560008581-09826d1de69e"),
  salmon: IMG("photo-1467003909585-2f8a72700288"),
  mushroom: IMG("photo-1504545102782-fc89f3f8e9c2"),
  garlic: IMG("photo-1517927033932-b3d18e61fb3a"),
  ginger: IMG("photo-1615484477778-ca3b77940c25"),
  lemon: IMG("photo-1587017539504-67cfbddac569"),
  coconut: IMG("photo-1543083348-5105e7f9e77f"),
  greenChilli: IMG("photo-1600981836206-127d4976632b"),
  beans: IMG("photo-1567375698348-5d9d5ae99de0"),
  cauliflower: IMG("photo-1569010377099-603509f42f4c"),
  corn: IMG("photo-1551754655-cd27e38d2076"),
  mushroom2: IMG("photo-1504545102782-fc89f3f8e9c2"),
  dettol: IMG("photo-1583947581273-4eec8381558e"),
  cola: IMG("photo-1554866585-cd94860890b7"),
  water: IMG("photo-1560518883-ce09059eeffa"),
  namkeen: IMG("photo-1599490659213-e2b9527bd087"),
  papad: IMG("photo-1615566674862-a9ba65a9ad6d"),
  pickle: IMG("photo-1528825871115-3581a5387919"),
  ketchup: IMG("photo-1571091655789-405eb7a3a3a8"),
  mayo: IMG("photo-1626633295086-e4a0f2b2b7f6"),
};

async function main() {
  console.log("Clearing existing data...");
  await prisma.offerUsage.deleteMany();
  await prisma.categoryOnOffer.deleteMany();
  await prisma.productOffer.deleteMany();
  await prisma.couponUsage.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  // ============ USERS ============
  console.log("Seeding users...");
  const adminPassword = await bcrypt.hash("admin123", 10);
  const customerPassword = await bcrypt.hash("customer123", 10);

  const admin = await prisma.user.create({
    data: {
      name: "67Croissants Admin",
      email: "admin@67croissants.local",
      phone: "6767676767",
      passwordHash: adminPassword,
      role: Role.ADMIN,
    },
  });

  const customer = await prisma.user.create({
    data: {
      name: "Priya Sharma",
      email: "customer@67croissants.local",
      phone: "9876501234",
      passwordHash: customerPassword,
      role: Role.CUSTOMER,
    },
  });

  const customer2 = await prisma.user.create({
    data: {
      name: "Rahul Verma",
      email: "rahul@example.com",
      phone: "9812345678",
      passwordHash: await bcrypt.hash("test1234", 10),
    },
  });

  const customer3 = await prisma.user.create({
    data: {
      name: "Ananya Iyer",
      email: "ananya@example.com",
      phone: "9823456789",
      passwordHash: await bcrypt.hash("test1234", 10),
    },
  });

  const customer4 = await prisma.user.create({
    data: {
      name: "Vikram Singh",
      email: "vikram@example.com",
      phone: "9834567890",
      passwordHash: await bcrypt.hash("test1234", 10),
    },
  });

  const customers = [customer, customer2, customer3, customer4];

  // ============ ADDRESSES ============
  console.log("Seeding addresses...");
  const addressData = [
    {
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
      label: "Office",
      fullName: "Priya Sharma",
      phone: "9876501234",
      line1: "67Croissants, 67 Lane",
      line2: "",
      city: "Kollam",
      state: "Kerala",
      pincode: "676767",
      isDefault: false,
    },
    {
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
      label: "Home",
      fullName: "Vikram Singh",
      phone: "9834567890",
      line1: "C-19, Green Park Extension",
      line2: "",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110016",
      isDefault: true,
    },
  ];

  const addresses = [];
  for (const [i, addr] of addressData.entries()) {
    addresses.push(
      await prisma.address.create({
        data: { ...addr, userId: customers[Math.min(i, 3)].id },
      })
    );
  }

  const defaultAddress = addresses[0];

  // ============ CATEGORIES ============
  console.log("Seeding categories...");
  const catDefs = [
    { name: "Fruits", slug: "fruits", description: "Fresh seasonal fruits picked for you.", image: imgs.banana },
    { name: "Vegetables", slug: "vegetables", description: "Farm-fresh vegetables delivered daily.", image: imgs.tomato },
    { name: "Dairy", slug: "dairy", description: "Milk, cheese, paneer and more.", image: imgs.milk },
    { name: "Bakery", slug: "bakery", description: "Fresh breads and bakery delights.", image: imgs.bread },
    { name: "Meat & Seafood", slug: "meat-seafood", description: "Premium cuts of meat and fresh seafood.", image: imgs.chicken },
    { name: "Beverages", slug: "beverages", description: "Juices, coffee, tea and cold drinks.", image: imgs.juice },
    { name: "Snacks", slug: "snacks", description: "Chips, biscuits and tasty snacks.", image: imgs.chips },
    { name: "Breakfast", slug: "breakfast", description: "Start your day right.", image: imgs.cereal },
    { name: "Pantry", slug: "pantry", description: "Staples for your everyday cooking.", image: imgs.oil },
    { name: "Rice & Grains", slug: "rice-grains", description: "Rice, dal, atta and grains.", image: imgs.rice },
    { name: "Personal Care", slug: "personal-care", description: "Shampoo, soap and personal care.", image: imgs.shampoo },
    { name: "Household", slug: "household", description: "Cleaning and household essentials.", image: imgs.cleaner },
  ];

  const cats: Record<string, any> = {};
  for (const [i, c] of catDefs.entries()) {
    cats[c.slug] = await prisma.category.create({
      data: { ...c, image: `/images/categories/${c.slug}.svg`, sortOrder: i + 1 },
    });
  }

  // ============ PRODUCTS ============
  console.log("Seeding products...");
  const products: any[] = [];
  const featured = new Set([
    "full-cream-milk", "farm-fresh-eggs", "brown-bread", "bananas-elakkai",
    "silver-onion", "tomato-local", "paneer-fresh", "basmati-rice-premium",
    "chicken-curry-cut", "apple-fuji-graded",
  ]);

  const prodDefs = [
    // Dairy
    { name: "Fresh Full Cream Milk", slug: "full-cream-milk", brand: "Amul", category: "dairy", unit: "1 L Pouch", price: 66, mrp: 70, rating: 4.7, ratingCount: 2310, desc: "Amul Full Cream Milk — rich, creamy and full-fat. Perfect for tea, coffee and cooking.", img: imgs.milk, featured: true, popular: true, new: false, info: "Energy 225 kcal, Protein 8.5g, Fat 16g per 200ml" },
    { name: "Toned Milk", slug: "toned-milk", brand: "Amul", category: "dairy", unit: "500 ml Pouch", price: 29, mrp: 32, rating: 4.5, ratingCount: 1450, desc: "Everyday toned milk with balanced fat, ideal for daily consumption.", img: imgs.milk, popular: true, info: "Energy 157 kcal, Protein 10g, Fat 3g per 200ml" },
    { name: "Farm Fresh Eggs (6 pcs)", slug: "farm-fresh-eggs", brand: "CountryMade", category: "dairy", unit: "6 pcs", price: 48, mrp: 54, rating: 4.6, ratingCount: 3210, desc: "Farm-fresh brown eggs rich in protein. Great for breakfast.", img: imgs.eggs, featured: true, popular: true, info: "6g protein per egg" },
    { name: "Fresh Paneer", slug: "paneer-fresh", brand: "Amul", category: "dairy", unit: "200 g", price: 68, mrp: 75, rating: 4.6, ratingCount: 980, desc: "Soft, fresh paneer made from full cream milk. Perfect for curries.", img: imgs.paneer, featured: true, popular: true },
    { name: "Salted Butter", slug: "salted-butter", brand: "Amul", category: "dairy", unit: "100 g", price: 55, mrp: 60, rating: 4.7, ratingCount: 1240, desc: "Creamy salted butter made from fresh cream.", img: imgs.butter },
    { name: "Processed Cheese Slices", slug: "processed-cheese-slices", brand: "Amul", category: "dairy", unit: "200 g (20 slices)", price: 120, mrp: 130, rating: 4.5, ratingCount: 890, desc: "Convenient cheese slices perfect for sandwiches and burgers.", img: imgs.cheese },
    { name: "Greek Yogurt", slug: "greek-yogurt", brand: "Epigamia", category: "dairy", unit: "120 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 540, desc: "Thick and creamy Greek yogurt with natural probiotics.", img: imgs.yogurt },
    { name: "Countryside Curd", slug: "countryside-curd", brand: "Countrymade", category: "dairy", unit: "400 g", price: 40, mrp: 45, rating: 4.5, ratingCount: 720, desc: "Fresh set curd made from farm-fresh milk.", img: imgs.curd },

    // Bakery
    { name: "100% Whole Wheat Brown Bread", slug: "brown-bread", brand: "The Harvest Gold", category: "bakery", unit: "400 g", price: 45, mrp: 52, rating: 4.5, ratingCount: 1560, desc: "Soft and healthy whole wheat bread, perfect for sandwiches.", img: imgs.bread, featured: true, popular: true, info: "Rich in fibre and whole grains" },
    { name: "Classic White Bread", slug: "white-bread", brand: "Britannia", category: "bakery", unit: "400 g", price: 40, mrp: 46, rating: 4.3, ratingCount: 1100, desc: "Soft classic sandwich bread for everyday use.", img: imgs.bread },
    { name: "Butter Croissant (2 pcs)", slug: "butter-croissant", brand: "67Croissants Bakes", category: "bakery", unit: "2 pcs", price: 120, mrp: 140, rating: 4.6, ratingCount: 310, desc: "Flaky, buttery croissants baked fresh in-house.", img: imgs.bread },
    { name: "Multi-Grain Bread", slug: "multi-grain-bread", brand: "The Harvest Gold", category: "bakery", unit: "400 g", price: 55, mrp: 62, rating: 4.4, ratingCount: 420, desc: "Healthy multi-grain bread with seeds and oats.", img: imgs.bread },

    // Fruits
    { name: "Elakkai Bananas", slug: "bananas-elakkai", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 45, mrp: 52, rating: 4.6, ratingCount: 1780, desc: "Sweet, ripe Elakkai (Yelakki) bananas, rich in potassium.", img: imgs.banana, featured: true, popular: true },
    { name: "Royal Gala Apples", slug: "apples-gala", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 240, mrp: 280, rating: 4.5, ratingCount: 980, desc: "Crisp and juicy Royal Gala apples, premium graded.", img: imgs.apple },
    { name: "Fuji Apples (Graded)", slug: "apple-fuji-graded", brand: "67Croissants Select", category: "fruits", unit: "4 pcs", price: 150, mrp: 175, rating: 4.6, ratingCount: 640, desc: "Sweet and crunchy Fuji apples, individually graded.", img: imgs.apple, featured: true },
    { name: "Nagpur Oranges", slug: "oranges-nagpur", brand: "67Croissants Select", category: "fruits", unit: "1 kg", price: 90, mrp: 105, rating: 4.5, ratingCount: 830, desc: "Sweet and tangy Nagpur oranges, loaded with vitamin C.", img: imgs.orange },
    { name: "Green Seedless Grapes", slug: "green-grapes", brand: "67Croissants Select", category: "fruits", unit: "500 g", price: 85, mrp: 99, rating: 4.4, ratingCount: 560, desc: "Crunchy, sweet seedless green grapes.", img: imgs.grapes },
    { name: "Alphonso Mangoes", slug: "alphonso-mangoes", brand: "67Croissants Select", category: "fruits", unit: "6 pcs", price: 420, mrp: 480, rating: 4.8, ratingCount: 410, desc: "Premium Alphonso mangoes with rich, creamy flesh.", img: imgs.mango },
    { name: "Fresh Strawberries", slug: "fresh-strawberries", brand: "67Croissants Select", category: "fruits", unit: "250 g", price: 160, mrp: 190, rating: 4.7, ratingCount: 520, desc: "Plump, juicy strawberries for desserts and snacking.", img: imgs.strawberry },
    { name: "Watermelon", slug: "watermelon", brand: "67Croissants Select", category: "fruits", unit: "1 pc (approx 3 kg)", price: 90, mrp: 110, rating: 4.3, ratingCount: 380, desc: "Sweet, hydrating watermelon, perfect for summers.", img: imgs.watermelon },

    // Vegetables
    { name: "Tomato (Local)", slug: "tomato-local", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 1650, desc: "Farm-fresh local tomatoes, ripe and ready to use.", img: imgs.tomato, featured: true, popular: true },
    { name: "Silver Onions", slug: "silver-onion", brand: "67Croissants Farm", category: "vegetables", unit: "1 kg", price: 40, mrp: 45, rating: 4.6, ratingCount: 2100, desc: "Crisp silver onions essential for everyday cooking.", img: imgs.onion, popular: true },
    { name: "Kufri Potatoes", slug: "potatoes-kufri", brand: "67Croissants Farm", category: "vegetables", unit: "1 kg", price: 35, mrp: 40, rating: 4.5, ratingCount: 1980, desc: "Great for curries, chips and everyday cooking.", img: imgs.potato, popular: true },
    { name: "Fresh Carrots", slug: "carrots-fresh", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 40, mrp: 46, rating: 4.5, ratingCount: 760, desc: "Crunchy, sweet carrots rich in beta-carotene.", img: imgs.carrot },
    { name: "Palak (Spinach) Bunch", slug: "palak-spinach", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 25, mrp: 30, rating: 4.4, ratingCount: 620, desc: "Fresh green palak leaves, great for palak paneer and saag.", img: imgs.spinach },
    { name: "Green Capsicum", slug: "green-capsicum", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 55, mrp: 62, rating: 4.4, ratingCount: 540, desc: "Fresh, crisp green bell peppers.", img: imgs.capsicum },
    { name: "Cucumber", slug: "cucumber", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 20, mrp: 24, rating: 4.3, ratingCount: 480, desc: "Cool and crisp cucumbers for salads and snacks.", img: imgs.cucumber },
    { name: "Broccoli", slug: "broccoli", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 70, mrp: 80, rating: 4.5, ratingCount: 300, desc: "Nutrient-rich fresh broccoli florets.", img: imgs.broccoli },
    { name: "Cabbage", slug: "cabbage", brand: "67Croissants Farm", category: "vegetables", unit: "1 pc", price: 30, mrp: 34, rating: 4.3, ratingCount: 410, desc: "Fresh and crunchy green cabbage.", img: imgs.cabbage },
    { name: "Button Mushrooms", slug: "button-mushrooms", brand: "67Croissants Farm", category: "vegetables", unit: "200 g", price: 65, mrp: 75, rating: 4.5, ratingCount: 330, desc: "Clean, fresh button mushrooms for curries and stir-fries.", img: imgs.mushroom },
    { name: "Garlic", slug: "garlic", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 45, mrp: 50, rating: 4.4, ratingCount: 520, desc: "Aromatic fresh garlic for flavourful cooking.", img: imgs.garlic },
    { name: "Ginger", slug: "ginger", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 35, mrp: 40, rating: 4.4, ratingCount: 480, desc: "Fresh ginger root for everyday cooking and tea.", img: imgs.ginger },
    { name: "Lemons", slug: "lemons", brand: "67Croissants Farm", category: "vegetables", unit: "500 g", price: 40, mrp: 45, rating: 4.5, ratingCount: 600, desc: "Juicy lemons rich in vitamin C.", img: imgs.lemon },
    { name: "Cauliflower", slug: "cauliflower", brand: "67Croissants Farm", category: "vegetables", unit: "1 pc", price: 45, mrp: 50, rating: 4.3, ratingCount: 350, desc: "Fresh white cauliflower florets.", img: imgs.cauliflower },
    { name: "Green Beans", slug: "green-beans", brand: "67Croissants Farm", category: "vegetables", unit: "250 g", price: 30, mrp: 34, rating: 4.3, ratingCount: 300, desc: "Tender fresh green beans for Indian cooking.", img: imgs.beans },
    { name: "Fresh Corn Cob", slug: "fresh-corn-cob", brand: "67Croissants Farm", category: "vegetables", unit: "2 pcs", price: 40, mrp: 45, rating: 4.4, ratingCount: 280, desc: "Sweet fresh corn cobs for grilling and roasting.", img: imgs.corn },
    { name: "Green Chillies", slug: "green-chillies", brand: "67Croissants Farm", category: "vegetables", unit: "100 g", price: 15, mrp: 18, rating: 4.3, ratingCount: 320, desc: "Fresh green chillies for that extra kick.", img: imgs.greenChilli },

    // Meat & Seafood
    { name: "Chicken Curry Cut (Boneless)", slug: "chicken-curry-cut", brand: "67Croissants Meat", category: "meat-seafood", unit: "500 g", price: 220, mrp: 250, rating: 4.5, ratingCount: 780, desc: "Fresh, hygienically packed boneless chicken for curries.", img: imgs.chicken, featured: true, popular: true },
    { name: "Country Chicken (Whole)", slug: "country-chicken", brand: "67Croissants Meat", category: "meat-seafood", unit: "1 kg", price: 480, mrp: 540, rating: 4.6, ratingCount: 320, desc: "Farm-raised country chicken, full of flavour.", img: imgs.chicken },
    { name: "Rohu Fish (Fresh Cut)", slug: "rohu-fish", brand: "67Croissants Meat", category: "meat-seafood", unit: "500 g", price: 210, mrp: 240, rating: 4.4, ratingCount: 410, desc: "Fresh river fish, cleaned and cut to order.", img: imgs.fish },
    { name: "Atlantic Salmon Fillets", slug: "atlantic-salmon", brand: "67Croissants Meat", category: "meat-seafood", unit: "250 g", price: 420, mrp: 480, rating: 4.6, ratingCount: 210, desc: "Premium salmon fillets rich in omega-3.", img: imgs.salmon },

    // Beverages
    { name: "Real Orange Juice", slug: "real-orange-juice", brand: "Real", category: "beverages", unit: "1 L", price: 120, mrp: 135, rating: 4.5, ratingCount: 860, desc: "100% fruit juice with no added sugar.", img: imgs.juice, popular: true },
    { name: "Taj Mahal Tea (Leaf)", slug: "taj-mahal-tea", brand: "Taj Mahal", category: "beverages", unit: "500 g", price: 380, mrp: 420, rating: 4.6, ratingCount: 940, desc: "Premium Assam tea leaves for a strong brew.", img: imgs.tea },
    { name: "Bru Instant Coffee", slug: "bru-instant-coffee", brand: "Bru", category: "beverages", unit: "100 g", price: 145, mrp: 160, rating: 4.4, ratingCount: 720, desc: "Rich and aromatic instant coffee powder.", img: imgs.coffee },
    { name: "Coca-Cola (24 cans)", slug: "coca-cola-cans", brand: "Coca-Cola", category: "beverages", unit: "330 ml x 24", price: 650, mrp: 720, rating: 4.3, ratingCount: 610, desc: "Classic chilled cola cans for the whole family.", img: imgs.cola },
    { name: "Mineral Water (Pack of 12)", slug: "mineral-water", brand: "Bisleri", category: "beverages", unit: "1 L x 12", price: 168, mrp: 180, rating: 4.6, ratingCount: 1100, desc: "Trusted, safe and purified mineral water.", img: imgs.water },

    // Snacks
    { name: "Classic Salted Potato Chips", slug: "salted-potato-chips", brand: "Lay's", category: "snacks", unit: "120 g", price: 30, mrp: 35, rating: 4.4, ratingCount: 1250, desc: "Crispy, golden salted chips.", img: imgs.chips, popular: true },
    { name: "Parle-G Biscuits", slug: "parle-g-biscuits", brand: "Parle", category: "snacks", unit: "500 g", price: 58, mrp: 65, rating: 4.6, ratingCount: 2100, desc: "India's favourite glucose biscuits.", img: imgs.biscuit, popular: true },
    { name: "Oreo Chocolate Sandwich Biscuits", slug: "oreo-biscuits", brand: "Cadbury Oreo", category: "snacks", unit: "400 g", price: 110, mrp: 125, rating: 4.6, ratingCount: 1500, desc: "The classic dunking cookie, everyone's favourite.", img: imgs.choco },
    { name: "Haldiram's Bhujia", slug: "haldiram-bhujia", brand: "Haldiram's", category: "snacks", unit: "200 g", price: 68, mrp: 75, rating: 4.6, ratingCount: 980, desc: "Crispy, spicy sev bhujia — a perfect tea-time snack.", img: imgs.namkeen },
    { name: "Potato Wafers", slug: "potato-wafers", brand: "Balaji", category: "snacks", unit: "150 g", price: 30, mrp: 35, rating: 4.3, ratingCount: 640, desc: "Thin, crispy salted potato wafers.", img: imgs.chips },

    // Breakfast
    { name: "Kellogg's Corn Flakes", slug: "kelloggs-corn-flakes", brand: "Kellogg's", category: "breakfast", unit: "475 g", price: 125, mrp: 140, rating: 4.5, ratingCount: 820, desc: "Crunchy toasted corn flakes for a bright morning.", img: imgs.cereal, popular: true },
    { name: "Instant Oats", slug: "instant-oats", brand: "Saffola", category: "breakfast", unit: "1 kg", price: 215, mrp: 240, rating: 4.5, ratingCount: 690, desc: "Heart-friendly instant oats for a wholesome breakfast.", img: imgs.oats },
    { name: "Muesli with Fruits", slug: "muesli-fruits", brand: "Kellogg's", category: "breakfast", unit: "500 g", price: 290, mrp: 320, rating: 4.4, ratingCount: 340, desc: "Crispy muesli packed with dried fruits and nuts.", img: imgs.cereal },

    // Pantry
    { name: "Fortune Sunflower Refined Oil", slug: "sunflower-oil", brand: "Fortune", category: "pantry", unit: "1 L", price: 155, mrp: 175, rating: 4.5, ratingCount: 1280, desc: "Light and healthy refined sunflower oil for everyday cooking.", img: imgs.oil, popular: true },
    { name: "Nature Fresh Organics Pure Honey", slug: "pure-honey", brand: "Nature Fresh", category: "pantry", unit: "500 g", price: 275, mrp: 315, rating: 4.6, ratingCount: 420, desc: "100% pure and natural honey, processed at low temperatures.", img: imgs.honey },
    { name: "Dabur Dettol Disinfectant", slug: "dettol-disinfectant", brand: "Dettol", category: "pantry", unit: "750 ml", price: 150, mrp: 165, rating: 4.7, ratingCount: 890, desc: "Trusted disinfectant for floors and surfaces.", img: imgs.dettol },
    { name: "Kissan Tomato Ketchup", slug: "kissan-ketchup", brand: "Kissan", category: "pantry", unit: "500 g", price: 65, mrp: 72, rating: 4.4, ratingCount: 540, desc: "Thick, tangy tomato ketchup.", img: imgs.ketchup },
    { name: "Maggi 2-Minute Noodles", slug: "maggi-noodles", brand: "Maggi", category: "pantry", unit: "280 g (4 pack)", price: 56, mrp: 65, rating: 4.6, ratingCount: 2400, desc: "India's most loved instant noodles with tastemaker.", img: imgs.noodles, popular: true },
    { name: "Parle Marie Gold Biscuits", slug: "marie-gold", brand: "Parle", category: "pantry", unit: "300 g", price: 40, mrp: 46, rating: 4.5, ratingCount: 760, desc: "Light and crispy Marie biscuits.", img: imgs.biscuit },
    { name: "Tata Salt", slug: "tata-salt", brand: "Tata", category: "pantry", unit: "1 kg", price: 28, mrp: 32, rating: 4.7, ratingCount: 1700, desc: "Iodised crystal salt — trusted for generations.", img: imgs.dal },
    { name: "Everest Garam Masala", slug: "everest-garam-masala", brand: "Everest", category: "pantry", unit: "100 g", price: 75, mrp: 85, rating: 4.6, ratingCount: 640, desc: "Aromatic blend of spices for rich flavour.", img: imgs.dal },

    // Rice & Grains
    { name: "India Gate Classic Basmati Rice", slug: "basmati-rice-premium", brand: "India Gate", category: "rice-grains", unit: "1 kg", price: 180, mrp: 205, rating: 4.6, ratingCount: 1320, desc: "Long-grain aged basmati rice with a delicate aroma.", img: imgs.rice, featured: true, popular: true },
    { name: "Aashirvaad Whole Wheat Atta", slug: "aashirvaad-atta", brand: "Aashirvaad", category: "rice-grains", unit: "5 kg", price: 285, mrp: 320, rating: 4.7, ratingCount: 2100, desc: "100% whole wheat flour for soft, fluffy rotis.", img: imgs.atta, popular: true, info: "High in fibre" },
    { name: "Toor Dal (Arhar) 1kg", slug: "toor-dal", brand: "Tata Sampann", category: "rice-grains", unit: "1 kg", price: 165, mrp: 185, rating: 4.5, ratingCount: 980, desc: "Sun-dried, unpolished toor dal rich in protein.", img: imgs.dal, popular: true },
    { name: "Moong Dal", slug: "moong-dal", brand: "Tata Sampann", category: "rice-grains", unit: "500 g", price: 80, mrp: 90, rating: 4.5, ratingCount: 540, desc: "Bright, washed yellow moong dal, easy to digest.", img: imgs.dal },
    { name: "Brown Rice (Organic)", slug: "brown-rice-organic", brand: "Organic Tattva", category: "rice-grains", unit: "1 kg", price: 145, mrp: 165, rating: 4.4, ratingCount: 380, desc: "Nutritious unpolished organic brown rice.", img: imgs.rice },
    { name: "Chana Dal", slug: "chana-dal", brand: "Tata Sampann", category: "rice-grains", unit: "1 kg", price: 110, mrp: 125, rating: 4.5, ratingCount: 620, desc: "Sweet and nutty chana dal for everyday dals.", img: imgs.dal },

    // Personal Care
    { name: "Dove Shampoo (Anti-Dandruff)", slug: "dove-shampoo", brand: "Dove", category: "personal-care", unit: "340 ml", price: 265, mrp: 300, rating: 4.5, ratingCount: 820, desc: "Gentle, nourishing anti-dandruff shampoo.", img: imgs.shampoo },
    { name: "Dettol Original Soap", slug: "dettol-soap", brand: "Dettol", category: "personal-care", unit: "125 g x 3", price: 88, mrp: 100, rating: 4.7, ratingCount: 1900, desc: "Trusted antibacterial bathing soap for the family.", img: imgs.soap, popular: true },
    { name: "Colgate MaxFresh Toothpaste", slug: "colgate-maxfresh", brand: "Colgate", category: "personal-care", unit: "150 g", price: 110, mrp: 125, rating: 4.5, ratingCount: 1100, desc: "Crystal-clear mint gel toothpaste for fresh breath.", img: imgs.toothpaste, popular: true },

    // Household
    { name: "Lizol Citrus Floor Cleaner", slug: "lizol-floor-cleaner", brand: "Lizol", category: "household", unit: "975 ml", price: 130, mrp: 145, rating: 4.5, ratingCount: 880, desc: "Disinfectant floor cleaner with a fresh citrus scent.", img: imgs.cleaner },
    { name: "Vim Dishwash Liquid Gel", slug: "vim-dishwash", brand: "Vim", category: "household", unit: "750 ml", price: 110, mrp: 125, rating: 4.5, ratingCount: 1350, desc: "Powerful degreaser for sparkling clean dishes.", img: imgs.dishwash, popular: true },
    { name: "Godrej Mamachitale Dishwash Bar", slug: "godrej-dishwash-bar", brand: "Godrej", category: "household", unit: "300 g x 4", price: 46, mrp: 52, rating: 4.4, ratingCount: 950, desc: "Effective dishwashing bars at a great price.", img: imgs.dishwash },
  ];

  for (const p of prodDefs) {
    const discountPct = p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        description: p.desc,
        image: `/images/products/${p.slug}.svg`,
        unit: p.unit,
        price: p.price,
        mrp: p.mrp,
        discountPct,
        rating: p.rating,
        ratingCount: p.ratingCount,
        isActive: true,
        isFeatured: featured.has(p.slug) || !!p.featured,
        isPopular: !!p.popular,
        isNew: p.slug === "butter-croissant" || p.slug === "atlantic-salmon",
        nutritionalInfo: p.info || null,
        categoryId: cats[p.category].id,
        inventory: {
          create: {
            sku: `SKU-${p.slug.toUpperCase().replace(/-/g, "").slice(0, 12)}`,
            stock: p.slug === "olember" ? 0 : 10 + Math.floor(Math.random() * 90),
            reorderPoint: 12 + Math.floor(Math.random() * 10),
          },
        },
      },
      include: { inventory: true },
    });
    products.push(created);
  }

  // Set one product out of stock for demo
  await prisma.inventory.update({
    where: { productId: products.find((p) => p.slug === "broccoli").id },
    data: { stock: 0 },
  });
  await prisma.inventory.update({
    where: { productId: products.find((p) => p.slug === "watermelon").id },
    data: { stock: 3 },
  });

  // ============ WISHLIST ============
  console.log("Seeding wishlist...");
  const wishlist = await prisma.wishlist.create({ data: { userId: customer.id } });
  const wishItems = [products.find((p) => p.slug === "basmati-rice-premium"), products.find((p) => p.slug === "almond-honey") || products.find((p) => p.slug === "pure-honey")].filter(Boolean);
  for (const item of wishItems) {
    await prisma.wishlistItem.create({
      data: { wishlistId: wishlist.id, productId: item.id },
    });
  }

  // ============ COUPONS ============
  console.log("Seeding coupons...");
  const coupons = {
    FRESH10: await prisma.coupon.create({
      data: {
        code: "FRESH10",
        description: "Get 10% off on your order (max ₹100)",
        discountType: "PERCENT",
        discountValue: 10,
        minOrder: 299,
        maxDiscount: 100,
        maxUsage: 1000,
        isActive: true,
      },
    }),
    WELCOME20: await prisma.coupon.create({
      data: {
        code: "WELCOME20",
        description: "20% off for new customers (max ₹200)",
        discountType: "PERCENT",
        discountValue: 20,
        minOrder: 500,
        maxDiscount: 200,
        maxUsage: 500,
        isActive: true,
      },
    }),
    FLAT50: await prisma.coupon.create({
      data: {
        code: "FLAT50",
        description: "Flat ₹50 off on orders above ₹750",
        discountType: "FIXED",
        discountValue: 50,
        minOrder: 750,
        isActive: true,
      },
    }),
    OLDCOUPON: await prisma.coupon.create({
      data: {
        code: "OLD50",
        description: "Expired coupon",
        discountType: "PERCENT",
        discountValue: 50,
        minOrder: 100,
        expiresAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
        isActive: false,
      },
    }),
  };

  // ============ OFFERS ============
  console.log("Seeding offers...");
  const now = new Date();
  const offerDefs = [
    { title: "Dairy Delights — Up to 20% Off", description: "Save big on milk, paneer, cheese and more.", discountType: "PERCENT", discountValue: 20, sortOrder: 1, image: imgs.milk, categorySlug: "dairy" },
    { title: "Fresh Fruits & Veggies", description: "Farm-fresh produce at unbeatable prices.", discountType: "PERCENT", discountValue: 15, sortOrder: 2, image: imgs.tomato, categorySlug: "vegetables" },
    { title: "Morning Breakfast Special", description: "Kickstart your day with breakfast staples.", discountType: "PERCENT", discountValue: 12, sortOrder: 3, image: imgs.cereal, categorySlug: "breakfast" },
    { title: "Pantry Fillers", description: "Stock up on cooking essentials.", discountType: "PERCENT", discountValue: 18, sortOrder: 4, image: imgs.oil, categorySlug: "pantry" },
  ];
  const offers = [];
  const offerBanners: Record<number, string> = {
    1: "/images/offers/dairy-delights.svg",
    2: "/images/offers/fresh-fruits-veggies.svg",
    3: "/images/offers/morning-breakfast.svg",
    4: "/images/offers/pantry-fillers.svg",
  };
  for (const o of offerDefs) {
    const offer = await prisma.offer.create({
      data: {
        title: o.title,
        description: o.description,
        banner: offerBanners[o.sortOrder] ?? o.image,
        discountType: o.discountType,
        discountValue: o.discountValue,
        startDate: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 5),
        endDate: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 25),
        isActive: true,
        sortOrder: o.sortOrder,
        couponId: coupons.FRESH10.id,
      },
    });
    await prisma.categoryOnOffer.create({
      data: { offerId: offer.id, categoryId: cats[o.categorySlug].id },
    });
    offers.push(offer);
  }

  // ============ ORDERS & ANALYTICS ============
  console.log("Seeding orders and analytics data...");
  const statuses: OrderStatus[] = ["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"];
  const agents = ["Ramesh Kumar", "Suresh Yadav", "Manoj Patil", "Arjun Nair", "Deepak Gupta", "Santosh Rao"];
  let nowTs = Date.now();

  const orderProductPool = products.slice(0, 30);

  for (let i = 0; i < 60; i++) {
    nowTs -= Math.floor(Math.random() * 6 + 2) * 60 * 60 * 1000;
    const cUser = customers[Math.floor(Math.random() * customers.length)];
    const userAddresses = addresses.filter((a) => a.userId === cUser.id);
    const addr = userAddresses[0] || defaultAddress;

    const numItems = 1 + Math.floor(Math.random() * 5);
    const chosen = [...orderProductPool].sort(() => Math.random() - 0.5).slice(0, numItems);

    let subTotal = 0;
    const orderItems = chosen.map((p) => {
      const qty = 1 + Math.floor(Math.random() * 3);
      const total = p.price * qty;
      subTotal += total;
      return {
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

    const applyCoupon = Math.random() < 0.3;
    let discount = 0;
    let couponCode: string | null = null;
    let couponDiscount = 0;
    if (applyCoupon && subTotal >= 299) {
      couponCode = "FRESH10";
      couponDiscount = Math.min(Math.round(subTotal * 0.1), 100);
      discount += couponDiscount;
    }

    const deliveryOption = ["STANDARD", "EXPRESS", "SCHEDULED"][Math.floor(Math.random() * 3)] as any;
    const isDelivered = i < 50;
    const deliveryFee = subTotal >= 499 ? 0 : 39;
    const tax = Math.round(subTotal * 0.05);
    const total = Math.round((subTotal + deliveryFee + tax - discount) * 100) / 100;

    const status = isDelivered ? "DELIVERED" : statuses[Math.floor(Math.random() * statuses.length)];
    const paymentMethod: PaymentMethod = ["UPI", "CARD", "COD"][Math.floor(Math.random() * 3)] as PaymentMethod;
    const paymentStatus = status === "CANCELLED" ? "REFUNDED" : status === "DELIVERED" ? "SUCCESS" : "SUCCESS";

    const order = await prisma.order.create({
      data: {
        orderNumber: `FM-${10032 + i}`,
        userId: cUser.id,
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
        couponCode: couponCode || null,
        couponDiscount: discount,
        deliveryAgent: isDelivered ? agents[i % agents.length] : null,
        estimatedDelivery: new Date(nowTs + 60 * 60 * 24),
        createdAt: new Date(nowTs),
        items: { create: orderItems },
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        userId: cUser.id,
        method: paymentMethod,
        amount: total,
        status: paymentStatus,
        transactionId: `TXN-${100000 + i}`,
        provider: "67croissants-demo",
      },
    });
  }

  // ============ CART (demo) ============
  console.log("Seeding demo cart...");
  const cart = await prisma.cart.create({ data: { userId: customer.id } });
  const cartProducts = [products.find((p) => p.slug === "full-cream-milk"), products.find((p) => p.slug === "farm-fresh-eggs"), products.find((p) => p.slug === "brown-bread")];
  for (const [idx, item] of cartProducts.entries()) {
    if (item) {
      await prisma.cartItem.create({
        data: { cartId: cart.id, productId: item.id, quantity: idx === 0 ? 2 : 1 },
      });
    }
  }

  console.log("Seed complete!");
  console.log("----------------------------------------");
  console.log("Admin:    admin@67croissants.local / admin123");
  console.log("Customer: customer@67croissants.local / customer123");
  console.log(`Products: ${products.length}, Categories: ${catDefs.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
