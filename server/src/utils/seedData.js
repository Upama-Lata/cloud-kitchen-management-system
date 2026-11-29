const bcrypt = require('bcryptjs');
const { User } = require('../models/User');
const Brand = require('../models/Brand');
const MenuItem = require('../models/MenuItem');
const Ingredient = require('../models/Ingredient');
const Recipe = require('../models/Recipe');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Delivery = require('../models/Delivery');
const InventoryTransaction = require('../models/InventoryTransaction');
const SystemLog = require('../models/SystemLog');
const { GST_RATE, PACKAGING_FEE, CURATED_FOOD_IMAGES } = require('./constants');

async function seedDatabase({ forceReset = false, triggeredBy = null } = {}) {
  const existingUsersCount = await User.countDocuments();
  const existingBrandsCount = await Brand.countDocuments();

  if ((existingUsersCount > 0 || existingBrandsCount > 0) && !forceReset) {
    return {
      alreadySeeded: true,
      message: 'Demo data is already loaded in the database.',
    };
  }

  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Brand.deleteMany({}),
      MenuItem.deleteMany({}),
      Ingredient.deleteMany({}),
      Recipe.deleteMany({}),
      Order.deleteMany({}),
      Payment.deleteMany({}),
      Delivery.deleteMany({}),
      InventoryTransaction.deleteMany({}),
      SystemLog.deleteMany({}),
    ]);
  }

  const demoPasswordHash = await bcrypt.hash('Demo@1234', 10);

  // 1. Seed Users (D1)
  const users = await User.insertMany([
    {
      name: 'Aarav Sharma',
      email: 'customer@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'customer',
      phone: '+91 98450 11223',
      address: 'Flat 402, Palm Grove Residency, Indiranagar, Bengaluru 560038',
      isActive: true,
      isDemoAccount: true,
    },
    {
      name: 'Meera Nair',
      email: 'manager@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'kitchen_manager',
      phone: '+91 98450 22334',
      address: 'KitchenPulse Central Hub, Koramangala, Bengaluru',
      isActive: true,
      isDemoAccount: true,
    },
    {
      name: 'Vikram Singh',
      email: 'staff@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'kitchen_staff',
      phone: '+91 98450 33445',
      address: 'KitchenPulse Central Hub, Koramangala, Bengaluru',
      isActive: true,
      isDemoAccount: true,
    },
    {
      name: 'Rohan Verma',
      email: 'rider@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'delivery_personnel',
      phone: '+91 98450 44556',
      address: 'Koramangala Dispatch Zone A',
      isActive: true,
      isAvailable: true,
      isDemoAccount: true,
    },
    {
      name: 'Karthik Reddy',
      email: 'rider2@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'delivery_personnel',
      phone: '+91 98450 55667',
      address: 'Indiranagar Dispatch Zone B',
      isActive: true,
      isAvailable: true,
      isDemoAccount: true,
    },
    {
      name: 'Priya Menon',
      email: 'admin@kitchenpulse.demo',
      passwordHash: demoPasswordHash,
      role: 'system_admin',
      phone: '+91 98450 66778',
      address: 'HQ Operations Desk, Bengaluru',
      isActive: true,
      isDemoAccount: true,
    },
  ]);

  const customerUser = users[0];
  const managerUser = users[1];
  const staffUser = users[2];
  const rider1 = users[3];
  const rider2 = users[4];
  const adminUser = users[5];

  // 2. Seed Virtual Brands (D2)
  const brands = await Brand.insertMany([
    {
      name: 'Spice Route Biryani',
      slug: 'spice-route-biryani',
      cuisine: 'Hyderabadi & Mughlai',
      description: 'Slow-cooked dum biryanis, saffron rice bowls, and charcoal-grilled kebabs.',
      accentColor: '#ea580c',
      bannerImageUrl: CURATED_FOOD_IMAGES[0].url,
      isActive: true,
    },
    {
      name: 'Wok & Roll Express',
      slug: 'wok-and-roll-express',
      cuisine: 'Pan-Asian Street Kitchen',
      description: 'High-flame wok noodles, dim sum baskets, and bold Sichuan rice bowls.',
      accentColor: '#dc2626',
      bannerImageUrl: CURATED_FOOD_IMAGES[4].url,
      isActive: true,
    },
    {
      name: 'Crust & Crumb Burgers',
      slug: 'crust-and-crumb-burgers',
      cuisine: 'Artisanal Smash Burgers',
      description: 'Brioche smash burgers, crispy herb fillets, truffle fries, and thick shakes.',
      accentColor: '#d97706',
      bannerImageUrl: CURATED_FOOD_IMAGES[8].url,
      isActive: true,
    },
  ]);

  const [biryaniBrand, wokBrand, burgerBrand] = brands;

  // 3. Seed Ingredients (D3) - includes 2 low-stock items to showcase alerts
  const ingredients = await Ingredient.insertMany([
    { name: 'Aged Basmati Rice', sku: 'ING-RICE-01', category: 'Grains', currentStock: 42, unit: 'kg', minThreshold: 10, costPerUnit: 110 },
    { name: 'Chicken Breast & Thigh Cut', sku: 'ING-CHKN-02', category: 'Protein', currentStock: 28, unit: 'kg', minThreshold: 8, costPerUnit: 260 },
    { name: 'Fresh Malai Paneer', sku: 'ING-PANR-03', category: 'Dairy', currentStock: 14, unit: 'kg', minThreshold: 5, costPerUnit: 340 },
    { name: 'Saffron & Biryani Masala', sku: 'ING-SPCE-04', category: 'Spices', currentStock: 2.5, unit: 'kg', minThreshold: 3, costPerUnit: 950 }, // Low stock!
    { name: 'Hakka Wheat Noodles', sku: 'ING-NOOD-05', category: 'Grains', currentStock: 24, unit: 'kg', minThreshold: 6, costPerUnit: 95 },
    { name: 'Wok Schezwan Sauce', sku: 'ING-SAUC-06', category: 'Sauces', currentStock: 12, unit: 'L', minThreshold: 4, costPerUnit: 210 },
    { name: 'Dim Sum Wrapper Sheets', sku: 'ING-DIMS-07', category: 'Bakery', currentStock: 180, unit: 'pcs', minThreshold: 50, costPerUnit: 4 },
    { name: 'Brioche Burger Buns', sku: 'ING-BUNS-08', category: 'Bakery', currentStock: 95, unit: 'pcs', minThreshold: 30, costPerUnit: 18 },
    { name: 'Smashed Patty Blend', sku: 'ING-PATT-09', category: 'Protein', currentStock: 75, unit: 'pcs', minThreshold: 20, costPerUnit: 55 },
    { name: 'Aged Cheddar Slices', sku: 'ING-CHED-10', category: 'Dairy', currentStock: 22, unit: 'pcs', minThreshold: 25, costPerUnit: 14 }, // Low stock!
    { name: 'Potato Fries Cut', sku: 'ING-FRIE-11', category: 'Produce', currentStock: 26, unit: 'kg', minThreshold: 7, costPerUnit: 120 },
    { name: 'Belgian Chocolate Base', sku: 'ING-CHOC-12', category: 'Dairy', currentStock: 11, unit: 'L', minThreshold: 3, costPerUnit: 310 },
    { name: 'Cold-Pressed Cooking Oil', sku: 'ING-OIL-13', category: 'Pantry', currentStock: 35, unit: 'L', minThreshold: 8, costPerUnit: 165 },
    { name: 'Fresh Assorted Vegetables', sku: 'ING-VEG-14', category: 'Produce', currentStock: 30, unit: 'kg', minThreshold: 8, costPerUnit: 85 },
  ]);

  const ingBySku = Object.fromEntries(ingredients.map((i) => [i.sku, i]));

  // 4. Seed Menu Items (D2)
  const menuItems = await MenuItem.insertMany([
    {
      brandId: biryaniBrand._id,
      name: 'Royal Hyderabadi Chicken Dum Biryani',
      description: 'Long-grain saffron basmati layered with spiced chicken, caramelized onions, and mint raita.',
      category: 'Biryani',
      price: 329,
      imageUrl: CURATED_FOOD_IMAGES[0].url,
      prepTimeMinutes: 18,
      isVeg: false,
      isAvailable: true,
      tags: ['Bestseller', 'Spicy'],
    },
    {
      brandId: biryaniBrand._id,
      name: 'Subz Paneer Zafrani Biryani',
      description: 'Fragrant saffron dum rice with char-grilled malai paneer cubes and roasted cashews.',
      category: 'Biryani',
      price: 289,
      imageUrl: CURATED_FOOD_IMAGES[1].url,
      prepTimeMinutes: 16,
      isVeg: true,
      isAvailable: true,
      tags: ['Chef Special'],
    },
    {
      brandId: biryaniBrand._id,
      name: 'Charcoal Murgh Tikka Skewers',
      description: 'Smoky yogurt-marinated chicken skewers glazed with butter and chaat spice.',
      category: 'Kebabs & Sides',
      price: 259,
      imageUrl: CURATED_FOOD_IMAGES[2].url,
      prepTimeMinutes: 14,
      isVeg: false,
      isAvailable: true,
      tags: ['High Protein'],
    },
    {
      brandId: biryaniBrand._id,
      name: 'Smoked Paneer Tikka Platter',
      description: 'Charred cottage cheese chunks tossed with bell peppers and mint chutney.',
      category: 'Kebabs & Sides',
      price: 239,
      imageUrl: CURATED_FOOD_IMAGES[3].url,
      prepTimeMinutes: 12,
      isVeg: true,
      isAvailable: true,
      tags: ['Vegetarian'],
    },
    {
      brandId: wokBrand._id,
      name: 'Chilli Garlic Hakka Noodles',
      description: 'Wok-seared noodles with crisp julienned veggies, roasted garlic, and smoky soy.',
      category: 'Noodles & Bowls',
      price: 219,
      imageUrl: CURATED_FOOD_IMAGES[4].url,
      prepTimeMinutes: 12,
      isVeg: true,
      isAvailable: true,
      tags: ['Bestseller'],
    },
    {
      brandId: wokBrand._id,
      name: 'Kung Pao Chicken Rice Bowl',
      description: 'Velveted chicken tossed in spicy Kung Pao glaze served over steamed jasmine rice.',
      category: 'Noodles & Bowls',
      price: 269,
      imageUrl: CURATED_FOOD_IMAGES[5].url,
      prepTimeMinutes: 15,
      isVeg: false,
      isAvailable: true,
      tags: ['Spicy'],
    },
    {
      brandId: wokBrand._id,
      name: 'Truffle Edamame & Veg Dim Sum',
      description: 'Six delicate steamed dumplings served with house chilli oil and black vinegar dip.',
      category: 'Dim Sum & Starters',
      price: 229,
      imageUrl: CURATED_FOOD_IMAGES[6].url,
      prepTimeMinutes: 11,
      isVeg: true,
      isAvailable: true,
      tags: ['Steamed'],
    },
    {
      brandId: wokBrand._id,
      name: 'Crispy Thai Spring Rolls',
      description: 'Golden glass-noodle and vegetable rolls with sweet chilli dipping sauce.',
      category: 'Dim Sum & Starters',
      price: 179,
      imageUrl: CURATED_FOOD_IMAGES[7].url,
      prepTimeMinutes: 10,
      isVeg: true,
      isAvailable: true,
      tags: ['Crunchy'],
    },
    {
      brandId: burgerBrand._id,
      name: 'Double Cheddar Smash Burger',
      description: 'Two seared patties, melted aged cheddar, caramelized onions, and house burger sauce on toasted brioche.',
      category: 'Burgers',
      price: 299,
      imageUrl: CURATED_FOOD_IMAGES[8].url,
      prepTimeMinutes: 14,
      isVeg: false,
      isAvailable: true,
      tags: ['Bestseller'],
    },
    {
      brandId: burgerBrand._id,
      name: 'Crispy Herb Chicken Crunch Burger',
      description: 'Buttermilk-crisp chicken fillet, jalapeño slaw, cheddar, and chipotle mayo.',
      category: 'Burgers',
      price: 249,
      imageUrl: CURATED_FOOD_IMAGES[9].url,
      prepTimeMinutes: 13,
      isVeg: false,
      isAvailable: true,
      tags: ['Crispy'],
    },
    {
      brandId: burgerBrand._id,
      name: 'Truffle Parmesan Loaded Fries',
      description: 'Golden skin-on fries tossed with truffle oil, herbs, and garlic aioli.',
      category: 'Fries & Shakes',
      price: 159,
      imageUrl: CURATED_FOOD_IMAGES[10].url,
      prepTimeMinutes: 8,
      isVeg: true,
      isAvailable: true,
      tags: ['Shareable'],
    },
    {
      brandId: burgerBrand._id,
      name: 'Belgian Dark Chocolate Shake',
      description: 'Thick spun dark chocolate milkshake topped with cocoa nibs.',
      category: 'Fries & Shakes',
      price: 169,
      imageUrl: CURATED_FOOD_IMAGES[11].url,
      prepTimeMinutes: 5,
      isVeg: true,
      isAvailable: true,
      tags: ['Cold'],
    },
  ]);

  // 5. Seed Recipes (D3) mapping every menu item to ingredients
  const recipeDefinitions = [
    [menuItems[0]._id, [['ING-RICE-01', 0.25], ['ING-CHKN-02', 0.22], ['ING-SPCE-04', 0.03], ['ING-OIL-13', 0.04]]],
    [menuItems[1]._id, [['ING-RICE-01', 0.25], ['ING-PANR-03', 0.18], ['ING-SPCE-04', 0.03], ['ING-OIL-13', 0.03]]],
    [menuItems[2]._id, [['ING-CHKN-02', 0.25], ['ING-SPCE-04', 0.02], ['ING-OIL-13', 0.03]]],
    [menuItems[3]._id, [['ING-PANR-03', 0.22], ['ING-VEG-14', 0.12], ['ING-SPCE-04', 0.02]]],
    [menuItems[4]._id, [['ING-NOOD-05', 0.22], ['ING-VEG-14', 0.15], ['ING-SAUC-06', 0.05], ['ING-OIL-13', 0.03]]],
    [menuItems[5]._id, [['ING-RICE-01', 0.2], ['ING-CHKN-02', 0.18], ['ING-SAUC-06', 0.06], ['ING-VEG-14', 0.1]]],
    [menuItems[6]._id, [['ING-DIMS-07', 6], ['ING-VEG-14', 0.14], ['ING-SAUC-06', 0.03]]],
    [menuItems[7]._id, [['ING-DIMS-07', 4], ['ING-VEG-14', 0.12], ['ING-OIL-13', 0.05]]],
    [menuItems[8]._id, [['ING-BUNS-08', 1], ['ING-PATT-09', 2], ['ING-CHED-10', 2], ['ING-VEG-14', 0.05]]],
    [menuItems[9]._id, [['ING-BUNS-08', 1], ['ING-CHKN-02', 0.18], ['ING-CHED-10', 1], ['ING-OIL-13', 0.04]]],
    [menuItems[10]._id, [['ING-FRIE-11', 0.25], ['ING-OIL-13', 0.04]]],
    [menuItems[11]._id, [['ING-CHOC-12', 0.25]]],
  ];

  await Recipe.insertMany(
    recipeDefinitions.map(([menuItemId, items]) => ({
      menuItemId,
      ingredients: items.map(([sku, qty]) => ({
        ingredientId: ingBySku[sku]._id,
        quantityRequired: qty,
      })),
    }))
  );

  // 6. Seed Realistic Orders, Payments, Deliveries, and Logs across last 6 days + active live orders
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600 * 1000);
  const daysAgo = (d) => new Date(now - d * 24 * 3600 * 1000);

  const calcBilling = (items) => {
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const gstAmount = Math.round(subtotal * GST_RATE);
    const packagingFee = PACKAGING_FEE;
    const grandTotal = subtotal + gstAmount + packagingFee;
    return { subtotal, gstRate: GST_RATE, gstAmount, packagingFee, grandTotal };
  };

  const toOrderItem = (menuItem, brand, quantity, customization = '') => ({
    menuItemId: menuItem._id,
    brandId: brand._id,
    brandName: brand.name,
    name: menuItem.name,
    price: menuItem.price,
    quantity,
    imageUrl: menuItem.imageUrl,
    prepTimeMinutes: menuItem.prepTimeMinutes,
    customization,
  });

  const sampleSpecs = [
    {
      orderNumber: 'KP-2026-1001',
      items: [toOrderItem(menuItems[0], biryaniBrand, 2), toOrderItem(menuItems[10], burgerBrand, 1)],
      specialInstructions: 'Extra raita on the side, ring doorbell once.',
      orderStatus: 'delivered',
      paymentMethod: 'upi',
      createdAt: daysAgo(5),
      rider: rider1,
      deliveryStatus: 'delivered',
    },
    {
      orderNumber: 'KP-2026-1002',
      items: [toOrderItem(menuItems[4], wokBrand, 2), toOrderItem(menuItems[6], wokBrand, 1)],
      specialInstructions: 'Medium spice level on noodles.',
      orderStatus: 'delivered',
      paymentMethod: 'card',
      createdAt: daysAgo(4),
      rider: rider2,
      deliveryStatus: 'delivered',
    },
    {
      orderNumber: 'KP-2026-1003',
      items: [toOrderItem(menuItems[8], burgerBrand, 2), toOrderItem(menuItems[11], burgerBrand, 2)],
      specialInstructions: 'Pack fries separately so burger stays crisp.',
      orderStatus: 'delivered',
      paymentMethod: 'netbanking',
      createdAt: daysAgo(2),
      rider: rider1,
      deliveryStatus: 'delivered',
    },
    {
      orderNumber: 'KP-2026-1004',
      items: [toOrderItem(menuItems[1], biryaniBrand, 1), toOrderItem(menuItems[3], biryaniBrand, 1)],
      specialInstructions: 'Less oil please.',
      orderStatus: 'delivered',
      paymentMethod: 'upi',
      createdAt: daysAgo(1),
      rider: rider2,
      deliveryStatus: 'delivered',
    },
    {
      orderNumber: 'KP-2026-1005',
      items: [toOrderItem(menuItems[5], wokBrand, 1), toOrderItem(menuItems[9], burgerBrand, 1)],
      specialInstructions: 'Extra chilli oil sachet.',
      orderStatus: 'out_for_delivery',
      paymentMethod: 'upi',
      createdAt: hoursAgo(0.8),
      rider: rider1,
      deliveryStatus: 'out_for_delivery',
    },
    {
      orderNumber: 'KP-2026-1006',
      items: [toOrderItem(menuItems[0], biryaniBrand, 1), toOrderItem(menuItems[2], biryaniBrand, 1)],
      specialInstructions: 'Make tikka well charred.',
      orderStatus: 'ready_for_pickup',
      paymentMethod: 'card',
      createdAt: hoursAgo(0.45),
      rider: rider1,
      deliveryStatus: 'assigned',
    },
    {
      orderNumber: 'KP-2026-1007',
      items: [toOrderItem(menuItems[8], burgerBrand, 1), toOrderItem(menuItems[10], burgerBrand, 1)],
      specialInstructions: 'No pickles in smash burger.',
      orderStatus: 'preparing',
      paymentMethod: 'upi',
      createdAt: hoursAgo(0.2),
      rider: null,
      deliveryStatus: 'unassigned',
    },
    {
      orderNumber: 'KP-2026-1008',
      items: [toOrderItem(menuItems[4], wokBrand, 1), toOrderItem(menuItems[7], wokBrand, 2)],
      specialInstructions: 'Keep spring rolls crunchy.',
      orderStatus: 'order_placed',
      paymentMethod: 'netbanking',
      createdAt: hoursAgo(0.08),
      rider: null,
      deliveryStatus: 'unassigned',
    },
  ];

  for (let idx = 0; idx < sampleSpecs.length; idx += 1) {
    const spec = sampleSpecs[idx];
    const billing = calcBilling(spec.items);
    const isPastPrep = ['preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered'].includes(
      spec.orderStatus
    );

    const order = await Order.create({
      orderNumber: spec.orderNumber,
      customerId: customerUser._id,
      customerName: customerUser.name,
      items: spec.items,
      specialInstructions: spec.specialInstructions,
      deliveryAddress: customerUser.address,
      billing,
      paymentStatus: 'paid',
      orderStatus: spec.orderStatus,
      inventoryDeducted: isPastPrep,
      inventoryRestored: false,
      estimatedDeliveryMinutes: spec.orderStatus === 'delivered' ? 0 : 28,
      prepStartedAt: isPastPrep ? new Date(spec.createdAt.getTime() + 4 * 60000) : null,
      readyAt: ['ready_for_pickup', 'out_for_delivery', 'delivered'].includes(spec.orderStatus)
        ? new Date(spec.createdAt.getTime() + 18 * 60000)
        : null,
      deliveredAt:
        spec.orderStatus === 'delivered'
          ? new Date(spec.createdAt.getTime() + 34 * 60000)
          : null,
      createdAt: spec.createdAt,
      updatedAt: spec.createdAt,
    });

    await Payment.create({
      orderId: order._id,
      customerId: customerUser._id,
      transactionId: `TXN-KP-${10400 + idx}`,
      receiptNumber: `RCPT-${2026100 + idx}`,
      method: spec.paymentMethod,
      methodDetails:
        spec.paymentMethod === 'upi'
          ? 'aarav@okaxis'
          : spec.paymentMethod === 'card'
          ? 'VISA •••• 4242'
          : 'HDFC NetBanking',
      amount: billing.grandTotal,
      status: 'success',
      paidAt: spec.createdAt,
      createdAt: spec.createdAt,
    });

    await Delivery.create({
      orderId: order._id,
      orderNumber: order.orderNumber,
      customerId: customerUser._id,
      customerName: customerUser.name,
      customerPhone: customerUser.phone,
      deliveryAddress: order.deliveryAddress,
      riderId: spec.rider ? spec.rider._id : null,
      riderName: spec.rider ? spec.rider.name : '',
      status: spec.deliveryStatus,
      assignedAt: spec.rider ? new Date(spec.createdAt.getTime() + 12 * 60000) : null,
      pickedUpAt:
        spec.deliveryStatus === 'out_for_delivery' || spec.deliveryStatus === 'delivered'
          ? new Date(spec.createdAt.getTime() + 20 * 60000)
          : null,
      deliveredAt:
        spec.deliveryStatus === 'delivered'
          ? new Date(spec.createdAt.getTime() + 34 * 60000)
          : null,
      estimatedMinutes:
        spec.deliveryStatus === 'delivered'
          ? 0
          : spec.deliveryStatus === 'out_for_delivery'
          ? 12
          : 26,
      simulatedGps: {
        lat: spec.deliveryStatus === 'out_for_delivery' ? 12.9762 : 12.9352,
        lng: spec.deliveryStatus === 'out_for_delivery' ? 77.6245 : 77.6245,
        checkpointLabel:
          spec.deliveryStatus === 'delivered'
            ? 'Delivered at Customer Doorstep (Demo Data)'
            : spec.deliveryStatus === 'out_for_delivery'
            ? 'Domlur Flyover — En Route to Indiranagar (Demo Data)'
            : 'KitchenPulse Central Hub — Koramangala (Demo Data)',
        isDemoData: true,
      },
      createdAt: spec.createdAt,
    });
  }

  // 7. Seed Inventory Transactions & System Logs (D3 & D6)
  await InventoryTransaction.insertMany([
    {
      ingredientId: ingBySku['ING-RICE-01']._id,
      type: 'restock',
      quantityChange: 25,
      previousStock: 17,
      newStock: 42,
      performedBy: managerUser._id,
      notes: 'Morning vendor restock batch #41',
    },
    {
      ingredientId: ingBySku['ING-SPCE-04']._id,
      type: 'manual_usage',
      quantityChange: -0.5,
      previousStock: 3,
      newStock: 2.5,
      performedBy: staffUser._id,
      notes: 'Prepared fresh biryani masala base batch',
    },
    {
      ingredientId: ingBySku['ING-CHED-10']._id,
      type: 'manual_usage',
      quantityChange: -4,
      previousStock: 26,
      newStock: 22,
      performedBy: staffUser._id,
      notes: 'Evening prep line refill',
    },
  ]);

  await SystemLog.insertMany([
    {
      level: 'info',
      category: 'seed',
      action: 'Demo environment initialized',
      actorId: triggeredBy?._id || adminUser._id,
      actorEmail: triggeredBy?.email || adminUser.email,
      actorRole: triggeredBy?.role || adminUser.role,
      details: 'Populated 3 virtual brands, 12 menu items, 14 ingredients, 6 users, and 8 sample orders.',
    },
    {
      level: 'warning',
      category: 'inventory',
      action: 'Low stock threshold crossed: Saffron & Biryani Masala, Aged Cheddar Slices',
      actorId: staffUser._id,
      actorEmail: staffUser.email,
      actorRole: staffUser.role,
      details: 'Automatic low-stock alert triggered for kitchen manager review.',
    },
    {
      level: 'security',
      category: 'auth',
      action: 'Simulated blocked brute-force login attempt (demo audit record)',
      actorEmail: 'unknown@external.test',
      actorRole: 'anonymous',
      ipAddress: '192.0.2.44',
      details: '3 consecutive failed password attempts flagged by audit monitor.',
      isSecurityAlert: true,
    },
  ]);

  return {
    alreadySeeded: false,
    message: 'Demo data loaded successfully.',
    counts: {
      users: users.length,
      brands: brands.length,
      menuItems: menuItems.length,
      ingredients: ingredients.length,
      orders: sampleSpecs.length,
    },
  };
}

module.exports = { seedDatabase };
